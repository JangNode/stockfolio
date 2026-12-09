// 자동 회차 14 신호(TPR1·REC1·TPG1)의 주 구현. 자료: KIS 종목투자의견 수집본(research/r13/opinion.parquet, scripts/collect-r13.ts).
// 점-시점: 보고일(dt) < 신호일인 행만. 목표주가는 보고일의 수정계수(수정 종가 ÷ 원 종가)를 곱해 분할·병합을 맞춘다(adj 콜백).
// 독립 재계산은 scripts/research-batch5.ts axIndep에 따로 짠다.
import { R14_RATING, R14_PREV_MAX_DAYS } from "./autoRound14Config";

type Cell = string | number | null;
type Row = Record<string, Cell>;
const str = (v: Cell | undefined): string => (v === null || v === undefined ? "" : String(v)).trim();
const iso = (d8: string): string => `${d8.slice(0, 4)}-${d8.slice(4, 6)}-${d8.slice(6, 8)}`;
const days = (a: string, b: string): number => (Date.parse(b) - Date.parse(a)) / 86_400_000;

export interface R14Rep { dt: string; broker: string; rank: number | null; tp: number }
export interface R14Data { by: Map<string, R14Rep[]>; stat: Record<string, number> }

export const r14Rank = (nm: string): number | null => { const k = nm.replace(/\s+/g, "").toUpperCase(); return k in R14_RATING ? R14_RATING[k] : null; };

export function buildR14(rows: Row[]): R14Data {
  const out: R14Data = { by: new Map(), stat: { rows: 0, ranked: 0, tp: 0 } };
  for (const r of rows) {
    const d8 = str(r.dt);
    if (!/^\d{8}$/.test(d8)) continue;
    const tp = Number(str(r.tp).replace(/,/g, "")), rank = r14Rank(str(r.opn_nm));
    const x: R14Rep = { dt: iso(d8), broker: str(r.broker), rank, tp: Number.isFinite(tp) && tp > 0 ? tp : 0 };
    const k = str(r.code); const a = out.by.get(k); if (a) a.push(x); else out.by.set(k, [x]);
    out.stat.rows++; if (rank !== null) out.stat.ranked++; if (x.tp > 0) out.stat.tp++;
  }
  for (const a of out.by.values()) a.sort((x, y) => (x.dt < y.dt ? -1 : x.dt > y.dt ? 1 : x.broker < y.broker ? -1 : x.broker > y.broker ? 1 : 0));
  return out;
}

/** 같은 증권사의 직전 보고(보고일이 더 이르고 R14_PREV_MAX_DAYS 이내, pick 조건을 만족하는 것). */
function prevOf(a: R14Rep[], i: number, pick: (r: R14Rep) => boolean): R14Rep | undefined {
  for (let j = i - 1; j >= 0; j--) { const r = a[j]; if (r.broker !== a[i].broker || r.dt >= a[i].dt) continue; if (days(r.dt, a[i].dt) > R14_PREV_MAX_DAYS) return undefined; if (pick(r)) return r; }
  return undefined;
}
const inWin = (r: R14Rep, d: string, win: number): boolean => r.dt < d && days(r.dt, d) <= win;

/** TPR1: 창(win일, 보고일 < d) 안 보고마다 같은 증권사 직전 목표주가 대비 변경률(수정계수 반영)의 평균. 변경 건수 < minN이면 NaN. */
export function tpr1At(D: R14Data, code: string, d: string, win: number, minN: number, adj: (iso: string) => number): number {
  const a = D.by.get(code) ?? [], ch: number[] = [];
  for (let i = 0; i < a.length; i++) {
    if (!inWin(a[i], d, win) || !(a[i].tp > 0)) continue;
    const p = prevOf(a, i, (r) => r.tp > 0);
    if (!p) continue;
    const f1 = adj(a[i].dt), f0 = adj(p.dt);
    if (!(f1 > 0) || !(f0 > 0)) continue;
    ch.push((a[i].tp * f1) / (p.tp * f0) - 1);
  }
  return ch.length >= minN ? ch.reduce((u, v) => u + v, 0) / ch.length : Number.NaN;
}

/** REC1: 창 안 의견(등급이 있는 보고) 중 같은 증권사 직전 등급 대비 상향 − 하향을 창 안 의견 수로 나눈 값. 창 안 의견 수 < minN이면 NaN. */
export function rec1At(D: R14Data, code: string, d: string, win: number, minN: number): number {
  const a = D.by.get(code) ?? [];
  let n = 0, up = 0, dn = 0;
  for (let i = 0; i < a.length; i++) {
    if (!inWin(a[i], d, win) || a[i].rank === null) continue;
    n++;
    const p = prevOf(a, i, (r) => r.rank !== null);
    if (!p) continue;
    if ((a[i].rank as number) > (p.rank as number)) up++; else if ((a[i].rank as number) < (p.rank as number)) dn++;
  }
  return n >= minN ? (up - dn) / n : Number.NaN;
}

/** TPG1 원값: 창 안 증권사별 가장 최근 목표주가(수정계수 반영)의 중앙값 ÷ 신호일 수정 종가 − 1. 증권사 수 < minN이면 NaN. */
export function tpg1Raw(D: R14Data, code: string, d: string, win: number, minN: number, adj: (iso: string) => number, closeAdj: number): number {
  if (!(closeAdj > 0)) return Number.NaN;
  const last = new Map<string, number>();
  for (const r of D.by.get(code) ?? []) { if (!inWin(r, d, win) || !(r.tp > 0)) continue; const f = adj(r.dt); if (f > 0) last.set(r.broker, r.tp * f); }
  if (last.size < minN) return Number.NaN;
  const v = [...last.values()].sort((x, y) => x - y), m = v.length >> 1;
  return (v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2) / closeAdj - 1;
}
