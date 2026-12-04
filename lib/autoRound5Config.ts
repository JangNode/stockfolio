// 자동 연구 회차 5(시험 425~444) 기준값. 사전등록: docs/research/queue-20261207.md (첫 시험 전 커밋).
// 값은 첫 시험 전에 고정했고 결과를 보고 바꾸지 않는다(구현의 논리 결함만 사유를 기록하고 고친다). 파라미터 형식(AxP)·공통 상수(AX_*)·허용 오차(AX2_RECALC_REL_TOL)는 회차 1~4와 같다.
import type { AxP, AxHyp } from "./autoRound1Config";

const N: [string, Partial<AxP>][] = [["종목 수 20", { n: 20 }], ["종목 수 40", { n: 40 }]];
/** 창 60 기본 가설의 창 45·75 이웃(minA = 창 × 0.8 올림). */
const W60: [string, Partial<AxP>][] = [["창 45거래일", { a: 45, minA: 36 }], ["창 75거래일", { a: 75, minA: 60 }]];
const FIN_P0: AxP = { n: 30, keepRank: 60, a: 400, minA: 0, b: 0, minB: 0 };
const FIN_NB: [string, Partial<AxP>][] = [...N, ["최대 경과일 300", { a: 300 }], ["최대 경과일 500", { a: 500 }]];

/** 공매도 가설 id(시험 전에 공매도 거래 파일을 읽어야 한다). */
export const AX5_SHORT_IDS = ["SVR1", "SVD1", "SVX1"] as const;
/** 재무 가설 id(회차 4와 같은 보강 재무 로딩). */
export const AX5_FIN_IDS = ["OPS1", "DOI1", "OQM1", "NIG1", "OAR1"] as const;
/** 가격·거래대금 가설 id. */
export const AX5_PX_IDS = ["TRN1", "RWM1"] as const;
/** 공매도 신호 창 안에 공매도 거래(수량 > 0)가 있는 날의 최소 비율: 부분 금지 기간(코스피200·코스닥150만 허용)에 허용되지 않은 종목의 창을 제외하는 규칙. */
export const AX5_MIN_NONZERO_FRAC = 0.9;
/** 직전 값 유지: 금지·부분 금지로 창이 무효인 신호일은 같은 종목의 가장 최근 유효 월말 신호값을 쓴다(최대 이 개월 수까지 거슬러 올라감). */
export const AX5_CARRY_MAX_MONTHS = 24;
/** SVX1: 일별 공매도 거래대금 비중이 이 값(%) 이상인 날을 '공매도 집중일'로 센다. */
export const AX5_SPIKE_PCT = 10;
/** SVD1: 단기 창(거래일, 최소 유효일 = 단기 창 × 0.8 올림). */
export const AX5_SHORT_B = 20;
export const AX5_SHORT_B_MIN = 16;
/** 시작 월말: 공매도 거래 파일 시작(2016-06-01) 뒤 신호 창 75거래일이 처음 채워지는 월말. */
export const AX5_SHORT_START = "2016-09-30";
/** 재무 가설 시작 월말(보강 재무 K200P(PIT) 월말 계산 가능 비율 60% 유지, 시험 전 점검 결과로 queue-20261207.md에 고정). */
export const AX5_FIN_START: Record<string, string> = { OPS1: "2014-09-30", DOI1: "2011-04-29", OQM1: "2012-08-31", NIG1: "2011-05-31", OAR1: "2016-08-31" };
export const AX5_HYPS: Record<string, AxHyp> = {
  // 공매도(거래 기준, 잔고 자료 없음) — 시작 2016-09-30, C-2 구간
  SVR1: { id: "SVR1", name: "공매도 거래 비중", trial: 425, asc: true, startSignal: AX5_SHORT_START, P0: { n: 30, keepRank: 60, a: 60, minA: 48, b: 0, minB: 0 }, nbs: [...N, ...W60] },
  SVD1: { id: "SVD1", name: "공매도 비중 변화", trial: 427, asc: true, startSignal: AX5_SHORT_START, P0: { n: 30, keepRank: 60, a: 60, minA: 48, b: AX5_SHORT_B, minB: AX5_SHORT_B_MIN }, nbs: [...N, ...W60] },
  SVX1: { id: "SVX1", name: "공매도 집중일 비율", trial: 429, asc: true, startSignal: AX5_SHORT_START, P0: { n: 30, keepRank: 60, a: 60, minA: 48, b: 0, minB: 0 }, nbs: [...N, ...W60] },
  // 재무(보강)
  OPS1: { id: "OPS1", name: "영업이익률 안정성", trial: 431, asc: true, startSignal: AX5_FIN_START.OPS1, P0: FIN_P0, nbs: FIN_NB },
  DOI1: { id: "DOI1", name: "영업이익 성장", trial: 433, asc: false, startSignal: AX5_FIN_START.DOI1, P0: FIN_P0, nbs: FIN_NB },
  OQM1: { id: "OQM1", name: "분기 영업이익 개선", trial: 435, asc: false, startSignal: AX5_FIN_START.OQM1, P0: FIN_P0, nbs: FIN_NB },
  NIG1: { id: "NIG1", name: "순이익 성장", trial: 437, asc: false, startSignal: AX5_FIN_START.NIG1, P0: FIN_P0, nbs: FIN_NB },
  OAR1: { id: "OAR1", name: "총자산 영업이익률", trial: 439, asc: false, startSignal: AX5_FIN_START.OAR1, P0: FIN_P0, nbs: FIN_NB },
  // 가격·거래대금
  TRN1: { id: "TRN1", name: "거래대금 회전율", trial: 441, asc: true, startSignal: "2011-01-31", P0: { n: 30, keepRank: 60, a: 60, minA: 48, b: 0, minB: 0 }, nbs: [...N, ...W60] },
  RWM1: { id: "RWM1", name: "월간 상대강도 승률", trial: 443, asc: false, startSignal: "2013-01-31", P0: { n: 30, keepRank: 60, a: 36, minA: 30, b: 0, minB: 0 }, nbs: [...N, ["직전 24개월", { a: 24, minA: 20 }], ["직전 48개월", { a: 48, minA: 40 }]] },
};
