// 자동 회차 11 DART 과거 데이터 수집(scripts/collect-r10.ts R11_MODE=probe|collect|check) 기준값. 사전 승인 범위: PROTOCOL.md §9-3(DART 키별 하루 한도 80% = 16,000건, 회차당 40,000건 이내, 새 파일 데이터셋당 60 MiB).
// 값은 호출 전에 고정했고 결과를 보고 바꾸지 않는다. 문서: docs/research/r11-data-collection.md. 호출·풀·대상 규칙은 회차 9(lib/autoRound9DartConfig.ts)와 같다.
export const R11_STORE_PREFIX = "research/r11";
/** 연구 자료 파일 캐시 이름에 붙이는 판(수집본이 바뀌면 올린다). */
export const R11_DATA_VERSION = "v1";
/** 수집 API: 단일회사 전체 재무제표(fnlttSinglAcntAll) 사업보고서, 연결(CFS) 우선·없으면(status 013) 별도(OFS). 응답 중 아래 계정만 저장(원문 전체 저장 안 함). */
export const R11_EPS = [{ key: "fs", api: "fnlttSinglAcntAll", reprts: ["11011"] }] as const;
export const R11_FS_DIVS = ["CFS", "OFS"] as const;
export const R11_KEEP_IDS = ["ifrs-full_GrossProfit", "ifrs-full_Inventories", "dart_TotalSellingGeneralAdministrativeExpenses", "ifrs-full_SellingGeneralAndAdministrativeExpense", "ifrs-full_Assets", "ifrs-full_Revenue"] as const;
export const R11_KEEP_NAME_RE = /매출총|재고자산|판매비|관리비|자산총계|매출액|영업수익/;
export const R11_DROP_FIELDS = ["corp_name", "corp_cls", "corp_code"] as const;
export const R11_FILE = (key: string): string => `${R11_STORE_PREFIX}/${key}.parquet`;
export const R11_PROGRESS = `${R11_STORE_PREFIX}/_progress.json`;
export const R11_SIGNAL_FROM = "2016-01-01";
export const R11_SIGNAL_TO = "2026-10-31";
export const R11_FY_FROM = 2015;
export const R11_FY_TO = 2025;
export const R11_KEY_ENVS = ["DART_API_KEY_3", "DART_API_KEY_2"] as const;
export const R11_KEY_DAILY_CAP = 16_000;
export const R11_ROUND_CALL_CAP = 40_000;
/** 같은 날 회차 9·10이 이미 쓴 호출(키별, KST): 하루 한도 계산에 포함(run 48177142667·48183917337·48184507080). 점검 호출은 실행 중 progress에 더한다. */
export const R11_PRESPENT: Record<string, Record<string, number>> = { "2026-12-09": { DART_API_KEY_3: 15904, DART_API_KEY_2: 2242 } };
export const R11_PROBE_CALL_CAP = 200;
export const R11_PROBE_FIXED = ["005930", "000660", "005380", "105560"] as const;
export const R11_PROBE_RANDOM = 4;
export const R11_PROBE_SEED = 20261210;
export const R11_PROBE_FYS = [2015, 2020, 2025] as const;
export const R11_GAP_MS = 150;
export const R11_CONCURRENCY = 16;
export const R11_MAX_RETRIES = 2;
export const R11_RETRY_BASE_MS = 1000;
export const R11_FETCH_TIMEOUT_MS = 90_000;
export const R11_SOFT_DEADLINE_MINUTES = 240;
export const R11_FLUSH_EVERY_CORPS = 50;
export const R11_NEW_FILE_MIB = 60;
