// 자동 연구 회차 19(시험 533~536) 기준값 — 사용자 결정 2026-12-14: 최소 3개 규칙의 예외로 SHB1·LBR1 두 가설만(단독 + 코어).
// 사전등록 docs/research/queue-20261221.md(첫 시험 전 커밋). 값은 첫 시험 전에 고정했고 결과를 보고 바꾸지 않는다.
import type { AxHyp, AxP } from "@/lib/autoRound1Config";

export const R19_FILES = {
  mrhl: "research/r10/mrhl.parquet", mrhlEarly: "research/r19/mrhl_early.parquet",
  emp: "research/r10/emp.parquet", empEarly: "research/r19/emp_early.parquet", acnt: "research/r19/acnt.parquet",
} as const;
export const R19_DATA_VERSION = "v1";
export const AX19_IDS = ["SHB1", "LBR1"] as const;
const N: [string, Partial<AxP>][] = [["종목 수 20", { n: 20 }], ["종목 수 40", { n: 40 }]];
const AGE: [string, Partial<AxP>][] = [["maxAge 300", { a: 300 }], ["maxAge 500", { a: 500 }]];
/** 시작일(첫 신호 월말): r19data의 "월말 K200P 계산 가능 ≥ 60%가 이후 유지되는 첫 월말"(회차 9·10과 같은 규칙)로 시험 전에 고정한다. */
export const R19_START = { SHB1: "2018-06-29", LBR1: "2016-05-31" } as const; // r19data run 49197221422(성과 미계산): 계산 가능 ≥ 60%가 이후 유지되는 첫 월말
export const AX19_HYPS: Record<string, AxHyp> = {
  // H1 소액주주 수 변화(보유자 폭): 접수일 < 신호일·접수 후 a일 이내인 최신 사업보고서 소액주주 수 ÷ 전년 사업보고서 소액주주 수 − 1 높은 순.
  SHB1: { id: "SHB1", name: "소액주주 수 변화(보유자 폭)", trial: 533, asc: false, startSignal: R19_START.SHB1, P0: { n: 30, keepRank: 60, a: 400, minA: 0, b: 0, minB: 0 }, nbs: [...N, ...AGE] },
  // H2 노동 레버리지: 같은 조건의 최신 사업보고서 연간 급여 총액 ÷ 같은 사업연도 별도(OFS) 매출액 높은 순.
  LBR1: { id: "LBR1", name: "노동 레버리지(급여 총액 ÷ 별도 매출)", trial: 535, asc: false, startSignal: R19_START.LBR1, P0: { n: 30, keepRank: 60, a: 400, minA: 0, b: 0, minB: 0 }, nbs: [...N, ...AGE] },
};
/** 직원 현황 합계 행 판정(회차 9 HIR1 규칙과 같음): 사업부문 또는 성별 칸이 이 이름이면 합계 행. 합계 행이 있으면 그 행들만, 없으면 모든 행을 더한다. */
export const R19_TOTAL_ROW_RE = /^(성별합계|합계|총계|계)$/;
/** 급여 총액 검산: Σ 연간 급여 총액 ÷ Σ(인원 × 1인 평균 급여)가 이 범위 밖이면 단위·입력 오류로 보고 계산 불가. */
export const R19_SALARY_CHECK: [number, number] = [0.5, 2];
/** 별도 매출 계정 이름(주요계정 fnlttSinglAcnt OFS 행). 금융업 등 매출액 행이 없는 회사는 영업수익을 쓴다. */
export const R19_REVENUE_NAMES = ["매출액", "영업수익", "수익(매출액)"] as const;
