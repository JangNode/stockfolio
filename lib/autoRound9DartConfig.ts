// 자동 회차 9 DART 과거 데이터 수집(scripts/collect-r9.ts R9_MODE=probe|collect) 기준값. 사전 승인 범위: PROTOCOL.md §9-3(DART 키별 하루 한도 80% 이내, 회차당 4만 호출 이내, 새 파일 데이터셋당 60 MiB 이내).
// 값은 호출 전에 고정했고 결과를 보고 바꾸지 않는다. 문서: docs/research/r9-data-collection.md.
export const R9_STORE_PREFIX = "research/r9";
/** 연구 자료 파일 캐시 이름에 붙이는 판(수집 완료 386/386개사, run 48177142667). 수집본이 바뀌면 올린다 — 이전 판 캐시를 읽지 않게. */
export const R9_DATA_VERSION = "v386";
export const R9_FILES = { insider: `${R9_STORE_PREFIX}/insider.parquet`, major: `${R9_STORE_PREFIX}/major.parquet`, treasury: `${R9_STORE_PREFIX}/treasury.parquet`, emp: `${R9_STORE_PREFIX}/emp.parquet`, progress: `${R9_STORE_PREFIX}/_progress.json` } as const;
/** 대상: 이 구간 월말에 한 번이라도 K200P(PIT, 시총 상위 200 = loadK200P().kAt)에 든 종목(우선주·ETF·스팩·리츠 제외, corp_code 매핑됨). DART 정기보고서 구조화 API가 FY2015부터 자료를 준다(배당 수집 1단계 점검: FY2011~2014 status 013). */
export const R9_SIGNAL_FROM = "2016-01-01";
export const R9_SIGNAL_TO = "2026-10-31";
/** 사업연도 범위와 보고서 코드(1분기 11013·반기 11012·3분기 11014·사업 11011). 직원 현황은 사업보고서만. */
export const R9_FY_FROM = 2015;
export const R9_FY_TO = 2026;
export const R9_EMP_FY_TO = 2025;
export const R9_REPRT_ALL = ["11013", "11012", "11014", "11011"] as const;
export const R9_REPRT_ANNUAL = "11011";
/** 최대주주 현황(hyslrSttus)은 반기·사업보고서만(12개월 변화를 반기 간격으로 계산; 회차 상한 4만 안에 맞추려고 1·3분기는 받지 않는다). */
export const R9_REPRT_MAJOR = ["11012", "11011"] as const;
/** 수집 대상 API(probe 1차, run 47944619239): elestock은 최근 약 2년(2024-12~)만 돌려줘 과거 구간 가설에 쓸 수 없어 본 수집에서 뺀다. */
export const R9_COLLECT_EPS = ["major", "treasury", "emp"] as const;
/** DART 호출: 연구용 키만(3번 → 2번). 키당 하루 한도 20,000건의 80% = 16,000건(배당 수집과 같은 해석), 회차 전체 상한 40,000건(§9-3). */
export const R9_KEY_ENVS = ["DART_API_KEY_3", "DART_API_KEY_2"] as const;
export const R9_KEY_DAILY_LIMIT = 20_000;
export const R9_KEY_DAILY_CAP = 16_000;
export const R9_ROUND_CALL_CAP = 40_000;
/** 점검(저장 없음)이 이미 쓴 호출(키별, KST 날짜): 본 수집의 하루·회차 한도 계산에 포함한다(probe run 47944619239 192건 + probe2 run 47945906232 72건). */
export const R9_PRESPENT: Record<string, Record<string, number>> = { "2026-12-08": { DART_API_KEY_3: 264 } };
export const R9_PRESPENT_TOTAL = 264;
export const R9_PROBE_CALL_CAP = 400;
/** 호출 간격·동시 요청·재시도·한 실행 시간 상한(배당 수집과 같은 값). */
export const R9_GAP_MS = 150;
export const R9_CONCURRENCY = 16;
export const R9_MAX_RETRIES = 2;
export const R9_RETRY_BASE_MS = 1000;
export const R9_FETCH_TIMEOUT_MS = 90_000;
export const R9_SOFT_DEADLINE_MINUTES = 240;
export const R9_FLUSH_EVERY_CORPS = 50;
/** 새 파일 상한(MiB, 데이터셋당). */
export const R9_NEW_FILE_MIB = 60;
/** 점검 표본: 지정 4개(삼성전자·SK하이닉스·현대차·KB금융) + 무작위 8개(시드 20261208), 사업연도 2015·2020·2025. */
export const R9_PROBE_FIXED = ["005930", "000660", "005380", "105560"] as const;
export const R9_PROBE_RANDOM = 8;
export const R9_PROBE_SEED = 20261208;
export const R9_PROBE_FYS = [2015, 2020, 2025] as const;
/** 각 응답에서 저장할 필드(probe가 존재 여부를 먼저 확인한다). */
export const R9_FIELDS = {
  insider: ["rcept_no", "rcept_dt", "repror", "isu_exctv_rgist_at", "isu_exctv_ofcps", "isu_main_shrholdr", "sp_stock_lmp_cnt", "sp_stock_lmp_irds_cnt", "sp_stock_lmp_rate", "sp_stock_lmp_irds_rate"],
  treasury: ["rcept_no", "acqs_mth1", "acqs_mth2", "acqs_mth3", "stock_knd", "bsis_qy", "change_qy_acqs", "change_qy_dsps", "change_qy_incnr", "trmend_qy", "stlm_dt"],
  emp: ["rcept_no", "fo_bbm", "sexdstn", "rgllbr_co", "cnttk_co", "sm", "stlm_dt"],
  major: ["rcept_no", "nm", "relate", "stock_knd", "bsis_posesn_stock_co", "bsis_posesn_stock_qota_rt", "trmend_posesn_stock_co", "trmend_posesn_stock_qota_rt", "rm", "stlm_dt"],
} as const;
