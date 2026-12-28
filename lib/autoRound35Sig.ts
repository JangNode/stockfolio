// 시험 묶음 35(SBE1 자회사 이익의 변화) 점수 계산. 순수 함수, 외부 호출 없음. 정의: docs/research/sbe-probe.md
import type { Rp4 } from "./autoRound4Fin";
import { R35_EOK, R35_MAX_AGE, R35_SCORE_TOL, type R35Item, type R35Span } from "./autoRound35Config";

const MS_DAY = 86_400_000;
/** sub 자회사 이익(연결 − 별도)의 변화(원), con 같은 방식으로 잰 연결 이익 전체의 변화, assets 연결 총자산, same 최근 보고서의 연결·별도 당기 값이 완전히 같음, used 쓴 보고서의 가장 늦은 접수일. */
export interface R35Change { sub: number; con: number; assets: number | null; same: boolean; used: string }

export function r35Change(list: readonly Rp4[], d: string, item: R35Item, span: R35Span): R35Change | null {
  const best = new Map<string, Rp4>();
  let l: Rp4 | null = null;
  for (const z of list) {
    if (!(z.rcept < d)) continue;
    const k = `${z.fs}|${z.y}|${z.ord}`, b = best.get(k);
    if (!b || z.rcept > b.rcept) best.set(k, z);
  }
  for (const z of best.values()) if (z.fs === "CFS" && (!l || z.y > l.y || (z.y === l.y && z.ord > l.ord))) l = z;
  // 더 최근 기간의 보고서가 별도만 있으면 연결을 더는 내지 않는 회사이므로 점수를 내지 않는다
  for (const z of best.values()) if (l && (z.y > l.y || (z.y === l.y && z.ord > l.ord))) return null;
  if (!l || (Date.parse(d) - Date.parse(l.rcept)) / MS_DAY > R35_MAX_AGE) return null;
  let used = "";
  /** 한 보고서의 [연결 당기, 연결 전기, 별도 당기, 별도 전기] 누적. */
  const at = (y: number, ord: number): [number, number, number, number] | null => {
    const c = best.get(`CFS|${y}|${ord}`), o = best.get(`OFS|${y}|${ord}`);
    if (!c || !o) return null;
    const v = item === "ni" ? [c.ni, c.niPrev, o.ni, o.niPrev] : [c.oi, c.oiPrev, o.oi, o.oiPrev];
    if (v.some((x) => x === null || !Number.isFinite(x))) return null;
    for (const z of [c, o]) if (z.rcept > used) used = z.rcept;
    return v as [number, number, number, number];
  };
  const a = at(l.y, l.ord);
  if (!a) return null;
  let con = a[0] - a[1], par = a[2] - a[3];
  if (span === "ttm" && l.ord !== 4) {
    const yr = at(l.y - 1, 4), q = at(l.y - 1, l.ord);
    if (!yr || !q) return null;
    con = (a[0] + yr[0] - a[1]) - (a[1] + yr[1] - q[1]);
    par = (a[2] + yr[2] - a[3]) - (a[3] + yr[3] - q[3]);
  }
  return { sub: con - par, con, assets: l.assets, same: a[0] === a[2], used };
}

export interface R35Row { code: string; mcap: number; rank: number; ch: R35Change | null }
/** 점수 = 자회사 이익 변화 ÷ 시가총액(또는 연결 총자산). */
export function r35Score(r: R35Row, den: "mcap" | "assets"): number | null {
  if (!r.ch) return null;
  const q = den === "mcap" ? r.mcap * R35_EOK : r.ch.assets;
  return q !== null && q > 0 ? r.ch.sub / q : null;
}
/** 순위표: 점수 높은 순, 같으면 시가총액 큰 순. */
export function r35Order(rows: readonly R35Row[], den: "mcap" | "assets"): string[] {
  const L: { code: string; x: number; rank: number }[] = [];
  for (const r of rows) { const x = r35Score(r, den); if (x !== null) L.push({ code: r.code, x: Math.round(x / R35_SCORE_TOL), rank: r.rank }); }
  return L.sort((p, q) => q.x - p.x || p.rank - q.rank).map((z) => z.code);
}
