// FIP1C 포워드 관찰 기준값. 정의 동결 문서: docs/research/fip1c-forward-freeze.md (사용자 승인 2026-12-03, 동결 커밋 24b8947). 관찰은 시험이 아니다(누적 366 유지).
/** FIP1 파라미터(시험 FIP1 P0와 같다: 종목 수 30·유지 순위 60·창 252·최소 표본 202). 정의 변경 금지. */
export interface FipP { n: number; keepRank: number; a: number; minA: number }
export const FIP1_P0: FipP = { n: 30, keepRank: 60, a: 252, minA: 202 };
/** 포워드 시작 기준일: 동결(2026-12-03) 이후 가장 가까운 월말 신호일 = 2026-12월 마지막 거래일(KRX 연말 휴장 12-31). 이 날짜 종가까지는 동결 이전이고 기록은 다음 거래일(2027-01-04 예정)부터, 시작점 누적 0%. */
export const FIP1CF_START_AFTER = "2026-12-30";
/** 검증 단계 기록값(포워드 데이터 표준 = K200P 17건 보정만, 0% 처리 없음; 2011-02-01~2026-10-26, CAGR %, MDD %). 출처: auto-fip1-summary.md [W9](정보용 run 47002069160). */
export const FIP1CF_REC_FULL = { cagr: "13.49", mdd: "38.00" } as const;
/** 구간 1(2011-02-01~2016-12-29) 기록값(같은 표준). */
export const FIP1CF_REC_W1 = { cagr: "5.18", mdd: "25.86" } as const;
/** 파일(연구 브랜치에만 커밋, 가격 데이터 아님). 일별 가상 수익 로그는 실행마다 시뮬레이션에서 다시 쓰고(달라진 행 수 보고), 월말 후보·보유 로그는 추가만 한다. */
export const FIP1CF_LOG_CSV = "docs/research/fip1c-forward-log.csv";
export const FIP1CF_SIGNALS_CSV = "docs/research/fip1c-forward-signals.csv";
export const FIP1CF_HOLDINGS_CSV = "docs/research/fip1c-forward-holdings.csv";
export const FIP1CF_FILES = [FIP1CF_LOG_CSV, FIP1CF_SIGNALS_CSV, FIP1CF_HOLDINGS_CSV] as const;
export const FIP1CF_LOG_HEADER = [
  "date", "fip1c_ret_pct", "rm1sc_ret_pct", "ds13l_ret_pct", "ds13m_ret_pct", "ds6_ret_pct", "b069500_ret_pct",
  "fip1c_cum_pct", "rm1sc_cum_pct", "ds13l_cum_pct", "ds13m_cum_pct", "ds6_cum_pct", "b069500_cum_pct",
  "fip1c_dd_pct", "rm1sc_dd_pct", "ds13l_dd_pct", "ds13m_dd_pct", "ds6_dd_pct", "b069500_dd_pct",
  "core_ret_pct", "core_w", "fip1_ret_pct", "fip1_w", "fip1_cash_pct", "fip1_n_hold", "b069500_close_raw", "close_src",
].join(",");
export const FIP1CF_SIGNALS_HEADER = "signal_date,exec_date,rank,code,name,score,selected,target_in_sleeve_pct,target_in_account_pct,note";
export const FIP1CF_HOLDINGS_HEADER = "signal_date,exec_date,sleeve,code,name,weight_in_sleeve_pct,weight_in_account_pct";
/** 월말 후보 기록 깊이(상위 N위까지, 유지 순위 60 = 2 × 종목 수 30). */
export const FIP1CF_CAND_DEPTH = 60;
