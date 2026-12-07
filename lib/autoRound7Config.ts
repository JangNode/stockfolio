// 자동 연구 회차 7(시험 465~474) 기준값. 사전등록: docs/research/queue-20261209.md (첫 시험 전 커밋).
// 값은 첫 시험 전에 고정했고 결과를 보고 바꾸지 않는다(구현의 논리 결함만 사유를 기록하고 고친다). 파라미터 형식(AxP)·공통 상수는 회차 1~6과 같다.
import type { AxP, AxHyp } from "./autoRound1Config";

const N: [string, Partial<AxP>][] = [["종목 수 20", { n: 20 }], ["종목 수 40", { n: 40 }]];
const FIN_P0: AxP = { n: 30, keepRank: 60, a: 400, minA: 0, b: 0, minB: 0 };
const FIN_NB: [string, Partial<AxP>][] = [...N, ["최대 경과일 300", { a: 300 }], ["최대 경과일 500", { a: 500 }]];

/** 가격 신호 id: SZ1(K200P 안 소형), VVO1(거래대금 변동계수). */
export const AX7_PX_IDS = ["SZ1", "VVO1"] as const;
/** 재무 신호 id: DOL1(영업 레버리지), RLG1(보고서 제출 여유일). */
export const AX7_FIN_IDS = ["DOL1", "RLG1"] as const;
/** 배당 신호 id: DPG1(주당 배당 증가율). */
export const AX7_DIV_IDS = ["DPG1"] as const;
/** RLG1: 평균을 내는 최근 연속 보고서 수. */
export const RLG_REPORTS = 4;
/** RLG1: 법정 제출 기한(일, 기말 다음 날부터 센 경과일). 자본시장법 시행령 제168조 — 사업보고서 90일, 반기·분기보고서 45일. */
export const RLG_DEADLINE_ANNUAL_DAYS = 90;
export const RLG_DEADLINE_QUARTER_DAYS = 45;
/** RLG1: 이 값(일)을 넘는 제출 시차는 기말 가정(12월 결산) 위반이나 정정 접수로 보고 계산 불가로 둔다. */
export const RLG_MAX_LAG_DAYS = 100;
export const AX7_FIN_START: Record<string, string> = { DOL1: "2016-08-31", RLG1: "2019-04-30" };
export const AX7_DIV_START: Record<string, string> = { DPG1: "2016-05-31" };
export const AX7_HYPS: Record<string, AxHyp> = {
  SZ1: { id: "SZ1", name: "K200P 안 소형", trial: 465, asc: true, startSignal: "2011-01-31", P0: { n: 30, keepRank: 60, a: 0, minA: 0, b: 0, minB: 0 }, nbs: [...N, ["유지 순위 45", { keepRank: 45 }], ["유지 순위 90", { keepRank: 90 }]] },
  VVO1: { id: "VVO1", name: "거래대금 변동계수", trial: 467, asc: true, startSignal: "2011-01-31", P0: { n: 30, keepRank: 60, a: 252, minA: 200, b: 0, minB: 0 }, nbs: [...N, ["창 189거래일", { a: 189, minA: 151 }], ["창 315거래일", { a: 315, minA: 252 }]] },
  DOL1: { id: "DOL1", name: "영업 레버리지", trial: 469, asc: false, startSignal: AX7_FIN_START.DOL1, P0: FIN_P0, nbs: FIN_NB },
  RLG1: { id: "RLG1", name: "보고서 제출 여유일", trial: 471, asc: false, startSignal: AX7_FIN_START.RLG1, P0: FIN_P0, nbs: FIN_NB },
  DPG1: { id: "DPG1", name: "배당 증가율", trial: 473, asc: false, startSignal: AX7_DIV_START.DPG1, P0: FIN_P0, nbs: FIN_NB },
};
