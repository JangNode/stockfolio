// 이론 검증 뒤 신규 전략 회차 20(시험 537~538, 한 번만) 기준값. 사전등록: docs/research/queue-theory.md(첫 시험 전 커밋 6be196e).
// 값은 첫 시험 전에 고정했고 결과를 보고 바꾸지 않는다(구현의 논리 결함만 사유를 기록하고 고친다).
import type { AxHyp, AxP } from "./autoRound1Config";

/** FNT1: 직전 수익(PRET)을 오름차순으로 나눌 층(분위) 수. 출처: queue-theory.md §2, 사용자 지시("직전 수익 5분위"). */
export const FNT_STRATA = 5;
/** FNT1: PRET을 구할 때 신호일·창 시작일에 행이 없으면 거꾸로 찾는 최대 거래일 수. 출처: 1부(fip1-theory-prereg.md §0)와 같다. */
export const FNT_PRET_ROW_LOOKBACK = 10;
/** FNT1: 정렬 점수 = −(분위 안 FIP 순위 r) + 이 값 × FIP 점수. FIP 점수는 −1~1이라 r이 다른 종목의 순서는 바뀌지 않고, 같은 r끼리만 FIP 점수 높은 순이 된다. */
export const FNT_FIP_TIEBREAK = 0.001;
export const AX20_IDS = ["FNT1", "FIPS1"] as const;
const N: [string, Partial<AxP>][] = [["종목 수 20", { n: 20 }], ["종목 수 40", { n: 40 }]];
const W: [string, Partial<AxP>][] = [["창 189거래일", { a: 189, minA: 152 }], ["창 315거래일", { a: 315, minA: 252 }]];
/** FIPS1(회차 20 첫 가설, 시험 539~540): 실전 기준(PROTOCOL §4, 총 8종목 이하)에 따라 위성 n 6·유지 순위 12(= 2n, FIP1 60/30과 같은 비율). 이웃 종목 수는 8종목 한도 때문에 위쪽(8)을 쓰지 않고 4·5. 사전등록: docs/research/small-fip1c-prereg.md §2. */
const NS: [string, Partial<AxP>][] = [["종목 수 4", { n: 4 }], ["종목 수 5", { n: 5 }]];
export const AX20_HYPS: Record<string, AxHyp> = {
  // FIP1 소액판: FIP1 신호(상승일 우위, 창 252·최소 202) 상위 6 동일 비중, 순위 12 이내 유지. 단독 539 / 코어 버전(DS6 코어 40% + 위성 60%) 540.
  FIPS1: { id: "FIPS1", name: "FIP1 소액판(상위 6종목)", trial: 539, asc: false, startSignal: "2011-01-31", P0: { n: 6, keepRank: 12, a: 252, minA: 202, b: 0, minB: 0 }, nbs: [...NS, ...W] },
  // 직전 수익 중립 꾸준함: PRET 5분위 안에서 FIP(상승일 우위, 창 a·최소 minA) 상위 n÷5, 높은 순. 기본 n 30·유지 60(분위당 6·12), 이웃 = 종목 수 20·40, 창 189·315(PRET 창도 같은 값).
  FNT1: { id: "FNT1", name: "직전 수익 중립 꾸준함(PRET 5분위 층화 FIP)", trial: 537, asc: false, startSignal: "2011-01-31", P0: { n: 30, keepRank: 60, a: 252, minA: 202, b: 0, minB: 0 }, nbs: [...N, ...W] },
};
