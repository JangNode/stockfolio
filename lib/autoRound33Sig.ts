// 시험 묶음 33(ESN1 이익의 계절성) 점수 계산. 순수 함수, 외부 호출 없음. 정의: docs/research/esn-probe.md
import type { Rp4 } from "./autoRound4Fin";
import { R33_GAP_Q, R33_MIN_SAME, type R33Item } from "./autoRound33Config";

const FS_ORDER = ["CFS", "OFS"] as const;

/** 신호일 뒤에 처음 발표될 분기 실적: 2·3·4월 말 → 1분기, 5·6·7월 말 → 2분기, 8·9·10월 말 → 3분기, 11·12·1월 말 → 4분기. */
export function r33Target(d: string): { y: number; q: number } {
  const y = Number(d.slice(0, 4)), m = Number(d.slice(5, 7));
  if (m === 1) return { y: y - 1, q: 4 };
  return { y, q: Math.floor((m - 2) / 3) + 1 };
}
const seq = (y: number, q: number): number => y * 4 + q - 1;

/** 신호일 전날까지 접수된 보고서로 만든 분기 값(분기 번호 → 값). 누적 − 직전 누적. 그 해 보고서에 값이 없으면 이듬해 같은 보고서의 전년 칸. used = 쓴 보고서의 가장 늦은 접수일. */
export function r33Quarters(list: readonly Rp4[], d: string, fs: string, item: R33Item): { v: Map<number, number>; used: string } {
  const best = new Map<string, Rp4>();
  for (const x of list) {
    if (x.fs !== fs || !(x.rcept < d)) continue;
    const k = `${x.y}|${x.ord}`, b = best.get(k);
    if (!b || x.rcept > b.rcept) best.set(k, x);
  }
  let used = "";
  const cum = (y: number, q: number): number | null => {
    const a = best.get(`${y}|${q}`), av = a ? (item === "ni" ? a.ni : a.oi) : null;
    if (a && av !== null) { if (a.rcept > used) used = a.rcept; return av; }
    const b = best.get(`${y + 1}|${q}`), bv = b ? (item === "ni" ? b.niPrev : b.oiPrev) : null;
    if (b && bv !== null) { if (b.rcept > used) used = b.rcept; return bv; }
    return null;
  };
  const v = new Map<number, number>(), ys = [...best.values()].map((x) => x.y);
  if (!ys.length) return { v, used };
  for (let y = Math.min(...ys) - 1; y <= Math.max(...ys); y++) for (let q = 1; q <= 4; q++) {
    const c = cum(y, q), p = q === 1 ? 0 : cum(y, q - 1);
    if (c !== null && p !== null) v.set(seq(y, q), c - p);
  }
  return { v, used };
}

/** 점수: 발표될 분기보다 R33_GAP_Q개 분기 전부터 거슬러 올라간 look개 분기를 낮은 순으로 순위 매기고(동점은 평균 순위), 같은 분기에 해당하는 순위의 평균을 0~1로 바꾼 값. 클수록 원래 실적이 좋은 분기. */
export function r33Score(list: readonly Rp4[], d: string, look: number, minQ: number, item: R33Item): { x: number; used: string } | null {
  const t = r33Target(d), end = seq(t.y, t.q) - R33_GAP_Q;
  for (const fs of FS_ORDER) {
    const { v, used } = r33Quarters(list, d, fs, item), w: { k: number; v: number }[] = [];
    for (let k = end - look + 1; k <= end; k++) { const z = v.get(k); if (z !== undefined) w.push({ k, v: z }); }
    const same = w.filter((z) => (end - z.k) % 4 === 0);
    if (w.length < minQ || same.length < Math.min(R33_MIN_SAME, look / 4)) continue;
    const rank = (z: number): number => w.filter((o) => o.v < z).length + (w.filter((o) => o.v === z).length + 1) / 2;
    return { x: (same.reduce((a, z) => a + rank(z.v), 0) / same.length - 0.5) / w.length, used };
  }
  return null;
}
