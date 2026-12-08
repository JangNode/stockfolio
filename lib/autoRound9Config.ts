// 자동 연구 회차 9(시험 483~) 기준값. 사전등록: docs/research/queue-20261211.md (첫 시험 전 커밋).
// 값은 첫 시험 전에 고정했고 결과를 보고 바꾸지 않는다(구현의 논리 결함만 사유를 기록하고 고친다). 파라미터 형식(AxP)·공통 상수는 회차 1~8과 같다.
// 데이터: DART 수집본 research/r9/{treasury,emp,major}.parquet(lib/autoRound9DartConfig.ts, docs/research/r9-data-collection.md).
import type { AxP, AxHyp } from "./autoRound1Config";

const N: [string, Partial<AxP>][] = [["종목 수 20", { n: 20 }], ["종목 수 40", { n: 40 }]];
/** a = 최신 보고서 접수 후 최대 경과일(maxAge, 기본 400 — 회차 3~8 재무 규칙과 같음). */
const P0: AxP = { n: 30, keepRank: 60, a: 400, minA: 0, b: 0, minB: 0 };
const NB: [string, Partial<AxP>][] = [...N, ["최대 경과일 300", { a: 300 }], ["최대 경과일 500", { a: 500 }]];

export const AX9_IDS = ["BBK1", "HIR1", "MSC1"] as const;
/** 해석 규칙(수집본 값 분포 점검 run 47959255745를 보고 시험 전에 고정). */
/** 보통주 행 판별: "보통" 표기, 또는 "의결권 있는" 표기(없는 주식 제외). 우선·종류·합계·"-"는 보통주가 아님. */
export const R9_COMMON_RE = /보통|의결권\s*있/;
export const R9_NOT_COMMON_RE = /의결권\s*없|우선|종류/;
/** 직원 합계 행 표기(사업부문 칸, 공백 제거 후 일치): 있으면 그 행들의 합(남·여)을 총원으로, 없으면 모든 행 합을 총원으로 쓴다. */
export const R9_EMP_TOTAL_LABELS = ["성별합계", "합계", "총계", "계"] as const;
/** 최대주주 지분율 합계 행: 성명 칸이 "계". 보통주 행 → 없으면 주식 종류 "합계" 행 → 없으면 "계" 행이 하나일 때 그 행. */
export const R9_MAJOR_TOTAL_NAME = "계";
/** 자기주식 합계 행: 취득방법1 칸이 "총계"이고 보통주인 행. */
export const R9_TRE_TOTAL_LABEL = "총계";
/** 최대주주 비교 보고서(반기 11012·사업 11011; 같은 보고서 종류의 전년도와 비교). */
export const R9_MAJOR_REPRTS = ["11012", "11011"] as const;
/** 자기주식: 보고서 종류 순서(같은 접수일이면 뒤 순서가 최신). 1분기·반기·3분기 값은 사업연도 초부터 누적(YTD)으로 보고 12개월 값 = 당해 YTD + 전년 사업 − 전년 같은 분기 YTD. */
export const R9_TRE_REPRTS = ["11013", "11012", "11014", "11011"] as const;
/** 시작 월말(K200P(PIT) 월말 계산 가능 비율 60% 유지, r9data run 48178583235(수집 386/386) — 시험 전 고정, 성과 미계산). */
export const AX9_START: Record<string, string> = { BBK1: "2016-03-31", HIR1: "2017-04-28", MSC1: "2016-08-31" };

export const AX9_HYPS: Record<string, AxHyp> = {
  BBK1: { id: "BBK1", name: "자기주식 순취득", trial: 483, asc: false, startSignal: AX9_START.BBK1, P0, nbs: NB },
  HIR1: { id: "HIR1", name: "고용 증가율", trial: 485, asc: true, startSignal: AX9_START.HIR1, P0, nbs: NB },
  MSC1: { id: "MSC1", name: "최대주주 지분율 변화", trial: 487, asc: false, startSignal: AX9_START.MSC1, P0, nbs: NB },
};
