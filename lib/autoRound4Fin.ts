// 자동 연구 회차 4 재무 지표 계산(순수 함수, I/O 없음). 정의: docs/research/queue-20261206.md §1 재무 공통 규칙.
// 입력은 연구 R fin.parquet(2015~)과 2011~2015 백필(fin_pre2016 + fin_pre2016_ar2)을 같은 모양으로 합친 보고서 한 건 단위 요약(Rp4).
// 규칙: 신호일 d 종가 신호 → 접수일 < d인 보고서만(접수일 다음 거래일부터), 최신 보고서는 접수 후 maxAge일 이내, 연결(CFS) 우선·없거나 값이 모자라면 별도(OFS), 값이 모자라면 계산 불가(대체 금지).
import { AX4_Q_COUNT, AX4_Q_MIN } from "./autoRound4Config";

export interface Rp4 {
  fs: string; y: number;
  /** 보고서 순서: 1분기 1 · 반기 2 · 3분기 3 · 사업 4. */
  ord: number;
  rcept: string;
  /** 당기 순이익·영업이익의 당기 누적(1분기·사업은 당기 값)과 전년 같은 기간 누적. 자본총계는 그 보고서 기말. */
  ni: number | null; niPrev: number | null; oi: number | null; oiPrev: number | null; eq: number | null;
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
function ttm(same: readonly Rp4[], l: Rp4, item: "ni" | "oi"): number | null {
  const cur = item === "ni" ? l.ni : l.oi, prev = item === "ni" ? l.niPrev : l.oiPrev;
  if (cur === null) return null;
  if (l.ord === 4) return cur;
  if (prev === null) return null;
  const fy = priorAnnual(same, l), fv = fy ? (item === "ni" ? fy.ni : fy.oi) : null;
  return fv === null ? null : fv + cur - prev;
}
/** IQ1: TTM 당기순이익 ÷ TTM 영업이익(TTM 영업이익 > 0). */
export const iq1At = (list: readonly Rp4[], d: string, maxAge: number): number | null => overFs(list, d, maxAge, (l, same) => { const n = ttm(same, l, "ni"), o = ttm(same, l, "oi"); return n !== null && o !== null && o > 0 ? n / o : null; });
/** DEQ1: 최신 사업보고서 자본총계 ÷ 전년 사업보고서 자본총계 − 1(전년 > 0). */
export const deq1At = (list: readonly Rp4[], d: string, maxAge: number): number | null => overFs(list, d, maxAge, (l, same) => { const p = priorAnnual(same, l); return l.eq !== null && p && p.eq !== null && p.eq > 0 ? l.eq / p.eq - 1 : null; }, true);
/** 분기 값 = 그 분기 누적 − 같은 사업연도 직전 분기 누적(1분기는 누적 그대로). 두 보고서가 모두 알려져 있고 값이 있어야 한다. */
function quarterly(same: readonly Rp4[], y: number, q: number, item: "ni" | "oi"): { v: number; eq: number | null } | null {
  const r = same.find((x) => x.y === y && x.ord === q);
  if (!r) return null;
  const cur = item === "ni" ? r.ni : r.oi;
  if (cur === null) return null;
  if (q === 1) return { v: cur, eq: r.eq };
  const p = same.find((x) => x.y === y && x.ord === q - 1), pv = p ? (item === "ni" ? p.ni : p.oi) : null;
  return pv === null ? null : { v: cur - pv, eq: r.eq };
}
/** 최신 보고서 분기부터 거슬러 올라가는 AX4_Q_COUNT개 분기의 (분기 값, 기말 자본) 목록(계산 불가 분기는 null). */
function qSeries(same: readonly Rp4[], l: Rp4, item: "ni" | "oi"): ({ v: number; eq: number | null } | null)[] {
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
