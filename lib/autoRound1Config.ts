// 자동 연구 회차 1(시험 355~364) 기준값. 사전등록: docs/research/queue-20261203.md (첫 시험 전 커밋, 커밋 1d2c688).
// 값은 첫 시험 전에 고정했고 결과를 보고 바꾸지 않는다(구현의 논리 결함만 사유를 기록하고 고친다).
export const AX_FIRST_TRIAL = 355;
export const AX_PRIOR_TESTS = 354;
/** 게이트 F 참고선: 1 − 0.05 ÷ (가설당 후보 수 2). 판정 기준 자체(백분위 ≥ 95)는 바뀌지 않는다. */
export const AX_F_DENOMINATOR = 2;
/**
 * n: 보유 종목 수(동일 비중), keepRank: 기존 보유 종목은 순위가 이 값 이내면 유지.
 * a·minA: 신호의 1차 창(REV·ILQ·BAB는 창 거래일 수, AV는 단기 창, SEA는 과거 연수)과 그 창에서 필요한 최소 유효 수(행·일·쌍·연).
 * b·minB: 2차 창(AV의 장기 창)과 최소 유효 일수. 쓰지 않는 가설은 0.
 */
export interface AxP { n: number; keepRank: number; a: number; minA: number; b: number; minB: number }
export interface AxHyp {
  id: string; name: string; trial: number; P0: AxP; nbs: [string, Partial<AxP>][];
  /** true = 신호값 낮은 순이 좋음. */
  asc: boolean;
  /** 신호 시작(첫 계산 가능 월말). */
  startSignal: string;
}
const N: [string, Partial<AxP>][] = [["종목 수 20", { n: 20 }], ["종목 수 40", { n: 40 }]];
/** 5개 가설(대기열 순서). 정의·이웃값은 queue-20261203.md §2와 같다. */
export const AX_HYPS: Record<string, AxHyp> = {
  // H1 단기 반전: 직전 21거래일 수익률 낮은 순(최소 행 15 = 21 × 5/7). 이웃 창 10(8)·42(30).
  REV1: { id: "REV1", name: "단기 반전", trial: 355, asc: true, startSignal: "2011-01-31", P0: { n: 30, keepRank: 60, a: 21, minA: 15, b: 0, minB: 0 }, nbs: [...N, ["창 10거래일", { a: 10, minA: 8 }], ["창 42거래일", { a: 42, minA: 30 }]] },
  // H2 비유동성(Amihud): 창 126거래일 평균 |수익률| ÷ 거래대금 높은 순(최소 101 = 126 × 0.8 올림). 이웃 창 63(51)·252(202).
  ILQ1: { id: "ILQ1", name: "비유동성", trial: 357, asc: false, startSignal: "2011-01-31", P0: { n: 30, keepRank: 60, a: 126, minA: 101, b: 0, minB: 0 }, nbs: [...N, ["창 63거래일", { a: 63, minA: 51 }], ["창 252거래일", { a: 252, minA: 202 }]] },
  // H3 계절성: 과거 5년 같은 달력 월 평균 수익률 높은 순(최소 3년). 이웃 과거 연수 4·6. 첫 계산 가능 월말 2013-01-31.
  SEA1: { id: "SEA1", name: "계절성", trial: 359, asc: false, startSignal: "2013-01-31", P0: { n: 30, keepRank: 60, a: 5, minA: 3, b: 0, minB: 0 }, nbs: [...N, ["과거 4년", { a: 4 }], ["과거 6년", { a: 6 }]] },
  // H4 저베타: 069500 대비 252거래일 OLS 베타 낮은 순(최소 202 = 252 × 0.8 올림). 이웃 창 189(152)·315(252).
  BAB1: { id: "BAB1", name: "저베타", trial: 361, asc: true, startSignal: "2011-01-31", P0: { n: 30, keepRank: 60, a: 252, minA: 202, b: 0, minB: 0 }, nbs: [...N, ["창 189거래일", { a: 189, minA: 152 }], ["창 315거래일", { a: 315, minA: 252 }]] },
  // H5 비정상 거래대금: 단기 21거래일 평균 ÷ 장기 252거래일 평균 높은 순(최소 15·202). 이웃 단기 창 10(8)·42(30).
  AV1: { id: "AV1", name: "비정상 거래대금", trial: 363, asc: false, startSignal: "2011-01-31", P0: { n: 30, keepRank: 60, a: 21, minA: 15, b: 252, minB: 202 }, nbs: [...N, ["단기 창 10거래일", { a: 10, minA: 8 }], ["단기 창 42거래일", { a: 42, minA: 30 }]] },
};
/** 비교용 참조값(앞선 기록): DS6 전역 재현선 · DS13L · RM1SC · 069500(2011-02-01 틀), 두 종목(삼성전자·SK하이닉스) 수익 0일 때 CAGR. */
export const AX_REF = { ds6Full: [11.7, 39.15], ds13l: [12.47, 37.91], rm1sc: [13.48, 34.87], bench: [7.45, 42.03], ds13lZero: 3.63, rm1scZero: 4.83 } as const;
export const AX_STD_START_SIGNAL = "2011-01-31";
export const AX_STD_FIRST_FILL = "2011-02-01";
/** 사전 점검: 신호 독립 재계산 월말 수·시드, 불변식 허용오차. */
export const AX_RECALC_MONTHS = 20;
export const AX_RECALC_SEED = 20261205;
export const AX_INVARIANT_TOL = 1e-9;
/** 정보용: 월 신호일 앞당김 거래일 수. */
export const AX_SHIFTS = [5, 10] as const;
/** 멈춤 조건 ①: 코어 버전 F 값이 무작위 95분위보다 이 값(%p) 이상 높아야 한다. */
export const AX_STOP_F_MARGIN_PP = 1;
