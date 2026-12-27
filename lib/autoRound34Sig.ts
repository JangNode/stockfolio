// 시험 묶음 34(IPE1 같은 업종 다른 회사들의 이익 변화) 점수 계산. 순수 함수, 외부 호출 없음. 정의: docs/research/ipe-probe.md
import type { Rp4 } from "./autoRound4Fin";
import { R34_EOK, R34_MAX_AGE, R34_SCORE_TOL, type R34Item } from "./autoRound34Config";

const FS_ORDER = ["CFS", "OFS"] as const, MS_DAY = 86_400_000;

/** 신호일 전날까지 접수된 가장 최근 보고서의 분기 이익 − 1년 전 같은 분기 이익(원). 분기 값은 누적 − 직전 누적이고, 1년 전 값은 같은 보고서들의 전년 칸을 쓴다. used = 쓴 보고서의 가장 늦은 접수일. */
export function r34Change(list: readonly Rp4[], d: string, item: R34Item): { x: number; used: string } | null {
  for (const fs of FS_ORDER) {
    const best = new Map<string, Rp4>();
    let l: Rp4 | null = null;
    for (const z of list) {
      if (z.fs !== fs || !(z.rcept < d)) continue;
      const k = `${z.y}|${z.ord}`, b = best.get(k);
      if (!b || z.rcept > b.rcept) best.set(k, z);
    }
    for (const z of best.values()) if (!l || z.y > l.y || (z.y === l.y && z.ord > l.ord)) l = z;
    if (!l || (Date.parse(d) - Date.parse(l.rcept)) / MS_DAY > R34_MAX_AGE) continue;
    const p = l.ord === 1 ? null : best.get(`${l.y}|${l.ord - 1}`), cur = item === "oi" ? l.oi : l.ni, prev = item === "oi" ? l.oiPrev : l.niPrev;
    if (p === undefined || cur === null || prev === null) continue;
    const pc = p === null ? 0 : item === "oi" ? p.oi : p.ni, pp = p === null ? 0 : item === "oi" ? p.oiPrev : p.niPrev;
    if (pc === null || pp === null) continue;
    return { x: cur - pc - (prev - pp), used: p && p.rcept > l.rcept ? p.rcept : l.rcept };
  }
  return null;
}

/** 신호일 K200P 한 종목: 업종, 시가총액(억원)과 그 순위(1이 가장 큼), 이익 변화(원). */
export interface R34Row { code: string; sec: string | null; mcap: number; rank: number; ch: number | null }

/** 종목 → 점수: 같은 업종 다른 회사들의 이익 변화 합 ÷ 그 회사들의 시가총액 합(자기 자신은 뺀다). 값이 있는 동료가 minPeers개보다 적으면 점수 없음. */
export function r34Scores(rows: readonly R34Row[], minPeers: number): Map<string, number> {
  const agg = new Map<string, { n: number; ch: number; mc: number }>(), out = new Map<string, number>();
  for (const r of rows) {
    if (r.sec === null || r.ch === null || !(r.mcap > 0)) continue;
    const a = agg.get(r.sec) ?? { n: 0, ch: 0, mc: 0 };
    a.n++; a.ch += r.ch; a.mc += r.mcap * R34_EOK; agg.set(r.sec, a);
  }
  for (const r of rows) {
    const a = r.sec === null ? undefined : agg.get(r.sec);
    if (!a) continue;
    const own = r.ch !== null && r.mcap > 0, n = a.n - (own ? 1 : 0);
    if (n < minPeers) continue;
    out.set(r.code, (a.ch - (own ? (r.ch as number) : 0)) / (a.mc - (own ? r.mcap * R34_EOK : 0)));
  }
  return out;
}

/** 순위표: 업종마다 시가총액 큰 순으로 cap개씩 묶어 첫 묶음 전체를 점수 높은 순으로 놓고, 그다음 묶음을 잇는다. 점수가 같으면 시가총액 큰 순. */
export function r34Order(rows: readonly R34Row[], score: ReadonlyMap<string, number>, cap: number): string[] {
  const seen = new Map<string, number>(), L: { code: string; g: number; x: number; rank: number }[] = [];
  for (const r of [...rows].sort((a, b) => a.rank - b.rank)) {
    const x = score.get(r.code);
    if (x === undefined || r.sec === null) continue;
    const k = seen.get(r.sec) ?? 0;
    seen.set(r.sec, k + 1);
    L.push({ code: r.code, g: Math.floor(k / cap), x: Math.round(x / R34_SCORE_TOL), rank: r.rank });
  }
  return L.sort((a, b) => a.g - b.g || b.x - a.x || a.rank - b.rank).map((z) => z.code);
}
