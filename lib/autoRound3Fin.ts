// 자동 연구 회차 3 재무 지표 계산(순수 함수, I/O 없음). 정의: docs/research/queue-20261205.md §1 재무 공통 규칙. 입력은 연구 R fin.parquet(2015~)의 보고서 한 건 단위 요약.
// 규칙: 신호일 d 종가 신호 → 접수일 < d인 보고서만(접수일 다음 거래일부터), 최신 보고서는 접수 후 maxAge일 이내, 연결(CFS) 우선·없거나 값이 모자라면 별도(OFS), 값이 모자라면 계산 불가(대체 금지).
export interface FinRp {
  fs: string; y: number;
  /** 보고서 순서: 1분기 1 · 반기 2 · 3분기 3 · 사업 4. */
  ord: number;
  rcept: string;
  /** 당기 누적 매출·영업이익(1분기·사업: 당기 값, 반기·3분기: 당기 누적 값)과 전년 같은 기간 값. */
  rev: number | null; revPrev: number | null; oi: number | null; oiPrev: number | null;
  assets: number | null; liab: number | null;
}
export const FIN_MS_DAY = 86_400_000;
const FS_ORDER = ["CFS", "OFS"] as const;

/** 신호일 d에 알 수 있는 보고서(접수일 < d, 최신 접수 후 maxAge일 이내); 같은 (사업연도, 보고서 순서, fs)의 정정본은 d 이전 접수 중 가장 늦은 것. */
export function usableAt(list: readonly FinRp[], d: string, maxAge: number): FinRp[] {
  const best = new Map<string, FinRp>();
  for (const x of list) {
    if (!(x.rcept < d)) continue;
    const k = `${x.y}|${x.ord}|${x.fs}`, b = best.get(k);
    if (!b || x.rcept > b.rcept) best.set(k, x);
  }
  return [...best.values()].filter((x) => (Date.parse(d) - Date.parse(x.rcept)) / FIN_MS_DAY <= maxAge);
}
/** 최신 보고서(사업연도·순서가 가장 늦은 것)를 fs 우선순위로 골라 metric이 계산되면 그 값을 낸다. 한 fs에서 계산 불가면 다음 fs. */
function overFs(list: readonly FinRp[], d: string, maxAge: number, f: (latest: FinRp, all: readonly FinRp[]) => number | null, annualOnly = false): number | null {
  const u = usableAt(list, d, maxAge).filter((x) => !annualOnly || x.ord === 4);
  for (const fs of FS_ORDER) {
    const l = u.filter((x) => x.fs === fs).sort((a, b) => b.y - a.y || b.ord - a.ord)[0];
    if (!l) continue;
    const v = f(l, list.filter((x) => x.fs === fs));
    if (v !== null && Number.isFinite(v)) return v;
  }
  return null;
}
/** 전년 사업보고서(사업연도 y−1, 같은 fs): 최신 보고서 접수일 이전에 접수된 것 중 가장 늦은 정정본. 나이 제한 없음(한 해 전 보고서). */
function priorAnnual(all: readonly FinRp[], l: FinRp): FinRp | undefined {
  return all.filter((x) => x.ord === 4 && x.y === l.y - 1 && x.rcept < l.rcept).sort((a, b) => (a.rcept < b.rcept ? 1 : -1))[0];
}
/** TTM: 사업보고서면 당기, 그 밖이면 전년 사업보고서 값 + 올해 누적 − 전년 같은 기간 누적. */
function ttm(all: readonly FinRp[], l: FinRp, item: "rev" | "oi"): number | null {
  const cur = item === "rev" ? l.rev : l.oi, prev = item === "rev" ? l.revPrev : l.oiPrev;
  if (cur === null) return null;
  if (l.ord === 4) return cur;
  if (prev === null) return null;
  const fy = priorAnnual(all, l);
  const fv = fy ? (item === "rev" ? fy.rev : fy.oi) : null;
  return fv === null ? null : fv + cur - prev;
}
/** SGR: 최신 보고서의 누적 매출 ÷ 전년 같은 기간 누적 − 1(전기 > 0). */
export const sgrAt = (list: readonly FinRp[], d: string, maxAge: number): number | null => overFs(list, d, maxAge, (l) => (l.rev !== null && l.revPrev !== null && l.revPrev > 0 ? l.rev / l.revPrev - 1 : null));
/** AGR: 최신 사업보고서 자산총계 ÷ 전년 사업보고서 자산총계 − 1(전년 > 0). */
export const agrAt = (list: readonly FinRp[], d: string, maxAge: number): number | null => overFs(list, d, maxAge, (l, all) => { const p = priorAnnual(all, l); return l.assets !== null && p && p.assets !== null && p.assets > 0 ? l.assets / p.assets - 1 : null; }, true);
/** LEV: 최신 보고서 부채총계 ÷ 자산총계(자산 > 0, 부채 ≥ 0). */
export const levAt = (list: readonly FinRp[], d: string, maxAge: number): number | null => overFs(list, d, maxAge, (l) => (l.assets !== null && l.liab !== null && l.assets > 0 && l.liab >= 0 ? l.liab / l.assets : null));
/** OPM: TTM 영업이익 ÷ TTM 매출(TTM 매출 > 0). */
export const opmAt = (list: readonly FinRp[], d: string, maxAge: number): number | null => overFs(list, d, maxAge, (l, all) => { const r = ttm(all, l, "rev"), o = ttm(all, l, "oi"); return r !== null && o !== null && r > 0 ? o / r : null; });
/** ATO: TTM 매출 ÷ 최신 보고서 자산총계(둘 다 > 0). */
export const atoAt = (list: readonly FinRp[], d: string, maxAge: number): number | null => overFs(list, d, maxAge, (l, all) => { const r = ttm(all, l, "rev"); return r !== null && r > 0 && l.assets !== null && l.assets > 0 ? r / l.assets : null; });
/** SP: TTM 매출 ÷ 시가총액(원; 호출 쪽이 신호일 시총을 넘긴다, > 0). */
export const spAt = (list: readonly FinRp[], d: string, maxAge: number, mcapWon: number): number | null => (mcapWon > 0 ? overFs(list, d, maxAge, (l, all) => { const r = ttm(all, l, "rev"); return r !== null && r > 0 ? r / mcapWon : null; }) : null);
