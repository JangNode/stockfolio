// 코어 확장 CW1(347)·CW2(348) 기준값. 사용자 지정 2026-12-02. 사전등록: docs/research/corewide-prereg.md (첫 시험 전 커밋).
// 값은 첫 시험 전에 고정했고 결과를 보고 바꾸지 않는다(구현의 논리 결함만 사유를 기록하고 고친다).
export const CW_FIRST_TRIAL = 347;
export const CW_PRIOR_TESTS = 346;
/** 게이트 F 참고선: 1 − 0.05 ÷ (이번 사전등록의 후보 수 2). 판정 기준 자체(백분위 ≥ 95)는 바뀌지 않는다. */
export const CW_F_DENOMINATOR = 2;
/** n: 코어 종목 수(월말 K200P(PIT) 시총 상위 n종목, 시총 비율 가중), cap: 코어 안 한 종목 상한(초과분은 나머지에 시총 비율로 재배분, 상한 반복 적용). */
export interface CwP { n: number; cap: number }
export const CW_P0: CwP = { n: 5, cap: 0.5 };
/** 게이트 D 이웃값(사용자 지정): 코어 종목 수 3·8(상한 50% 유지). */
export const CW_NB: [string, Partial<CwP>][] = [["코어 3종목", { n: 3 }], ["코어 8종목", { n: 8 }]];
/** 사전 점검·정보용 기록(시험 표준 = K200P 17건 보정 + 의심 종목-일 0% 처리, 시작 2011-02-01 틀). DS13L·RM1SC의 삼성전자·SK하이닉스 수익 0 CAGR은 ds15/trendhold 요약의 정보용 값. */
export const CW_REF = { ds6Full: [11.7, 39.15], ds13l: [12.47, 37.91], rm1sc: [13.48, 34.87], bench: [7.45, 42.03], ds13lZero: 3.63, rm1scZero: 4.83 } as const;
export const CW_START_SIGNAL = "2011-01-31";
export const CW_START_FIRST_FILL = "2011-02-01";
/** 게이트 F 무작위 대조: 월말마다 K200P(PIT) 시총 상위 CW_F_POOL종목 중 n종목을 무작위로 코어로 삼는다(같은 비중·교체 규칙). 시드는 다른 시험과 같은 값, 1,000회. */
export const CW_F_POOL = 20;
export const CW_F_SEED = 20261022;
export const CW_F_DRAWS = 1000;
/** 사전 점검: 불변식 일별 수익률 허용 오차(%p), 월말 독립 재계산 표본 수. */
export const CW_INVARIANT_TOL = 1e-9;
export const CW_RECALC_MONTHS = 20;
export const CW_SHIFTS = [5, 10] as const;
