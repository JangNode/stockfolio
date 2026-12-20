/**
 * FIP1C(코어 40% + FIP1 60%) 운영 스크리닝 기준값.
 *
 * 정의 출처: 연구 브랜치 claude/ma-v3-portfolio-cap-run의 docs/research/fip1c-forward-freeze.md §1
 * (정의 동결 커밋 24b8947, 사용자 승인 2026-12-03). 연구 포워드 도구(lib/ds13Engine.ts의 FIP1·fipList·pickKeep·
 * simCore, lib/rebalSim.ts, scripts/researchHarness.ts)의 값을 그대로 옮겼다. 정의를 바꾸려면 연구 쪽 동결 문서부터
 * 바뀌어야 한다 — 이 파일만 고치지 않는다.
 *
 * 화면 표시는 "검증 중인 후보(포워드 관찰 중)"이며 매매 권유가 아니다.
 */

// ---- FIP1 위성(60%) ----
/** 보유 종목 수(동일 비중 1/30). 연구 FIP1_P0.n */
export const FIP1C_FIP1_N = 30;
/** 기존 보유 종목은 신호 순위가 이 값 이내면 유지(pickKeep). 연구 FIP1_P0.keepRank */
export const FIP1C_FIP1_KEEP_RANK = 60;
/** 신호 창: 신호일 포함 직전 252거래일. 연구 FIP1_P0.a */
export const FIP1C_FIP1_WINDOW_DAYS = 252;
/** 창 안 유효 일간 수익률 표본이 이보다 적으면 그 신호일엔 제외. 연구 FIP1_P0.minA */
export const FIP1C_FIP1_MIN_SAMPLES = 202;
/** K200P(PIT): 월말 시장 구분 KOSPI ∩ 제외 규칙 통과 ∩ 그날 가격 행 있음, 시총 상위 200. 연구 rank200 */
export const FIP1C_UNIVERSE_N = 200;
/** 화면·저장용 후보 순위 깊이(유지 순위 60 = 2 × 30). 연구 FIP1CF_CAND_DEPTH */
export const FIP1C_CANDIDATE_DEPTH = 60;

// ---- 코어(40%) ----
/** 계좌 대비 코어 비중(나머지 60%가 FIP1). 연구 B5_CORE_W */
export const FIP1C_CORE_WEIGHT = 0.4;
/** 코어 종목 수(KOSPI 시총 상위 2, 시총 비율). 연구 DS6 코어 coreOf(2, …) */
export const FIP1C_CORE_N = 2;
/** 보유 코어 종목이 이 거래일 수 연속으로 상위 2위 밖이면 교체. 연구 CS_SWAP_CONFIRM_DAYS */
export const FIP1C_CORE_SWAP_CONFIRM_DAYS = 5;
/** 코어 시총 순위표 깊이(상위 2만 쓰지만 연구 megaAt과 같은 깊이로 둔다). 연구 LE_RANK_DEPTH */
export const FIP1C_CORE_RANK_DEPTH = 60;
/** 코어 교체 시 시총 비율에 쓰는 시총: 판단일부터 이 거래일 수만큼 거슬러 첫 양수 시총. 연구 mcapNear */
export const FIP1C_CORE_MCAP_LOOKBACK_DAYS = 10;

// ---- 시뮬레이션 공통(보유 상태를 2011년부터 다시 따라가는 데 필요) ----
/** 가격 시계열 시작 연도와 거래일 달력 시작일. 연구 loadHarness(2010~, 2010-01-01 이후 거래일) */
export const FIP1C_DATA_START_YEAR = 2010;
export const FIP1C_CALENDAR_FROM = "2010-01-01";
/** 코어 시뮬레이션 시작(초기 배분일). 연구 DS89_RUN_START */
export const FIP1C_CORE_RUN_START = "2011-01-03";
/** FIP1 첫 신호일 조건: 달력 인덱스가 이 값 이상인 첫 월말 중 목표가 비지 않은 날(= 2011-01-31). 연구 startOf */
export const FIP1C_FIRST_SIGNAL_MIN_INDEX = 253;
/** 신호일 다음 거래일 종가 체결. 연구 lag 1 */
export const FIP1C_EXEC_LAG = 1;
/** FIP1 매매 슬리피지(편도): 직전 거래일 K200P 구성원 0.1%, 그 밖 0.2%. 연구 B5_BS_SLIP_K200 / B5_BS_SLIP_OTHER */
export const FIP1C_SLIP_K200 = 0.001;
export const FIP1C_SLIP_OTHER = 0.002;
/** 소멸 종목: 마지막 종가 청산, 단 직전 20거래일 중 거래정지 5일 이상이거나 마지막 원 종가 1,000원 미만이면 전액 손실. 연구 DQ_VANISH_* */
export const FIP1C_VANISH_WINDOW_DAYS = 20;
export const FIP1C_VANISH_HALT_DAYS = 5;
export const FIP1C_VANISH_MIN_CLOSE = 1000;
/** 데이터 마지막 날보다 이 일수 이상 앞서 끝난 종목만 소멸로 본다. 연구 FLOW_TILT_ENDED_GRACE_DAYS */
export const FIP1C_ENDED_GRACE_DAYS = 14;

/**
 * 포워드 데이터 표준의 가격 보정 17건(연구 PRICE_CORRECTION=k200p17, 사전등록 k200p-correction-prereg.md 7974b48).
 * 운영 수정 시세에서 그날 수정 수익률이 ret(소수)이 되도록 그날 이전 수정 시세에 같은 계수를 곱한다.
 * ret = KRX Open API 일별매매정보(stk_bydd_trd) 공식 등락률(FLUC_RT)/100 — 연구 k200p-correction-summary.md §2 표.
 */
export const FIP1C_PRICE_OVERRIDES: readonly { code: string; date: string; ret: number }[] = [
  { code: "069260", date: "2010-09-03", ret: 0.0075 },
  { code: "004170", date: "2011-02-01", ret: -0.0278 },
  { code: "010780", date: "2011-07-07", ret: 0.0263 },
  { code: "002240", date: "2014-12-29", ret: 0 },
  { code: "226320", date: "2016-04-26", ret: -0.0011 },
  { code: "027410", date: "2016-11-23", ret: -0.0202 },
  { code: "267270", date: "2017-11-14", ret: 0.0432 },
  { code: "267260", date: "2017-11-17", ret: 0.0173 },
  { code: "267270", date: "2018-11-19", ret: 0.0133 },
  { code: "010620", date: "2018-12-04", ret: 0.0089 },
  { code: "112610", date: "2021-02-08", ret: 0.0566 },
  { code: "285130", date: "2021-10-21", ret: -0.0408 },
  { code: "181710", date: "2021-12-29", ret: -0.0168 },
  { code: "375500", date: "2022-04-08", ret: -0.0248 },
  { code: "214320", date: "2023-11-29", ret: -0.0096 },
  { code: "086280", date: "2024-07-12", ret: -0.0111 },
  { code: "000500", date: "2026-06-30", ret: 0.2251 },
];

// ---- 월말 시장 구분(KOSPI 목록) ----
/**
 * 2010-01~2026-10(마지막 2026-10-23)은 연구 수집 파일(KRX stk_bydd_trd·ksq_bydd_trd 월말, 시장 국면 백필이 이미 읽는 파일)을
 * 첫 실행 때 fip1c_kospi_month_end에 한 번 옮겨 담고(source = research_snapshot), 그 뒤 월말은 신호일마다 KRX stk_bydd_trd 1회로 채운다.
 */
export const FIP1C_KRX_STOCK_URL = "https://data-dbg.krx.co.kr/svc/apis/sto/stk_bydd_trd";
/** KRX KOSPI 응답이 이보다 적으면 이상 응답으로 보고 저장하지 않는다(KOSPI 보통주·우선주 합 900여 종목). */
export const FIP1C_KRX_KOSPI_MIN_ROWS = 700;

// ---- 운영 ----
/** DB 크기 가드(바이트): research_storage_report().db_bytes가 이보다 크면 쓰지 않고 멈춘다(사용자 지시 0.4 GB). */
export const FIP1C_DB_GUARD_BYTES = 0.4 * 1024 ** 3;
/** 화면이 읽는 최근 신호 수(이번 + 직전 비교용). */
export const FIP1C_API_SIGNAL_LIMIT = 6;
/** 다음 거래일·다음 신호일 탐색 범위(일). */
export const FIP1C_CALENDAR_SEARCH_DAYS = 10;

// ---- 전략 관리·스크리닝 연결(사용자 지정 2026-12-20) ----
/** strategies 표의 rule_type. 스크리닝 배치(screen-all-stocks.ts 등)는 lib/strategyVersions.ts 계보에 있는 전략만 돌리므로 이 값은 계보에 넣지 않는다
 * (월 1회 신호는 scripts/fip1c-signal.ts가 따로 계산한다). 화면의 전략 목록만 이 값을 따로 허용한다. */
export const FIP1C_STRATEGY_RULE_TYPE = "fip1c_monthly";
/** 전략 관리·스크리닝 전략 선택 목록에 보이는 이름 */
export const FIP1C_STRATEGY_LABEL = "FIP1C 코어+꾸준한 상승 (월간)";
