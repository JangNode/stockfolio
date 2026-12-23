// SM3 포워드 관찰 기준값. 정의 동결 문서: docs/research/sm3-forward-freeze.md (사용자 결정 2026-12-21; 정식 후보 아님·관찰용·매매 권유 아님, 관문 I 미확인). 관찰은 시험이 아니다(누적 543 유지).
// 가설 정의(코어 2 40% + FIP 3종목 30% + LV 3슬롯 30%, 양 위성 −20% 손절)는 lib/autoRound21Config.ts SM_HYPS.SM3를 그대로 쓴다 — 여기서 값을 다시 적지 않는다.
import { SM_HYPS } from "@/lib/autoRound21Config";
import { SA_REQUIRED_ACCOUNT, SA_MAX_STOCKS } from "@/lib/smallAcctConfig";

export const SM3F_HYP = SM_HYPS.SM3;
/** 포워드 시작 기준일: 2026-12월 마지막 거래일 신호(2027-01-04 체결)부터. FIP1C와 같다(동결 §2). */
export const SM3F_START_AFTER = "2026-12-30";
/** 주 기록 계좌 금액(원, 1주 단위, 매수 가능 조건 적용, 시작 시 빈 계좌). 출처: 사용자 지시 "1,000만 원". */
export const SM3F_ACCOUNT = SA_REQUIRED_ACCOUNT;
/** 보유 종목 수 상한 점검값. 출처: 사용자 요구 "8종목 이하". */
export const SM3F_HOLD_LIMIT = SA_MAX_STOCKS;
/** 월 체결 때 코어 두 종목 비중의 기준 = 그 달 신호일 시총(동결 문서 §1 정의). 2026-12-24 사용자 결정으로 첫 기록 전에 고쳤다(그 전 도구는 마지막 교체 때 시총을 썼다, sm3-forward-freeze.md §6). */
export const SM3F_CORE_MCAP = "signal" as const;
/** 코어 자리 규칙: 0주여도 자리를 차지하고 매수 가능 여부는 월 신호일에 고정(sm3-forward-freeze.md §7, 2026-12-24 사용자 결정, 첫 기록 전). */
export const SM3F_CORE_SEATS = "fixed" as const;
/** 월말 후보 기록 깊이(FIP 유지 순위와 같다) / LV 앙상블 기록 깊이(LE2 슬롯 수와 같은 5). */
export const SM3F_FIP_CAND_DEPTH = SM3F_HYP.fip.keepRank;
export const SM3F_LV_CAND_DEPTH = 5;
/** 검증 단계 기록값(CAGR %, MDD %): 포워드 데이터 표준(보정 k200p17만, 0% 처리 없음)으로 2011-02-01 시작 고정 스냅샷(2026-10-26)을 재측정한 값(첫 측정 run 50767537459, 커밋 86cf637). 회차 21 시험·관문 J 값(보정 + 0% 처리)과 같게 나왔다. 구간 1 = 2011-02-01~2016-12-29. 일치하지 않으면 도구가 멈춘다. */
export const SM3F_REC_ENGINE_FULL: { cagr: string; mdd: string } | null = { cagr: "13.11", mdd: "37.47" };
export const SM3F_REC_ENGINE_W1: { cagr: string; mdd: string } | null = { cagr: "6.59", mdd: "29.19" };
/** 시뮬레이터 기록값은 코어 비중(SM3F_CORE_MCAP)과 코어 자리(SM3F_CORE_SEATS) 수정 뒤 값(run 51374978791). 코어 비중만 고친 값 13.47 / 37.23·구간 1 7.02 / 26.27, 둘 다 고치기 전 13.13 / 37.19·7.52 / 24.05. */
export const SM3F_REC_SIM_FULL: { cagr: string; mdd: string } | null = { cagr: "13.60", mdd: "37.01" };
export const SM3F_REC_SIM_W1: { cagr: string; mdd: string } | null = { cagr: "7.02", mdd: "26.27" };
/** 회차 21 시험 기록(보정 + 0% 처리 표준, 참고용 — 포워드 표준과 값이 다를 수 있다): 엔진 합성 13.11 / 37.47, 구간 1 6.59 / 29.19. 시뮬레이터 1,000만 원 1주 단위 13.13 / 37.19. */
export const SM3F_TEST_REF = { engineFull: "13.11 / 37.47", engineW1: "6.59 / 29.19", simFull: "13.13 / 37.19" } as const;
/** 파일(연구 브랜치에만 커밋, 가격 데이터 아님). 로그·보유·주문은 실행마다 시뮬레이션에서 다시 쓰고(달라진 행 수 보고), 월말 신호·손절은 추가만(소급 수정 없음). */
export const SM3F_LOG_CSV = "docs/research/sm3-forward-log.csv";
export const SM3F_SIGNALS_CSV = "docs/research/sm3-forward-signals.csv";
export const SM3F_HOLDINGS_CSV = "docs/research/sm3-forward-holdings.csv";
export const SM3F_ORDERS_CSV = "docs/research/sm3-forward-orders.csv";
export const SM3F_STOPS_CSV = "docs/research/sm3-forward-stops.csv";
export const SM3F_FILES = [SM3F_LOG_CSV, SM3F_SIGNALS_CSV, SM3F_HOLDINGS_CSV, SM3F_ORDERS_CSV, SM3F_STOPS_CSV] as const;
export const SM3F_LOG_HEADER = [
  "date", "sm3_sim_ret_pct", "sm3_eng_ret_pct", "fip1c_ret_pct", "rm1sc_ret_pct", "ds13l_ret_pct", "ds13m_ret_pct", "ds6_ret_pct", "b069500_ret_pct",
  "sm3_sim_cum_pct", "sm3_eng_cum_pct", "fip1c_cum_pct", "rm1sc_cum_pct", "ds13l_cum_pct", "ds13m_cum_pct", "ds6_cum_pct", "b069500_cum_pct",
  "sm3_sim_dd_pct", "sm3_eng_dd_pct", "fip1c_dd_pct", "rm1sc_dd_pct", "ds13l_dd_pct", "ds13m_dd_pct", "ds6_dd_pct", "b069500_dd_pct",
  "sim_equity_won", "sim_cash_won", "sim_n_hold", "sim_n_core", "sim_n_fip", "sim_n_lv", "sim_orders_cum", "sim_stops_fip_cum", "sim_stops_lv_cum", "b069500_close_raw", "close_src",
].join(",");
export const SM3F_SIGNALS_HEADER = "signal_date,exec_date,kind,rank,code,name,score,selected,note";
export const SM3F_HOLDINGS_HEADER = "date,role,code,name,qty,raw_close,value_won,weight_pct,peak_adj_close,cash_won,equity_won";
export const SM3F_ORDERS_HEADER = "exec_date,role,side,code,name,qty,raw_close,adj_close,reason";
export const SM3F_STOPS_HEADER = "trigger_date,sell_date,role,code,name";
