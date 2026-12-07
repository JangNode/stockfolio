// 자동 연구 회차 4 재무 지표 계산(순수 함수, I/O 없음). 정의: docs/research/queue-20261206.md §1 재무 공통 규칙.
// 입력은 연구 R fin.parquet(2015~)과 2011~2015 백필(fin_pre2016 + fin_pre2016_ar2)을 같은 모양으로 합친 보고서 한 건 단위 요약(Rp4).
// 규칙: 신호일 d 종가 신호 → 접수일 < d인 보고서만(접수일 다음 거래일부터), 최신 보고서는 접수 후 maxAge일 이내, 연결(CFS) 우선·없거나 값이 모자라면 별도(OFS), 값이 모자라면 계산 불가(대체 금지).
import { AX4_Q_COUNT, AX4_Q_MIN } from "./autoRound4Config";
import { RST1_REPORTS } from "./autoRound8Config";
import { RLG_REPORTS, RLG_DEADLINE_ANNUAL_DAYS, RLG_DEADLINE_QUARTER_DAYS, RLG_MAX_LAG_DAYS } from "./autoRound7Config";

export interface Rp4 {
  fs: string; y: number;
  /** 보고서 순서: 1분기 1 · 반기 2 · 3분기 3 · 사업 4. */
  ord: number;
  rcept: string;
  /** 당기 순이익·영업이익의 당기 누적(1분기·사업은 당기 값)과 전년 같은 기간 누적. 자본총계는 그 보고서 기말. */
  ni: number | null; niPrev: number | null; oi: number | null; oiPrev: number | null; eq: number | null;
  /** 회차 5 추가: 매출 당기 누적·전년 같은 기간 누적, 총자산(기말). */
  rev: number | null; revPrev: number | null; assets: number | null;
  /** 회차 8 추가: R fin.parquet 행의 정정 표지(orig·corr·unk). 2011~2015 백필 행은 정보가 없어 undefined. */
  st?: string;
}
const MS_DAY = 86_400_000;
const FS_ORDER = ["CFS", "OFS"] as const;

/** d 이전 접수 보고서 중 같은 (사업연도, 순서, fs)의 가장 늦은 접수본(정정본 반영). 나이 제한 없음. */
function knownAt(list: readonly Rp4[], d: string): Rp4[] {
  const best = new Map<string, Rp4>();
  for (const x of list) {
    if (!(x.rcept < d)) continue;
    const k = `${x.y}|${x.ord}|${x.fs}`, b = best.get(k);
    if (!b || x.rcept > b.rcept) best.set(k, x);
  }
  return [...best.values()];
}
/** fs 우선순위(연결 → 별도)로 최신 보고서(접수 후 maxAge일 이내, 사업연도·순서가 가장 늦은 것)를 골라 f가 값을 내면 그 값. */
function overFs(list: readonly Rp4[], d: string, maxAge: number, f: (latest: Rp4, known: readonly Rp4[]) => number | null, annualOnly = false): number | null {
  const k = knownAt(list, d);
  for (const fs of FS_ORDER) {
    const same = k.filter((x) => x.fs === fs);
    const l = same.filter((x) => (!annualOnly || x.ord === 4) && (Date.parse(d) - Date.parse(x.rcept)) / MS_DAY <= maxAge).sort((a, b) => b.y - a.y || b.ord - a.ord)[0];
    if (!l) continue;
    const v = f(l, same);
    if (v !== null && Number.isFinite(v)) return v;
  }
  return null;
}
const priorAnnual = (same: readonly Rp4[], l: Rp4): Rp4 | undefined => same.filter((x) => x.ord === 4 && x.y === l.y - 1 && x.rcept < l.rcept).sort((a, b) => (a.rcept < b.rcept ? 1 : -1))[0];
type Item = "ni" | "oi" | "rev";
const cumOf = (r: Rp4, it: Item): number | null => (it === "ni" ? r.ni : it === "oi" ? r.oi : r.rev);
const prevOf = (r: Rp4, it: Item): number | null => (it === "ni" ? r.niPrev : it === "oi" ? r.oiPrev : r.revPrev);
function ttm(same: readonly Rp4[], l: Rp4, item: Item): number | null {
  const cur = cumOf(l, item), prev = prevOf(l, item);
  if (cur === null) return null;
  if (l.ord === 4) return cur;
  if (prev === null) return null;
  const fy = priorAnnual(same, l), fv = fy ? cumOf(fy, item) : null;
  return fv === null ? null : fv + cur - prev;
}
/** IQ1: TTM 당기순이익 ÷ TTM 영업이익(TTM 영업이익 > 0). */
export const iq1At = (list: readonly Rp4[], d: string, maxAge: number): number | null => overFs(list, d, maxAge, (l, same) => { const n = ttm(same, l, "ni"), o = ttm(same, l, "oi"); return n !== null && o !== null && o > 0 ? n / o : null; });
/** DEQ1: 최신 사업보고서 자본총계 ÷ 전년 사업보고서 자본총계 − 1(전년 > 0). */
export const deq1At = (list: readonly Rp4[], d: string, maxAge: number): number | null => overFs(list, d, maxAge, (l, same) => { const p = priorAnnual(same, l); return l.eq !== null && p && p.eq !== null && p.eq > 0 ? l.eq / p.eq - 1 : null; }, true);
/** 분기 값 = 그 분기 누적 − 같은 사업연도 직전 분기 누적(1분기는 누적 그대로). 두 보고서가 모두 알려져 있고 값이 있어야 한다. */
function quarterly(same: readonly Rp4[], y: number, q: number, item: Item): { v: number; eq: number | null } | null {
  const r = same.find((x) => x.y === y && x.ord === q);
  if (!r) return null;
  const cur = cumOf(r, item);
  if (cur === null) return null;
  if (q === 1) return { v: cur, eq: r.eq };
  const p = same.find((x) => x.y === y && x.ord === q - 1), pv = p ? cumOf(p, item) : null;
  return pv === null ? null : { v: cur - pv, eq: r.eq };
}
/** 최신 보고서 분기부터 거슬러 올라가는 AX4_Q_COUNT개 분기의 (분기 값, 기말 자본) 목록(계산 불가 분기는 null). */
function qSeries(same: readonly Rp4[], l: Rp4, item: Item): ({ v: number; eq: number | null } | null)[] {
  const out: ({ v: number; eq: number | null } | null)[] = [];
  let y = l.y, q = l.ord;
  for (let j = 0; j < AX4_Q_COUNT; j++) { out.push(quarterly(same, y, q, item)); q--; if (q === 0) { q = 4; y--; } }
  return out;
}
/** RSB1: 최근 8개 분기 중 분기 ROE(분기 순이익 ÷ 그 보고서 기말 자본총계, 자본 > 0)가 계산되는 분기가 AX4_Q_MIN개 이상일 때 그 분기 ROE의 모표준편차. */
export const rsb1At = (list: readonly Rp4[], d: string, maxAge: number): number | null => overFs(list, d, maxAge, (l, same) => {
  const v: number[] = [];
  for (const x of qSeries(same, l, "ni")) if (x && x.eq !== null && x.eq > 0) v.push(x.v / x.eq);
  if (v.length < AX4_Q_MIN) return null;
  const m = v.reduce((a, b) => a + b, 0) / v.length;
  return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length);
});
/** OCS1: 최근 8개 분기 중 분기 영업이익이 계산되는 분기가 AX4_Q_MIN개 이상일 때 그중 영업이익 > 0인 분기의 비율. */
export const ocs1At = (list: readonly Rp4[], d: string, maxAge: number): number | null => overFs(list, d, maxAge, (l, same) => {
  const v = qSeries(same, l, "oi").filter((x): x is { v: number; eq: number | null } => x !== null);
  return v.length < AX4_Q_MIN ? null : v.filter((x) => x.v > 0).length / v.length;
});

const isoD = (d: unknown): string => { const x = String(d ?? ""); return /^\d{8}$/.test(x) ? `${x.slice(0, 4)}-${x.slice(4, 6)}-${x.slice(6)}` : x.slice(0, 10); };
const nn = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
/** R fin.parquet 행 + 2011~2015 백필(fin_pre2016) 행 + 재무 보강(fin_pre2016_ar2) 행 → 종목별 보고서 목록.
 * 백필 행은 R에 같은 (종목, 사업연도, 보고서 순서)가 있으면 R을 우선하고, 12월 결산이 아닌 회사(사업보고서 기말이 12월이 아닌 행이 있는 종목)는 제외하며(분기 순서를 기말 월로 정하므로),
 * 순이익·영업이익은 누적 개월 수가 기말 월 ±1일 때만 쓴다. 자본은 백필의 자본총계, fs는 백필 기준이 별도(sep)면 OFS 아니면 CFS. */
export function buildRp4(r: readonly Record<string, unknown>[], pre: readonly Record<string, unknown>[], ar: readonly Record<string, unknown>[]): { byCode: Map<string, Rp4[]>; nonDec: Set<string> } {
  const byCode = new Map<string, Rp4[]>(), ordOf: Record<string, number> = { "11013": 1, "11012": 2, "11014": 3, "11011": 4 }, have = new Set<string>();
  const push = (code: string, x: Rp4): void => { const a = byCode.get(code); if (a) a.push(x); else byCode.set(code, [x]); };
  for (const x of r) {
    const rc = String(x.reprt_code), add = rc === "11012" || rc === "11014", code = String(x.stock_code);
    have.add(`${code}|${Number(x.bsns_year)}|${ordOf[rc] ?? 0}`);
    push(code, { fs: String(x.fs_div), y: Number(x.bsns_year), ord: ordOf[rc] ?? 0, rcept: isoD(x.rcept_dt), ni: nn(add ? x.ni_a : x.ni_c), niPrev: nn(add ? x.ni_pa : x.ni_p), oi: nn(add ? x.oi_a : x.oi_c), oiPrev: nn(add ? x.oi_pa : x.oi_p), eq: nn(x.eq_c), rev: nn(add ? x.rev_a : x.rev_c), revPrev: nn(add ? x.rev_pa : x.rev_p), assets: nn(x.assets_c), st: String(x.status) });
  }
  const arBy = new Map<string, Record<string, unknown>>();
  for (const x of ar) arBy.set(String(x.rcept_no), x);
  const nonDec = new Set<string>();
  for (const x of pre) if (String(x.kind) === "annual" && Number(String(x.period_end).slice(5, 7)) !== 12) nonDec.add(String(x.stock_code));
  const ordByMonth: Record<number, number> = { 3: 1, 6: 2, 9: 3, 12: 4 };
  for (const x of pre) {
    const code = String(x.stock_code), m = Number(String(x.period_end).slice(5, 7)), ord = ordByMonth[m];
    if (!ord || nonDec.has(code) || have.has(`${code}|${Number(x.bsns_year)}|${ord}`)) continue;
    const a = arBy.get(String(x.rcept_no)), nm = nn(x.ni_months), om = a ? nn(a.oi_months) : null;
    const okN = nm !== null && Math.abs(nm - m) <= 1, okO = om !== null && Math.abs(om - m) <= 1, rm = a ? nn(a.rev_months) : null, okR = rm !== null && Math.abs(rm - m) <= 1;
    push(code, { fs: String(x.eq_total_basis) === "sep" ? "OFS" : "CFS", y: Number(x.bsns_year), ord, rcept: isoD(x.rcept_dt), ni: okN ? nn(x.ni_ytd) : null, niPrev: okN ? nn(x.ni_prev_ytd) : null, oi: okO && a ? nn(a.oi_ytd) : null, oiPrev: okO && a ? nn(a.oi_prev_ytd) : null, eq: nn(x.eq_total), rev: okR && a ? nn(a.rev_ytd) : null, revPrev: okR && a ? nn(a.rev_prev_ytd) : null, assets: a ? nn(a.assets_total) : null });
  }
  return { byCode, nonDec };
}

/** OPS1: 최근 8개 분기 분기 영업이익률(분기 영업이익 ÷ 분기 매출, 분기 매출 > 0)이 계산되는 분기가 AX4_Q_MIN개 이상일 때 그 모표준편차(낮을수록 안정). */
export const ops1At = (list: readonly Rp4[], d: string, maxAge: number): number | null => overFs(list, d, maxAge, (l, same) => {
  const o = qSeries(same, l, "oi"), r = qSeries(same, l, "rev"), v: number[] = [];
  for (let j = 0; j < AX4_Q_COUNT; j++) { const a = o[j], b = r[j]; if (a && b && b.v > 0) v.push(a.v / b.v); }
  if (v.length < AX4_Q_MIN) return null;
  const m = v.reduce((x, y) => x + y, 0) / v.length;
  return Math.sqrt(v.reduce((x, y) => x + (y - m) ** 2, 0) / v.length);
});
/** DOI1: 최신 보고서 누적 영업이익 ÷ 전년 같은 기간 누적 영업이익 − 1(전년 > 0). */
export const doi1At = (list: readonly Rp4[], d: string, maxAge: number): number | null => overFs(list, d, maxAge, (l) => (l.oi !== null && l.oiPrev !== null && l.oiPrev > 0 ? l.oi / l.oiPrev - 1 : null));
/** NIG1: 최신 보고서 누적 당기순이익 ÷ 전년 같은 기간 누적 당기순이익 − 1(전년 > 0). */
export const nig1At = (list: readonly Rp4[], d: string, maxAge: number): number | null => overFs(list, d, maxAge, (l) => (l.ni !== null && l.niPrev !== null && l.niPrev > 0 ? l.ni / l.niPrev - 1 : null));
/** OAR1: TTM 영업이익 ÷ 최신 보고서 총자산(총자산 > 0). */
export const oar1At = (list: readonly Rp4[], d: string, maxAge: number): number | null => overFs(list, d, maxAge, (l, same) => { const o = ttm(same, l, "oi"); return o !== null && l.assets !== null && l.assets > 0 ? o / l.assets : null; });
/** OQM1: (최신 분기 영업이익 − 직전 분기 영업이익) ÷ 최신 보고서 총자산(총자산 > 0). 분기 값은 누적 차분. */
export const oqm1At = (list: readonly Rp4[], d: string, maxAge: number): number | null => overFs(list, d, maxAge, (l, same) => { const o = qSeries(same, l, "oi"); return o[0] && o[1] && l.assets !== null && l.assets > 0 ? (o[0].v - o[1].v) / l.assets : null; });

/** 회차 6: 보고서 r의 TTM 영업이익률(TTM 영업이익 ÷ TTM 매출, TTM 매출 > 0). */
function opmOf(same: readonly Rp4[], r: Rp4): number | null { const o = ttm(same, r, "oi"), v = ttm(same, r, "rev"); return o !== null && v !== null && v > 0 ? o / v : null; }
const sameOrdPrevYear = (same: readonly Rp4[], l: Rp4): Rp4 | undefined => same.find((x) => x.y === l.y - 1 && x.ord === l.ord);
/** OMG1: 최신 보고서의 TTM 영업이익률 − 전년 같은 보고서(사업연도 −1, 같은 순서)의 TTM 영업이익률. */
export const omg1At = (list: readonly Rp4[], d: string, maxAge: number): number | null => overFs(list, d, maxAge, (l, same) => { const p = sameOrdPrevYear(same, l); if (!p) return null; const a = opmOf(same, l), b = opmOf(same, p); return a !== null && b !== null ? a - b : null; });
const yoyRev = (r: Rp4): number | null => (r.rev !== null && r.revPrev !== null && r.revPrev > 0 ? r.rev / r.revPrev - 1 : null);
/** RVS1: 최신 보고서의 누적 매출 YoY 성장률 − 직전 보고서(바로 앞 분기 순서)의 누적 매출 YoY 성장률. */
export const rvs1At = (list: readonly Rp4[], d: string, maxAge: number): number | null => overFs(list, d, maxAge, (l, same) => { const p = same.find((x) => (l.ord === 1 ? x.y === l.y - 1 && x.ord === 4 : x.y === l.y && x.ord === l.ord - 1)); if (!p) return null; const a = yoyRev(l), b = yoyRev(p); return a !== null && b !== null ? a - b : null; });
function atOf(same: readonly Rp4[], r: Rp4): number | null { const v = ttm(same, r, "rev"); return v !== null && v > 0 && r.assets !== null && r.assets > 0 ? v / r.assets : null; }
/** ATC1: 최신 보고서의 TTM 매출 ÷ 총자산 − 전년 같은 보고서의 같은 값(둘 다 > 0). */
export const atc1At = (list: readonly Rp4[], d: string, maxAge: number): number | null => overFs(list, d, maxAge, (l, same) => { const p = sameOrdPrevYear(same, l); if (!p) return null; const a = atOf(same, l), b = atOf(same, p); return a !== null && b !== null ? a - b : null; });

/** 회차 7: DOL1 — 최근 AX4_Q_COUNT개 분기 중 분기 영업이익·분기 매출이 모두 계산되는 분기가 AX4_Q_MIN개 이상일 때,
 * 분기 영업이익을 분기 매출에 회귀한 기울기(평균 중심 2단계 계산) × 평균 매출 ÷ 평균 영업이익(영업 레버리지 탄력성). 분산 0·평균 매출 ≤ 0·평균 영업이익 ≤ 0이면 계산 불가. */
export const dol1At = (list: readonly Rp4[], d: string, maxAge: number): number | null => overFs(list, d, maxAge, (l, same) => {
  const o = qSeries(same, l, "oi"), r = qSeries(same, l, "rev"), x: number[] = [], y: number[] = [];
  for (let j = 0; j < AX4_Q_COUNT; j++) { const a = o[j], b = r[j]; if (a && b) { x.push(b.v); y.push(a.v); } }
  if (x.length < AX4_Q_MIN) return null;
  const mx = x.reduce((a, b) => a + b, 0) / x.length, my = y.reduce((a, b) => a + b, 0) / y.length;
  let sxx = 0, sxy = 0;
  for (let i = 0; i < x.length; i++) { sxx += (x[i] - mx) ** 2; sxy += (x[i] - mx) * (y[i] - my); }
  return sxx > 0 && mx > 0 && my > 0 ? (sxy / sxx) * mx / my : null;
});

/** 회차 7: RLG1 — 정기보고서 제출 여유일. 보고서 (사업연도 y, 순서 ord)의 기말 = y년 3×ord월 말일, 제출 시차 = 접수일 − 기말(일),
 * 여유일 = 법정 기한(사업보고서 RLG_DEADLINE_ANNUAL_DAYS·분기·반기 RLG_DEADLINE_QUARTER_DAYS) − 시차. 같은 (y, ord)에 fs별 접수본이 여럿이면 가장 이른 접수일.
 * 접수 후 maxAge일 이내인 가장 늦은 보고서부터 거슬러 올라간 연속 RLG_REPORTS개 분기가 모두 있고 시차가 [0, RLG_MAX_LAG_DAYS]이면 여유일의 평균(클수록 일찍 낸다). */
export function rlg1At(list: readonly Rp4[], d: string, maxAge: number): number | null {
  const first = new Map<string, Rp4>();
  for (const x of knownAt(list, d)) { const k = `${x.y}|${x.ord}`, b = first.get(k); if (!b || x.rcept < b.rcept) first.set(k, x); }
  const latest = [...first.values()].filter((x) => (Date.parse(d) - Date.parse(x.rcept)) / MS_DAY <= maxAge).sort((a, b) => b.y - a.y || b.ord - a.ord)[0];
  if (!latest) return null;
  let y = latest.y, q = latest.ord, sum = 0;
  for (let j = 0; j < RLG_REPORTS; j++) {
    const r = first.get(`${y}|${q}`);
    if (!r) return null;
    const lag = (Date.parse(r.rcept) - Date.UTC(y, 3 * q, 0)) / MS_DAY;
    if (!(lag >= 0 && lag <= RLG_MAX_LAG_DAYS)) return null;
    sum += (q === 4 ? RLG_DEADLINE_ANNUAL_DAYS : RLG_DEADLINE_QUARTER_DAYS) - lag;
    q--; if (q === 0) { q = 4; y--; }
  }
  return sum / RLG_REPORTS;
}

/** 회차 8: RST1 — 최신 보고서부터 거슬러 올라간 연속 RST1_REPORTS개 분기 보고서가 모두 있고 정정 표지(orig·corr)가 모두 알려져 있을 때,
 * 신호일까지 접수된 최신 접수본이 정정본(corr)인 보고서의 비율(낮을수록 회계 품질이 좋다). 백필 행(표지 없음)·unk가 하나라도 있으면 계산 불가. */
export const rst1At = (list: readonly Rp4[], d: string, maxAge: number): number | null => overFs(list, d, maxAge, (l, same) => {
  let y = l.y, q = l.ord, corr = 0;
  for (let j = 0; j < RST1_REPORTS; j++) {
    const r = same.find((x) => x.y === y && x.ord === q);
    if (!r || (r.st !== "orig" && r.st !== "corr")) return null;
    if (r.st === "corr") corr++;
    q--; if (q === 0) { q = 4; y--; }
  }
  return corr / RST1_REPORTS;
});
