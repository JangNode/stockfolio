// 자동 연구 회차 18 기준값 — 새 데이터 경로(사용자 승인 2026-12-10). 문서: docs/research/r18-data-probe.md, 사전등록: docs/research/queue-20261220.md(작성 시).
// 수집 범위 값은 점검(probe) 결과만 보고 정했다(성과 미계산).

/** 신용잔고·대차거래 수집 대상: 이 날짜 이후 월말 K200P(PIT, loadK200P.kAt)에 든 종목. */
export const R18_UNIV_FROM = "2011-01-01";
/** 대차거래 일별추이 수집 시작(YYYYMMDD): 점검에서 005930의 2011-01~03·2013-01~03 창은 0행, 2014-01부터 행이 있었다(후속 점검 C2). 시작 전 구간은 빈 응답으로 끝난다. */
export const R18_LOAN_FROM = "20130101";
/** 편입 월 사이 공백이 이 개월 이하면 한 구간으로 이어 받는다. */
export const R18_SEG_GAP_MONTHS = 2;
/** 구간 앞뒤 여유(일): 신호에 필요한 직전 창(약 20거래일)과 결제일 시차를 덮는다. */
export const R18_SEG_PRE_DAYS = 45;
export const R18_SEG_POST_DAYS = 5;
