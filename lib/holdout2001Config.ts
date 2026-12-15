/**
 * [임시 연구 — 병합 금지] 과거 구간(2001~2010) 독립 검증 기준값(사용자 결정 2026-12-14). 가능성 점검 docs/research/holdout-2001-probe.md.
 */

/** 근사 시가총액 점검(정보용, 외부 호출 0): 근사 시총(t) = 기준일 시총 × 수정 종가(t) ÷ 수정 종가(기준일). 기준일이 종목 마지막 거래일보다 뒤면 마지막 거래일.
 *  실제 시총이 있는 2011~2016 월말에서 K200P·상위 2(코어)가 실제와 얼마나 같은지 잰다. 기준일을 여럿 두어 기간(기준일까지 거리)에 따른 오차를 본다. */
export const H01_PROXY_TEST_FROM = "2011-01-31";
export const H01_PROXY_TEST_TO = "2016-12-30";
export const H01_PROXY_ANCHORS = ["2016-12-29", "2019-12-30", "2026-10-26"] as const;
/** 기준일까지 거리(년) 구간 경계: 0~3, 3~6, 6~9, 9년 이상. */
export const H01_PROXY_HORIZON_BREAKS = [3, 6, 9] as const;

/** 상장주식수 재구성 자료(holdout-2001-gate.md). Storage 경로·예탁원 API·수집 한도. */
export const H01_STORE_PREFIX = "research/h01";
/** [경로, TR, 이름] — KIS 예탁원 정보. 액면교체는 MARKET_GB=0(전체) 필요(가능성 점검 3차 오류 메시지). */
export const H01_KSD_TYPES: readonly [string, string, string][] = [
  ["paidin-capin", "HHKDB669100C0", "유상증자"],
  ["bonus-issue", "HHKDB669101C0", "무상증자"],
  ["merger-split", "HHKDB669104C0", "합병·분할"],
  ["cap-dcrs", "HHKDB669106C0", "자본감소"],
  ["rev-split", "HHKDB669105C0", "액면교체"],
];
/** 한 응답 행 수가 이 값 이상이면 잘렸을 수 있다고 보고 기간을 반으로 나눈다(점검에서 합병분할 50행·자본감소 100행 응답 관찰). */
export const H01_KSD_SPLIT_ROWS = 50;
/** 수집 실행 1회 KIS 호출 상한(사전 승인: 회차당 5만, 예탁원 약 1천). */
export const H01_KIS_RUN_CAP = 3000;
export const H01_STORAGE_GUARD_MIB = 700;
/** 대조 관문(holdout-2001-gate.md §1, 대조 전 고정). */
export const H01_GATE_FROM = "2010-01-29";
export const H01_GATE_TO = "2016-12-29";
export const H01_GATE_ANCHOR = "2017-01-02";
/** 살아 있는 종목의 기준 행: 기준일 이하 마지막 행이 이 날짜 이후여야 한다. */
export const H01_GATE_ANCHOR_MIN_ROW = "2016-12-01";
/** 폐지 종목: KIND 폐지일과 KIS 폐지일 차이 허용(일). */
export const H01_DELIST_MATCH_DAYS = 31;
export const H01_GATE_OVERLAP_MEAN_MIN = 0.97;
export const H01_GATE_OVERLAP_WORST_MIN = 0.9;
export const H01_GATE_CORE_MATCH_MIN = 0.95;
/** 이벤트 해석 점검 일치 허용(비율)과 효력일 뒤 살펴볼 행 수. 어긋난 종목 유형 B·C를 가르는 주식수 오차. */
export const H01_EVENT_MATCH_TOL = 0.005;
export const H01_EVENT_LOOKAHEAD_ROWS = 3;
export const H01_SHARE_ERR_TOL = 0.05;
