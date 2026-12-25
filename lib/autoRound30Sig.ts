// 시험 묶음 30(TXM1) 분기 법인세비용 읽기·신호 계산(순수 함수, I/O 없음). 규칙: docs/research/tax-probe.md §1(자료를 받기 전에 고정).
import { R30_FIRST_FY, R30_MAX_AGE_DAYS, R30_TAX_TOL } from "./autoRound30Config";

type Cell = string | number | null;
export type R30Raw = Record<string, unknown>;
export const R30_KEYS = ["tax", "pre", "cont", "ni", "disc", "assets"] as const;
export type R30Key = (typeof R30_KEYS)[number];
/** 이번 분기 3개월 · 당기 누적 · 전년 같은 분기 3개월 · 전년 같은 기간 누적. 자산총계는 cur = 당기말, prev = 전기말만 쓴다. */
export interface R30Cols { cur: number | null; curYtd: number | null; prev: number | null; prevYtd: number | null }
export type R30Col = keyof R30Cols;
const COLS: readonly R30Col[] = ["cur", "curYtd", "prev", "prevYtd"];
const SUFFIX: Record<R30Col, string> = { cur: "c", curYtd: "y", prev: "p", prevYtd: "py" };
export interface R30Rep {
  corp: string; code: string; fy: number;
  /** 1분기 1 · 반기 2 · 3분기 3 · 사업 4. */
  ord: number;
  fs: string; rceptNo: string; rcept: string;
  /** 분기 말(정기공시 목록의 보고서 이름에서). */
  pend: string;
  v: Partial<Record<R30Key, R30Cols>>;
  /** 찾은 줄의 이름(점검용): "ID" 또는 "이름" 뒤에 계정 이름. */
  nm: Partial<Record<R30Key, string>>;
}

const DAY = 86_400_000;
export const r30Num = (v: unknown): number | null => {
  const t = String(v ?? "").replace(/[,\s]/g, "").replace(/^\((.*)\)$/, "-$1");
  if (!t || t === "-") return null;
  const x = Number(t);
  return Number.isFinite(x) ? x : null;
};

const ID: Record<R30Key, string> = {
  tax: "IncomeTaxExpenseContinuingOperations", pre: "ProfitLossBeforeTax", cont: "ProfitLossFromContinuingOperations",
  ni: "ProfitLoss", disc: "ProfitLossFromDiscontinuedOperations", assets: "Assets",
};
const NOT_TOTAL = /주당|지배|귀속|포괄|차감전/;
const NAME: Record<R30Key, (n: string) => boolean> = {
  tax: (n) => /^(계속영업)?법인세(비용|수익|효익|등)/.test(n) && !/차감전|차감후|포괄|이연|당기법인세/.test(n),
  pre: (n) => (/법인세(비용|등)?차감전/.test(n) || /^세전.*(이익|손익|손실)/.test(n)) && !/주당/.test(n),
  cont: (n) => /^계속(영업|사업).*(이익|손익|손실)/.test(n) && !NOT_TOTAL.test(n) && !/법인세/.test(n),
  ni: (n) => /^(연결)?(당기|분기|반기)(연결)?순(이익|손익|손실)/.test(n) && !NOT_TOTAL.test(n),
  disc: (n) => /^중단(영업|사업).*(이익|손익|손실)/.test(n) && !NOT_TOTAL.test(n),
  assets: (n) => /^자산총계/.test(n),
};
/** 공백과 앞의 번호(1. · Ⅸ. · XII.)를 뗀 계정 이름. */
const cleanName = (v: unknown): string => String(v ?? "").replace(/\s/g, "").replace(/^[0-9IVXⅠ-Ⅻⅰ-ⅻ]+[.)]*/, "");
const idOf = (v: unknown): string | null => /^ifrs(?:-full)?_(.+)$/.exec(String(v ?? "").trim())?.[1] ?? null;

/** 표 순서대로(손익은 IS → CIS, 자산은 BS) 계정 ID가 맞는 줄, 없으면 이름이 맞는 줄. */
function findRow(rows: readonly R30Raw[], key: R30Key): { row: R30Raw; by: string } | null {
  for (const sj of key === "assets" ? ["BS"] : ["IS", "CIS"]) {
    const part = rows.filter((r) => String(r.sj_div ?? "") === sj);
    const byId = part.find((r) => idOf(r.account_id) === ID[key]);
    if (byId) return { row: byId, by: "ID" };
    const byNm = part.find((r) => NAME[key](cleanName(r.account_nm)));
    if (byNm) return { row: byNm, by: "이름" };
  }
  return null;
}
function colsOf(row: R30Raw, ord: number, key: R30Key): R30Cols {
  const n = (f: string): number | null => r30Num(row[f]);
  if (key === "assets") return { cur: n("thstrm_amount"), curYtd: null, prev: n("frmtrm_amount"), prevYtd: null };
  if (ord === 4) return { cur: n("thstrm_amount"), curYtd: n("thstrm_amount"), prev: n("frmtrm_amount"), prevYtd: n("frmtrm_amount") };
  const c: R30Cols = { cur: n("thstrm_amount"), curYtd: n("thstrm_add_amount"), prev: n("frmtrm_q_amount"), prevYtd: n("frmtrm_add_amount") };
  // 1분기는 3개월 = 누적이라 한쪽만 있으면 그대로 채운다.
  return ord === 1 ? { cur: c.cur ?? c.curYtd, curYtd: c.curYtd ?? c.cur, prev: c.prev ?? c.prevYtd, prevYtd: c.prevYtd ?? c.prev } : c;
}
/** API 응답 줄 → 필요한 계정만 담은 보고서 한 건. */
export function r30Parse(rows: readonly R30Raw[], meta: Omit<R30Rep, "v" | "nm">): R30Rep {
  const rep: R30Rep = { ...meta, v: {}, nm: {} };
  for (const k of R30_KEYS) {
    const f = findRow(rows, k);
    if (f) { rep.v[k] = colsOf(f.row, meta.ord, k); rep.nm[k] = `${f.by} ${String(f.row.account_nm ?? "").trim()}`; }
  }
  return rep;
}

/** 저장용 열 이름: 계정_열(c 3개월 · y 누적 · p 전년 3개월 · py 전년 누적). */
export const R30_NUM_COLS = R30_KEYS.flatMap((k) => (k === "assets" ? (["cur", "prev"] as const) : COLS).map((c) => ({ name: `${k}_${SUFFIX[c]}`, key: k, col: c })));
export const R30_STR_COLS = ["corp_code", "stock_code", "bsns_year", "ord", "fs_div", "rcept_no", "rcept_dt", "period_end", "status", "tax_nm", "pre_nm", "cont_nm", "ni_nm"] as const;
export function r30ToRow(r: R30Rep, status: string): Record<string, Cell> {
  const o: Record<string, Cell> = {
    corp_code: r.corp, stock_code: r.code, bsns_year: String(r.fy), ord: String(r.ord), fs_div: r.fs, rcept_no: r.rceptNo, rcept_dt: r.rcept, period_end: r.pend, status,
    tax_nm: r.nm.tax ?? "", pre_nm: r.nm.pre ?? "", cont_nm: r.nm.cont ?? "", ni_nm: r.nm.ni ?? "",
  };
  for (const c of R30_NUM_COLS) o[c.name] = r.v[c.key]?.[c.col] ?? null;
  return o;
}
export function r30FromRow(o: Record<string, Cell>): R30Rep {
  const s = (k: string): string => String(o[k] ?? "");
  const r: R30Rep = { corp: s("corp_code"), code: s("stock_code"), fy: Number(o.bsns_year), ord: Number(o.ord), fs: s("fs_div"), rceptNo: s("rcept_no"), rcept: s("rcept_dt"), pend: s("period_end"), v: {}, nm: { tax: s("tax_nm"), pre: s("pre_nm"), cont: s("cont_nm"), ni: s("ni_nm") } };
  // 줄은 있는데 칸이 모두 빈 계정도 "줄 있음"으로 되살린다(세금 줄이 없을 때만 차이를 쓰는 규칙이 저장 뒤에도 같게).
  for (const k of ["tax", "pre", "cont", "ni"] as const) if (r.nm[k]) r.v[k] = { cur: null, curYtd: null, prev: null, prevYtd: null };
  for (const c of R30_NUM_COLS) {
    const x = o[c.name];
    if (typeof x !== "number") continue;
    (r.v[c.key] ??= { cur: null, curYtd: null, prev: null, prevYtd: null })[c.col] = x;
  }
  return r;
}

export type R30Id = "ok" | "flip" | "bad" | "na" | "diff";
/** 한 칸의 세금 비용. 세전이익 − 계속영업이익에 부호를 맞추고, 어느 쪽과도 다르면 값 없음(bad). */
export function r30Signed(r: R30Rep, col: R30Col): { x: number | null; id: R30Id } {
  const t = r.v.tax?.[col] ?? null, pre = r.v.pre?.[col] ?? null, disc = r.v.disc?.[col] ?? null;
  const cont = r.v.cont?.[col] ?? (disc === null || disc === 0 ? (r.v.ni?.[col] ?? null) : null);
  if (pre === null || cont === null) return { x: t, id: "na" };
  const w = pre - cont, tol = Math.max(Math.abs(w) * R30_TAX_TOL.rel, R30_TAX_TOL.abs);
  if (t === null) return { x: r.v.tax ? null : w, id: "diff" };
  if (Math.abs(t - w) <= tol) return { x: t, id: "ok" };
  if (Math.abs(t + w) <= tol) return { x: -t, id: "flip" };
  return { x: null, id: "bad" };
}

export interface R30Q { x: number; now: number; ago: number; via: "3개월" | "누적 차분" | "연간 차분" }
/** 한 분기의 세금 비용(당기 또는 전년 같은 분기). p는 같은 사업연도 직전 보고서(같은 연결 구분). */
function quarterOf(r: R30Rep, p: R30Rep | undefined, side: "cur" | "prev"): { v: number; via: R30Q["via"] } | null {
  const ytd: R30Col = side === "cur" ? "curYtd" : "prevYtd";
  const diff = (via: R30Q["via"]): { v: number; via: R30Q["via"] } | null => {
    const a = r30Signed(r, ytd).x, b = p ? r30Signed(p, ytd).x : null;
    return a !== null && b !== null ? { v: a - b, via } : null;
  };
  if (r.ord === 4) return diff("연간 차분");
  const base = r.v.tax ?? r.v.pre, a = base?.[side] ?? null, y = base?.[ytd] ?? null;
  if (r.ord !== 1 && (a === null || (a === y && a !== 0))) return diff("누적 차분");
  const v = r30Signed(r, side).x;
  return v === null ? null : { v, via: "3개월" };
}
/** (이번 분기 − 전년 같은 분기) ÷ 전기말 자산총계. */
export function r30Quarter(r: R30Rep, p: R30Rep | undefined): R30Q | null {
  const now = quarterOf(r, p, "cur"), ago = quarterOf(r, p, "prev"), a = r.v.assets?.prev ?? null;
  return now && ago && a !== null && a > 0 ? { x: (now.v - ago.v) / a, now: now.v, ago: ago.v, via: now.via } : null;
}
export const r30PrevRep = (list: readonly R30Rep[], r: R30Rep): R30Rep | undefined => list.find((z) => z.fy === r.fy && z.ord === r.ord - 1 && z.fs === r.fs);
/** 신호일 d의 신호: 접수일 < d인 보고서 중 가장 최근 분기의 (이번 − 전년 같은 분기) ÷ 전기말 자산총계. 분기 말이 maxAge일을 넘으면 값 없음.
 * k > 1은 이웃값: 최근 k개 분기 증감의 합(하나라도 비면 값 없음, 같은 연결 구분만). 자료가 시작되기 전 분기는 빼고 더한다. */
export function r30At(list: readonly R30Rep[], d: string, k = 1, maxAge = R30_MAX_AGE_DAYS): number | null {
  const seen = list.filter((z) => z.rcept < d);
  let top: R30Rep | undefined;
  for (const z of seen) if (!top || z.fy > top.fy || (z.fy === top.fy && z.ord > top.ord)) top = z;
  if (!top || (Date.parse(d) - Date.parse(top.pend)) / DAY > maxAge) return null;
  let { fy, ord } = top, sum = 0;
  for (let i = 0; i < k && fy >= R30_FIRST_FY; i++) {
    const r = seen.find((z) => z.fy === fy && z.ord === ord && z.fs === top!.fs), q = r ? r30Quarter(r, r30PrevRep(seen, r)) : null;
    if (!q) return null;
    sum += q.now - q.ago;
    if (--ord === 0) { ord = 4; fy--; }
  }
  return sum / (top.v.assets!.prev as number);
}
