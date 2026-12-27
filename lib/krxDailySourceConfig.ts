/**
 * 국내 일별 시세를 받는 경로의 기준값. 기본은 공공데이터포털 금융위원회 자료, 예비는 KRX Open API(2027년 1분기 종료 예정).
 * 출처: KRX Open API 종료 공지(openapi.krx.co.kr 첫 화면, 2026-12-26 확인), 금융위원회 자료는 lib/fscConfig.ts.
 */
export const KRX_OPEN_API_BASE_URL = "https://data-dbg.krx.co.kr/svc/apis";

/** 이 앱이 쓰는 KRX 일별 자료와 주소 경로. */
export const KRX_DAY_PATHS = {
  stk_bydd_trd: "sto/stk_bydd_trd",
  ksq_bydd_trd: "sto/ksq_bydd_trd",
  etf_bydd_trd: "etp/etf_bydd_trd",
  kospi_dd_trd: "idx/kospi_dd_trd",
  kosdaq_dd_trd: "idx/kosdaq_dd_trd",
} as const;
export type KrxDayKind = keyof typeof KRX_DAY_PATHS;

/**
 * 하루치로 인정하는 최소 행 수. 이보다 적으면 아직 올라오는 중으로 보고 쓰지 않는다(가격 파일은 저장한 날짜를 다시 받지 않는다).
 * 2020-01-02 이후 실제 최소(2026-12-27 점검): 코스피 890여, 코스닥 1,400여, ETF 440여 종목.
 */
export const KRX_DAY_MIN_ROWS: Record<KrxDayKind, number> = { stk_bydd_trd: 800, ksq_bydd_trd: 1_200, etf_bydd_trd: 300, kospi_dd_trd: 1, kosdaq_dd_trd: 1 };

/** 예비 경로(KRX) 재시도 전 대기와 요청 제한 시간. */
export const KRX_RETRY_WAITS_MS: readonly number[] = [1_500, 5_000];
export const KRX_TIMEOUT_MS = 30_000;

/** 같은 날을 다시 받지 않도록 기억해 두는 날짜 수(주식은 한 번에 코스피·코스닥이 함께 온다). */
export const KRX_DAY_MEMO_DATES = 16;
