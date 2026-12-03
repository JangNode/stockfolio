// 자동 연구 회차 3(시험 385~404) 기준값. 사전등록: docs/research/queue-20261205.md (첫 시험 전 커밋, 커밋 0b49f70).
// 값은 첫 시험 전에 고정했고 결과를 보고 바꾸지 않는다(구현의 논리 결함만 사유를 기록하고 고친다). 파라미터 형식(AxP)·공통 상수(AX_*)·허용 오차(AX2_RECALC_REL_TOL)는 회차 1·2와 같다.
import type { AxP, AxHyp } from "./autoRound1Config";

const N: [string, Partial<AxP>][] = [["종목 수 20", { n: 20 }], ["종목 수 40", { n: 40 }]];
/** 창 252 기본 가설의 창 189·315 이웃(minA = 창 × 0.8 올림). */
const W: [string, Partial<AxP>][] = [["창 189거래일", { a: 189, minA: 152 }], ["창 315거래일", { a: 315, minA: 252 }]];
/** 재무 가설: a = 최신 보고서 최대 경과일(maxAge), 나머지 0. 이웃 300·500. */
const FIN_P0: AxP = { n: 30, keepRank: 60, a: 400, minA: 0, b: 0, minB: 0 };
const FIN_NB: [string, Partial<AxP>][] = [...N, ["최대 경과일 300", { a: 300 }], ["최대 경과일 500", { a: 500 }]];

/** 재무 가설 id(시험 전에 재무 파일을 읽어야 한다). */
export const AX3_FIN_IDS = ["SGR1", "LEV1", "AGR1", "OPM1", "ATO1", "SP1"] as const;
/** 재무 가설의 보고서 유효 기간 기본값(일). */
export const AX3_FIN_MAX_AGE = 400;
/** CGO1: 시가총액 단위(억원 → 원). */
export const AX3_EOK = 1e8;
/** 10개 가설(대기열 순서). 정의·이웃값·시작일은 queue-20261205.md §2·§3과 같다. */
export const AX3_HYPS: Record<string, AxHyp> = {
  // H1 평균 쌍상관: a·minA = 창·최소 표본, b = 쌍 공통 최소일, minB = 최소 쌍 수. 낮은 순.
  PCR1: { id: "PCR1", name: "평균 쌍상관", trial: 385, asc: true, startSignal: "2011-01-31", P0: { n: 30, keepRank: 60, a: 252, minA: 202, b: 126, minB: 100 }, nbs: [...N, ["창 189거래일", { a: 189, minA: 152, b: 95 }], ["창 315거래일", { a: 315, minA: 252, b: 158 }]] },
  // H2 소르티노형 추세: 평균 ÷ 하방 편차, 창 252(202). 높은 순.
  SRT1: { id: "SRT1", name: "소르티노형 추세", trial: 387, asc: false, startSignal: "2011-01-31", P0: { n: 30, keepRank: 60, a: 252, minA: 202, b: 0, minB: 0 }, nbs: [...N, ...W] },
  // H3 하락장 복원력: a = 직전 개월 수, minA = 최소 유효 월, b = 시장 최악 월 수. 높은 순. 시작 2013-01-31.
  DRS1: { id: "DRS1", name: "하락장 복원력", trial: 389, asc: false, startSignal: "2013-01-31", P0: { n: 30, keepRank: 60, a: 36, minA: 30, b: 12, minB: 0 }, nbs: [...N, ["직전 24개월", { a: 24, minA: 20, b: 8 }], ["직전 48개월", { a: 48, minA: 40, b: 16 }]] },
  // H4 자본이득 과잉: 회전율 가중 평균 가격 대비 괴리, 창 252(202). 높은 순.
  CGO1: { id: "CGO1", name: "자본이득 과잉", trial: 391, asc: false, startSignal: "2011-01-31", P0: { n: 30, keepRank: 60, a: 252, minA: 202, b: 0, minB: 0 }, nbs: [...N, ...W] },
  // H5~H10 재무(C-2 구간, 시작 월말은 axdata 60% 기준)
  SGR1: { id: "SGR1", name: "매출 성장률", trial: 393, asc: false, startSignal: "2016-05-31", P0: FIN_P0, nbs: FIN_NB },
  LEV1: { id: "LEV1", name: "부채비율", trial: 395, asc: true, startSignal: "2016-05-31", P0: FIN_P0, nbs: FIN_NB },
  AGR1: { id: "AGR1", name: "자산 성장률", trial: 397, asc: true, startSignal: "2018-06-29", P0: FIN_P0, nbs: FIN_NB },
  OPM1: { id: "OPM1", name: "영업이익률", trial: 399, asc: false, startSignal: "2018-07-31", P0: FIN_P0, nbs: FIN_NB },
  ATO1: { id: "ATO1", name: "자산회전율", trial: 401, asc: false, startSignal: "2018-07-31", P0: FIN_P0, nbs: FIN_NB },
  SP1: { id: "SP1", name: "매출/시가총액", trial: 403, asc: false, startSignal: "2018-07-31", P0: FIN_P0, nbs: FIN_NB },
};
