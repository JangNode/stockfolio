// 자동 연구 회차 13(시험 507~) 기준값 — 신호 묶음 위성. 사전등록: docs/research/queue-20261215.md (첫 시험 전 커밋).
// 구성 신호는 docs/research/r13-selection.md의 기계 추출 목록(autolog 단독 F ≥ 99, 12개)을 그대로 쓴다. 값은 첫 시험 전에 고정했고 결과를 보고 바꾸지 않는다.
import type { AxP, AxHyp } from "./autoRound1Config";

/** 구성 신호(r13-selection.md, 시험 번호 순). 각 신호는 자기 사전등록 정의·기본 파라미터(P0)·방향 그대로. */
export const R13_COMPONENTS = ["FIP1", "SRT1", "CGO1", "SVD1", "SVX1", "RWM1", "SPC1", "TLN1", "BBK1", "BND1", "TEN1", "IRM1"] as const;
/** 계열(주 입력 자료 기준, r13-selection.md). 순서 = SBS1 번갈아 뽑기 순서. "거래대금·수급"은 해당 신호가 없어 쓰지 않는다. */
export const R13_FAMILIES: [string, string[]][] = [
  ["가격 추세", ["FIP1", "SRT1", "CGO1", "RWM1", "TLN1", "IRM1"]],
  ["공매도", ["SVD1", "SVX1", "SPC1"]],
  ["재무·공시", ["BBK1", "BND1", "TEN1"]],
];
/** 계열 대표(계열 안 F 최고, 같으면 시험 번호가 가장 이른 것). */
export const R13_REPS = ["FIP1", "SVD1", "BBK1"] as const;
/** 구성 신호가 그 월말에 "활성"이려면 계산 가능 종목이 K200P(PIT) 구성원의 이 비율 이상(시작일 60% 규칙과 같은 값). */
export const R13_ACTIVE_FRAC = 0.6;

const N: [string, Partial<AxP>][] = [["종목 수 20", { n: 20 }], ["종목 수 40", { n: 40 }]];
/** a = 종목이 순위를 가져야 하는 활성 구성 신호의 최소 비율(%, 올림). SBS1은 계열 안 비율. */
const P0: AxP = { n: 30, keepRank: 60, a: 50, minA: 0, b: 0, minB: 0 };
export const AX13_IDS = ["SBA1", "SBF1", "SBS1"] as const;
/** 시작 월말 = 그 묶음의 모든 구성 신호가 사전등록 시작일을 지난 첫 월말(결과와 무관한 규칙). */
export const AX13_START: Record<string, string> = { SBA1: "2018-06-29", SBF1: "2016-09-30", SBS1: "2018-06-29" };

export const AX13_HYPS: Record<string, AxHyp> = {
  SBA1: { id: "SBA1", name: "전 신호 순위 평균", trial: 507, asc: false, startSignal: AX13_START.SBA1, P0, nbs: [...N, ["최소 비율 25%", { a: 25 }], ["최소 비율 75%", { a: 75 }]] },
  SBF1: { id: "SBF1", name: "계열 대표 순위 평균", trial: 509, asc: false, startSignal: AX13_START.SBF1, P0, nbs: [...N, ["최소 1개", { a: 1 }], ["3개 모두", { a: 100 }]] },
  SBS1: { id: "SBS1", name: "계열별 위성 나누기", trial: 511, asc: true, startSignal: AX13_START.SBS1, P0, nbs: [...N, ["계열 안 최소 1개", { a: 1 }], ["계열 안 모두", { a: 100 }]] },
};
/** 각 묶음의 구성 신호. */
export const R13_COMPS_OF: Record<string, readonly string[]> = { SBA1: R13_COMPONENTS, SBF1: R13_REPS, SBS1: R13_COMPONENTS };
