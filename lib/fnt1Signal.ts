// FNT1 신호(직전 수익 5분위 층화 FIP). 사전등록 docs/research/queue-theory.md §2. 시험(research-batch5.ts)과 2001~2010 확인(holdoutSig.ts)이 같은 정의를 쓴다.
// fnt1Ranked = 모듈 구현, fnt1RankedIndep = 사전 점검용 독립 구현(날짜 문자열 기반, 같은 결과여야 한다).
import type { S } from "@/scripts/researchHarness";
import { FNT_FIP_TIEBREAK, FNT_PRET_ROW_LOOKBACK, FNT_STRATA } from "@/lib/autoRound20Config";

export interface FntP { a: number; minA: number }
export interface FntItem { code: string; x: number }

/** 모듈 구현. list = 신호일 K200P(PIT) 후보, rankOf = K200P 순위(작을수록 시총 큼). 정렬: 점수 높은 순, 같으면 K200P 순위. */
export function fnt1Ranked(CAL: string[], list: S[], rankOf: Map<string, number>, c: number, P: FntP): FntItem[] {
  if (c - P.a < 0) return [];
  const rowLe = (s: S, k: number): number | undefined => { for (let j = k; j >= Math.max(k - FNT_PRET_ROW_LOOKBACK, 0); j--) { const i = s.idx.get(CAL[j]); if (i !== undefined) return i; } return undefined; };
  const el: { code: string; fip: number; pret: number; rk: number }[] = [];
  for (const s of list) {
    let n = 0, pos = 0, neg = 0;
    for (let k = c - P.a + 1; k <= c; k++) {
      const i = s.idx.get(CAL[k]), j = s.idx.get(CAL[k - 1]);
      if (i === undefined || j === undefined || !(s.close[i] > 0) || !(s.close[j] > 0)) continue;
      const r = s.close[i] / s.close[j] - 1;
      n++; if (r > 0) pos++; else if (r < 0) neg++;
    }
    if (n < P.minA) continue;
    const a = rowLe(s, c), b = rowLe(s, c - P.a);
    if (a === undefined || b === undefined || !(s.close[a] > 0) || !(s.close[b] > 0)) continue;
    el.push({ code: s.code, fip: (pos - neg) / n, pret: s.close[a] / s.close[b] - 1, rk: rankOf.get(s.code) as number });
  }
  const N = el.length, strata: typeof el[] = Array.from({ length: FNT_STRATA }, () => []);
  [...el].sort((p, q) => p.pret - q.pret || p.rk - q.rk).forEach((e, j) => strata[Math.floor((j * FNT_STRATA) / N)].push(e));
  const out: { code: string; x: number; rk: number }[] = [];
  for (const g of strata) [...g].sort((p, q) => q.fip - p.fip || p.rk - q.rk).forEach((e, r) => out.push({ code: e.code, x: -r + FNT_FIP_TIEBREAK * e.fip, rk: e.rk }));
  return out.sort((p, q) => q.x - p.x || p.rk - q.rk).map(({ code, x }) => ({ code, x }));
}

/** 독립 구현: 날짜 문자열과 행 배열에서 직접 계산(모듈의 idx 맵·행 거꾸로 찾기와 다른 경로). */
export function fnt1RankedIndep(CAL: string[], list: S[], c: number, P: FntP, tie?: Map<string, number>): FntItem[] {
  if (c - P.a < 0) return [];
  const dEnd = CAL[c], dBegin = CAL[c - P.a], minEnd = CAL[Math.max(c - FNT_PRET_ROW_LOOKBACK, 0)], minBegin = CAL[Math.max(c - P.a - FNT_PRET_ROW_LOOKBACK, 0)];
  const days = CAL.slice(c - P.a + 1, c + 1), prevDay = CAL.slice(c - P.a, c);
  const items: { code: string; fip: number; pret: number; tk: number }[] = [];
  for (const s of list) {
    const px = new Map<string, number>(); for (let i = 0; i < s.dates.length; i++) px.set(s.dates[i], s.close[i]);
    let n = 0, up = 0, down = 0;
    for (let t = 0; t < days.length; t++) { const a = px.get(days[t]), b = px.get(prevDay[t]); if (a === undefined || b === undefined || !(a > 0) || !(b > 0)) continue; n++; if (a / b - 1 > 0) up++; else if (a / b - 1 < 0) down++; }
    if (n < P.minA) continue;
    const last = (limit: string, floor: string): number => { let v = Number.NaN; for (let i = 0; i < s.dates.length; i++) { if (s.dates[i] > limit) break; if (s.dates[i] >= floor) v = s.close[i]; } return v; };
    const e = last(dEnd, minEnd), b0 = last(dBegin, minBegin);
    if (!(e > 0) || !(b0 > 0)) continue;
    const ie = s.idx.get(dEnd);
    items.push({ code: s.code, fip: (up - down) / n, pret: e / b0 - 1, tk: tie ? (tie.get(s.code) ?? Number.POSITIVE_INFINITY) : -(ie !== undefined ? s.mcapRow[ie] : 0) });
  }
  // 층 나누기: PRET 오름차순(같으면 K200P 순위 = 시총 큰 쪽 먼저, 그다음 코드), 위치 j의 층 = 정수 나눗셈 ⌊5j ÷ N⌋
  const order = [...items].sort((p, q) => p.pret - q.pret || p.tk - q.tk || (p.code < q.code ? -1 : 1)), N = order.length, res: { code: string; x: number; tk: number }[] = [];
  for (let g = 0; g < FNT_STRATA; g++) {
    const grp = order.filter((_, j) => Math.floor((FNT_STRATA * j) / N) === g).sort((p, q) => q.fip - p.fip || p.tk - q.tk || (p.code < q.code ? -1 : 1));
    grp.forEach((e, r) => res.push({ code: e.code, x: -r + FNT_FIP_TIEBREAK * e.fip, tk: e.tk }));
  }
  return res.sort((p, q) => q.x - p.x || p.tk - q.tk || (p.code < q.code ? -1 : 1)).map(({ code, x }) => ({ code, x }));
}
