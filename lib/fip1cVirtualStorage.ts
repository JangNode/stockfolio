import "server-only";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import type { Fip1cTargetRow } from "@/lib/fip1cStorage";
import type { MonthCompare, VirtualDay, VirtualTrade } from "@/lib/fip1cVirtual";
import { FIP1C_VIRTUAL_MODE, FIP1C_VIRTUAL_PHASE, FIP1C_VIRTUAL_START, FIP1C_VIRTUAL_STATUS_SOURCE } from "@/lib/fip1cVirtualConfig";

/**
 * FIP1C 가상 포트폴리오 저장(서버 전용). 표는 2026-12-16에 만들어 둔 fip1c_paper_*를 재사용한다
 * (supabase/migrations/20261216140000_create_fip1c_paper_tables.sql, 20261217100000_fip1c_virtual_portfolio.sql).
 * - fip1c_paper_orders: mode = 'virtual', phase = 'close' 행만 쓴다(매매 1건 = 1행, (mode, trade_date, code, side) 고유).
 * - fip1c_paper_daily: 거래일마다 1행(평가액·현금·보유·그날 매매·비용·069500 종가).
 * - fip1c_paper_monthly: 끝난 달마다 1행(연구 포워드 장부와 비교). 넣은 달은 다시 쓰지 않는다.
 * 삭제는 하지 않는다.
 */

const ORDERS = "fip1c_paper_orders";
const DAILY = "fip1c_paper_daily";
const MONTHLY = "fip1c_paper_monthly";
const CHUNK = 200;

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

export interface StoredDaily {
  trade_date: string;
  total_eval: number;
  cash: number;
  b069500_close: number | null;
}

export async function listStoredDaily(): Promise<StoredDaily[]> {
  const { data, error } = await supabaseAdmin.from(DAILY).select("trade_date, total_eval, cash, b069500_close").order("trade_date");
  if (error) throw new Error(`가상 일별 조회 실패: ${error.message}`);
  return (data ?? []).map((r) => ({ trade_date: r.trade_date as string, total_eval: Number(r.total_eval), cash: Number(r.cash), b069500_close: r.b069500_close === null ? null : Number(r.b069500_close) }));
}

export async function upsertVirtualDays(days: readonly VirtualDay[], bench: ReadonlyMap<string, number | null>): Promise<void> {
  const rows = days.map((d) => ({
    trade_date: d.date, total_eval: d.total, cash: d.cash, d2_cash: d.cash, stock_eval: d.stockEval,
    buy_amt: d.buyAmt, sell_amt: d.sellAmt, cost_amt: d.costAmt,
    holdings: d.holdings.map((h) => ({ code: h.code, name: h.name, qty: h.qty, close: h.close, eval: h.eval })),
    b069500_close: bench.get(d.date) ?? null, recorded_at: new Date().toISOString(),
  }));
  for (let i = 0; i < rows.length; i += CHUNK) {
    const { error } = await supabaseAdmin.from(DAILY).upsert(rows.slice(i, i + CHUNK));
    if (error) throw new Error(`가상 일별 기록 실패: ${error.message}`);
  }
}

export async function listVirtualTradeKeys(): Promise<Set<string>> {
  const { data, error } = await supabaseAdmin.from(ORDERS).select("trade_date, code, side").eq("mode", FIP1C_VIRTUAL_MODE);
  if (error) throw new Error(`가상 매매 조회 실패: ${error.message}`);
  return new Set((data ?? []).map((r) => `${r.trade_date}|${r.code}|${r.side}`));
}

export const tradeKey = (t: Pick<VirtualTrade, "date" | "code" | "side">): string => `${t.date}|${t.code}|${t.side}`;

/** 매매 행 upsert((mode, trade_date, code, side) 고유). 체결가 = 슬리피지 반영가, fill_vs_close_pct = 종가 대비 불리한 정도(%). */
export async function upsertVirtualTrades(trades: readonly VirtualTrade[]): Promise<void> {
  const rows = trades.map((t) => ({
    trade_date: t.date, mode: FIP1C_VIRTUAL_MODE, phase: FIP1C_VIRTUAL_PHASE, side: t.side, code: t.code, name: t.name,
    qty: t.qty, planned_qty: t.plannedQty, ord_dvsn: FIP1C_VIRTUAL_PHASE, limit_price: null, ok: true, odno: null, msg: null,
    ordered_at: `${t.date}T15:30:00+09:00`, signal_date: t.signalDate, filled_qty: t.qty, avg_price: t.price, close_price: t.close,
    fill_vs_close_pct: t.close > 0 ? (Math.abs(t.price - t.close) / t.close) * 100 : null, fee_est: t.fee, tax_est: t.tax, updated_at: new Date().toISOString(),
  }));
  for (let i = 0; i < rows.length; i += CHUNK) {
    const { error } = await supabaseAdmin.from(ORDERS).upsert(rows.slice(i, i + CHUNK), { onConflict: "mode,trade_date,code,side" });
    if (error) throw new Error(`가상 매매 기록 실패: ${error.message}`);
  }
}

export async function listMonthlyDone(): Promise<Set<string>> {
  const { data, error } = await supabaseAdmin.from(MONTHLY).select("month_end");
  if (error) throw new Error(`가상 월별 조회 실패: ${error.message}`);
  return new Set((data ?? []).map((r) => r.month_end as string));
}

export async function insertMonthly(row: MonthCompare): Promise<void> {
  const { error } = await supabaseAdmin.from(MONTHLY).insert({ ...row, recorded_at: new Date().toISOString() });
  if (error) throw new Error(`가상 월별 기록 실패: ${error.message}`);
}

export async function recordVirtualAttempt(errorMessage: string | null): Promise<void> {
  const now = new Date().toISOString();
  const update: Record<string, unknown> = { source: FIP1C_VIRTUAL_STATUS_SOURCE, last_attempt_at: now, last_error: errorMessage ? errorMessage.slice(0, 2000) : null };
  if (!errorMessage) update.last_success_at = now;
  const { error } = await supabaseAdmin.from("schedule_scrape_status").upsert(update);
  if (error) console.error(`가상 포트폴리오 상태 기록 실패: ${error.message}`);
}

// ---------------- 화면(API) ----------------

export interface VirtualView {
  daily: { date: string; total: number; bench: number | null }[];
  latest: { date: string; cash: number; stockEval: number; holdings: { code: string; name: string; qty: number; eval: number }[] } | null;
  lastRebalance: { date: string; sells: number; buys: number; cost: number } | null;
  months: { month_end: string; paper_ret_pct: number; fwd_fip1c_ret_pct: number; fwd_b069500_ret_pct: number; gap_ann_pp: number; alert: boolean }[];
  status: { last_attempt_at: string | null; last_success_at: string | null; last_error: string | null } | null;
}

export async function getVirtualView(): Promise<VirtualView> {
  const [daily, latest, trades, months, status] = await Promise.all([
    supabaseAdmin.from(DAILY).select("trade_date, total_eval, b069500_close").order("trade_date"),
    supabaseAdmin.from(DAILY).select("trade_date, cash, stock_eval, holdings").order("trade_date", { ascending: false }).limit(1).maybeSingle(),
    supabaseAdmin.from(ORDERS).select("trade_date, side, fee_est, tax_est, qty, avg_price, close_price").eq("mode", FIP1C_VIRTUAL_MODE).order("trade_date", { ascending: false }).limit(200),
    supabaseAdmin.from(MONTHLY).select("month_end, paper_ret_pct, fwd_fip1c_ret_pct, fwd_b069500_ret_pct, gap_ann_pp, alert").order("month_end", { ascending: false }).limit(24),
    supabaseAdmin.from("schedule_scrape_status").select("last_attempt_at, last_success_at, last_error").eq("source", FIP1C_VIRTUAL_STATUS_SOURCE).maybeSingle(),
  ]);
  for (const r of [daily, latest, trades, months, status]) if (r.error) throw new Error(`가상 포트폴리오 조회 실패: ${r.error.message}`);
  const t = trades.data ?? [];
  const lastDate = (t[0]?.trade_date as string | undefined) ?? null;
  const lastT = t.filter((x) => x.trade_date === lastDate);
  const l = latest.data as { trade_date: string; cash: number; stock_eval: number; holdings: { code: string; name: string; qty: number; eval: number }[] } | null;
  return {
    daily: (daily.data ?? []).map((r) => ({ date: r.trade_date as string, total: Number(r.total_eval), bench: r.b069500_close === null ? null : Number(r.b069500_close) })),
    latest: l ? { date: l.trade_date, cash: Number(l.cash), stockEval: Number(l.stock_eval), holdings: l.holdings.map((h) => ({ code: h.code, name: h.name, qty: Number(h.qty), eval: Number(h.eval) })) } : null,
    lastRebalance: lastDate
      ? {
          date: lastDate,
          sells: lastT.filter((x) => x.side === "sell").length,
          buys: lastT.filter((x) => x.side === "buy").length,
          cost: lastT.reduce((a, x) => a + Number(x.fee_est ?? 0) + Number(x.tax_est ?? 0) + Math.abs(Number(x.avg_price) - Number(x.close_price)) * Number(x.qty), 0),
        }
      : null,
    months: ((months.data ?? []) as VirtualView["months"]).map((m) => ({ ...m, paper_ret_pct: Number(m.paper_ret_pct), fwd_fip1c_ret_pct: Number(m.fwd_fip1c_ret_pct), fwd_b069500_ret_pct: Number(m.fwd_b069500_ret_pct), gap_ann_pp: Number(m.gap_ann_pp) })),
    status: status.data,
  };
}
