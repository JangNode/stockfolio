/**
 * [임시 연구 — 병합 금지] 다중 검정 보정 계산(정보용, 순수 함수). 근거 문헌·기준값은 lib/multipleTestingConfig.ts.
 * - 샤프 비율은 일간 값(평균 ÷ 표본 표준편차) 그대로 쓰고, 표시할 때만 √252를 곱한다.
 * - DSR: Bailey·López de Prado(2014). PSR(SR*) = Φ((SR − SR*)·√(T − 1) / √(1 − γ3·SR + (γ4 − 1)/4·SR²)), γ4는 초과 첨도가 아닌 첨도(정규 = 3).
 * - 독립 시험 수: ONC(López de Prado·Lewis 2019)의 기본 단계(재귀 재군집 없음) — 거리 D = √((1 − ρ)/2) 행렬의 행을 특징으로 k-평균, 실루엣 평균 ÷ 표준편차가 가장 큰 k.
 * - PBO: CSCV(Bailey 외 2017) — 기간을 S개 연속 덩어리로 나눠 S/2개 조합마다 표본 안(IS) 1등의 표본 밖(OOS) 상대 순위 로짓 λ, PBO = P(λ < 0).
 */

// ---------------------------------------------------------------- 정규 분포
/** 표준 정규 누적분포(erfc의 Numerical Recipes 근사, 상대 오차 1.2e-7 이하). */
export function normCdf(x: number): number {
  const z = Math.abs(x) / Math.SQRT2, t = 1 / (1 + 0.5 * z);
  const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
  return x >= 0 ? 1 - 0.5 * r : 0.5 * r;
}
/** 표준 정규 역누적분포(Acklam 근사 + 뉴턴 한 번 보정). */
export function normInv(p: number): number {
  if (!(p > 0 && p < 1)) throw new Error(`normInv: p=${p}`);
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
  const pl = 0.02425;
  let x: number;
  if (p < pl) { const q = Math.sqrt(-2 * Math.log(p)); x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  else if (p <= 1 - pl) { const q = p - 0.5, r = q * q; x = ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1); }
  else { const q = Math.sqrt(-2 * Math.log(1 - p)); x = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  const e = normCdf(x) - p, u = e * Math.sqrt(2 * Math.PI) * Math.exp((x * x) / 2);
  return x - u / (1 + (x * u) / 2);
}

// ---------------------------------------------------------------- 샤프·DSR
export interface SrStat { T: number; mean: number; sd: number; sr: number; skew: number; kurt: number }
/** 일간 수익 계열의 샤프(평균 ÷ 표본 표준편차)와 왜도·첨도(모집단 적률, 첨도는 정규 = 3). 단위는 상관없다(비율). */
export function srStat(x: readonly number[]): SrStat {
  const T = x.length;
  let m = 0; for (const v of x) m += v; m /= T;
  let m2 = 0, m3 = 0, m4 = 0; for (const v of x) { const d = v - m, d2 = d * d; m2 += d2; m3 += d2 * d; m4 += d2 * d2; }
  const sd = Math.sqrt(m2 / (T - 1)), sp = Math.sqrt(m2 / T);
  return { T, mean: m, sd, sr: sd > 0 ? m / sd : Number.NaN, skew: sp > 0 ? m3 / T / sp ** 3 : Number.NaN, kurt: sp > 0 ? m4 / T / sp ** 4 : Number.NaN };
}
/** 확률적 샤프 비율 PSR(SR*): 참 샤프가 SR*보다 클 확률. */
export function psr(s: SrStat, srStar: number): number {
  const den = 1 - s.skew * s.sr + ((s.kurt - 1) / 4) * s.sr * s.sr;
  return normCdf(((s.sr - srStar) * Math.sqrt(s.T - 1)) / Math.sqrt(Math.max(den, 1e-12)));
}
/** N개 독립 시험(샤프 추정치 분산 V)에서 기대되는 최대 샤프 SR0(참 샤프가 모두 0일 때). */
export function expectedMaxSr(N: number, V: number, eulerGamma: number): number {
  if (N <= 1) return 0;
  return Math.sqrt(V) * ((1 - eulerGamma) * normInv(1 - 1 / N) + eulerGamma * normInv(1 - 1 / (N * Math.E)));
}
export const variance = (a: readonly number[]): number => { const n = a.length, m = a.reduce((u, v) => u + v, 0) / n; return a.reduce((u, v) => u + (v - m) ** 2, 0) / (n - 1); };

// ---------------------------------------------------------------- 상관·군집
export interface Ser { id: string; dates: string[]; ret: number[] }
/** 두 계열의 공통 날짜 피어슨 상관(공통 일수가 minN 미만이면 NaN). */
export function pairCorr(a: Ser, b: Ser, minN = 120): { r: number; n: number } {
  const mb = new Map<string, number>(); b.dates.forEach((d, i) => mb.set(d, b.ret[i]));
  let n = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
  a.dates.forEach((d, i) => { const y = mb.get(d), x = a.ret[i]; if (y !== undefined && Number.isFinite(x) && Number.isFinite(y)) { n++; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; } });
  if (n < minN) return { r: Number.NaN, n };
  const vx = n * sxx - sx * sx, vy = n * syy - sy * sy;
  return { r: vx > 0 && vy > 0 ? (n * sxy - sx * sy) / Math.sqrt(vx * vy) : Number.NaN, n };
}
export function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function kmeans(X: Float64Array[], k: number, rng: () => number, maxIter: number): Int32Array {
  const n = X.length, dim = X[0].length, lab = new Int32Array(n).fill(-1), C: Float64Array[] = [];
  const d2 = (u: Float64Array, v: Float64Array): number => { let s = 0; for (let j = 0; j < dim; j++) { const e = u[j] - v[j]; s += e * e; } return s; };
  C.push(Float64Array.from(X[Math.floor(rng() * n)]));
  const best = new Float64Array(n).fill(Number.POSITIVE_INFINITY);
  while (C.length < k) { // k-means++
    let tot = 0; for (let i = 0; i < n; i++) { best[i] = Math.min(best[i], d2(X[i], C[C.length - 1])); tot += best[i]; }
    let r = rng() * tot, pick = n - 1; for (let i = 0; i < n; i++) { r -= best[i]; if (r <= 0) { pick = i; break; } }
    C.push(Float64Array.from(X[pick]));
  }
  for (let it = 0; it < maxIter; it++) {
    let moved = 0;
    for (let i = 0; i < n; i++) { let bi = 0, bd = Number.POSITIVE_INFINITY; for (let c = 0; c < k; c++) { const v = d2(X[i], C[c]); if (v < bd) { bd = v; bi = c; } } if (lab[i] !== bi) { lab[i] = bi; moved++; } }
    if (moved === 0) break;
    const cnt = new Int32Array(k); for (const c of C) c.fill(0);
    for (let i = 0; i < n; i++) { cnt[lab[i]]++; const ci = C[lab[i]], xi = X[i]; for (let j = 0; j < dim; j++) ci[j] += xi[j]; }
    for (let c = 0; c < k; c++) { if (cnt[c] === 0) { C[c] = Float64Array.from(X[Math.floor(rng() * n)]); continue; } for (let j = 0; j < dim; j++) C[c][j] /= cnt[c]; }
  }
  return lab;
}
function silhouette(E: Float64Array[], lab: Int32Array, k: number): number[] {
  const n = E.length, s: number[] = [];
  for (let i = 0; i < n; i++) {
    const sum = new Float64Array(k), cnt = new Int32Array(k);
    for (let j = 0; j < n; j++) if (j !== i) { sum[lab[j]] += E[i][j]; cnt[lab[j]]++; }
    const own = lab[i];
    if (cnt[own] === 0) { s.push(0); continue; }
    const a = sum[own] / cnt[own];
    let b = Number.POSITIVE_INFINITY; for (let c = 0; c < k; c++) if (c !== own && cnt[c] > 0) b = Math.min(b, sum[c] / cnt[c]);
    s.push(Number.isFinite(b) ? (b - a) / Math.max(a, b) : 0);
  }
  return s;
}
interface OncOpt { maxK: number; inits: number; maxIter: number; seed: number }
interface OncRes { k: number; labels: number[]; silh: number[]; quality: number; byK: { k: number; q: number }[] }
const featOf = (corr: number[][]): { X: Float64Array[]; E: Float64Array[] } => {
  const n = corr.length, X = corr.map((row) => Float64Array.from(row.map((r) => Math.sqrt(Math.max(0, 0.5 * (1 - (Number.isFinite(r) ? r : 0)))))));
  const E = X.map((u) => Float64Array.from(X.map((v) => { let s = 0; for (let j = 0; j < n; j++) { const e = u[j] - v[j]; s += e * e; } return Math.sqrt(s); })));
  return { X, E };
};
const relabel = (lab: ArrayLike<number>): number[] => { const rel = new Map<number, number>(); return Array.from(lab, (x) => (rel.has(x) ? rel.get(x) as number : (rel.set(x, rel.size), rel.size - 1))); };
const qOf = (s: number[]): number => { const n = s.length, m = s.reduce((u, v) => u + v, 0) / n, sd = Math.sqrt(s.reduce((u, v) => u + (v - m) ** 2, 0) / n); return sd > 0 ? m / sd : m > 0 ? Number.POSITIVE_INFINITY : 0; };
/** ONC 기본 단계: 상관 행렬(NaN은 0으로) → 거리 행렬 D = √((1 − ρ)/2) → 행 특징 k-평균 → 실루엣 평균 ÷ 표준편차가 가장 큰 k. */
function oncBase(corr: number[][], o: OncOpt, rng: () => number): OncRes {
  const n = corr.length;
  if (n < 3) return { k: 1, labels: new Array<number>(n).fill(0), silh: new Array<number>(n).fill(0), quality: 0, byK: [] };
  const { X, E } = featOf(corr);
  let best: OncRes = { k: 1, labels: new Array<number>(n).fill(0), silh: new Array<number>(n).fill(0), quality: Number.NEGATIVE_INFINITY, byK: [] };
  const byK: { k: number; q: number }[] = [], maxK = Math.min(o.maxK, n - 1);
  for (let k = 2; k <= maxK; k++) {
    let bq = Number.NEGATIVE_INFINITY;
    for (let t = 0; t < o.inits; t++) {
      const lab = kmeans(X, k, rng, o.maxIter), used = new Set(lab).size;
      if (used < 2) continue;
      const rl = relabel(lab), s = silhouette(E, Int32Array.from(rl), used), q = qOf(s);
      if (q > bq) bq = q;
      if (q > best.quality) best = { k: used, labels: rl, silh: s, quality: q, byK: [] };
    }
    byK.push({ k, q: bq });
  }
  return { ...best, byK };
}
/** 군집별 실루엣 t값(평균 ÷ 표준편차). */
const clusterT = (labels: number[], silh: number[]): Map<number, number> => {
  const g = new Map<number, number[]>(); labels.forEach((l, i) => (g.get(l) ?? g.set(l, []).get(l) as number[]).push(silh[i]));
  return new Map([...g.entries()].map(([l, s]) => [l, qOf(s)]));
};
/** ONC 전체(López de Prado·Lewis 2019 clusterKMeansTop): 기본 단계 뒤, 군집 t값이 평균보다 낮은 군집들만 모아 다시 ONC를 돌리고, 새 군집 t값 평균이 나아질 때만 바꾼다. */
function oncTop(corr: number[][], o: OncOpt, rng: () => number): OncRes {
  const base = oncBase(corr, o, rng);
  if (base.k < 2) return base;
  const ts = clusterT(base.labels, base.silh), fin = [...ts.values()].filter((x) => Number.isFinite(x));
  const tMean = fin.length ? fin.reduce((u, v) => u + v, 0) / fin.length : 0;
  const redo = [...ts.entries()].filter(([, t]) => t < tMean).map(([l]) => l);
  if (redo.length <= 1) return base;
  const keys = base.labels.map((l, i) => (redo.includes(l) ? i : -1)).filter((i) => i >= 0);
  const sub = keys.map((i) => keys.map((j) => corr[i][j]));
  const r2 = oncTop(sub, { ...o, maxK: Math.min(o.maxK, sub.length - 1) }, rng);
  const lab = base.labels.map((l) => (redo.includes(l) ? -1 : l));
  const off = Math.max(...base.labels) + 1;
  keys.forEach((i, j) => { lab[i] = off + r2.labels[j]; });
  const rl = relabel(lab), k = new Set(rl).size, { E } = featOf(corr), s = silhouette(E, Int32Array.from(rl), k);
  const tsN = clusterT(rl, s), finN = [...tsN.values()].filter((x) => Number.isFinite(x));
  const newMean = finN.length ? finN.reduce((u, v) => u + v, 0) / finN.length : 0, redoMean = redo.map((l) => ts.get(l) as number).reduce((u, v) => u + v, 0) / redo.length;
  if (newMean <= redoMean) return base;
  return { k, labels: rl, silh: s, quality: qOf(s), byK: base.byK };
}
/** ONC(재귀 포함). byK는 최상위 기본 단계의 k별 최고 품질. */
export function oncClusters(corr: number[][], o: OncOpt): { k: number; labels: number[]; quality: number; byK: { k: number; q: number }[]; baseK: number } {
  const rng = mulberry(o.seed), base = oncBase(corr, o, mulberry(o.seed)), top = oncTop(corr, o, rng);
  return { k: top.k, labels: top.labels, quality: top.quality, byK: base.byK, baseK: base.k };
}
/** 평균 연결 계층 군집을 상관 임계값 rho에서 자른 결과(군집 사이 평균 상관이 rho 미만이 될 때까지 합침). NaN 상관은 0. */
export function hierClusters(corr: number[][], rho: number): { k: number; labels: number[] } {
  const n = corr.length, members: number[][] = Array.from({ length: n }, (_, i) => [i]), alive = new Array<boolean>(n).fill(true);
  const sim: number[][] = corr.map((row) => row.map((r) => (Number.isFinite(r) ? r : 0)));
  for (;;) {
    let bi = -1, bj = -1, bs = Number.NEGATIVE_INFINITY;
    for (let i = 0; i < n; i++) if (alive[i]) for (let j = i + 1; j < n; j++) if (alive[j] && sim[i][j] > bs) { bs = sim[i][j]; bi = i; bj = j; }
    if (bi < 0 || bs < rho) break;
    const ni = members[bi].length, nj = members[bj].length;
    for (let k = 0; k < n; k++) if (alive[k] && k !== bi && k !== bj) { const v = (sim[bi][k] * ni + sim[bj][k] * nj) / (ni + nj); sim[bi][k] = v; sim[k][bi] = v; }
    members[bi] = [...members[bi], ...members[bj]]; alive[bj] = false;
  }
  const labels = new Array<number>(n).fill(0); let k = 0;
  for (let i = 0; i < n; i++) if (alive[i]) { for (const m of members[i]) labels[m] = k; k++; }
  return { k, labels };
}

// ---------------------------------------------------------------- CSCV·PBO
export interface PboOut { N: number; T: number; S: number; combos: number; pbo: number; tieShare: number; meanOosPct: number; probLoss: number; meanIsSr: number; meanOosSr: number; slope: number; bestFreq: { col: number; n: number }[] }
/** M[t][n](행 = 날짜, 열 = 전략) 일간 수익. 기간을 S개 연속 덩어리로 나누고(크기 차 ≤ 1), S/2개 조합마다 IS 샤프 1등의 OOS 순위 로짓을 센다. */
export function cscvPbo(M: Float64Array[], S: number): PboOut {
  const T = M.length, N = M[0].length, half = S / 2;
  if (S % 2 !== 0 || T < S * 2 || N < 2) throw new Error(`cscvPbo: T=${T}, N=${N}, S=${S}`);
  const bS = Array.from({ length: S }, () => new Float64Array(N)), bQ = Array.from({ length: S }, () => new Float64Array(N)), bN = new Int32Array(S);
  const base = Math.floor(T / S), extra = T % S;
  let t = 0;
  for (let s = 0; s < S; s++) { const len = base + (s < extra ? 1 : 0); for (let u = 0; u < len; u++, t++) { const row = M[t]; for (let n = 0; n < N; n++) { bS[s][n] += row[n]; bQ[s][n] += row[n] * row[n]; } } bN[s] = len; }
  const totS = new Float64Array(N), totQ = new Float64Array(N); let totN = 0;
  for (let s = 0; s < S; s++) { for (let n = 0; n < N; n++) { totS[n] += bS[s][n]; totQ[n] += bQ[s][n]; } totN += bN[s]; }
  const srOf = (sum: number, sq: number, cnt: number): number => { const m = sum / cnt, v = (sq - cnt * m * m) / (cnt - 1); return v > 0 ? m / Math.sqrt(v) : Number.NaN; };
  let combos = 0, below = 0, ties = 0, loss = 0, sumPct = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
  const freq = new Map<number, number>(), isS = new Float64Array(N), isQ = new Float64Array(N), oos = new Float64Array(N);
  const pick: number[] = [];
  const rec = (start: number): void => {
    if (pick.length === half) {
      isS.fill(0); isQ.fill(0); let isN = 0;
      for (const s of pick) { for (let n = 0; n < N; n++) { isS[n] += bS[s][n]; isQ[n] += bQ[s][n]; } isN += bN[s]; }
      let best = -1, bv = Number.NEGATIVE_INFINITY;
      for (let n = 0; n < N; n++) { const v = srOf(isS[n], isQ[n], isN); if (v > bv) { bv = v; best = n; } }
      for (let n = 0; n < N; n++) oos[n] = srOf(totS[n] - isS[n], totQ[n] - isQ[n], totN - isN);
      const ob = oos[best]; let lower = 0, eq = 0;
      for (let n = 0; n < N; n++) { if (oos[n] < ob) lower++; else if (oos[n] === ob && n !== best) eq++; }
      const rank = lower + 1 + eq / 2, w = rank / (N + 1), lam = Math.log(w / (1 - w));
      combos++; if (lam < 0) below++; else if (lam === 0) ties++;
      if (ob < 0) loss++;
      sumPct += w; sx += bv; sy += ob; sxx += bv * bv; sxy += bv * ob;
      freq.set(best, (freq.get(best) ?? 0) + 1);
      return;
    }
    for (let s = start; s <= S - (half - pick.length); s++) { pick.push(s); rec(s + 1); pick.pop(); }
  };
  rec(0);
  const slope = (combos * sxy - sx * sy) / (combos * sxx - sx * sx);
  return { N, T, S, combos, pbo: below / combos, tieShare: ties / combos, meanOosPct: sumPct / combos, probLoss: loss / combos, meanIsSr: sx / combos, meanOosSr: sy / combos, slope, bestFreq: [...freq.entries()].map(([col, n]) => ({ col, n })).sort((a, b) => b.n - a.n) };
}
