// 회차 22 선택 규칙의 순수 함수(I/O 없음). 사전등록: docs/research/queue-20261221b.md §2. 가격·업종·상관 조회는 호출하는 쪽이 함수로 넘긴다.

/** 같은 날 쌍이 둘 다 유한한 날만 쓴 피어슨 상관. 유효 쌍 minPairs 미만이거나 분산 0이면 NaN. 두 번 훑는 계산(평균 → 편차 곱). */
export function pearsonPaired(x: ArrayLike<number>, y: ArrayLike<number>, minPairs: number): number {
  let n = 0, sx = 0, sy = 0;
  for (let i = 0; i < x.length; i++) if (Number.isFinite(x[i]) && Number.isFinite(y[i])) { n++; sx += x[i]; sy += y[i]; }
  if (n < minPairs || n < 2) return Number.NaN;
  const mx = sx / n, my = sy / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < x.length; i++) if (Number.isFinite(x[i]) && Number.isFinite(y[i])) { const a = x[i] - mx, b = y[i] - my; sxy += a * b; sxx += a * a; syy += b * b; }
  if (!(sxx > 0) || !(syy > 0)) return Number.NaN;
  return sxy / Math.sqrt(sxx * syy);
}

/** SDF1: 순위표를 앞에서 훑어 같은 업종은 cap개까지만 남긴다. 업종 없음(null)은 각각 따로 한 업종으로 보아 모두 남긴다. */
export function dedupeBySector(list: string[], sectorOf: (code: string) => string | null, cap: number): string[] {
  const cnt = new Map<string, number>(), out: string[] = [];
  for (const code of list) {
    const sec = sectorOf(code);
    if (sec === null) { out.push(code); continue; }
    const k = cnt.get(sec) ?? 0;
    if (k >= cap) continue;
    cnt.set(sec, k + 1);
    out.push(code);
  }
  return out;
}

/** LCF1: 순위표 상위 pool개 안에서 탐욕 순서(1번째 = 순위 1위, 이후 이미 고른 종목과의 상관 합이 가장 작은 종목, 같으면 순위 높은 쪽)를 만들고 나머지는 순위 순으로 뒤에 붙인다. corr가 NaN이면 1로 본다. pool ≤ 1이면 원래 순서. */
export function greedyLowCorrOrder(list: string[], pool: number, corr: (a: string, b: string) => number): string[] {
  const m = Math.min(pool, list.length);
  if (m <= 1) return [...list];
  const rest = list.slice(0, m), order: string[] = [rest.shift() as string];
  const sums = new Map<string, number>();
  const cv = (a: string, b: string): number => { const r = corr(a, b); return Number.isFinite(r) ? r : 1; };
  for (const code of rest) sums.set(code, cv(order[0], code));
  while (rest.length > 0) {
    let bi = 0;
    for (let i = 1; i < rest.length; i++) if ((sums.get(rest[i]) as number) < (sums.get(rest[bi]) as number)) bi = i; // 엄격 비교 = 같으면 앞(순위 높은) 종목 유지
    const pick = rest.splice(bi, 1)[0];
    order.push(pick);
    for (const code of rest) sums.set(code, (sums.get(code) as number) + cv(pick, code));
  }
  return [...order, ...list.slice(m)];
}

/** CXF1: 기준 코어 중 하나라도 상관이 thr 이상인 종목을 뺀다(기준 코어 자신 포함). corr가 NaN(계산 불가)이면 빼지 않는다. */
export function excludeCoreCorrelated(list: string[], refs: string[], thr: number, corr: (a: string, b: string) => number): string[] {
  const rs = new Set(refs);
  return list.filter((code) => { if (rs.has(code)) return false; for (const r of refs) { const v = corr(code, r); if (Number.isFinite(v) && v >= thr) return false; } return true; });
}
