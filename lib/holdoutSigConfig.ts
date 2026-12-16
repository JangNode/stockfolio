/**
 * [임시 연구 — 병합 금지] 2001~2010 위성 신호 확인 검증 기준값(사전등록 docs/research/holdout-sig-prereg.md, 커밋 2fc6829).
 */
/** 수집(§1). */
export const HSIG_PREFIX = "research/hsig";
export const HSIG_FROM = "20000101";
export const HSIG_TO = "20101230";
export const HSIG_KRX_LIST_DATES = ["20100104", "20101230"] as const;
export const HSIG_KIND_FROM = "2000-01-01";
export const HSIG_KIND_TO = "2010-12-31";
export const HSIG_CHUNK = 100;
export const HSIG_CONCURRENCY = 4;
/** 한 실행 상한(PROTOCOL §9-3: 3만 건·270분; 회차 상한 5만). */
export const HSIG_KIS_RUN_CAP = 30000;
export const HSIG_RUN_MINUTES = 260;
export const HSIG_STORAGE_GUARD_MIB = 700;
/** 생존 편향 점검(§1): 표본 수, 통과 최소, 마지막 시세 행이 폐지일 전 이 거래일 안. */
export const HSIG_SURV_SAMPLE = 20;
export const HSIG_SURV_MIN_OK = 18;
export const HSIG_SURV_MAX_GAP_DAYS = 10;
/** 유니버스(§3). */
export const HSIG_UNIV_N = 200;
export const HSIG_TV_WINDOW = 60;
export const HSIG_DELIST_MATCH_DAYS = 31;
/** 이름 기반 제외(§3): 스팩·리츠. 기존 명시 제외 코드는 satelliteV1Config의 SAT_REIT_EXPLICIT_CODES. */
export const HSIG_SPAC_NAME_RE = /스팩|기업인수목적/;
export const HSIG_REIT_NAME_RE = /리츠|REIT|부동산투자/i;
/** RM1 시장 요인 이음(§4): 이 날까지 코스피200, 다음 날부터 069500. */
export const HSIG_SPLICE_LAST_K200 = "2002-10-14";
/** 기간(§5). */
export const HSIG_W1_TO = "2005-12-31";
export const HSIG_W2_FROM = "2006-01-01";
/** 주 판정(§6). */
export const HSIG_DRAWS = 1000;
export const HSIG_SEED = 20261022;
export const HSIG_PCT_MIN = 95;
/** 사전 점검(§8): 신호 독립 재계산 월말 수·허용 오차, 유니버스 독립 재계산 월말 수. */
export const HSIG_RECALC_MONTHS = 20;
export const HSIG_RECALC_TOL = 1e-9;
export const HSIG_UNIV_RECALC_MONTHS = 5;
/** 사전 점검 기록(사전등록 §10, 결과 전): 이름의 "리츠"가 회사 상표 "메리츠"(Meritz)의 일부인 영업회사는 리츠가 아니므로 이름 기반 리츠 제외에서 뺀다. */
export const HSIG_NOT_REIT_CODES = ["000060", "008560", "012420"] as const;
/** 검증 2차(holdout-sig2-prereg.md): 1999-07~2010-12 예탁원 기업 행위 기록(collect-h01 ksd, run 49712702099). */
export const HSIG2_KSD_FILE = "research/h01/ksd_19990701_20101231.json";
/** 정보용 대표 사례(1차 진단 run 49709084215의 정지 뒤 재개 큰 움직임 상위 12) — 정정 규칙에 걸리는지만 본다. */
export const HSIG2_PROBE_CODES = ["001490", "005600", "017300", "012250", "005560", "032710", "001980", "000080", "016970", "001600", "025840", "002540"] as const;
