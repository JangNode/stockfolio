/**
 * FIP1C 앱 내부 가상 포트폴리오(AI 모의투자 "FIP1C" 계좌) 기준값(사용자 지정 2026-12-17·12-20). 운영 문서: docs/ops/fip1c-virtual-portfolio.md
 * 비용은 연구와 같은 값을 그대로 쓴다: 수수료 lib/transactionCostConfig.ts FEE_PCT_PER_SIDE, 매도세 getSecuritiesTaxRate,
 * 슬리피지 lib/fip1cConfig.ts FIP1C_SLIP_K200(FIP1C 목표는 모두 코스피 시총 상위 200 안이라 이 값).
 */

/** 첫 체결일: 2026-12-30 신호 → 2027-01-04 종가 체결부터(사용자 지정). */
export const FIP1C_VIRTUAL_START = "2027-01-04";
export const FIP1C_VIRTUAL_FIRST_SIGNAL = "2026-12-30";
/** 시작 금액(원, 사용자 지정) */
export const FIP1C_VIRTUAL_CAPITAL = 100_000_000;
/** 마지막 성공·시도 시각(schedule_scrape_status source, 20261216140000 마이그레이션이 허용값에 넣어 둔 값을 재사용) */
export const FIP1C_VIRTUAL_STATUS_SOURCE = "FIP1C_PAPER";
/** 비교 기준 ETF(원 종가, KRX Open API etp/etf_bydd_trd — lib/kodexSectorStorage.ts fetchKrxEtfClose) */
export const FIP1C_VIRTUAL_BENCH = "069500";
