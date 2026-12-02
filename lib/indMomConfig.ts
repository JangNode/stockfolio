// 업종 모멘텀 종목 구성 시험 IM1(349)·IM1C(350) 기준값. 사용자 지정 2026-12-02. 사전등록: docs/research/indmom-prereg.md (첫 시험 전 커밋).
// 값은 첫 시험 전에 고정했고 결과를 보고 바꾸지 않는다(구현의 논리 결함만 사유를 기록하고 고친다).
export const IM_FIRST_TRIAL = 349;
export const IM_PRIOR_TESTS = 348;
/** 게이트 F 참고선: 1 − 0.05 ÷ (이번 사전등록의 후보 수 2). 판정 기준 자체(백분위 ≥ 95)는 바뀌지 않는다. */
export const IM_F_DENOMINATOR = 2;
/** 업종 = DART induty_code(현재값 하나) 앞 KSIC_LEN자리(이 저장소 관례의 "대분류" = KSIC 중분류 2자리). */
export const IM_KSIC_LEN = 2;
/**
 * nSec: 고르는 상위 업종 수(업종별 비중 1/nSec), nStock: 업종 안 시총 상위 종목 수(업종 안 동일 비중), from·skip: 업종 수익률 창 = 신호일 c의 거래일 기준 c−from ~ c−skip,
 * minSec: 업종 수익률 계산에 쓸 수 있는 종목이 이 수 미만이면 그 업종 제외, keepRank: 기존 보유 업종은 순위가 이 값 이내면 유지.
 */
export interface ImP { nSec: number; nStock: number; from: number; skip: number; minSec: number; keepRank: number }
export const IM1_P0: ImP = { nSec: 3, nStock: 5, from: 252, skip: 21, minSec: 3, keepRank: 5 };
/** 게이트 D 이웃값(사용자 지정 정의에서 한 번에 한 값만 바꾼다): 상위 업종 2·4개, 창 t−126~t−21. 유지 순위는 항상 5. */
export const IM1_NB: [string, Partial<ImP>][] = [["상위 업종 2개", { nSec: 2 }], ["상위 업종 4개", { nSec: 4 }], ["창 t-126~t-21", { from: 126 }]];
/** 창 시작·끝 날짜에 가격 행이 없을 때 그 날짜 이전으로 거슬러 올라가 찾는 최대 거래일 수(없으면 그 종목은 업종 수익률에서 제외). */
export const IM_ROW_LOOKBACK = 20;
/** 비교용 참조값(앞선 기록, 2011-02-01 틀): DS6 연속 전체(시작 2011-01-04 틀) · DS13L · RM1SC · 069500, 두 종목(삼성전자·SK하이닉스) 수익 0일 때 CAGR. */
export const IM_REF = { ds6Full: [11.7, 39.15], ds13l: [12.47, 37.91], rm1sc: [13.48, 34.87], bench: [7.45, 42.03], ds13lZero: 3.63, rm1scZero: 4.83 } as const;
/** 신호 시작일(= RM1·DS13L 첫 신호일, 첫 체결 2011-02-01). 업종 분류 보유율이 전 기간 100%라 업종 데이터 제약이 없다. */
export const IM_START_SIGNAL = "2011-01-31";
export const IM_START_FIRST_FILL = "2011-02-01";
/** 사전 점검 무작위 월말 수(업종 수익률·선정 독립 재계산), 시드. */
export const IM_RECALC_MONTHS = 20;
export const IM_RECALC_SEED = 20261202;
/** 정보용: 월 신호일 앞당김 거래일 수. */
export const IM_SHIFTS = [5, 10] as const;
/** 정지 조건(1단계, 사용자 지정): 업종 수 하한, 3종목 미만 업종-월 비율 상한, 소멸 종목 분류 누락 상한(%). */
export const IM_STOP_MIN_SECTORS = 10;
export const IM_STOP_SMALL_SECTOR_MONTH_FRAC = 0.5;
export const IM_STOP_DEAD_MISSING_PCT = 10;
export const IM_INVARIANT_TOL = 1e-9;
