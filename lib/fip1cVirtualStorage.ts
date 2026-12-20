import "server-only";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import type { Fip1cTargetRow } from "@/lib/fip1cStorage";
import type { VirtualDay, VirtualHolding, VirtualTrade } from "@/lib/fip1cVirtual";
import { FIP1C_VIRTUAL_START, FIP1C_VIRTUAL_STATUS_SOURCE } from "@/lib/fip1cVirtualConfig";
import { FIP1C_PAPER_STYLE } from "@/lib/paperStyles";

/**
 * FIP1C 가상 포트폴리오 저장(서버 전용). AI 모의투자의 "FIP1C" 계좌(paper_portfolios style = fip1c, 국내)에 기존 표를 그대로 쓴다.
 * (supabase/migrations/20261220100000_fip1c_strategy_and_paper_account.sql)
 * - paper_daily_snapshots: 거래일마다 1행(평가액·현금·수익률·069500 종가), (portfolio_id, snapshot_date) 고유.
 * - paper_trades: 매매 원장(append-only). 다시 계산해도 이미 있는 (체결일, 종목, 구분) 행은 건드리지 않는다.
 * - paper_positions: 지금 보유(현재 상태 표). 이 계좌 행만 맞춘다.
 * - paper_portfolios.cash: 마지막 날 현금.
 * 2026-12-16~17에 만든 fip1c_paper_* 표는 더 쓰지 않는다(비어 있고 삭제하지 않음).
 */

const CHUNK = 200;
const KST = "Asia/Seoul";

export interface VirtualSignalRow {
  signal_date: string;
  exec_date: string;
  targets: Fip1cTargetRow[];
}

/** 체결일이 from(기본 시작일) 이후인 FIP1C 신호(체결일 오름차순). */
export async function listVirtualSignals(from: string = FIP1C_VIRTUAL_START): Promise<VirtualSignalRow[]> {
  const { data, error } = await supabaseAdmin.from("fip1c_signals").select("signal_date, exec_date, targets").gte("exec_date", from).order("exec_date");
  if (error) throw new Error(`FIP1C 신호 조회 실패: ${error.message}`);
  return (data ?? []) as VirtualSignalRow[];
}

export interface Fip1cAccount {
  portfolioId: string;
  strategyId: string;
  initialCapital: number;
}

/** AI 모의투자 FIP1C 계좌(국내)와 활성 전략 행. 마이그레이션 전이면 오류. */
export async function getFip1cAccount(): Promise<Fip1cAccount> {
  const [portfolio, strategy] = await Promise.all([
    supabaseAdmin.from("paper_portfolios").select("id, initial_capital").eq("style", FIP1C_PAPER_STYLE).eq("market", "KR").maybeSingle(),
    supabaseAdmin.from("paper_strategies").select("id").eq("style", FIP1C_PAPER_STYLE).eq("is_active", true).maybeSingle(),
  ]);
  if (portfolio.error) throw new Error(`FIP1C 계좌 조회 실패: ${portfolio.error.message}`);
  if (strategy.error) throw new Error(`FIP1C 전략 조회 실패: ${strategy.error.message}`);
  if (!portfolio.data || !strategy.data) throw new Error("AI 모의투자 FIP1C 계좌·전략 행이 없음 — 마이그레이션(20261220100000)이 적용됐는지 확인");
  return { portfolioId: portfolio.data.id as string, strategyId: strategy.data.id as string, initialCapital: Number(portfolio.data.initial_capital) };
}

export interface StoredSnapshot {
  snapshot_date: string;
  equity: number;
  cash: number;
  benchmark_close: number | null;
}

export async function listStoredSnapshots(portfolioId: string): Promise<StoredSnapshot[]> {
  const { data, error } = await supabaseAdmin.from("paper_daily_snapshots").select("snapshot_date, equity, cash, benchmark_close").eq("portfolio_id", portfolioId).order("snapshot_date");
  if (error) throw new Error(`가상 일별 조회 실패: ${error.message}`);
  return (data ?? []).map((r) => ({ snapshot_date: r.snapshot_date as string, equity: Number(r.equity), cash: Number(r.cash), benchmark_close: r.benchmark_close === null ? null : Number(r.benchmark_close) }));
}

/** 일별 평가액 upsert. 일간 수익률은 직전 거래일 평가액 대비(첫날은 시작 금액 대비), 누적은 시작 금액 대비(%). */
export async function upsertSnapshots(portfolioId: string, days: readonly VirtualDay[], bench: ReadonlyMap<string, number | null>, capital: number, changedDates: ReadonlySet<string>): Promise<void> {
  const rows = days.flatMap((d, i) => {
    if (!changedDates.has(d.date)) return [];
    const before = i === 0 ? capital : days[i - 1].total;
    return [{
      portfolio_id: portfolioId, snapshot_date: d.date, cash: d.cash, holdings_value: d.stockEval, equity: d.total,
      daily_return_pct: (d.total / before - 1) * 100, cumulative_return_pct: (d.total / capital - 1) * 100, benchmark_close: bench.get(d.date) ?? null,
    }];
  });
  for (let i = 0; i < rows.length; i += CHUNK) {
    const { error } = await supabaseAdmin.from("paper_daily_snapshots").upsert(rows.slice(i, i + CHUNK), { onConflict: "portfolio_id,snapshot_date" });
    if (error) throw new Error(`가상 일별 기록 실패: ${error.message}`);
  }
}

export const tradeKey = (t: { date: string; code: string; side: string }): string => `${t.date}|${t.code}|${t.side}`;

export async function listTradeKeys(portfolioId: string): Promise<Set<string>> {
  const { data, error } = await supabaseAdmin.from("paper_trades").select("traded_at, stock_code, side").eq("portfolio_id", portfolioId);
  if (error) throw new Error(`가상 매매 조회 실패: ${error.message}`);
  return new Set((data ?? []).map((r) => tradeKey({ date: new Date(r.traded_at as string).toLocaleDateString("en-CA", { timeZone: KST }), code: r.stock_code as string, side: r.side as string })));
}

/** 아직 없는 매매만 추가한다(원장은 고치지 않음). 체결가 = 슬리피지 반영가, 체결 시각 = 체결일 종가 시각(15:30 KST). */
export async function insertMissingTrades(account: Fip1cAccount, trades: readonly VirtualTrade[], existing: ReadonlySet<string>): Promise<number> {
  const rows = trades.filter((t) => !existing.has(tradeKey(t))).map((t) => ({
    portfolio_id: account.portfolioId, strategy_id: account.strategyId, market: "KR", stock_code: t.code, stock_name: t.name, side: t.side,
    quantity: t.qty, price: t.price, amount: t.amount, realized_pnl: t.realizedPnl,
    rationale: `FIP1C ${t.signalDate} 신호 · 체결일 종가 ${t.close.toLocaleString("en-US")}원${t.plannedQty !== t.qty ? ` · 현금 부족으로 ${t.plannedQty}주 → ${t.qty}주` : ""}`,
    traded_at: `${t.date}T15:30:00+09:00`,
  }));
  for (let i = 0; i < rows.length; i += CHUNK) {
    const { error } = await supabaseAdmin.from("paper_trades").insert(rows.slice(i, i + CHUNK));
    if (error) throw new Error(`가상 매매 기록 실패: ${error.message}`);
  }
  return rows.length;
}

/** 지금 보유를 이 계좌 행에 맞춘다(없어진 종목 행은 지운다 — 현재 상태 표라 매도 때 지우는 기존 모의투자 방식과 같다). */
export async function syncPositions(account: Fip1cAccount, holdings: readonly VirtualHolding[]): Promise<void> {
  if (holdings.length > 0) {
    const rows = holdings.map((h) => ({
      portfolio_id: account.portfolioId, market: "KR", stock_code: h.code, stock_name: h.name, quantity: h.qty, avg_price: h.avgPrice, last_price: h.close,
      opened_strategy_id: account.strategyId, opened_at: `${h.openedAt}T15:30:00+09:00`,
    }));
    const { error } = await supabaseAdmin.from("paper_positions").upsert(rows, { onConflict: "portfolio_id,stock_code" });
    if (error) throw new Error(`가상 보유 기록 실패: ${error.message}`);
  }
  const { data, error } = await supabaseAdmin.from("paper_positions").select("id, stock_code").eq("portfolio_id", account.portfolioId);
  if (error) throw new Error(`가상 보유 조회 실패: ${error.message}`);
  const held = new Set(holdings.map((h) => h.code));
  const gone = (data ?? []).filter((r) => !held.has(r.stock_code as string)).map((r) => r.id as string);
  if (gone.length > 0) {
    const { error: delError } = await supabaseAdmin.from("paper_positions").delete().in("id", gone);
    if (delError) throw new Error(`가상 보유 정리 실패: ${delError.message}`);
  }
}

export async function updateCash(portfolioId: string, cash: number): Promise<void> {
  const { error } = await supabaseAdmin.from("paper_portfolios").update({ cash }).eq("id", portfolioId);
  if (error) throw new Error(`가상 계좌 현금 갱신 실패: ${error.message}`);
}

export async function recordVirtualAttempt(errorMessage: string | null): Promise<void> {
  const now = new Date().toISOString();
  const update: Record<string, unknown> = { source: FIP1C_VIRTUAL_STATUS_SOURCE, last_attempt_at: now, last_error: errorMessage ? errorMessage.slice(0, 2000) : null };
  if (!errorMessage) update.last_success_at = now;
  const { error } = await supabaseAdmin.from("schedule_scrape_status").upsert(update);
  if (error) console.error(`가상 포트폴리오 상태 기록 실패: ${error.message}`);
}
