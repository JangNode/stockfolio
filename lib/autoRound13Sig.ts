// 자동 회차 13 묶음 위성(SBA1·SBF1·SBS1)의 주 구현(순수 함수). 구성 신호의 월말 순위표는 scripts/research-batch5.ts axList가 만든다.
// 독립 재계산은 같은 스크립트 axIndep에서 구성 신호의 독립 구현 값으로 순위·백분위·평균·번갈아 뽑기를 따로 짠다.
import { R13_ACTIVE_FRAC } from "./autoRound13Config";

/** 순위표(좋은 순) → 종목별 순위 백분위(1 = 1위, 0 = 꼴찌). 계산 가능 종목이 K200P 구성원 수 × R13_ACTIVE_FRAC 미만이거나 2 미만이면 비활성(null). */
export function r13Pct(list: readonly string[], univN: number): Map<string, number> | null {
  const L = list.length;
  if (L < 2 || L < R13_ACTIVE_FRAC * univN) return null;
  const m = new Map<string, number>();
  list.forEach((code, i) => m.set(code, (L - 1 - i) / (L - 1)));
  return m;
}

/** 수학적으로 같은 평균이 부동소수 오차로 갈려 동점 처리(시총 순)가 흔들리지 않도록 1e-12 격자로 반올림(queue-20261215.md §4). */
export const r13Round = (x: number): number => Math.round(x * 1e12) / 1e12;

/** 활성 구성 신호들의 백분위 평균. 종목이 순위를 가진 신호 수가 ceil(aPct% × 활성 수)(최소 1) 미만이면 NaN, 활성 신호가 없으면 NaN. */
export function r13Avg(pms: readonly (Map<string, number> | null)[], code: string, aPct: number): number {
  const act = pms.filter((m): m is Map<string, number> => m !== null);
  if (act.length === 0) return Number.NaN;
  const need = Math.max(1, Math.ceil((aPct / 100) * act.length - 1e-9));
  let s = 0, n = 0;
  for (const m of act) { const v = m.get(code); if (v !== undefined) { s += v; n++; } }
  return n >= need ? r13Round(s / n) : Number.NaN;
}

/** SBS1: 계열별 순위표(좋은 순, 비어 있지 않은 활성 계열만, 고정 순서)를 한 종목씩 번갈아 뽑아(이미 뽑힌 종목은 건너뜀) 위치(0부터)를 매긴다. 활성 계열이 2개 미만이면 빈 맵. */
export function r13RoundRobin(fams: readonly (readonly string[])[]): Map<string, number> {
  const out = new Map<string, number>();
  const act = fams.filter((f) => f.length > 0);
  if (act.length < 2) return out;
  const ptr = act.map(() => 0);
  let pos = 0;
  for (;;) {
    let moved = false;
    for (let f = 0; f < act.length; f++) {
      while (ptr[f] < act[f].length && out.has(act[f][ptr[f]])) ptr[f]++;
      if (ptr[f] < act[f].length) { out.set(act[f][ptr[f]], pos++); ptr[f]++; moved = true; }
    }
    if (!moved) break;
  }
  return out;
}
