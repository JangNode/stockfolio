// 코어 이동평균 필터 CF1(345)·CF2(346) 기준값. 사용자 지정 2026-12-02. 사전등록: docs/research/corefilter-prereg.md (첫 시험 전 커밋).
// 값은 첫 시험 전에 고정했고 결과를 보고 바꾸지 않는다(구현의 논리 결함만 사유를 기록하고 고친다).
export const CF_FIRST_TRIAL = 345;
export const CF_PRIOR_TESTS = 344;
/** 게이트 F 참고선: 1 − 0.05 ÷ (이번 사전등록의 후보 수 2). 판정 기준 자체(백분위 ≥ 95)는 바뀌지 않는다. */
export const CF_F_DENOMINATOR = 2;
/**
 * win: 이동평균 거래일 수(당일 포함 종가 행 평균, TC2와 같은 정의), buf: 완충 폭(종가가 이동평균 × (1 + buf)보다 위면 "보유", × (1 − buf)보다 아래면 "현금", 그 사이는 직전 상태 유지),
 minValidFrac: 이동평균 기간 중 종가 행이 있어야 하는 최소 비율(TC2와 같은 0.8; 모자라면 그날은 상태를 바꾸지 않는다).
 */
export interface CfP { win: number; buf: number; minValidFrac: number }
export const CF_P0: CfP = { win: 200, buf: 0.02, minValidFrac: 0.8 };
/** 게이트 D 이웃값(사용자 지정): 완충 구간 0%·4%, 이동평균 150일·250일. */
export const CF_NB: [string, Partial<CfP>][] = [["완충 0%", { buf: 0 }], ["완충 4%", { buf: 0.04 }], ["이동평균 150일", { win: 150 }], ["이동평균 250일", { win: 250 }]];
/** 사전 점검 재현 기록(시험 표준 = K200P 17건 보정 + 의심 종목-일 0% 처리, 시작 2011-02-01 틀, 연속 CAGR / MDD %). 출처: ds15-summary.md·trendhold-summary.md(DS6 11.40은 2011-02-01 틀, 11.70은 2011-01-04 틀). */
export const CF_REF = { ds6Full: [11.7, 39.15], ds13l: [12.47, 37.91], rm1sc: [13.48, 34.87], bench: [7.45, 42.03] } as const;
/** 평가 시작: 신호 시작일과 첫 체결(수익 집계) 시작일(DS13·RM1SC 시험과 같은 틀). */
export const CF_START_SIGNAL = "2011-01-31";
export const CF_START_FIRST_FILL = "2011-02-01";
/** 게이트 F 무작위 대조: 코어 보유 구간(종목별 연속 편입 기간) 안에서 실제 상태열을 무작위 순환 이동한다. 시드는 다른 시험과 같은 값, 반복 횟수 1,000. */
export const CF_F_SEED = 20261022;
export const CF_F_DRAWS = 1000;
/** 사전 점검: 필터 상태 독립 재계산은 전환 전수, 불변식은 일별 수익률 최대 차이 허용 오차(%p). */
export const CF_INVARIANT_TOL = 1e-9;
/** 정보용: 월 신호일 앞당김 거래일 수. */
export const CF_SHIFTS = [5, 10] as const;
