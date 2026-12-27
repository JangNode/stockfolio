/** [연구] 시험 묶음 32: 정기공시 목록에서 최초 제출본을 고르고, 신호일에 볼 수 있던 최신 보고서의 유사도로 점수를 낸다. 정의: docs/research/dart-text-probe.md "재점검 규칙" */
import { R32_MAX_AGE_DAYS, R32_MIN_GROUP } from "@/lib/autoRound32Config";

/** ord: 1분기 1 · 반기 2 · 3분기 3 · 사업보고서 4. */
export interface R32Filing { corp: string; fy: number; ord: number; pend: string; no: string; dt: string }
export interface R32Doc extends R32Filing { status: string; hangul: number; cos: number | null; jac: number | null }

const ORD: Record<string, [string, number]> = { "03": ["분기보고서", 1], "06": ["반기보고서", 2], "09": ["분기보고서", 3], "12": ["사업보고서", 4] };
const isoOf = (d: string): string => (/^\d{8}$/.test(d) ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}` : d.slice(0, 10));
export const r32Key = (corp: string, fy: number, ord: number): string => `${corp}|${fy}|${ord}`;

/** 정정이 아닌 최초 제출본만(같은 기간에 여러 건이면 가장 먼저 접수된 것). 12월 결산이 아닌 회사는 뺀다. */
export function r32Filings(rows: readonly Record<string, unknown>[]): { by: Map<string, R32Filing>; nonDec: Set<string> } {
  const by = new Map<string, R32Filing>(), nonDec = new Set<string>();
  for (const r of rows) {
    const m = /(분기보고서|반기보고서|사업보고서)\((\d{4})\.(\d{2})\)/.exec(String(r.report_nm ?? "").replace(/\s/g, ""));
    if (!m) continue;
    const corp = String(r.corp_code);
    if (m[1] === "사업보고서" && m[3] !== "12") nonDec.add(corp);
    const o = ORD[m[3]];
    if (!o || o[0] !== m[1] || String(r.correction) !== "N") continue;
    const f: R32Filing = { corp, fy: Number(m[2]), ord: o[1], pend: new Date(Date.UTC(Number(m[2]), Number(m[3]), 0)).toISOString().slice(0, 10), no: String(r.rcept_no), dt: isoOf(String(r.rcept_dt)) };
    const k = r32Key(corp, f.fy, f.ord), x = by.get(k);
    if (!x || f.no < x.no) by.set(k, f);
  }
  for (const [k, f] of by) if (nonDec.has(f.corp)) by.delete(k);
  return { by, nonDec };
}

/** 신호일 d보다 먼저 접수된 보고서 중 기간이 가장 늦은 것. 분기 말이 maxAge일보다 오래됐으면 없음. */
export function r32Latest<T extends R32Filing>(list: readonly T[], d: string, maxAge = R32_MAX_AGE_DAYS): T | null {
  let top: T | null = null;
  for (const f of list) if (f.dt < d && (!top || f.pend > top.pend)) top = f;
  return top && (Date.parse(d) - Date.parse(top.pend)) / 86_400_000 <= maxAge ? top : null;
}

/**
 * 신호일의 점수(높을수록 전년과 비슷함). 같은 종류·같은 기간 보고서를 낸 종목끼리 유사도 백분위를 매긴다(사업보고서와 분기보고서는 길이와 구성이 달라 그대로 비교하지 않는다).
 * docs: 종목코드 → 그 회사의 보고서들. 최신 보고서에 값이 없으면 앞 보고서로 대신하지 않는다. win > 1이면 바로 앞 보고서들의 백분위까지 평균하고, 하나라도 없으면 점수가 없다.
 */
export function r32Scores(codes: readonly string[], docs: ReadonlyMap<string, readonly R32Doc[]>, d: string, sim: "cos" | "jac" = "cos", win = 1, minGroup = R32_MIN_GROUP): Map<string, number> {
  const top = new Map<string, R32Doc>();
  for (const c of codes) { const t = r32Latest(docs.get(c) ?? [], d); if (t) top.set(c, t); }
  const back = (t: R32Doc, k: number): { fy: number; ord: number } => { let { fy, ord } = t; for (let i = 0; i < k; i++) if (--ord === 0) { ord = 4; fy--; } return { fy, ord }; };
  const sum = new Map<string, number>([...top.keys()].map((c) => [c, 0]));
  for (let k = 0; k < win; k++) {
    const grp = new Map<string, { c: string; v: number }[]>();
    for (const [c, t] of top) {
      const p = back(t, k), x = k === 0 ? t : (docs.get(c) ?? []).find((z) => z.fy === p.fy && z.ord === p.ord && z.dt < d), v = x ? x[sim] : null;
      if (v === null || v === undefined) { sum.delete(c); continue; }
      const g = `${p.fy}|${p.ord}`;
      (grp.get(g) ?? (grp.set(g, []).get(g) as { c: string; v: number }[])).push({ c, v });
    }
    for (const l of grp.values()) {
      if (l.length < minGroup) { for (const z of l) sum.delete(z.c); continue; }
      const s = l.map((z) => z.v).sort((a, b) => a - b);
      for (const z of l) {
        if (!sum.has(z.c)) continue;
        let lo = 0, hi = 0;
        for (const y of s) { if (y < z.v) lo++; if (y <= z.v) hi++; }
        sum.set(z.c, (sum.get(z.c) as number) + (lo + hi) / 2 / s.length / win);
      }
    }
  }
  return sum;
}
