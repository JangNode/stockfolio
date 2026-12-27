// 자율 회차 9: DART 거래소공시 건수(DFQ1) 점검·수집 기준값. 출처: docs/research/dfq-probe.md(자료를 받기 전 커밋). 결과를 보고 바꾸지 않는다.
export const DFQ_STORE_PREFIX = "research/dfq";
export const DFQ_FILE = `${DFQ_STORE_PREFIX}/filings.parquet`;
export const DFQ_PROGRESS = `${DFQ_STORE_PREFIX}/_progress.json`;
/** 거래소공시. */
export const DFQ_TYPE = "I";
export const DFQ_FROM = "20090101";
export const DFQ_TO = "20261026";
export const DFQ_PAGE_ROWS = 100;

// ---- 세는 규칙(§1) ----
/** 제출인에 들어 있으면 거래소가 낸 문서로 본다. */
export const DFQ_EXCHANGE_FILER = /시장본부|거래소/;
/** 이름 맨 앞 대괄호 안에 "정정"이 있으면 정정본. */
export const DFQ_CORRECTION = /^\[[^\]]*정정[^\]]*\]/;
/** 그때 알 수 있던 날: 접수일과 접수번호 앞 8자리가 다르면 늦은 쪽(dfq-probe.md §4). */
export const dfqKnownDate = (dt: string, no: string): string => { const n = `${no.slice(0, 4)}-${no.slice(4, 6)}-${no.slice(6, 8)}`; return /^\d{14}$/.test(no) && n > dt ? n : dt; };
export const DFQ_WINDOW_DAYS = 365;
/** 가격 기록이 이만큼 앞에서부터 있어야 점수를 준다. */
export const DFQ_ELIGIBLE_DAYS = 365;
export const DFQ_SIGNAL_FROM = "2011-01-01";

// ---- 판정 기준(§2) ----
export const DFQ_SAMPLE_N = 20;
export const DFQ_SAMPLE_SEED = 20261227;
export const DFQ_YEARS = { from: 2010, to: 2025 } as const;
export const DFQ_CRIT = { live: 0.95, dead: 0.9, date: 0.99, agm: 0.95, agmMin: 200, keep: 0.99, keepMin: 100, blankFiler: 0.01, maxCalls: 16_000, maxMib: 20, coverage: 0.9, minStocks: 60, maxCorr: 0.9 } as const;
/** L4: 총회일부터 이 날수 안에 결과 공시가 있어야 한다. */
export const DFQ_AGM_WITHIN_DAYS = 3;
export const DFQ_AGM_NAME = /정기주주총회결과/;
/** 참고: 2001~2008년에 값이 있는지 보는 회사 수. */
export const DFQ_OLD_N = 10;
export const DFQ_OLD_YEARS = { from: 2001, to: 2008 } as const;

// ---- 호출 ----
export const DFQ_KEY_ENVS = ["DART_API_KEY_3", "DART_API_KEY_2"] as const;
/** 하루 20,000건의 80%(PROTOCOL §9-3·9-15). */
export const DFQ_KEY_DAILY_CAP = 16_000;
export const DFQ_ROUND_CALL_CAP = 40_000;
export const DFQ_SAMPLE_CALL_CAP = 800;
/** 요청 간격 2초(PROTOCOL §9-9·9-15). */
export const DFQ_GAP_MS = 2_000;
export const DFQ_CONCURRENCY = 3;
export const DFQ_MAX_RETRIES = 2;
export const DFQ_NET_FAIL_STOP = 3;
export const DFQ_FETCH_TIMEOUT_MS = 90_000;
export const DFQ_SOFT_DEADLINE_MINUTES = 255;
export const DFQ_FLUSH_EVERY = 40;
