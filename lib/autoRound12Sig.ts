// 자동 회차 12 신호(IRM1·USL1·IRV1)의 주 구현과 점-시점 업종 복원. 독립 재계산은 scripts/research-batch5.ts axIndep에 따로 짠다.
// 업종 복원: 신호일 c(달력 인덱스)까지의 R12_ASSIGN_WIN거래일 일간 수익률로 종목과 KRX 업종 지수(R12_US_OF_SECTOR에 있는 이름만)의
// 피어슨 상관을 구해 가장 높은 지수를 그 종목의 업종으로 본다(신호일 이후 정보 없음). 겹치는 유효일이 R12_ASSIGN_MIN 미만이면 업종 없음.
import { R12_US_OF_SECTOR, R12_ASSIGN_WIN, R12_ASSIGN_MIN, R12_US_MAX_STALE_DAYS } from "./autoRound12Config";

type Cell = string | number | null;
type Row = Record<string, Cell>;
const str = (v: Cell | undefined): string => (v === null || v === undefined ? "" : String(v)).trim();
const num = (v: Cell | undefined): number => { const t = str(v).replace(/,/g, ""); if (t === "" || t === "-") return Number.NaN; const x = Number(t); return Number.isFinite(x) && x > 0 ? x : Number.NaN; };
const iso = (d8: string): string => `${d8.slice(0, 4)}-${d8.slice(4, 6)}-${d8.slice(6, 8)}`;

export interface R12Data {
  /** 업종 지수 이름 → 달력(CAL) 축 종가(없는 날 NaN). */
  idx: Map<string, Float64Array>;
  /** 미국 기호 → 날짜(ISO, 미국 현지 거래일) 오름차순과 종가. */
  us: Map<string, { d: string[]; c: number[] }>;
  stat: Record<string, number>;
}

export function buildR12(cal: string[], idxRows: Row[], usRows: Row[]): R12Data {
  const ci = new Map(cal.map((d, k) => [d, k] as [string, number]));
  const out: R12Data = { idx: new Map(), us: new Map(), stat: {} };
  for (const r of idxRows) {
    const nm = str(r.idx_nm);
    if (!(nm in R12_US_OF_SECTOR)) continue;
    const k = ci.get(iso(str(r.bas_dd)));
    if (k === undefined) continue;
    let a = out.idx.get(nm);
    if (!a) { a = new Float64Array(cal.length).fill(Number.NaN); out.idx.set(nm, a); }
    a[k] = num(r.clsprc);
  }
  const tmp = new Map<string, Map<string, number>>();
  for (const r of usRows) {
    const s = str(r.sym), d = str(r.xymd), c = num(r.clos);
    if (!/^\d{8}$/.test(d) || !Number.isFinite(c)) continue;
    let m = tmp.get(s); if (!m) { m = new Map(); tmp.set(s, m); }
    m.set(iso(d), c);
  }
  for (const [s, m] of tmp) { const d = [...m.keys()].sort(); out.us.set(s, { d, c: d.map((x) => m.get(x) as number) }); }
  out.stat.idx = out.idx.size; out.stat.us = out.us.size;
  return out;
}

const idxRet = (a: Float64Array, k: number): number => (k >= 1 && a[k] > 0 && a[k - 1] > 0 ? a[k] / a[k - 1] - 1 : Number.NaN);

/** 신호일 c의 점-시점 업종(지수 이름)과 상관. stockRet(k) = 달력 k일의 종목 일간 수익률(가격 행이 없으면 NaN). */
export function r12SectorAt(D: R12Data, stockRet: (k: number) => number, c: number): { nm: string; rho: number } | null {
  const k0 = c - R12_ASSIGN_WIN + 1;
  if (k0 < 1) return null;
  const sr: number[] = [];
  for (let k = k0; k <= c; k++) sr.push(stockRet(k));
  let best: { nm: string; rho: number } | null = null;
  for (const [nm, a] of D.idx) {
    let n = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
    for (let k = k0; k <= c; k++) {
      const x = sr[k - k0], y = idxRet(a, k);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      n++; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y;
    }
    if (n < R12_ASSIGN_MIN) continue;
    const vx = sxx - (sx * sx) / n, vy = syy - (sy * sy) / n;
    if (!(vx > 0) || !(vy > 0)) continue;
    const rho = (sxy - (sx * sy) / n) / Math.sqrt(vx * vy);
    if (!best || rho > best.rho || (rho === best.rho && nm < best.nm)) best = { nm, rho };
  }
  return best;
}

/** IRM1 업종 몫: 지수 nm의 달력 k0 → k1 수익률(두 날 종가가 모두 있어야 함). */
export function r12IdxRet(D: R12Data, nm: string, k0: number, k1: number): number {
  const a = D.idx.get(nm);
  return a && a[k0] > 0 && a[k1] > 0 ? a[k1] / a[k0] - 1 : Number.NaN;
}

/** USL1: 업종 nm에 대응하는 미국 ETF의, 신호일 d(ISO)보다 이른 마지막 미국 거래일까지 a거래일 수익률. 대응 ETF가 없거나 그 시점에 자료가 없으면 NaN. */
export function r12UsRet(D: R12Data, nm: string, d: string, a: number): number {
  const sym = R12_US_OF_SECTOR[nm];
  const u = sym ? D.us.get(sym) : undefined;
  if (!u) return Number.NaN;
  let lo = 0, hi = u.d.length - 1, j = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (u.d[m] < d) { j = m; lo = m + 1; } else hi = m - 1; }
  if (j - a < 0) return Number.NaN;
  if ((Date.parse(d) - Date.parse(u.d[j])) / 86_400_000 > R12_US_MAX_STALE_DAYS) return Number.NaN;
  return u.c[j] / u.c[j - a] - 1;
}

/** IRV1: ln(PBR) − 같은 업종(같은 지수 이름) 동료(자신 포함, PBR이 있는 K200P 종목)의 ln(PBR) 중앙값. 동료 수가 minPeers 미만이면 NaN. */
export function r12RelLogPbr(own: number, peers: number[], minPeers: number): number {
  if (!(own > 0) || peers.length < minPeers) return Number.NaN;
  const l = peers.map((x) => Math.log(x)).sort((x, y) => x - y), m = l.length >> 1;
  const med = l.length % 2 ? l[m] : (l[m - 1] + l[m]) / 2;
  return Math.log(own) - med;
}
