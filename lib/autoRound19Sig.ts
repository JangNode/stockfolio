/**
 * [임시 연구 — 병합 금지] 자동 회차 19 신호(순수 함수). 기준값 lib/autoRound19Config.ts, 사전등록 docs/research/queue-20261221.md.
 * 점-시점: 모든 값은 정기보고서 접수일(접수번호 앞 8자리, 정정 시 정정 보고서) < 신호일 이고 신호일 − 접수일 ≤ maxAge 일 때만 쓴다.
 */
import { R19_TOTAL_ROW_RE, R19_SALARY_CHECK, R19_REVENUE_NAMES } from "@/lib/autoRound19Config";

export interface R19Rec { fy: number; rcept: string; v: number }
export interface R19Data { holders: Map<string, R19Rec[]>; salary: Map<string, R19Rec[]>; revenue: Map<string, R19Rec[]>; stat: Record<string, number> }
const iso8 = (no: unknown): string => { const x = String(no ?? "").slice(0, 8); return /^\d{8}$/.test(x) ? `${x.slice(0, 4)}-${x.slice(4, 6)}-${x.slice(6)}` : ""; };
const num = (v: unknown): number => { const t = String(v ?? "").trim(); if (t === "" || t === "-") return Number.NaN; return Number(t.split(",").join("").replace("%", "")); };
const push = (m: Map<string, R19Rec[]>, k: string, r: R19Rec): void => { const a = m.get(k); if (a) a.push(r); else m.set(k, [r]); };
const finish = (m: Map<string, R19Rec[]>): void => { for (const [k, a] of m) { const by = new Map<number, R19Rec>(); for (const r of a) { const p = by.get(r.fy); if (!p || r.rcept > p.rcept) by.set(r.fy, r); } m.set(k, [...by.values()].sort((x, y) => x.fy - y.fy)); } };

export function buildR19(mrhl: Record<string, unknown>[], emp: Record<string, unknown>[], acnt: Record<string, unknown>[]): R19Data {
  const stat: Record<string, number> = { holders: 0, salaryOk: 0, salaryUnit: 0, salaryNone: 0, revOk: 0, revNone: 0 };
  const holders = new Map<string, R19Rec[]>(), salary = new Map<string, R19Rec[]>(), revenue = new Map<string, R19Rec[]>();
  for (const r of mrhl) { if (String(r.status) !== "000") continue; const v = num(r.shrholdr_co), d = iso8(r.rcept_no); if (!(v > 0) || !d) continue; push(holders, String(r.stock_code), { fy: Number(r.bsns_year), rcept: d, v }); stat.holders++; }
  // 직원: (종목, 사업연도, 접수번호) 보고서 단위로 묶어 합계 행 규칙 적용
  const g = new Map<string, Record<string, unknown>[]>();
  for (const r of emp) { if (String(r.status) !== "000") continue; const k = `${r.stock_code}|${r.bsns_year}|${r.rcept_no}`; const a = g.get(k); if (a) a.push(r); else g.set(k, [r]); }
  for (const [k, rows] of g) {
    const [code, fy, no] = k.split("|"), tot = rows.filter((r) => R19_TOTAL_ROW_RE.test(String(r.fo_bbm ?? "").trim()) || R19_TOTAL_ROW_RE.test(String(r.sexdstn ?? "").trim())), use = tot.length ? tot : rows;
    let s = 0, chk = 0, ok = 0;
    for (const r of use) { const a = num(r.fyer_salary_totamt), n = num(r.sm), p = num(r.jan_salary_am); if (Number.isFinite(a)) { s += a; ok++; } if (Number.isFinite(n) && Number.isFinite(p)) chk += n * p; }
    if (!ok || !(s > 0)) { stat.salaryNone++; continue; }
    if (chk > 0 && (s / chk < R19_SALARY_CHECK[0] || s / chk > R19_SALARY_CHECK[1])) { stat.salaryUnit++; continue; }
    push(salary, code, { fy: Number(fy), rcept: iso8(no), v: s }); stat.salaryOk++;
  }
  // 별도 매출: (종목, 사업연도) 보고서의 OFS 행에서 이름 우선순위대로 첫 값
  const ga = new Map<string, Record<string, unknown>[]>();
  for (const r of acnt) { if (String(r.status) !== "000" || String(r.fs_div) !== "OFS") continue; const k = `${r.stock_code}|${r.bsns_year}`; const a = ga.get(k); if (a) a.push(r); else ga.set(k, [r]); }
  for (const [k, rows] of ga) {
    const [code, fy] = k.split("|");
    let hit: Record<string, unknown> | undefined;
    for (const nm of R19_REVENUE_NAMES) { hit = rows.find((r) => String(r.account_nm ?? "").trim() === nm); if (hit) break; }
    const v = hit ? num(hit.thstrm_amount) : Number.NaN, d = hit ? iso8(hit.rcept_no) : "";
    if (!(v > 0) || !d) { stat.revNone++; continue; }
    push(revenue, code, { fy: Number(fy), rcept: d, v }); stat.revOk++;
  }
  finish(holders); finish(salary); finish(revenue);
  return { holders, salary, revenue, stat };
}

const days = (a: string, b: string): number => (Date.parse(b) - Date.parse(a)) / 86_400_000;
/** 신호일 sig에 쓸 수 있는 최신 기록(접수 < sig, 경과 ≤ maxAge). */
export function latest(a: R19Rec[] | undefined, sig: string, maxAge: number): R19Rec | null { if (!a) return null; for (let i = a.length - 1; i >= 0; i--) { const r = a[i]; if (r.rcept < sig) return days(r.rcept, sig) <= maxAge ? r : null; } return null; }
const ofFy = (a: R19Rec[] | undefined, fy: number, sig: string): R19Rec | null => { const r = a?.find((x) => x.fy === fy); return r && r.rcept < sig ? r : null; };

/** SHB1: 최신 소액주주 수 ÷ 전년 소액주주 수 − 1. */
export function shbAt(D: R19Data, code: string, sig: string, maxAge: number): number { const a = D.holders.get(code), r = latest(a, sig, maxAge); if (!r) return Number.NaN; const p = ofFy(a, r.fy - 1, sig); return p && p.v > 0 ? r.v / p.v - 1 : Number.NaN; }
/** LBR1: 최신 급여 총액 ÷ 같은 사업연도 별도 매출. */
export function lbrAt(D: R19Data, code: string, sig: string, maxAge: number): number { const r = latest(D.salary.get(code), sig, maxAge); if (!r) return Number.NaN; const v = ofFy(D.revenue.get(code), r.fy, sig); return v && v.v > 0 ? r.v / v.v : Number.NaN; }
