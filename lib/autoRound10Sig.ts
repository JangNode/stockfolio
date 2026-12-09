// 자동 회차 10 신호(RTL1·BND1·TEN1)의 주 구현. 독립 재계산은 scripts/research-batch5.ts axIndep에 따로 짠다.
// 해석 규칙 lib/autoRound10Config.ts(시험 전 고정). 접수일 = 접수번호 앞 8자리, 신호일 d에는 접수일 < d인 보고서만(점-시점).
import { R10_MRHL_LABEL, R10_BOND_TOTAL_LABEL, R10_BOND_REPRTS, R10_EMP_TOTAL_LABELS } from "./autoRound10Config";

type Cell = string | number | null;
type Row = Record<string, Cell>;
const str = (v: Cell | undefined): string => (v === null || v === undefined ? "" : String(v)).trim();
const nsp = (v: Cell | undefined): string => str(v).replace(/\s+/g, "");
/** "1,234" / "62.32%" → 숫자, "-"·"" → null. */
export const r10Num = (v: Cell | undefined): number | null => { const t = str(v).replace(/[,%]/g, ""); if (t === "" || t === "-") return null; const x = Number(t); return Number.isFinite(x) ? x : null; };
const ageDays = (d: string, r: string): number => (Date.parse(d) - Date.parse(r)) / 86_400_000;

export interface R10Rep { fy: number; rc: string; rcept: string; v: number }
export interface R10Data { mrhl: Map<string, R10Rep[]>; bond: Map<string, R10Rep[]>; ten: Map<string, R10Rep[]>; stat: Record<string, number> }
const groupBy = (rows: Row[], key: (r: Row) => string): Map<string, Row[]> => { const m = new Map<string, Row[]>(); for (const r of rows) { const k = key(r); const a = m.get(k); if (a) a.push(r); else m.set(k, [r]); } return m; };
const push = (m: Map<string, R10Rep[]>, code: string, x: R10Rep): void => { const a = m.get(code); if (a) a.push(x); else m.set(code, [x]); };
const repKey = (r: Row): string => `${str(r.stock_code)}|${str(r.bsns_year)}|${str(r.reprt_code)}|${str(r.rcept_no)}`;
const ok = (r: Row): boolean => str(r.status) === "000" && str(r.rcept_date) !== "";

export function buildR10(mrhl: Row[], bond: Row[], emp: Row[]): R10Data {
  const out: R10Data = { mrhl: new Map(), bond: new Map(), ten: new Map(), stat: {} };
  const st = (k: string): void => { out.stat[k] = (out.stat[k] ?? 0) + 1; };
  const meta = (r: Row, v: number): R10Rep => ({ fy: Number(r.bsns_year), rc: str(r.reprt_code), rcept: str(r.rcept_date), v });
  for (const [, rs] of groupBy(mrhl.filter(ok), repKey)) {
    const row = rs.find((r) => str(r.se).includes(R10_MRHL_LABEL)), v = row ? r10Num(row.hold_stock_rate) : null;
    if (v === null) { st("mrhl_bad"); continue; }
    st("mrhl_ok"); push(out.mrhl, str(rs[0].stock_code), meta(rs[0], v));
  }
  for (const [, rs] of groupBy(bond.filter((r) => ok(r) && (R10_BOND_REPRTS as readonly string[]).includes(str(r.reprt_code))), repKey)) {
    const row = rs.find((r) => nsp(r.remndr_exprtn2) === R10_BOND_TOTAL_LABEL);
    if (!row) { st("bond_bad"); continue; }
    st("bond_ok"); push(out.bond, str(rs[0].stock_code), meta(rs[0], r10Num(row.sm) ?? 0));
  }
  for (const [, rs] of groupBy(emp.filter(ok), repKey)) {
    const tot = rs.filter((r) => (R10_EMP_TOTAL_LABELS as readonly string[]).includes(nsp(r.fo_bbm))), use = tot.length ? tot : rs;
    let w = 0, s = 0;
    for (const r of use) { const n = r10Num(r.sm), t = r10Num(r.avrg_cnwk_sdytrn); if (n === null || t === null || !(n > 0)) continue; w += n; s += n * t; }
    if (!(w > 0)) { st("ten_bad"); continue; }
    st("ten_ok"); push(out.ten, str(rs[0].stock_code), meta(rs[0], s / w));
  }
  return out;
}
const latest = (list: R10Rep[] | undefined, d: string, order: readonly string[]): R10Rep | undefined => {
  let b: R10Rep | undefined;
  for (const x of list ?? []) { if (!(x.rcept < d)) continue; if (!b || x.rcept > b.rcept || (x.rcept === b.rcept && (x.fy > b.fy || (x.fy === b.fy && order.indexOf(x.rc) > order.indexOf(b.rc))))) b = x; }
  return b;
};
/** RTL1: 최신 사업보고서 소액주주 보유 주식 비율(%). */
export function rtl1At(D: R10Data, code: string, d: string, maxAge: number): number | null { const b = latest(D.mrhl.get(code), d, ["11011"]); return b && ageDays(d, b.rcept) <= maxAge ? b.v : null; }
/** TEN1: 최신 사업보고서 직원 평균 근속연수(인원 가중). */
export function ten1At(D: R10Data, code: string, d: string, maxAge: number): number | null { const b = latest(D.ten.get(code), d, ["11011"]); return b && ageDays(d, b.rcept) <= maxAge ? b.v : null; }
/** BND1: 최신 반기·사업보고서 회사채 미상환 잔액 − 1년 전 같은 종류 보고서 값(원). */
export function dbt1DeltaAt(D: R10Data, code: string, d: string, maxAge: number): number | null {
  const L = D.bond.get(code), b = latest(L, d, R10_BOND_REPRTS);
  if (!b || ageDays(d, b.rcept) > maxAge) return null;
  let p: R10Rep | undefined; for (const x of L ?? []) if (x.fy === b.fy - 1 && x.rc === b.rc && x.rcept < d && (!p || x.rcept > p.rcept)) p = x;
  return p ? b.v - p.v : null;
}
