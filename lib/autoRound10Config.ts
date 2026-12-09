// 자동 연구 회차 10(시험 489~) 기준값. 사전등록: docs/research/queue-20261212.md (첫 시험 전 커밋).
// 값은 첫 시험 전에 고정했고 결과를 보고 바꾸지 않는다. 데이터: DART 수집본 research/r10/{mrhl,bond,emp}.parquet(lib/autoRound10DartConfig.ts).
import type { AxP, AxHyp } from "./autoRound1Config";

const N: [string, Partial<AxP>][] = [["종목 수 20", { n: 20 }], ["종목 수 40", { n: 40 }]];
const P0: AxP = { n: 30, keepRank: 60, a: 400, minA: 0, b: 0, minB: 0 };
const NB: [string, Partial<AxP>][] = [...N, ["최대 경과일 300", { a: 300 }], ["최대 경과일 500", { a: 500 }]];

export const AX10_IDS = ["RTL1", "BND1", "TEN1"] as const;
/** 해석 규칙(probe run 48183917337·저장본 점검을 보고 시험 전 고정). */
/** 소액주주 행: 구분(se) 칸에 "소액주주"가 들어간 첫 행의 보유 주식 비율(hold_stock_rate, "%" 제거). */
export const R10_MRHL_LABEL = "소액주주";
/** 회사채 미상환 잔액 합계 행: 잔여만기2(remndr_exprtn2) 칸이 "합계"인 행의 합계(sm, 원). "-"는 0. */
export const R10_BOND_TOTAL_LABEL = "합계";
export const R10_BOND_REPRTS = ["11012", "11011"] as const;
/** 직원 합계 행 표기(회차 9 HIR1과 같은 규칙): 있으면 그 행들만, 없으면 모든 행으로 근속연수를 인원(sm) 가중 평균. */
export const R10_EMP_TOTAL_LABELS = ["성별합계", "합계", "총계", "계"] as const;
/** 시작 월말(K200P(PIT) 월말 계산 가능 비율 60% 유지, r10data run 48192844521 — 시험 전 고정, 성과 미계산). */
export const AX10_START: Record<string, string> = { RTL1: "2016-03-31", BND1: "2016-08-31", TEN1: "2018-06-29" };

export const AX10_HYPS: Record<string, AxHyp> = {
  RTL1: { id: "RTL1", name: "소액주주 지분율", trial: 489, asc: true, startSignal: AX10_START.RTL1, P0, nbs: NB },
  BND1: { id: "BND1", name: "회사채 순발행", trial: 491, asc: true, startSignal: AX10_START.BND1, P0, nbs: NB },
  TEN1: { id: "TEN1", name: "평균 근속연수", trial: 493, asc: false, startSignal: AX10_START.TEN1, P0, nbs: NB },
};
