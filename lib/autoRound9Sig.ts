// 자동 회차 9 신호(BBK1·HIR1·MSC1)의 주 구현: DART 수집본 행 → 보고서 단위 값 → 신호일 값. 독립 재계산은 scripts/research-batch5.ts axIndep에 따로 짠다.
// 해석 규칙은 lib/autoRound9Config.ts(시험 전 고정). 접수일 = 접수번호 앞 8자리(rcept_date). 신호일 d에는 접수일 < d인 보고서만 쓴다(점-시점).
import { R9_COMMON_RE, R9_NOT_COMMON_RE, R9_EMP_TOTAL_LABELS, R9_MAJOR_TOTAL_NAME, R9_TRE_TOTAL_LABEL, R9_MAJOR_REPRTS, R9_TRE_REPRTS } from "./autoRound9Config";

type Cell = string | number | null;
type Row = Record<string, Cell>;
const str = (v: Cell | undefined): string => (v === null || v === undefined ? "" : String(v)).trim();
const nsp = (v: Cell | undefined): string => str(v).replace(/\s+/g, "");
/** "1,234" → 1234, "-"·""·숫자 아님 → null. */
export const r9Num = (v: Cell | undefined): number | null => { const t = str(v).replace(/,/g, ""); if (t === "" || t === "-") return null; const x = Number(t); return Number.isFinite(x) ? x : null; };
export const r9IsCommon = (k: Cell | undefined): boolean => { const t = str(k); return R9_COMMON_RE.test(t) && !(R9_NOT_COMMON_RE.test(t) && !/보통/.test(t)); };
const ageDays = (d: string, r: string): number => (Date.parse(d) - Date.parse(r)) / 86_400_000;

/** 보고서 단위 기록. */
export interface R9Rep { fy: number; rc: string; rcept: string; v: number }
export interface R9Data { emp: Map<string, R9Rep[]>; major: Map<string, R9Rep[]>; tre: Map<string, R9Rep[]>; stat: Record<string, number> }

const groupBy = (rows: Row[], key: (r: Row) => string): Map<string, Row[]> => { const m = new Map<string, Row[]>(); for (const r of rows) { const k = key(r); const a = m.get(k); if (a) a.push(r); else m.set(k, [r]); } return m; };
const push = (m: Map<string, R9Rep[]>, code: string, x: R9Rep): void => { const a = m.get(code); if (a) a.push(x); else m.set(code, [x]); };

export function buildR9(emp: Row[], major: Row[], tre: Row[]): R9Data {
  const out: R9Data = { emp: new Map(), major: new Map(), tre: new Map(), stat: {} };
  const st = (k: string): void => { out.stat[k] = (out.stat[k] ?? 0) + 1; };
  // 직원: (종목, 사업연도) 사업보고서 → 총원
  for (const [, rs] of groupBy(emp.filter((r) => str(r.status) === "000" && str(r.rcept_date) !== ""), (r) => `${str(r.stock_code)}|${str(r.bsns_year)}|${str(r.rcept_no)}`)) {
    const tot = rs.filter((r) => (R9_EMP_TOTAL_LABELS as readonly string[]).includes(nsp(r.fo_bbm)));
    const use = tot.length ? tot : rs;
    let s = 0, ok = true;
    for (const r of use) { const v = r9Num(r.sm); if (v === null) { ok = false; break; } s += v; }
    if (!ok || !(s > 0)) { st("emp_bad"); continue; }
    st(tot.length ? "emp_totalrow" : "emp_sumall");
    push(out.emp, str(rs[0].stock_code), { fy: Number(rs[0].bsns_year), rc: "11011", rcept: str(rs[0].rcept_date), v: s });
  }
  // 최대주주: (종목, 사업연도, 보고서) → 보통주 지분율 합계(%)
  for (const [, rs] of groupBy(major.filter((r) => str(r.status) === "000" && str(r.rcept_date) !== "" && (R9_MAJOR_REPRTS as readonly string[]).includes(str(r.reprt_code))), (r) => `${str(r.stock_code)}|${str(r.bsns_year)}|${str(r.reprt_code)}|${str(r.rcept_no)}`)) {
    const tots = rs.filter((r) => nsp(r.nm) === R9_MAJOR_TOTAL_NAME);
    const pick = tots.find((r) => r9IsCommon(r.stock_knd)) ?? tots.find((r) => nsp(r.stock_knd) === "합계") ?? (tots.length === 1 ? tots[0] : undefined);
    const v = pick ? r9Num(pick.trmend_posesn_stock_qota_rt) : null;
    if (v === null) { st("major_bad"); continue; }
    st("major_ok");
    push(out.major, str(rs[0].stock_code), { fy: Number(rs[0].bsns_year), rc: str(rs[0].reprt_code), rcept: str(rs[0].rcept_date), v });
  }
  // 자기주식: (종목, 사업연도, 보고서) → 보통주 YTD 순취득(취득 − 처분, 주)
  for (const [, rs] of groupBy(tre.filter((r) => str(r.status) === "000" && str(r.rcept_date) !== ""), (r) => `${str(r.stock_code)}|${str(r.bsns_year)}|${str(r.reprt_code)}|${str(r.rcept_no)}`)) {
    const tot = rs.find((r) => nsp(r.acqs_mth1) === R9_TRE_TOTAL_LABEL && r9IsCommon(r.stock_knd));
    let v: number | null;
    if (tot) v = (r9Num(tot.change_qy_acqs) ?? 0) - (r9Num(tot.change_qy_dsps) ?? 0);
    else if (rs.every((r) => r9Num(r.change_qy_acqs) === null && r9Num(r.change_qy_dsps) === null)) v = 0; // 변동 표기 없음 = 그 기간 취득·처분 없음
    else v = null;
    if (v === null) { st("tre_bad"); continue; }
    st(tot ? "tre_total" : "tre_none");
    push(out.tre, str(rs[0].stock_code), { fy: Number(rs[0].bsns_year), rc: str(rs[0].reprt_code), rcept: str(rs[0].rcept_date), v });
  }
  return out;
}

/** 접수일 < d인 보고서 중 가장 최근(접수일, 같으면 사업연도·보고서 순서). */
const latest = (list: R9Rep[] | undefined, d: string, order: readonly string[]): R9Rep | undefined => {
  let b: R9Rep | undefined;
  for (const x of list ?? []) { if (!(x.rcept < d)) continue; if (!b || x.rcept > b.rcept || (x.rcept === b.rcept && (x.fy > b.fy || (x.fy === b.fy && order.indexOf(x.rc) > order.indexOf(b.rc))))) b = x; }
  return b;
};
const find = (list: R9Rep[] | undefined, d: string, fy: number, rc: string): R9Rep | undefined => { let b: R9Rep | undefined; for (const x of list ?? []) if (x.fy === fy && x.rc === rc && x.rcept < d && (!b || x.rcept > b.rcept)) b = x; return b; };

/** HIR1: 최신 사업보고서 총원 ÷ 전년 사업보고서 총원 − 1. */
export function hir1At(D: R9Data, code: string, d: string, maxAge: number): number | null {
  const L = D.emp.get(code), b = latest(L, d, ["11011"]);
  if (!b || ageDays(d, b.rcept) > maxAge) return null;
  const p = find(L, d, b.fy - 1, "11011");
  return p && p.v > 0 ? b.v / p.v - 1 : null;
}
/** MSC1: 최신 반기·사업보고서의 최대주주 등 보통주 지분율 합계 − 1년 전 같은 종류 보고서 값(%p). */
export function msc1At(D: R9Data, code: string, d: string, maxAge: number): number | null {
  const L = D.major.get(code), b = latest(L, d, R9_MAJOR_REPRTS);
  if (!b || ageDays(d, b.rcept) > maxAge) return null;
  const p = find(L, d, b.fy - 1, b.rc);
  return p ? b.v - p.v : null;
}
/** BBK1: 최신 보고서 기준 12개월 보통주 순취득(주). 분기·반기 = 당해 YTD + 전년 사업 − 전년 같은 보고서 YTD. */
export function bbk1SharesAt(D: R9Data, code: string, d: string, maxAge: number): number | null {
  const L = D.tre.get(code), b = latest(L, d, R9_TRE_REPRTS);
  if (!b || ageDays(d, b.rcept) > maxAge) return null;
  if (b.rc === "11011") return b.v;
  const a = find(L, d, b.fy - 1, "11011"), q = find(L, d, b.fy - 1, b.rc);
  return a && q ? b.v + a.v - q.v : null;
}
