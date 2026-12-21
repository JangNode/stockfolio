// FIP1 원리 검증(정보용, 시험 번호 없음) 기준값. 사전등록: docs/research/fip1-theory-prereg.md (결과를 보기 전에 고정). 값을 바꾸려면 새 사전등록이 필요하다.
/** 직전 수익 창(거래일): FIP1 신호 창과 같다(FIP1_P0.a = 252). 출처: lib/fip1cForwardConfig.ts. */
export const FT_PRET_DAYS = 252;
/** 직전 수익 분위 수(P1·P2). 출처: 사용자 지시 2026-12-21("직전 수익 5분위 × FIP 3분위"). */
export const FT_PRET_QUINTILES = 5;
/** 각 직전 수익 분위 안에서 FIP 신호값으로 나누는 분위 수(P1·P2). 같은 출처. */
export const FT_FIP_TERCILES = 3;
/** 판정 기준 t값(양측 약 5%). 출처: 통계 관례. 다섯 예측 × 두 구간을 따로 판정하며 다중 검정 보정은 하지 않는다(사전등록 §6). */
export const FT_T_CRIT = 2.0;
/** 월별 회귀 계수·월별 스프레드의 Newey-West 지연 수(1개월 선행 수익은 겹치지 않아 짧게). */
export const FT_NW_LAGS_MONTHLY = 3;
/** P3 누적 경로 개월 수와 그 t값의 Newey-West 지연 수(12개월 누적은 12개월 겹침). 출처: 사용자 지시 "1~12개월 누적 경로". */
export const FT_PATH_MONTHS = 12;
export const FT_NW_LAGS_PATH = 12;
/** P3 선정 종목 수: 각 전략의 기준 종목 수 그대로(FIP1 30 = FIP1_P0.n, RM1 20 = B5_RM_P0.n). 출처: lib/fip1cForwardConfig.ts, lib/batch5Config.ts. */
export const FT_P3_N_FIP1 = 30;
export const FT_P3_N_RM1 = 20;
/** P3 "여러 달에 걸쳐 나옴": 12개월 누적 초과수익 중 첫 1개월 이후에 쌓인 몫의 하한. */
export const FT_P3_POST1_SHARE_MIN = 0.5;
/** P3 "빨리 되돌려지지 않음": 12개월째 누적이 경로 최고점의 이 비율 이상(되돌림 20% 이내). */
export const FT_P3_KEEP_MIN = 0.8;
/** P3 "틀림" 판정: 12개월째 누적이 경로 최고점의 이 비율 미만이면(절반 넘게 되돌림) 틀림. */
export const FT_P3_WRONG_KEEP = 0.5;
/** P4 관심 지표: 60거래일 평균 거래대금 ÷ 시총(2011~2026), 시총이 없는 2001~2010은 60일 평균 거래대금. 출처: scripts/fip1Mech.ts의 회전율 정의. */
export const FT_TURN_DAYS = 60;
/** P4 관심이 적은 쪽: 그 달 지표 하위 이 비율(중앙값 아래). */
export const FT_LOW_ATTN_FRAC = 0.5;
/** P5 급반등 달: 신호일까지 직전 252거래일 지수 수익 < 0 이면서 보유 달 지수 수익 ≥ 이 값. 출처: 사용자 지시("직전 12개월 코스피200 하락 + 이번 달 급등"), 임계 +5%는 사전등록 §5에서 고정. */
export const FT_P5_BEAR_DAYS = 252;
export const FT_P5_REBOUND_MIN = 0.05;
/** P5 급반등 달이 이보다 적으면 그 구간은 판정하지 않는다(불분명). */
export const FT_P5_MIN_EVENTS = 4;
/** 가격 표준 점검: 신호값 독립 재계산 월 수와 허용 오차. 출처: scripts/holdoutSig.ts HSIG_RECALC 값과 같은 방식. */
export const FT_RECALC_MONTHS = 24;
export const FT_RECALC_TOL = 1e-12;
