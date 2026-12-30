import "server-only";
import { readFileSync } from "node:fs";
import { parquetReadObjects } from "hyparquet";
import { fetchKrxDay } from "@/lib/krxDailySource";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { loadAllStockSeriesFromParquet, type StockDailyPriceRow } from "@/lib/stockDailyPricesStorage";
import { loadAppliedAdjustments } from "@/lib/stockPriceAdjustmentsStorage";
import { applyAdjustmentsInPlace } from "@/lib/priceAdjustment";
import { computeEffectiveBuyPrice, computeEffectiveSellPrice } from "@/lib/transactionCost";
import { SLIPPAGE_PCT_PER_SIDE } from "@/lib/transactionCostConfig";
import { isKssExcluded } from "@/lib/kodexSectorSatellite";
import { REGIME_BACKFILL_MEMBERSHIP_BUCKET, REGIME_BACKFILL_MEMBERSHIP_PATH } from "@/lib/marketRegimeConfig";
import { closeOnOrBefore, type Fip1cData, type Fip1cSeries } from "@/lib/fip1cEngine";
import {
  FIP1C_CALENDAR_FROM,
  FIP1C_CALENDAR_SEARCH_DAYS,
  FIP1C_DATA_START_YEAR,
  FIP1C_DB_GUARD_BYTES,
  FIP1C_KRX_KOSPI_MIN_ROWS,
  FIP1C_PRICE_OVERRIDES,
} from "@/lib/fip1cConfig";

/**
 * FIP1C 운영 스크리닝의 DB·Storage·KRX 입출력(서버 전용). 계산은 lib/fip1cEngine.ts.
 * 외부 호출은 일별 시세(lib/krxDailySource.ts, 월말 KOSPI 목록)만 — KIS는 호출하지 않는다.
 */

const PAGE_SIZE = 1000;
const CHUNK = 200;
const SIGNALS = "fip1c_signals";
const MEMBERSHIP = "fip1c_kospi_month_end";
const STATUS_SOURCE = "FIP1C";

function addDays(dateIso: string, days: number): string {
  const d = new Date(`${dateIso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

async function selectAll<T>(label: string, build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await build(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(`${label} 조회 실패: ${error.message}`);
    out.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE) return out;
  }
}

/** 연구 applyReturnOverride와 같다: 그날 수정 수익률이 ret이 되도록 그날 이전 행의 수정 시가·고가·저가·종가에 같은 계수를 곱한다. */
function applyReturnOverride(rows: StockDailyPriceRow[], date: string, ret: number): void {
  const i = rows.findIndex((r) => r.tradeDate === date);
  if (i < 1) throw new Error(`가격 보정 대상 행 없음: ${rows[0]?.stockCode} ${date}`);
  if (!(rows[i].closePrice > 0 && rows[i - 1].closePrice > 0)) throw new Error(`가격 보정 대상 종가가 올바르지 않다: ${rows[i].stockCode} ${date}`);
  const f = rows[i].closePrice / (1 + ret) / rows[i - 1].closePrice;
  for (let k = 0; k < i; k++) { rows[k].openPrice *= f; rows[k].highPrice *= f; rows[k].lowPrice *= f; rows[k].closePrice *= f; }
}

export interface Fip1cLoaded {
  data: Fip1cData;
  nameOf: Map<string, string>;
  /** 종목·날짜별 원 종가(화면 수량 계산용). 그날 행이 없으면 직전 원 종가와 그 날짜(closeOnOrBefore). */
  rawCloseAsOf: (code: string, date: string) => { close: number; date: string } | null;
  dataEnd: string;
}

/**
 * 가격(연도별 Parquet 2010~올해, 전 종목 원자료) + 분할·병합 조정(stock_price_adjustment_events applied) + 가격 보정 17건,
 * 제외 규칙(우선주·ETF·스팩·리츠·명시 코드), 월말 KOSPI 목록을 읽어 엔진 입력을 만든다. 연구 loadHarness·loadK200P와 같은 순서·규칙이다.
 * 과거 신호일 계산은 엔진이 그날 뒤 행을 없는 것으로 보고 처리한다(여기서는 자르지 않음).
 */
export async function loadFip1cData(kospiSnapshots: Fip1cData["kospiSnapshots"], fromYear: number = FIP1C_DATA_START_YEAR): Promise<Fip1cLoaded> {
  const adjustments = await loadAppliedAdjustments();
  const overrides = new Map<string, { date: string; ret: number }[]>();
  for (const o of FIP1C_PRICE_OVERRIDES) overrides.set(o.code, [...(overrides.get(o.code) ?? []), o]);
  const series = await loadAllStockSeriesFromParquet(fromYear, new Date().getUTCFullYear());
  const stocks: Fip1cSeries[] = [];
  const calSet = new Set<string>();
  const rawByCode = new Map<string, { dates: string[]; raw: Float64Array }>();
  for (const [code, rows] of series) {
    series.delete(code);
    if (!rows.length) continue;
    const adj = rows.map((r) => ({ ...r }));
    const al = adjustments.get(code);
    if (al) applyAdjustmentsInPlace(adj, al);
    // fromYear가 기본(2010)보다 늦으면 읽은 구간 앞의 보정(그 행이 없음)은 건너뛴다(기본값에서는 건너뛰는 보정 없음).
    for (const o of overrides.get(code) ?? []) if (o.date >= `${fromYear}-01-01`) applyReturnOverride(adj, o.date, o.ret);
    for (const r of rows) if (r.tradeDate >= FIP1C_CALENDAR_FROM) calSet.add(r.tradeDate);
    if (!rows.some((r) => r.tradeDate >= FIP1C_CALENDAR_FROM)) continue;
    const s: Fip1cSeries = {
      code,
      dates: rows.map((r) => r.tradeDate),
      close: Float64Array.from(adj.map((r) => r.closePrice)),
      raw: Float64Array.from(rows.map((r) => r.closePrice)),
      mcapEok: Float64Array.from(rows.map((r) => r.marketCapEok)),
      vol: Float64Array.from(rows.map((r) => r.volume)),
    };
    stocks.push(s);
    rawByCode.set(code, { dates: s.dates, raw: s.raw });
  }
  const cal = [...calSet].sort();
  const dataEnd = cal[cal.length - 1];
  const codes = stocks.map((s) => s.code).sort();

  // 제외 규칙(연구 4c1557a): 우선주(코드 끝 0 아님)·ETF 겹침·스팩·리츠(이름·업종)·명시 코드
  const nameOf = new Map<string, string>(), indOf = new Map<string, string>(), etfSet = new Set<string>();
  for (let i = 0; i < codes.length; i += CHUNK) {
    const chunk = codes.slice(i, i + CHUNK);
    for (const r of await selectAll<{ isu_cd: string }>("etf_krx_daily", (f, t) => supabaseAdmin.from("etf_krx_daily").select("isu_cd").in("isu_cd", chunk).order("isu_cd").order("bas_dd").range(f, t))) etfSet.add(r.isu_cd);
    for (const r of await selectAll<{ code: string }>("etf_daily_prices", (f, t) => supabaseAdmin.from("etf_daily_prices").select("code").in("code", chunk).order("code").order("trade_date").range(f, t))) etfSet.add(r.code);
    for (const r of await selectAll<{ corp_code: string; corp_name: string; stock_code: string }>("dart_corp_codes", (f, t) => supabaseAdmin.from("dart_corp_codes").select("corp_code, corp_name, stock_code").in("stock_code", chunk).order("corp_code").range(f, t))) nameOf.set(r.stock_code, r.corp_name);
    for (const r of await selectAll<{ stock_code: string; induty_code: string | null }>("stock_industry_classification", (f, t) => supabaseAdmin.from("stock_industry_classification").select("stock_code, induty_code").in("stock_code", chunk).order("stock_code").range(f, t))) if (r.induty_code) indOf.set(r.stock_code, r.induty_code);
  }
  const excluded = new Set<string>();
  for (const c of codes) if (etfSet.has(c) || isKssExcluded(c, nameOf.get(c), indOf.get(c))) excluded.add(c);

  const data: Fip1cData = {
    cal,
    stocks,
    excluded,
    kospiSnapshots,
    buyMult: computeEffectiveBuyPrice(1),
    sellRate: (d) => 1 - computeEffectiveSellPrice(1, d, "KR"),
    baseSlip: SLIPPAGE_PCT_PER_SIDE,
  };
  const rawCloseAsOf = (code: string, date: string): { close: number; date: string } | null => {
    const x = rawByCode.get(code);
    return x ? closeOnOrBefore(x.dates, x.raw, date) : null;
  };
  return { data, nameOf, rawCloseAsOf, dataEnd };
}

// ---------------- 월말 KOSPI 목록 ----------------

export interface KospiMonthEnd {
  date: string;
  codes: string[];
}

/** 연구 수집 파일 뒤 월말에 KRX에서 받아 둔 KOSPI 목록(fip1c_kospi_month_end). */
export async function listKospiMonthEnds(): Promise<KospiMonthEnd[]> {
  const rows = await selectAll<{ trade_date: string; codes: string[] }>(MEMBERSHIP, (f, t) => supabaseAdmin.from(MEMBERSHIP).select("trade_date, codes").order("trade_date").range(f, t));
  const forced = forcedKospiList(); // 점검용: 저장된 같은 날 목록 대신 비교하는 자료의 목록을 쓴다
  return rows.filter((r) => r.trade_date !== forced?.date).map((r) => ({ date: r.trade_date, codes: r.codes }));
}

/**
 * 연구 수집 파일(KRX 월말 시장 구분 2010-01~2026-10-23, 시장 국면 백필이 이미 읽는 운영 의존 파일)의 KOSPI 목록. 읽기 전용.
 * DB에 옮겨 담지 않고 매번 읽는다(약 200개 월말 × 900여 종목을 DB에 중복 저장하지 않기 위해 — RULES.md 3번).
 */
export async function readKospiSnapshotFile(): Promise<KospiMonthEnd[]> {
  const dl = await supabaseAdmin.storage.from(REGIME_BACKFILL_MEMBERSHIP_BUCKET).download(REGIME_BACKFILL_MEMBERSHIP_PATH);
  if (dl.error || !dl.data) throw new Error(`${REGIME_BACKFILL_MEMBERSHIP_PATH} 읽기 실패: ${dl.error?.message ?? "파일 없음"}`);
  const rows = (await parquetReadObjects({ file: await dl.data.arrayBuffer() })) as { trade_date: string; stock_code: string; market: string }[];
  const by = new Map<string, Set<string>>();
  for (const r of rows) {
    if (r.market !== "KOSPI") continue;
    let s = by.get(r.trade_date);
    if (!s) { s = new Set(); by.set(r.trade_date, s); }
    s.add(r.stock_code);
  }
  return [...by.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([date, s]) => ({ date, codes: [...s].sort() }));
}

/** 연구 수집기와 같은 코드 정규화(ISU_SRT_CD 우선, 12자리 표준코드면 가운데 6자리). */
function shortCode(r: { ISU_CD?: string; ISU_SRT_CD?: string }): string | null {
  if (r.ISU_SRT_CD && r.ISU_SRT_CD.length === 6) return r.ISU_SRT_CD;
  if (!r.ISU_CD) return null;
  if (r.ISU_CD.length === 6) return r.ISU_CD;
  if (r.ISU_CD.length === 12 && r.ISU_CD.startsWith("KR")) return r.ISU_CD.slice(3, 9);
  return null;
}

/** KRX stk_bydd_trd(dateIso) 1회로 그날 KOSPI 상장 종목 코드(거래 여부 무관, 연구 수집기와 같은 기준). 응답이 너무 적으면 던진다. */
function forcedKospiList(): KospiMonthEnd | null {
  const f = process.env.CHECK_KOSPI_LIST;
  return f ? (JSON.parse(readFileSync(f, "utf8")) as KospiMonthEnd) : null;
}

export async function fetchKrxKospiCodes(dateIso: string): Promise<string[]> {
  const forced = forcedKospiList(); // 점검용: 비교하는 자료의 코스피 목록을 쓴다
  if (forced?.date === dateIso) return forced.codes;
  const codes = new Set<string>();
  for (const r of await fetchKrxDay("stk_bydd_trd", dateIso)) { const c = shortCode(r); if (c) codes.add(c); }
  if (codes.size < FIP1C_KRX_KOSPI_MIN_ROWS) throw new Error(`KRX stk_bydd_trd(${dateIso}) KOSPI ${codes.size}종목 < ${FIP1C_KRX_KOSPI_MIN_ROWS} — 미반영 또는 이상 응답`);
  return [...codes].sort();
}

export async function insertKospiMonthEnds(rows: KospiMonthEnd[]): Promise<void> {
  if (rows.length === 0) return;
  // 이미 있는 날짜는 건드리지 않는다(덮어쓰기·삭제 없음).
  const { error } = await supabaseAdmin.from(MEMBERSHIP).upsert(rows.map((r) => ({ trade_date: r.date, codes: r.codes })), { onConflict: "trade_date", ignoreDuplicates: true });
  if (error) throw new Error(`${MEMBERSHIP} 저장 실패: ${error.message}`);
}

// ---------------- 거래일 캘린더 ----------------

/** dateIso 다음 개장일(krx_trading_calendar). 없으면 null. */
export async function getNextOpenDay(dateIso: string): Promise<string | null> {
  const { data, error } = await supabaseAdmin.from("krx_trading_calendar").select("trade_date").eq("is_open", true).gt("trade_date", dateIso).lte("trade_date", addDays(dateIso, FIP1C_CALENDAR_SEARCH_DAYS)).order("trade_date").limit(1);
  if (error) throw new Error(`KRX 거래일 캘린더 조회 실패: ${error.message}`);
  return (data?.[0]?.trade_date as string | undefined) ?? null;
}

/** dateIso 직전 개장일(krx_trading_calendar). 없으면 null. */
export async function getPrevOpenDay(dateIso: string): Promise<string | null> {
  const { data, error } = await supabaseAdmin.from("krx_trading_calendar").select("trade_date").eq("is_open", true).lt("trade_date", dateIso).gte("trade_date", addDays(dateIso, -FIP1C_CALENDAR_SEARCH_DAYS)).order("trade_date", { ascending: false }).limit(1);
  if (error) throw new Error(`KRX 거래일 캘린더 조회 실패: ${error.message}`);
  return (data?.[0]?.trade_date as string | undefined) ?? null;
}

/** dateIso가 개장일인가(캘린더에 없으면 null). */
export async function isOpenDay(dateIso: string): Promise<boolean | null> {
  const { data, error } = await supabaseAdmin.from("krx_trading_calendar").select("is_open").eq("trade_date", dateIso).maybeSingle();
  if (error) throw new Error(`KRX 거래일 캘린더 조회 실패: ${error.message}`);
  return data ? Boolean(data.is_open) : null;
}

/** signalDate가 속한 달의 다음 달 마지막 개장일(다음 신호일). 캘린더가 그 달을 덮지 않으면 null. */
export async function getNextSignalDate(signalDate: string): Promise<string | null> {
  const y = Number(signalDate.slice(0, 4)), m = Number(signalDate.slice(5, 7));
  const ny = m === 12 ? y + 1 : y, nm = m === 12 ? 1 : m + 1;
  const first = `${ny}-${String(nm).padStart(2, "0")}-01`;
  const last = new Date(Date.UTC(ny, nm, 0)).toISOString().slice(0, 10);
  const { data, error } = await supabaseAdmin.from("krx_trading_calendar").select("trade_date, is_open").gte("trade_date", first).lte("trade_date", last).order("trade_date");
  if (error) throw new Error(`KRX 거래일 캘린더 조회 실패: ${error.message}`);
  const rows = (data ?? []) as { trade_date: string; is_open: boolean }[];
  if (!rows.length || rows[rows.length - 1].trade_date < addDays(last, -3)) return null;
  const open = rows.filter((r) => r.is_open);
  return open.length ? open[open.length - 1].trade_date : null;
}

// ---------------- 신호 행 ----------------

export interface Fip1cTargetRow {
  sleeve: "core" | "fip1";
  code: string;
  name: string;
  /** 계좌 대비 목표 비중(0~1). */
  weight: number;
  /** 하위 계좌 안 비중(0~1). */
  weight_in_sleeve: number;
  /** 신호일 원 종가(원). 화면 매수 수량 계산 기준. 신호일 행이 없으면(거래정지 등) 직전 원 종가. */
  close: number | null;
  /** 신호일 종가가 없어 직전 종가를 썼을 때만: 그 종가의 날짜. 화면에 "종가 없음(직전 종가 사용)"으로 표시한다. */
  close_date?: string;
  /** FIP1: 신호 순위·신호값, 기존 보유에서 유지됐는지. */
  rank?: number;
  score?: number;
  kept?: boolean;
  /** 직전 신호 목표에 없던 종목. */
  is_new: boolean;
}

export interface Fip1cSignalRow {
  signal_date: string;
  exec_date: string | null;
  next_signal_date: string | null;
  data_end: string;
  first_signal_date: string;
  prev_signal_date: string | null;
  k200_count: number;
  valid_count: number;
  targets: Fip1cTargetRow[];
  /** 직전 신호 대비 편입·편출(종목·하위 계좌). */
  added: { sleeve: "core" | "fip1"; code: string; name: string }[];
  removed: { sleeve: "core" | "fip1"; code: string; name: string }[];
  /** 코어 판단 상태: 보유 비중(신호일 종가), 교체 예정, 연속 상위 2위 밖 일수. */
  core_state: { holdings: { code: string; name: string; weight_in_core: number }[]; pending: { sells: string[]; buys: string[] } | null; out_days: Record<string, number> };
  /** 신호 순위 상위 60(유지 순위). */
  candidates: { rank: number; code: string; name: string; score: number; k200_rank: number; selected: boolean }[];
  computed_at?: string;
}

export async function getFip1cSignal(signalDate: string): Promise<Fip1cSignalRow | null> {
  const { data, error } = await supabaseAdmin.from(SIGNALS).select("*").eq("signal_date", signalDate).maybeSingle();
  if (error) throw new Error(`${SIGNALS} 조회 실패: ${error.message}`);
  return (data as Fip1cSignalRow | null) ?? null;
}

/** 새 신호일 행만 넣는다(같은 신호일 행이 이미 있으면 건드리지 않음 — 덮어쓰기·삭제 없음). 넣었으면 true. */
export async function insertFip1cSignal(row: Fip1cSignalRow): Promise<boolean> {
  const { data, error } = await supabaseAdmin.from(SIGNALS).upsert({ ...row, computed_at: new Date().toISOString() }, { onConflict: "signal_date", ignoreDuplicates: true }).select("signal_date");
  if (error) throw new Error(`${SIGNALS} 저장 실패: ${error.message}`);
  return (data ?? []).length > 0;
}

export async function listFip1cSignals(limit: number): Promise<Fip1cSignalRow[]> {
  const { data, error } = await supabaseAdmin.from(SIGNALS).select("*").order("signal_date", { ascending: false }).limit(limit);
  if (error) throw new Error(`${SIGNALS} 조회 실패: ${error.message}`);
  return (data ?? []) as Fip1cSignalRow[];
}

// ---------------- 상태·가드 ----------------

/** schedule_scrape_status의 'FIP1C' 행(마지막 시도·성공 시각, 오류). 성공이면 목표 종목 수를 남긴다. */
export async function recordFip1cAttempt(errorMessage: string | null, targetCount: number | null): Promise<void> {
  const now = new Date().toISOString();
  const update: Record<string, unknown> = { source: STATUS_SOURCE, last_attempt_at: now };
  if (errorMessage) update.last_error = errorMessage.slice(0, 2000);
  else { update.last_error = null; update.last_success_at = now; update.last_meeting_count = targetCount; }
  const { error } = await supabaseAdmin.from("schedule_scrape_status").upsert(update);
  if (error) throw new Error(`FIP1C 상태 기록 실패: ${error.message}`);
}

export async function getFip1cStatus(): Promise<{ last_attempt_at: string | null; last_success_at: string | null; last_error: string | null } | null> {
  const { data, error } = await supabaseAdmin.from("schedule_scrape_status").select("last_attempt_at, last_success_at, last_error").eq("source", STATUS_SOURCE).maybeSingle();
  if (error) throw new Error(`FIP1C 상태 조회 실패: ${error.message}`);
  return data;
}

/** DB 전체 크기(바이트, research_storage_report RPC — 읽기 전용). */
export async function getDbBytes(): Promise<number> {
  const { data, error } = await supabaseAdmin.rpc("research_storage_report");
  if (error) throw new Error(`DB 크기 조회 실패: ${error.message}`);
  const bytes = Number((data as { db_bytes?: number | string } | null)?.db_bytes);
  if (!Number.isFinite(bytes)) throw new Error("DB 크기 조회 결과에 db_bytes가 없다");
  return bytes;
}

export function assertDbGuard(bytes: number): void {
  if (bytes > FIP1C_DB_GUARD_BYTES) throw new Error(`DB 크기 ${(bytes / 1024 ** 3).toFixed(3)} GB가 가드 ${(FIP1C_DB_GUARD_BYTES / 1024 ** 3).toFixed(1)} GB를 넘어 저장하지 않는다`);
}
