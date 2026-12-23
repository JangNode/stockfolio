// 실전 소액 기준(PROTOCOL §4 "실전 기준"·관문 J, 2026-12-21 사용자 지시) 기준값. 사전등록: docs/research/small-fip1c-prereg.md §3~§4(첫 시험 전 커밋 d4e654d).
// 값은 첫 시험 전에 고정했고 결과를 보고 바꾸지 않는다(구현의 논리 결함만 사유를 기록하고 고친다).

/** 소액 계좌 금액(원). 출처: 사용자 지시(2026-12-21) "100만·300만·500만·1,000만 원". */
export const SA_ACCOUNTS = [1_000_000, 3_000_000, 5_000_000, 10_000_000] as const;
/** 관문 J에서 필수 통과 계좌 금액(나머지는 결과 보고). 출처: 같은 지시 "1,000만 원은 필수 통과". */
export const SA_REQUIRED_ACCOUNT = 10_000_000;
/** 매수 가능 조건: 신호일 종가 기준 1주 가격이 계좌 평가액의 이 비율을 넘으면 매수 불가. 출처: 같은 지시 "15%". */
export const SA_BUYABLE_FRAC = 0.15;
/** 총 보유 종목 상한(코어 포함). 출처: 같은 지시 "8종목 이하". */
export const SA_MAX_STOCKS = 8;
/** 소액판 코어 종목 수·위성 종목 수·위성 유지 순위(= 위성 종목 수 × 2, FIP1 30·60과 같은 비율). 출처: 같은 지시 "코어 상위 2 + 위성 FIP1 상위 6(유지 순위 비율 유지)". */
export const SA_CORE_N = 2;
export const SA_SAT_N = 6;
export const SA_SAT_KEEP = 12;
/** 관문 J ①: 목표 비중과의 평균 오차 상한(%p). 출처: 같은 지시 "5%p 이하". */
export const SA_J_MAX_AVG_ERR_PP = 5;
/** 관문 J ②: 0주 종목 월평균 상한(개). 출처: 같은 지시 "0.5개 이하". */
export const SA_J_MAX_ZERO_PER_MONTH = 0.5;
/** 관문 J ③: 1주 단위 계좌 CAGR이 정확 비중 대비 이만큼(%p) 이상 낮으면 불통과. 출처: 같은 지시 "1%p 이상 낮지 않을 것". */
export const SA_J_MAX_CAGR_GAP_PP = 1;
/** 주수 비교 허용 오차(원 종가 대비 수정 종가 비율의 부동소수점 잔여 처리용). 비즈니스 값 아님. */
export const SA_EPS_SHARES = 1e-6;
/** 1판 시뮬레이터(lib/smallAcctSim.ts)를 돌릴 수 있는 실행 모드. 결함(옛 시총 재사용·코어 0주 반복 교체)이 남아 있어 회차 20 FIPS1·FIPS1C 재현에만 쓴다. 출처: PROTOCOL §9-12(2026-12-24 사용자 결정). 새 모드를 넣지 않는다. */
export const SA1_REPRO_MODES: readonly string[] = ["axsmallpre", "axsmall"];
