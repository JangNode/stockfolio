import "server-only";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import type { Sm3Day } from "@/lib/sm3Engine";
import type { Sm3LedgerRow, Sm3PositionRow, Sm3State } from "@/lib/sm3Account";
import { FIP1C_CALENDAR_SEARCH_DAYS } from "@/lib/fip1cConfig";
import { SM3_PAPER_STYLE, SM3_STATUS_SOURCE } from "@/lib/sm3Config";

/**
 * SM3 관찰 계좌 저장(서버 전용). AI 모의투자의 "SM3 소액 8종목(관찰)" 계좌(paper_portfolios style = sm3, 국내)에 기존 표를 그대로 쓴다.
 * (supabase/migrations/20261221120000_sm3_observe_account.sql) 표 쓰임은 lib/fip1cVirtualStorage.ts와 같다.
 * 정식 후보가 아니다(관문 I 미확인), 관찰용, 매매 권유 아님.
 */

const CHUNK = 200;
const KST = "Asia/Seoul";
const STATE = "sm3_state";

export interface Sm3Account {
  portfolioId: string;
  strategyId: string;
  initialCapital: number;
}

export async function getSm3Account(): Promise<Sm3Account> {
  const [portfolio, strategy] = await Promise.all([
    supabaseAdmin.from("paper_portfolios").select("id, initial_capital").eq("style", SM3_PAPER_STYLE).eq("market", "KR").maybeSingle(),
    supabaseAdmin.from("paper_strategies").select("id").eq("style", SM3_PAPER_STYLE).eq("is_active", true).maybeSingle(),
  ]);
  if (portfolio.error) throw new Error(`SM3 계좌 조회 실패: ${portfolio.error.message}`);
  if (strategy.error) throw new Error(`SM3 전략 조회 실패: ${strategy.error.message}`);
  if (!portfolio.data || !strategy.data) throw new Error("AI 모의투자 SM3 계좌·전략 행이 없음 — 마이그레이션(20261221120000)이 적용됐는지 확인");
  return { portfolioId: portfolio.data.id as string, strategyId: strategy.data.id as string, initialCapital: Number(portfolio.data.initial_capital) };
}

/** 일별 평가액 upsert. 일간 수익률은 직전 거래일 평가액 대비(첫날은 시작 금액 대비), 누적은 시작 금액 대비(%). */
export async function upsertSm3Snapshots(portfolioId: string, days: readonly Sm3Day[], bench: ReadonlyMap<string, number | null>, capital: number, changedDates: ReadonlySet<string>): Promise<void> {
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
    if (error) throw new Error(`SM3 일별 기록 실패: ${error.message}`);
  }
}

export const sm3TradeKey = (t: { date: string; code: string; side: string }): string => `${t.date}|${t.code}|${t.side}`;

export async function listSm3TradeKeys(portfolioId: string): Promise<Set<string>> {
  const { data, error } = await supabaseAdmin.from("paper_trades").select("traded_at, stock_code, side").eq("portfolio_id", portfolioId);
  if (error) throw new Error(`SM3 매매 조회 실패: ${error.message}`);
  return new Set((data ?? []).map((r) => sm3TradeKey({ date: new Date(r.traded_at as string).toLocaleDateString("en-CA", { timeZone: KST }), code: r.stock_code as string, side: r.side as string })));
}

/** 아직 없는 매매만 추가한다(원장은 고치지 않음). 체결 시각 = 체결일 종가 시각(15:30 KST). */
export async function insertMissingSm3Trades(account: Sm3Account, trades: readonly Sm3LedgerRow[], existing: ReadonlySet<string>): Promise<number> {
  const rows = trades.filter((t) => !existing.has(sm3TradeKey(t))).map((t) => ({
    portfolio_id: account.portfolioId, strategy_id: account.strategyId, market: "KR", stock_code: t.code, stock_name: t.name, side: t.side,
    quantity: t.qty, price: t.price, amount: t.amount, realized_pnl: t.realizedPnl, rationale: t.rationale, traded_at: `${t.date}T15:30:00+09:00`,
  }));
  for (let i = 0; i < rows.length; i += CHUNK) {
    const { error } = await supabaseAdmin.from("paper_trades").insert(rows.slice(i, i + CHUNK));
    if (error) throw new Error(`SM3 매매 기록 실패: ${error.message}`);
  }
  return rows.length;
}

/** 지금 보유를 이 계좌 행에 맞춘다(없어진 종목 행은 지운다 — 현재 상태 표). */
export async function syncSm3Positions(account: Sm3Account, holdings: readonly Sm3PositionRow[]): Promise<void> {
  if (holdings.length > 0) {
    const rows = holdings.map((h) => ({
      portfolio_id: account.portfolioId, market: "KR", stock_code: h.code, stock_name: h.name, quantity: h.qty, avg_price: h.avgPrice, last_price: h.close,
      opened_strategy_id: account.strategyId, opened_at: `${h.openedAt}T15:30:00+09:00`,
    }));
    const { error } = await supabaseAdmin.from("paper_positions").upsert(rows, { onConflict: "portfolio_id,stock_code" });
    if (error) throw new Error(`SM3 보유 기록 실패: ${error.message}`);
  }
  const { data, error } = await supabaseAdmin.from("paper_positions").select("id, stock_code").eq("portfolio_id", account.portfolioId);
  if (error) throw new Error(`SM3 보유 조회 실패: ${error.message}`);
  const held = new Set(holdings.map((h) => h.code));
  const gone = (data ?? []).filter((r) => !held.has(r.stock_code as string)).map((r) => r.id as string);
  if (gone.length > 0) {
    const { error: delError } = await supabaseAdmin.from("paper_positions").delete().in("id", gone);
    if (delError) throw new Error(`SM3 보유 정리 실패: ${delError.message}`);
  }
}

/** dateIso(포함)까지 최근 개장일(오름차순). */
export async function listRecentOpenDays(dateIso: string): Promise<string[]> {
  const { data, error } = await supabaseAdmin.from("krx_trading_calendar").select("trade_date").eq("is_open", true).lte("trade_date", dateIso).order("trade_date", { ascending: false }).limit(FIP1C_CALENDAR_SEARCH_DAYS);
  if (error) throw new Error(`KRX 거래일 캘린더 조회 실패: ${error.message}`);
  return (data ?? []).map((r) => r.trade_date as string).reverse();
}

export async function updateSm3Cash(portfolioId: string, cash: number): Promise<void> {
  const { error } = await supabaseAdmin.from("paper_portfolios").update({ cash }).eq("id", portfolioId);
  if (error) throw new Error(`SM3 계좌 현금 갱신 실패: ${error.message}`);
}

export async function recordSm3Attempt(errorMessage: string | null): Promise<void> {
  const now = new Date().toISOString();
  const update: Record<string, unknown> = { source: SM3_STATUS_SOURCE, last_attempt_at: now, last_error: errorMessage ? errorMessage.slice(0, 2000) : null };
  if (!errorMessage) update.last_success_at = now;
  const { error } = await supabaseAdmin.from("schedule_scrape_status").upsert(update);
  if (error) console.error(`SM3 상태 기록 실패: ${error.message}`);
}

export interface Sm3StateRow {
  as_of: string;
  computed_at: string;
  state: Sm3State;
}

/** 화면이 읽는 최신 상태 한 행(id = 1)을 덮어쓴다. 거래 기록·일별 평가액은 위 paper_* 표가 갖고 있어 이 표는 "지금" 한 장만 둔다(RULES.md 3번). */
export async function saveSm3State(asOf: string, state: Sm3State): Promise<void> {
  const { error } = await supabaseAdmin.from(STATE).upsert({ id: 1, as_of: asOf, computed_at: new Date().toISOString(), state }, { onConflict: "id" });
  if (error) throw new Error(`${STATE} 저장 실패: ${error.message}`);
}

export async function getSm3State(): Promise<Sm3StateRow | null> {
  const { data, error } = await supabaseAdmin.from(STATE).select("as_of, computed_at, state").eq("id", 1).maybeSingle();
  if (error) throw new Error(`${STATE} 조회 실패: ${error.message}`);
  return (data as Sm3StateRow | null) ?? null;
}

export async function getSm3Status(): Promise<{ last_attempt_at: string | null; last_success_at: string | null; last_error: string | null } | null> {
  const { data, error } = await supabaseAdmin.from("schedule_scrape_status").select("last_attempt_at, last_success_at, last_error").eq("source", SM3_STATUS_SOURCE).maybeSingle();
  if (error) throw new Error(`SM3 상태 조회 실패: ${error.message}`);
  return (data as { last_attempt_at: string | null; last_success_at: string | null; last_error: string | null } | null) ?? null;
}
