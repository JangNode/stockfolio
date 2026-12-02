// 순발행(주식 수 변화) 시험 NS1(351)·NS1C(352) 기준값. 사용자 지정 2026-12-02. 사전등록: docs/research/netissue-prereg.md (첫 시험 전 커밋).
// 값은 첫 시험 전에 고정했고 결과를 보고 바꾸지 않는다(구현의 논리 결함만 사유를 기록하고 고친다).
export const NS_FIRST_TRIAL = 351;
export const NS_PRIOR_TESTS = 350;
/** 게이트 F 참고선: 1 − 0.05 ÷ (이번 사전등록의 후보 수 2). 판정 기준 자체(백분위 ≥ 95)는 바뀌지 않는다. */
export const NS_F_DENOMINATOR = 2;
/**
 * n: 보유 종목 수(동일 비중), keepRank: 기존 보유 종목은 순위가 이 값 이내면 유지, win: 순발행 창(거래일) = ln(대리 주식 수 t) − ln(대리 주식 수 t−win).
 * 대리 주식 수 = 시가총액(원) ÷ 수정 종가(분할·병합 조정만 적용한 종가, 가격 보정·중립화 제외). 이력이 win거래일 미만인 종목은 제외.
 */
export interface NsP { n: number; keepRank: number; win: number }
export const NS1_P0: NsP = { n: 30, keepRank: 60, win: 252 };
/** 게이트 D 이웃값(사용자 지정 정의에서 한 번에 한 값만 바꾼다): 종목 수 20·40, 창 126·504거래일. 유지 순위는 항상 60. */
export const NS1_NB: [string, Partial<NsP>][] = [["종목 수 20", { n: 20 }], ["종목 수 40", { n: 40 }], ["창 126거래일", { win: 126 }], ["창 504거래일", { win: 504 }]];
/** 순발행 절댓값이 이 값 미만이면 0(같은 값)으로 본다 — 상장주식수가 그대로여도 나눗셈 부동소수 오차가 1e-15 수준으로 남는다. */
export const NS_TIE_EPS = 1e-6;
/** 분할·병합 조정 이벤트일에 대리값이 이 비율을 넘게 불연속인 종목(조정 이벤트 판정과 상장주식수 반영 시점이 어긋난 데이터 결함)은 그 이벤트가 창에 들어 있는 동안 계산 불가로 제외한다. */
export const NS_GLITCH_TOL = 0.01;
/** 창 시작·끝 날짜에 가격 행이 없을 때 그 날짜 이전으로 거슬러 올라가 찾는 최대 거래일 수(없으면 그 종목은 제외). */
export const NS_ROW_LOOKBACK = 20;
/** 비교용 참조값(앞선 기록): DS6 전역 재현선 · DS13L · RM1SC · 069500(2011-02-01 틀), 두 종목(삼성전자·SK하이닉스) 수익 0일 때 CAGR. */
export const NS_REF = { ds6Full: [11.7, 39.15], ds13l: [12.47, 37.91], rm1sc: [13.48, 34.87], bench: [7.45, 42.03], ds13lZero: 3.63, rm1scZero: 4.83 } as const;
export const NS_START_SIGNAL = "2011-01-31";
export const NS_START_FIRST_FILL = "2011-02-01";
/** 1단계 점검(시험 아님) 기준: 분할 사례 수, 증자·소각 사례 수(종류별), 분할 연속성 허용(±), 증자·소각 방향 판정 임계(대리값 변화 절댓값 이상), 증자·소각 관측 창(달력일), 방향 틀림 정지 비율. */
export const NS_CHK_SPLIT_CASES = 10;
export const NS_CHK_EVENT_CASES = 5;
export const NS_CHK_SPLIT_TOL = 0.01;
export const NS_CHK_DIR_MIN = 0.005;
export const NS_CHK_WINDOW_DAYS = 120;
export const NS_CHK_STOP_WRONG_FRAC = 0.2;
export const NS_CHK_SPLIT_AFTER_ROWS = [3, 5] as const;
/** 사전 점검: 순발행 독립 재계산 월말 수·시드, 불변식 허용오차. */
export const NS_RECALC_MONTHS = 20;
export const NS_RECALC_SEED = 20261203;
export const NS_INVARIANT_TOL = 1e-9;
/** 정보용: 월 신호일 앞당김 거래일 수. */
export const NS_SHIFTS = [5, 10] as const;
