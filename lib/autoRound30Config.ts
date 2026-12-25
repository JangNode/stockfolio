// 시험 묶음 30(TXM1 분기 법인세비용 증가) 기준값. 읽는 규칙·판정 기준: docs/research/tax-probe.md(자료를 받기 전 커밋 7cc0f3e). 결과를 보고 바꾸지 않는다.
export const R30_STORE_PREFIX = "research/r30";
export const R30_FILE = `${R30_STORE_PREFIX}/tax.parquet`;
/** 표본에서 받은 원 응답(손익 줄 전체와 자산총계). 읽는 코드에 오류가 있어도 다시 요청하지 않기 위해 둔다. */
export const R30_RAW_SAMPLE = `${R30_STORE_PREFIX}/sample-raw.json.gz`;
export const R30_PROGRESS = `${R30_STORE_PREFIX}/_progress.json`;
export const R30_API = "fnlttSinglAcntAll";
/** 보고서 순서(1분기 1 · 반기 2 · 3분기 3 · 사업 4) → DART 보고서 코드. */
export const R30_REPRT: Readonly<Record<number, string>> = { 1: "11013", 2: "11012", 3: "11014", 4: "11011" };
/** API가 재무제표를 주는 첫 사업연도. */
export const R30_FIRST_FY = 2015;
/** K200P 월말 목록을 보는 기간(첫 월말 2015-05-29). */
export const R30_SIGNAL_FROM = "2015-05-01";
export const R30_SIGNAL_TO = "2026-10-31";

/** 분기 말이 신호일에서 이보다 오래되면 쓰지 않는다(tax-probe.md §1). */
export const R30_MAX_AGE_DAYS = 200;
/** 수집 대상: 구성 월말 직전 이 기간에 처음 접수된 보고서. 최신 분기(최대 230일) + 이웃값 "2·3분기 합"에 필요한 앞 두 분기. */
export const R30_NEED_LOOKBACK_DAYS = 415;
/** 세전이익 − 계속영업이익과 표의 세금 값을 같다고 보는 오차(tax-probe.md §1). */
export const R30_TAX_TOL = { rel: 0.005, abs: 2_000_000 } as const;

export const R30_PROBE_FYS = [2015, 2016, 2022] as const;
export const R30_PROBE_N = 20;
export const R30_PROBE_SEED = 20261225;
export const R30_PROBE_CALL_CAP = 500;
/** 점검 T6·T7의 허용 오차, T8의 늦은 정정본 기준일(tax-probe.md §2). */
export const R30_SUM_TOL = { rel: 0.01, abs: 3_000_000 } as const;
export const R30_LATE_DAYS = 60;
export const R30_CRIT = { dead: 0.9, fy2016: 0.8, inList: 0.95, value: 0.9, identity: 0.95, threeM: 0.9, prevCol: 0.8, late: 0.2, maxMib: 20, coverage: 0.6, startBy: "2017-06-30", minStocks: 60, maxCorr: 0.9 } as const;

export const R30_KEY_ENVS = ["DART_API_KEY_3", "DART_API_KEY_2"] as const;
/** 하루 20,000건의 80%(PROTOCOL §9-3·9-15). */
export const R30_KEY_DAILY_CAP = 16_000;
export const R30_ROUND_CALL_CAP = 40_000;
/** 같은 날 회차 6·7이 쓴 호출(g2b-probe.md 432 + award-probe.md 100 이내)을 넉넉히 센 값. */
export const R30_PRESPENT: Record<string, Record<string, number>> = { "2026-12-25": { DART_API_KEY_3: 600 } };
/** 요청 간격 2초(PROTOCOL §9-9·9-15). */
export const R30_GAP_MS = 2_000;
export const R30_CONCURRENCY = 3;
export const R30_MAX_RETRIES = 2;
export const R30_NET_FAIL_STOP = 3;
export const R30_FETCH_TIMEOUT_MS = 90_000;
export const R30_SOFT_DEADLINE_MINUTES = 255;
export const R30_FLUSH_EVERY = 1_000;
