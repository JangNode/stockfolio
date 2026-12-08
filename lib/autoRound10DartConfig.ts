// 자동 회차 10 DART 과거 데이터 수집(scripts/collect-r10.ts R10_MODE=probe|collect|check) 기준값. 사전 승인 범위: PROTOCOL.md §9-3(DART 키별 하루 한도 80% = 16,000건, 회차당 40,000건 이내, 새 파일 데이터셋당 60 MiB).
// 값은 호출 전에 고정했고 결과를 보고 바꾸지 않는다. 문서: docs/research/r10-data-collection.md. 호출·풀·대상 규칙은 회차 9(lib/autoRound9DartConfig.ts)와 같다.
export const R10_STORE_PREFIX = "research/r10";
/** 연구 자료 파일 캐시 이름에 붙이는 판(수집본이 바뀌면 올린다). */
export const R10_DATA_VERSION = "v1";
/** 수집 API: 소액주주 현황(사업보고서), 회사채 미상환 잔액(반기·사업), 직원 현황(사업, 근속연수 칸 포함 전체 저장). 응답의 모든 문자열 칸을 저장한다(회사명·법인구분 제외). */
export const R10_EPS = [
  { key: "mrhl", api: "mrhlSttus", reprts: ["11011"] },
  { key: "bond", api: "cprndNrdmpBlce", reprts: ["11012", "11011"] },
  { key: "emp", api: "empSttus", reprts: ["11011"] },
] as const;
export const R10_DROP_FIELDS = ["corp_name", "corp_cls", "corp_code"] as const;
export const R10_FILE = (key: string): string => `${R10_STORE_PREFIX}/${key}.parquet`;
export const R10_PROGRESS = `${R10_STORE_PREFIX}/_progress.json`;
export const R10_SIGNAL_FROM = "2016-01-01";
export const R10_SIGNAL_TO = "2026-10-31";
export const R10_FY_FROM = 2015;
export const R10_FY_TO = 2025;
export const R10_KEY_ENVS = ["DART_API_KEY_3", "DART_API_KEY_2"] as const;
export const R10_KEY_DAILY_CAP = 16_000;
export const R10_ROUND_CALL_CAP = 40_000;
/** 같은 날 회차 9가 이미 쓴 호출(키별, KST): 하루 한도 계산에 포함(회차 9 수집 2차 run 48177142667). 점검 호출은 실행 중 progress에 더한다. */
export const R10_PRESPENT: Record<string, Record<string, number>> = { "2026-12-09": { DART_API_KEY_3: 1162 } };
export const R10_PROBE_CALL_CAP = 200;
export const R10_PROBE_FIXED = ["005930", "000660", "005380", "105560"] as const;
export const R10_PROBE_RANDOM = 4;
export const R10_PROBE_SEED = 20261209;
export const R10_PROBE_FYS = [2015, 2020, 2025] as const;
export const R10_GAP_MS = 150;
export const R10_CONCURRENCY = 16;
export const R10_MAX_RETRIES = 2;
export const R10_RETRY_BASE_MS = 1000;
export const R10_FETCH_TIMEOUT_MS = 90_000;
export const R10_SOFT_DEADLINE_MINUTES = 240;
export const R10_FLUSH_EVERY_CORPS = 50;
export const R10_NEW_FILE_MIB = 60;
