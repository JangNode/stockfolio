/**
 * SM3 소액 8종목(관찰) 계좌 기준값(사용자 결정 2026-12-21).
 *
 * 정의 출처: 연구 브랜치 claude/ma-v3-portfolio-cap-run의 docs/research/queue-small.md(회차 21 사전등록, b0fb168) SM3와
 * lib/autoRound21Config.ts SM_HYPS.SM3, 동결 문서 docs/research/sm3-forward-freeze.md. 시뮬레이터는 연구 lib/smallAcctSim2.ts의
 * "1주 단위·매수 가능 조건 적용" 모드(관문 J ①)를 그대로 옮겼다. 정의를 바꾸려면 연구 쪽 동결 문서부터 바뀌어야 한다 — 이 파일만 고치지 않는다.
 *
 * ⚠ 정식 후보가 아니다: 관문 I(2001~2010 신호 확인) 미확인(FIP 슬리브 백분위 87.00 < 95, LV 슬리브는 그 기간 시총 자료가 없어 검증 불가).
 * 관찰용이며 매매 권유가 아니다 — 화면·문서 어디에나 이 표시를 붙인다(SM3_BADGE).
 */
import {
  FIP1C_CORE_N,
  FIP1C_CORE_SWAP_CONFIRM_DAYS,
  FIP1C_CORE_WEIGHT,
  FIP1C_ENDED_GRACE_DAYS,
  FIP1C_FIP1_MIN_SAMPLES,
  FIP1C_FIP1_WINDOW_DAYS,
} from "@/lib/fip1cConfig";

// ---- 표시·식별 ----
/** AI 모의투자 계좌 스타일(paper_portfolios.style / paper_strategies.style). */
export const SM3_PAPER_STYLE = "sm3";
/** strategies 표의 rule_type(스크리닝 배치 계보 밖 — FIP1C와 같은 방식, lib/fip1cConfig.ts FIP1C_STRATEGY_RULE_TYPE 참고). */
export const SM3_STRATEGY_RULE_TYPE = "sm3_small";
export const SM3_STRATEGY_LABEL = "SM3 소액 8종목 (관찰)";
/** AI 모의투자 계좌 이름표 */
export const SM3_PAPER_LABEL = "SM3 소액(관찰)";
/** 화면·문서 공통 배지 문구(사용자 지시 2026-12-21). */
export const SM3_BADGE = "관문 I 미확인, 관찰용, 매매 권유 아님";
/** 마지막 성공·시도 시각(schedule_scrape_status source). */
export const SM3_STATUS_SOURCE = "SM3";

// ---- 시작·금액(사용자 지시 2026-12-21) ----
/** 첫 신호일 2026-12-30(월말) → 첫 체결일 2027-01-04 종가. 빈 계좌로 시작한다(연구 포워드 기록과 같은 정의). */
export const SM3_FIRST_SIGNAL = "2026-12-30";
export const SM3_START = "2027-01-04";
/** 시작 금액(원). 연구 관문 J 1,000만 원 필수 계좌와 같다. */
export const SM3_CAPITAL = 10_000_000;
/** 매수 가능 조건: 신호일 원 종가 1주 가격이 그날 계좌 평가액의 이 비율을 넘으면 후보에서 뺀다. 출처: lib/smallAcctConfig.ts SA_BUYABLE_FRAC(연구, 사용자 지시 "15%"). */
export const SM3_BUYABLE_FRAC = 0.15;
/** 총 보유 종목 상한(코어 포함). 출처: 사용자 지시 "8종목 이하". */
export const SM3_MAX_STOCKS = 8;
/** 주수 비교 허용 오차(원 종가 대비 수정 종가 비율의 부동소수점 잔여 처리용). 비즈니스 값 아님. */
export const SM3_EPS_SHARES = 1e-6;

// ---- 슬리브 구성(연구 SM_HYPS.SM3) ----
/** 코어: 계좌의 40%, 코스피 시총 상위 2종목(FIP1C와 같은 코어). */
export const SM3_CORE_W = FIP1C_CORE_WEIGHT;
export const SM3_CORE_N = FIP1C_CORE_N;
export const SM3_CORE_CONFIRM_DAYS = FIP1C_CORE_SWAP_CONFIRM_DAYS;
/** FIP1 슬리브: 계좌의 30%, 상위 3종목 동일 비중, 유지 순위 6(= 2 × 3). 연구 SM_W_FIP_SPLIT·SM_FIP_N_SPLIT·SM_KEEP_MULT. */
export const SM3_FIP_W = 0.3;
export const SM3_FIP_N = 3;
export const SM3_FIP_KEEP_RANK = 6;
export const SM3_FIP_WINDOW_DAYS = FIP1C_FIP1_WINDOW_DAYS;
export const SM3_FIP_MIN_SAMPLES = FIP1C_FIP1_MIN_SAMPLES;
/** 손절: 진입 후 최고 종가 대비 −20% 이하이면 다음 거래일 종가에 전량 매도, 다음 월말 신호까지(FIP) 또는 쿨다운(LV) 재진입 없음. 연구 SM_STOP. */
export const SM3_STOP = 0.2;
/** LV1 슬리브: 계좌의 30%, 3슬롯(슬롯당 1/3), 앙상블 유지 순위 6. 연구 SM_W_LV_SPLIT·SM_LV_SLOTS·SM_LV_KEEP. */
export const SM3_LV_W = 0.3;
export const SM3_LV_SLOTS = 3;
export const SM3_LV_KEEP_RANK = 6;

// ---- LV1(LE2 + 변동성 목표 20%) 신호(연구 lib/momentumEnsembleConfig.ts LE_CANDS.LE2·LE_LEGS, lib/le2VolTargetConfig.ts) ----
/** 앙상블 풀 = 시총 순위 이 값 이내. 연구 LE_CANDS.LE2.pool */
export const SM3_LV_POOL = 30;
/** 시총 순위가 이 값을 넘으면 매도. 연구 LE_CANDS.LE2.keepCap */
export const SM3_LV_KEEP_CAP = 40;
/** 앙상블 점수 = 세 구간 수익률의 풀 내 백분위 평균. 수익률 = close[i−skip] ÷ close[i−lookback] − 1(종목 자신의 행 번호 i 기준). 연구 LE_LEGS */
export const SM3_LV_LEGS = [
  { name: "3개월", lookback: 63, skip: 5 },
  { name: "6개월", lookback: 126, skip: 5 },
  { name: "12-1개월", lookback: 252, skip: 21 },
] as const;
/** 이 번째 구간(12-1개월) 수익률이 0 이하(엄격)이면 편입하지 않는다. 연구 LE_ENTRY_LEG */
export const SM3_LV_ENTRY_LEG = 2;
/** 시총 순위표 깊이(코어·LV 공용). 연구 LE_RANK_DEPTH·CS_RANK_DEPTH */
export const SM3_RANK_DEPTH = 60;
/** 변동성 목표 σ_target(연), 측정 창(거래일), 연환산 일수, 배율 반올림 자릿수, 조정 밴드. 연구 LV_CANDS.LV1.target·LV_WINDOW·LV_ANNUAL_DAYS·LV_ROUND_DP·LV_BAND */
export const SM3_LV_TARGET_VOL = 0.2;
export const SM3_LV_VOL_WINDOW = 20;
export const SM3_LV_ANNUAL_DAYS = 252;
export const SM3_LV_ROUND_DP = 2;
export const SM3_LV_BAND = 0.2;
/** LV 청산 뒤 재진입 금지 거래일 수, LV 슬리피지(편도). 연구 LS_COOLDOWN_DAYS·L_SLIPPAGE */
export const SM3_LV_COOLDOWN_DAYS = 20;
export const SM3_LV_SLIP = 0.001;

// ---- 데이터 표준(FIP1C 포워드 데이터 표준과 같다) ----
/** 계산에 읽는 Parquet 시작 연도: 첫 신호일(2026-12-30) 앞 252거래일(FIP·LV 12-1개월 구간)보다 이르면 되고, 시작이 고정이라 늘릴 필요가 없다. */
export const SM3_DATA_START_YEAR = 2025;
export const SM3_ENDED_GRACE_DAYS = FIP1C_ENDED_GRACE_DAYS;

// ---- 운영 ----
/** 이 시각(KST)이 지나면 가격 파일에 직전 거래일까지 있어야 한다. 시장 국면 배치가 거래일 10:00에 갱신하고 2분 안에 끝난다(2026-12 실행 기록). */
export const SM3_PRICE_READY_HM = "10:30";
/** 화면이 읽는 최근 상태 행 수. */
export const SM3_API_STATE_LIMIT = 1;
/** 화면 목표 표에서 같은 신호일 목표를 보여주는 계좌 금액(원) — 시작 금액과 같다. */
export const SM3_SCREEN_AMOUNT = SM3_CAPITAL;
