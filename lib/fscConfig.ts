/**
 * 공공데이터포털 금융위원회 시세 API 기준값(KRX Open API 종료 대응).
 *
 * 출처: 공공데이터포털 안내 화면과 활용자가이드(2026-12-26 확인)
 * - 금융위원회_주식시세정보 https://www.data.go.kr/data/15094808/openapi.do
 * - 금융위원회_지수시세정보 https://www.data.go.kr/data/15094807/openapi.do
 * - 금융위원회_증권상품시세정보 https://www.data.go.kr/data/15094806/openapi.do
 * 이용허락범위: 공공저작물 출처표시(공공누리 제1유형).
 */
export const FSC_BASE_URL = "https://apis.data.go.kr/1160100";
export const FSC_OPS = {
  /** 주식시세: 코스피·코스닥·코넥스 전 종목 */
  stock: "GetStockSecuritiesInfoService_V3/getStockPriceInfo_V3",
  /** 주가지수시세 */
  index: "GetMarketIndexInfoService_V3/getStockMarketIndex_V3",
  /** ETF시세 */
  etf: "GetSecuritiesProductInfoService_V3/getETFPriceInfo_V3",
} as const;
export type FscOp = keyof typeof FSC_OPS;

/** 자료가 시작하는 날(안내 화면: "최초 거래일은 2020년 1월 2일이며, 이전 데이터는 제공되지 않습니다"). */
export const FSC_FIRST_DATE = "2020-01-02";
/** 한 번에 받을 수 있는 최대 행 수(활용자가이드: 10,000건을 넘겨 요청해도 10,000건까지만). */
export const FSC_MAX_ROWS = 10_000;
/** 요청 사이 최소 간격. 활용자가이드의 초당 30건보다 훨씬 느리게 부른다. */
export const FSC_CALL_GAP_MS = 2_000;
export const FSC_TIMEOUT_MS = 90_000;
/** 일시 오류(시간 초과, 5xx) 재시도 전 대기. */
export const FSC_RETRY_WAITS_MS: readonly number[] = [10_000, 30_000];
