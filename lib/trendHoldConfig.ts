// 신고가 돌파 보유 WR1(343)·WR1C(344) 기준값. 사용자 지정 2026-11-29. 사전등록: docs/research/trendhold-prereg.md (첫 시험 전 커밋).
// 값은 첫 시험 전에 고정했고 결과를 보고 바꾸지 않는다(구현의 논리 결함만 사유를 기록하고 고친다).
export const WR_FIRST_TRIAL = 343;
export const WR_PRIOR_TESTS = 342;
/** 게이트 F 참고선: 1 − 0.05 ÷ (이번 사전등록의 후보 수 2). 판정 기준 자체(백분위 ≥ 95)는 바뀌지 않는다. */
export const WR_F_DENOMINATOR = 2;
/**
 * win: 신고가 창(직전 거래일 수, 당일 제외), minValid: 창 안 최소 가격 행 수, stop: 진입 후 최고 종가 대비 청산 폭, slots: 최대 보유 종목 수.
 * 신호 = 오늘 종가 > 직전 win거래일 최고 종가. 진입 = 다음 거래일 종가에 min(평가액 × WR_CAP, 현금). 청산 = 종가 ≤ 진입 후 최고 종가 × (1 − stop) → 다음 거래일 종가 전량. 다른 청산·재조정 없음.
 * minValid는 TS1과 같은 비율(252일 창 230행 = 91.3%, 189일 창 173행, 315일 창 288행).
 */
export interface WrP { win: number; minValid: number; stop: number; slots: number }
export const WR1_P0: WrP = { win: 252, minValid: 230, stop: 0.25, slots: 20 };
/** 종목당 진입 비중(진입 체결일 평가액 대비). */
export const WR_CAP = 0.05;
/** 게이트 D 이웃값(사용자 지정): 청산 −20%·−30%, 신고가 창 189·315거래일. */
export const WR_NB: [string, Partial<WrP>][] = [["청산 −20%", { stop: 0.2 }], ["청산 −30%", { stop: 0.3 }], ["신고가 창 189일", { win: 189, minValid: 173 }], ["신고가 창 315일", { win: 315, minValid: 288 }]];
/** WR1C = 코어(DS6 코어) 40% + WR1 60%. 월 리밸런스에서 코어:WR1 비율만 맞춘다(WR1 내부 종목은 건드리지 않음). 가중치는 [코어, WR1]. */
export const WR1C_W: [number, number] = [0.4, 0.6];
/** 평가 틀: 신호 판단 시작 신호일(이 날 종가까지 판단, 첫 체결은 다음 거래일 = 2011-02-01). HM1·RM1·RM1SC와 같은 틀. */
export const WR_START_SIGNAL = "2011-01-31";
export const WR_START_FIRST_FILL = "2011-02-01";
/**
 * 사전 점검 재현 기록(시작 2011-02-01 틀, 연속 CAGR / MDD %, 보정 + 0% 처리 표준).
 * 출처: DS6 = ds13-summary.md(2011-01-04 틀 연속 전체, 환경 확인 줄과 같음), HM1 = high52-summary.md(6.43 / 57.52, 069500 7.45 / 42.03), RM1SC = ds15 사전 점검 표준(stop-summary.md).
 */
export const WR_REF = { ds6: [11.7, 39.15], hm1: [6.43, 57.52], bench: [7.45, 42.03], rm1sc: [13.48, 34.87] } as const;
/** 독립 재계산 표본 수(사용자 지정: 진입 200건, 청산 200건). */
export const WR_RECALC_ENTRIES = 200;
export const WR_RECALC_EXITS = 200;
/** 같은 날 신호 다수 시 시총 순 채움 대조 일수. */
export const WR_RECALC_PRIORITY_DAYS = 200;
