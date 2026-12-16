// FIP1C KIS 모의투자 매매 검증 기준값(RULES.md 2번). 사용자 승인 2026-12-16(병합·적용 위임). 운영 문서: docs/ops/fip1c-paper-trading.md
//
// 모의투자 전용이다. 실전 도메인 주소와 실전 주문·조회 TR ID는 이 코드 어디에도 두지 않는다.
// 모든 요청은 lib/fip1cPaper.ts assertPaperRequest를 통과해야 나가고, 모의 도메인이 아니거나 아래 목록에 없는 TR ID면 즉시 실패한다.

/** KIS 모의투자 도메인(KIS Developers 안내 기준 모의투자 서버). 환경변수로 바꿀 수 없게 상수로만 둔다. */
export const KIS_PAPER_HOST = "openapivts.koreainvestment.com";
export const KIS_PAPER_PORT = "29443";
export const KIS_PAPER_BASE_URL = `https://${KIS_PAPER_HOST}:${KIS_PAPER_PORT}`;

/**
 * 모의투자 TR ID. 출처: KIS Developers 국내주식 주문·계좌 API의 "모의투자 TR ID" 열(V로 시작),
 * 오픈소스 클라이언트 python-kis 2.1.6(pykis/api/account/*.py)의 모의투자 분기와 대조함(2026-12-16).
 * 시세 조회(inquire-price)는 실전·모의 TR ID가 같다(FHKST01010100) — 주소는 위 모의 도메인만 쓴다.
 */
export const KIS_PAPER_TR = {
  buy: "VTTC0802U",
  sell: "VTTC0801U",
  balance: "VTTC8434R",
  dailyCcld: "VTTC8001R",
  psblOrder: "VTTC8908R",
  price: "FHKST01010100",
} as const;

/** 주문 구분(ORD_DVSN). 01 시장가, 00 지정가, 06 장후 시간외(종가). python-kis 2.1.6은 06을 "모의투자 미지원"으로 분류한다 — 거부되면 응답을 그대로 기록한다. */
export const KIS_ORD_DVSN = { limit: "00", market: "01", afterHoursClose: "06" } as const;

/** 모의투자 초당 호출 한도: python-kis 2.1.6 VIRTUAL_API_REQUEST_PER_SECOND = 2. 여유를 두고 호출 간격 550ms. */
export const KIS_PAPER_MIN_INTERVAL_MS = 550;
/** 초당 거래건수 초과(EGW00201) 때 다시 시도하는 횟수와 대기 */
export const KIS_PAPER_RATE_RETRIES = 3;
export const KIS_PAPER_RATE_RETRY_DELAY_MS = 1_100;
/** 페이지가 이어질 때 최대 페이지 수(잔고·체결 조회, 페이지당 수십 행) */
export const KIS_PAPER_MAX_PAGES = 20;
/** 토큰 만료 시각을 KIS가 알려준 유효 시간보다 이만큼(초) 앞당겨 저장 */
export const KIS_PAPER_TOKEN_EXPIRY_BUFFER_S = 60;
/** 저장된 모의 토큰을 다시 쓰는 최소 남은 유효 시간 */
export const KIS_PAPER_TOKEN_MIN_LEFT_MS = 10 * 60 * 1000;
/** kis_tokens 표에서 모의 토큰이 쓰는 행 ID(실전 토큰 행 'kis'와 분리) */
export const KIS_PAPER_TOKEN_ROW_ID = "kis_paper";

/** 모의계좌 기준 금액(사용자 지정). 실제 계좌 금액은 잔고 조회값을 쓰고, 이 값과 다르면 로그·문서로 알린다. */
export const FIP1C_PAPER_REFERENCE_CAPITAL = 100_000_000;
/** 실제 평가액이 기준 금액과 이 비율 넘게 다르면 로그에 "기준 금액과 다름"을 남긴다 */
export const FIP1C_PAPER_REFERENCE_WARN_FRAC = 0.2;

/**
 * 종가 동시호가 매수는 지정가(현재가 × (1 + 이 값), 호가 단위로 올림)로 낸다. 시장가 매수는 상한가 기준으로 증거금을 잡아
 * 현금의 약 77%까지만 주문되기 때문이다. 종가가 이 가격보다 높게 끝나면 미체결 → 시간외 종가 1회 재시도.
 */
export const FIP1C_PAPER_BUY_LIMIT_PREMIUM = 0.01;

/** 체결일 시각(KST, HH:MM:SS). 종가 동시호가 15:20~15:30, 장후 시간외 종가 15:40~16:00(KRX 매매 시간). */
export const FIP1C_PAPER_TIMES = {
  /** 현재가를 읽어 주문 수량을 정하기 시작 */
  quote: "15:19:00",
  /** 동시호가 주문 시작(15:20 직후) */
  auction: "15:20:15",
  /** 이 시각이 지나면 동시호가 주문을 내지 않고 기록만(주문이 15:30 전에 다 들어가야 함) */
  auctionLatest: "15:27:30",
  /** 동시호가 체결 확인 */
  auctionCheck: "15:31:30",
  /** 시간외 종가 재시도 */
  afterHours: "15:40:15",
  afterHoursLatest: "15:58:00",
  /** 최종 체결 확인·일별 기록 */
  finalCheck: "16:01:30",
  /** 시험 주문 허용 시간(정규장, 동시호가·장 시작 전후 제외) */
  testFrom: "09:10:00",
  testTo: "15:00:00",
  /** 일별 기록은 장 마감 뒤에만(이 시각 이후, 또는 다음 날 09:00 전) */
  dailyFrom: "15:45:00",
} as const;

/** 지정 시각까지 기다릴 때 다시 확인하는 간격의 상한·하한(ms) */
export const FIP1C_PAPER_WAIT_POLL_MAX_MS = 30_000;
export const FIP1C_PAPER_WAIT_POLL_MIN_MS = 200;

/** 시험 주문: 소량 1종목 매수 후 매도(경로 확인용). */
export const FIP1C_PAPER_TEST = { code: "005930", qty: 1, pollMs: 5_000, pollMax: 24 } as const;

/** 월별 비교: 모의계좌와 포워드 장부(FIP1C)의 누적 차이를 연환산한 값이 이 폭(%p) 이상이면 원인 분해를 경고로 표시한다(사용자 지정). */
export const FIP1C_PAPER_GAP_ALERT_PP = 1;
/**
 * 포워드 장부(연구 브랜치, 일별 가상 수익 로그). 열: date, fip1c_ret_pct, b069500_ret_pct(일수익 %).
 * 정의: docs/research/fip1c-forward-freeze.md(연구 브랜치). 연구 브랜치 이름이 바뀌면 이 주소를 고친다.
 */
export const FIP1C_FORWARD_LOG_URL =
  "https://raw.githubusercontent.com/JangNode/stockfolio/claude/ma-v3-portfolio-cap-run/docs/research/fip1c-forward-log.csv";

/** schedule_scrape_status 행(마지막 시도·성공 시각, 오류) */
export const FIP1C_PAPER_STATUS_SOURCE = "FIP1C_PAPER";
