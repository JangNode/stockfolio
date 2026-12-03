// 저평가(PBR) 시험용 2016년 이전 자본 수집(파일럿·본 수집) 기준값. 사용자 승인 2026-11-20. 문서: docs/research/value-data-check.md (파일럿 기준은 파일럿 호출 전에 커밋, db14d26).
// 값은 호출 전에 고정했고 결과를 보고 바꾸지 않는다.
export const VEQ_STORE_PREFIX = "research/v_equity";
export const VEQ_DATA_FILE = `${VEQ_STORE_PREFIX}/fin_pre2016.parquet`;
export const VEQ_PROGRESS_FILE = `${VEQ_STORE_PREFIX}/_progress.json`;
/** 시험 신호일 구간(2011-03 첫 월말부터 R 자료가 시작되는 2016-04까지)과 list.json 조회 범위. */
export const VEQ_SIGNAL_FROM = "2011-03-01";
export const VEQ_SIGNAL_TO = "2016-04-30";
export const VEQ_LIST_FROM = "20110101";
export const VEQ_LIST_TO = "20160430";
export const VEQ_LIST_PAGE_COUNT = 100;
/** 파일럿(사업보고서 기준 자본 확보율 30% 이상이면 본 수집 진행). */
export const VEQ_PILOT = {
  n: 30, seed: 20261120, refDate: "2011-12-31", fyFrom: 2011, fyTo: 2014,
  vanished: 5, vanishedLastFrom: "2012-04-01", vanishedLastTo: "2016-04-30",
  /** 생존 25개의 시총(억원) 구간별 정원: [하한 이상, 상한 미만, 정원]. */
  bands: [[0, 500, 9], [500, 2000, 8], [2000, 5000, 5], [5000, Number.POSITIVE_INFINITY, 3]] as [number, number, number][],
  quarterlyCompanies: 10, quarterlyFy: 2013,
  passAnnualCapture: 0.3,
};
/** 접수 예정일 가정(기대 보고서 수 계산): 사업 익년 3월 31일, 반기·분기 기말 + 45일. */
export const VEQ_ANNUAL_DUE_MMDD = "03-31";
export const VEQ_QUARTER_DUE_DAYS = 45;
/** DART 호출: 연구용 키만(3번 → 2번), 키당 하루 18,000건 이내, 이 연구 전체 상한. */
export const VEQ_KEY_ENVS = ["DART_API_KEY_3", "DART_API_KEY_2"] as const;
export const VEQ_KEY_DAILY_CAP = 18_000;
export const VEQ_TOTAL_CALL_CAP = 60_000;
export const VEQ_GAP_MS = 150;
export const VEQ_CONCURRENCY = 16; // 1회차(동시 4)가 응답 지연(호출당 약 6초)으로 시간당 약 2,400건에 그쳐 16으로 올림(호출 간격 150 ms는 그대로)
export const VEQ_MAX_RETRIES = 2;
export const VEQ_RETRY_BASE_MS = 1000;
/** 응답 대기 상한(응답이 멈춘 호출이 수집 전체를 붙잡지 않게). 시간 초과는 재시도 대상. */
export const VEQ_FETCH_TIMEOUT_MS = 90_000;
export const VEQ_SOFT_DEADLINE_MINUTES = 170;
export const VEQ_FLUSH_EVERY_CORPS = 100;
export const VEQ_USER_EQUITY_LOCAL = "Equity";
export const VEQ_PARENT_EQUITY_LOCAL = "EquityAttributableToOwnersOfParent";
// ---- 재무 품질(ROE) 시험용 순이익 추가 수집(사용자 승인 2026-11-23, docs/research/quality-data-check.md §4) ----
/** 순이익 수집 진행 파일(날짜·보고서별 기록). 데이터는 같은 fin_pre2016.parquet에 열로 추가한다. */
export const VEQ_NI_PROGRESS_FILE = `${VEQ_STORE_PREFIX}/_progress_ni.json`;
export const VEQ_NI_LOCAL = "ProfitLoss";
/** 당기 누적 기간 길이 허용 범위(일): 1분기 약 90, 반기 약 181, 3분기 약 273, 사업 약 365. */
export const VEQ_NI_MIN_DAYS = 80;
export const VEQ_NI_MAX_DAYS = 380;
/** 전년 같은 기간 누적의 길이가 당기와 이 일수 이내로 같아야 쓴다. */
export const VEQ_NI_PREV_DAY_TOL = 7;
export const VEQ_NI_FLUSH_EVERY_REPORTS = 1500;
/** 순이익 열이 추가된 뒤의 fin_pre2016.parquet을 Actions 캐시에 둘 때 쓰는 이름(수집 전 옛 사본이 캐시에 남아 있어도 쓰지 않게 이름을 바꾼다). */
export const VEQ_DATA_CACHE_NAME = `${VEQ_DATA_FILE}#ni`;

// ---- 회차 4: 2011~2015 재무 보강(총자산·매출액·영업이익) — 사용자 승인 2026-12-03. 같은 보고서(저장해 둔 접수번호)의 XBRL을 다시 파싱한다. 값은 수집 전에 고정, 결과로 바꾸지 않는다. ----
/** 결과는 기존 fin_pre2016.parquet을 건드리지 않고 새 파일에 쓴다(이전 시험 재현성 보존). */
export const VEQ_AR_DATA_FILE = `${VEQ_STORE_PREFIX}/fin_pre2016_ar2.parquet`; // 누적 개월 수 열(rev_months·oi_months)을 넣기 전의 첫 실행(약 10분, 저장 전 취소)을 버리고 새 이름으로 시작
export const VEQ_AR_PROGRESS_FILE = `${VEQ_STORE_PREFIX}/_progress_ar.json`;
/** 키별 하루 한도(18,000)의 80%(사용자 지정: 한도의 80% 이내, 넘으면 다음 날 이어서)와 호출 수 추정 중단 기준(사용자 지정: 4만 건 초과 시 멈추고 보고). 파일럿 호출은 별도(아래). */
export const VEQ_AR_KEY_DAILY_CAP = 14_400;
export const VEQ_AR_STOP_ESTIMATE = 40_000;
/** 파일럿(항목 이름 확인): 종류별 보고서 수와 시드. 파일럿 호출은 본 수집 호출 수에 포함해 보고한다. */
export const VEQ_AR_PILOT_PER_KIND = 20;
export const VEQ_AR_PILOT_SEED = 20261203;
/** XBRL에서 읽어 올 항목 이름 필터와 항목별 태그 우선순위(앞이 우선). 파일럿 결과로 수집 전에 확정한다. */
export const VEQ_AR_BROAD = /(Assets|Revenue|Sales|OperatingIncome)/i;
export const VEQ_AR_ASSETS_LOCALS = ["Assets"] as const;
export const VEQ_AR_REV_LOCALS = ["Revenue"] as const;
export const VEQ_AR_OI_LOCALS = ["OperatingIncomeLoss"] as const;
