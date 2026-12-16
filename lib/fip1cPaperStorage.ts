import "server-only";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { FIP1C_PAPER_STATUS_SOURCE } from "@/lib/fip1cPaperConfig";
import type { Fip1cTargetRow } from "@/lib/fip1cStorage";

/** FIP1C 모의 매매 기록 표(supabase/migrations/20261216140000_create_fip1c_paper_tables.sql). 삭제 없음. */

export interface PaperOrderRow {
  id?: number;
  trade_date: string;
  mode: "trade" | "test";
  phase: "auction" | "after_hours" | "test" | "external";
  side: "buy" | "sell";
  code: string;
  name: string;
  qty: number;
  planned_qty: number | null;
  ord_dvsn: string;
  limit_price: number | null;
  ok: boolean;
  odno: string | null;
  msg: string | null;
  ordered_at: string;
  signal_date: string | null;
  filled_qty?: number | null;
  avg_price?: number | null;
  close_price?: number | null;
  fill_vs_close_pct?: number | null;
  fee_est?: number | null;
  tax_est?: number | null;
}

export const normOdno = (s: string | null | undefined): string | null => (s ? s.replace(/^0+/, "") || "0" : null);

export async function insertPaperOrder(row: PaperOrderRow): Promise<number> {
  const { data, error } = await supabaseAdmin.from("fip1c_paper_orders").insert({ ...row, odno: normOdno(row.odno) }).select("id").single();
  if (error) throw new Error(`모의 주문 기록 실패: ${error.message}`);
  return data.id as number;
}

export async function updatePaperOrder(id: number, patch: Partial<PaperOrderRow>): Promise<void> {
  const { error } = await supabaseAdmin.from("fip1c_paper_orders").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) throw new Error(`모의 주문 갱신 실패: ${error.message}`);
}

export async function listPaperOrders(from: string, to: string): Promise<PaperOrderRow[]> {
  const { data, error } = await supabaseAdmin.from("fip1c_paper_orders").select("*").gte("trade_date", from).lte("trade_date", to).order("id");
  if (error) throw new Error(`모의 주문 조회 실패: ${error.message}`);
  return (data ?? []) as PaperOrderRow[];
}

/** dateIso 이하에 체결일 주문(mode = trade) 기록이 있는가 — 없으면 아직 모의 매매 시작 전이다. */
export async function hasTradeOrdersBy(dateIso: string): Promise<boolean> {
  const { count, error } = await supabaseAdmin.from("fip1c_paper_orders").select("id", { count: "exact", head: true }).eq("mode", "trade").lte("trade_date", dateIso);
  if (error) throw new Error(`모의 주문 조회 실패: ${error.message}`);
  return (count ?? 0) > 0;
}

export interface PaperDailyRow {
  trade_date: string;
  total_eval: number;
  cash: number;
  d2_cash: number;
  stock_eval: number;
  buy_amt: number;
  sell_amt: number;
  cost_amt: number;
  /** [{code, name, qty, avg_price, close, eval}] */
  holdings: { code: string; name: string; qty: number; avg_price: number; close: number; eval: number }[];
}

export async function upsertPaperDaily(row: PaperDailyRow): Promise<void> {
  const { error } = await supabaseAdmin.from("fip1c_paper_daily").upsert({ ...row, recorded_at: new Date().toISOString() });
  if (error) throw new Error(`모의 일별 기록 실패: ${error.message}`);
}

export async function listPaperDaily(): Promise<PaperDailyRow[]> {
  const { data, error } = await supabaseAdmin.from("fip1c_paper_daily").select("trade_date, total_eval, cash, d2_cash, stock_eval, buy_amt, sell_amt, cost_amt, holdings").order("trade_date");
  if (error) throw new Error(`모의 일별 조회 실패: ${error.message}`);
  return (data ?? []).map((r) => ({ ...r, total_eval: Number(r.total_eval), cash: Number(r.cash), d2_cash: Number(r.d2_cash), stock_eval: Number(r.stock_eval), buy_amt: Number(r.buy_amt), sell_amt: Number(r.sell_amt), cost_amt: Number(r.cost_amt) })) as PaperDailyRow[];
}

export interface PaperMonthlyRow {
  month_end: string;
  start_date: string;
  paper_ret_pct: number;
  fwd_fip1c_ret_pct: number;
  fwd_b069500_ret_pct: number;
  paper_cum_pct: number;
  fwd_fip1c_cum_pct: number;
  fwd_b069500_cum_pct: number;
  gap_ann_pp: number;
  alert: boolean;
  /** {gap_pp, fill_pp, cost_pp, qty_other_pp, avg_cash_pct, unfilled_orders} */
  decomposition: Record<string, number>;
}

export async function listPaperMonthly(): Promise<PaperMonthlyRow[]> {
  const { data, error } = await supabaseAdmin.from("fip1c_paper_monthly").select("*").order("month_end");
  if (error) throw new Error(`모의 월별 조회 실패: ${error.message}`);
  return (data ?? []) as PaperMonthlyRow[];
}

export async function insertPaperMonthly(row: PaperMonthlyRow): Promise<void> {
  const { error } = await supabaseAdmin.from("fip1c_paper_monthly").insert({ ...row, recorded_at: new Date().toISOString() });
  if (error) throw new Error(`모의 월별 기록 실패: ${error.message}`);
}

/** 체결일이 dateIso인 FIP1C 신호 행(없으면 null). */
export async function getSignalByExecDate(dateIso: string): Promise<{ signal_date: string; targets: Fip1cTargetRow[] } | null> {
  const { data, error } = await supabaseAdmin.from("fip1c_signals").select("signal_date, targets").eq("exec_date", dateIso).maybeSingle();
  if (error) throw new Error(`FIP1C 신호 조회 실패: ${error.message}`);
  return data ? { signal_date: data.signal_date as string, targets: data.targets as Fip1cTargetRow[] } : null;
}

/** dateIso가 속한 달의 마지막 개장일(캘린더에 그 달 행이 없으면 null). */
export async function lastOpenDayOfMonth(dateIso: string): Promise<string | null> {
  const from = `${dateIso.slice(0, 7)}-01`, to = `${dateIso.slice(0, 7)}-31`;
  const { data, error } = await supabaseAdmin.from("krx_trading_calendar").select("trade_date").eq("is_open", true).gte("trade_date", from).lte("trade_date", to).order("trade_date", { ascending: false }).limit(1);
  if (error) throw new Error(`KRX 거래일 캘린더 조회 실패: ${error.message}`);
  return (data?.[0]?.trade_date as string | undefined) ?? null;
}

export async function recordPaperAttempt(errorMessage: string | null): Promise<void> {
  const now = new Date().toISOString();
  const update: Record<string, unknown> = { source: FIP1C_PAPER_STATUS_SOURCE, last_attempt_at: now, last_error: errorMessage };
  if (errorMessage === null) update.last_success_at = now;
  const { error } = await supabaseAdmin.from("schedule_scrape_status").upsert(update);
  if (error) console.error(`상태 기록 실패: ${error.message}`);
}
