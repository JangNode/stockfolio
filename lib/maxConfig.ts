// MAX(복권형 급등) 시험 MX1(353)·MX1C(354) 기준값. 사용자 지정 2026-12-03. 사전등록: docs/research/max-prereg.md (첫 시험 전 커밋).
// 값은 첫 시험 전에 고정했고 결과를 보고 바꾸지 않는다(구현의 논리 결함만 사유를 기록하고 고친다).
export const MX_FIRST_TRIAL = 353;
export const MX_PRIOR_TESTS = 352;
/** 게이트 F 참고선: 1 − 0.05 ÷ (이번 사전등록의 후보 수 2). 판정 기준 자체(백분위 ≥ 95)는 바뀌지 않는다. */
export const MX_F_DENOMINATOR = 2;
/**
 * n: 보유 종목 수(동일 비중), keepRank: 기존 보유 종목은 순위가 이 값 이내면 유지, win: MAX 창(거래일, 신호일 포함 직전 win거래일),
 * top: 창 안 일간 수익률 중 큰 쪽 top개의 평균이 MAX, minRows: 창 안에 가격 행이 있는 날이 이 수 미만이면 제외.
 */
export interface MxP { n: number; keepRank: number; win: number; top: number; minRows: number }
export const MX1_P0: MxP = { n: 30, keepRank: 60, win: 21, top: 5, minRows: 15 };
/** 게이트 D 이웃값(사용자 지정 정의에서 한 번에 한 값만 바꾼다): 상위 1개·3개 평균, 창 42거래일. 창을 바꾸면 최소 행 수도 같은 비율(15/21)로 30으로 맞춘다. 유지 순위는 항상 60. */
export const MX1_NB: [string, Partial<MxP>][] = [["상위 1개(최댓값)", { top: 1 }], ["상위 3개 평균", { top: 3 }], ["창 42거래일", { win: 42, minRows: 30 }]];
/** 비교용 참조값(앞선 기록): DS6 전역 재현선 · DS13L · RM1SC · 069500(2011-02-01 틀), 두 종목(삼성전자·SK하이닉스) 수익 0일 때 CAGR. */
export const MX_REF = { ds6Full: [11.7, 39.15], ds13l: [12.47, 37.91], rm1sc: [13.48, 34.87], bench: [7.45, 42.03], ds13lZero: 3.63, rm1scZero: 4.83 } as const;
export const MX_START_SIGNAL = "2011-01-31";
export const MX_START_FIRST_FILL = "2011-02-01";
/** 사전 점검: MAX 독립 재계산 월말 수·시드, 불변식 허용오차. */
export const MX_RECALC_MONTHS = 20;
export const MX_RECALC_SEED = 20261204;
export const MX_INVARIANT_TOL = 1e-9;
/** 정보용: 월 신호일 앞당김 거래일 수. */
export const MX_SHIFTS = [5, 10] as const;
