// 자동 연구 회차 6(시험 445~464) 기준값. 사전등록: docs/research/queue-20261208.md (첫 시험 전 커밋).
// 값은 첫 시험 전에 고정했고 결과를 보고 바꾸지 않는다(구현의 논리 결함만 사유를 기록하고 고친다). 파라미터 형식(AxP)·공통 상수는 회차 1~5와 같다.
import type { AxP, AxHyp } from "./autoRound1Config";

const N: [string, Partial<AxP>][] = [["종목 수 20", { n: 20 }], ["종목 수 40", { n: 40 }]];
const W60: [string, Partial<AxP>][] = [["창 45거래일", { a: 45, minA: 36 }], ["창 75거래일", { a: 75, minA: 60 }]];
const FIN_P0: AxP = { n: 30, keepRank: 60, a: 400, minA: 0, b: 0, minB: 0 };
const FIN_NB: [string, Partial<AxP>][] = [...N, ["최대 경과일 300", { a: 300 }], ["최대 경과일 500", { a: 500 }]];

/** 수급(일별 금액)·가격 신호 id: FIA1(외국인·기관 부호 일치도)·IFC1(기관 수급-수익률 동행도). */
export const AX6_FLOW_IDS = ["FIA1", "IFC1"] as const;
/** 공매도 거래 신호 id: SPC1(공매도 비중-수익률 상관). 금지 기간 처리는 회차 5와 같다. */
export const AX6_SHORT_IDS = ["SPC1"] as const;
/** 가격 신호 id. */
export const AX6_PX_IDS = ["STK1", "TOM1", "TLN1", "KPS1"] as const;
/** 재무 신호 id. */
export const AX6_FIN_IDS = ["OMG1", "RVS1", "ATC1"] as const;
/** TOM1: 월말 직전 N거래일(월말 효과 구간). */
export const AX6_TOM_DAYS = 5;
/** KPS1: 신호일 직전 36개월 월말 중 K200P(PIT)에 든 달 수를 센다(첫 시작 월말은 2011-01-31 이후 월말만 쓰도록 2014-01-31). */
export const AX6_KPS_MONTHS = 36;
export const AX6_FIN_START: Record<string, string> = { OMG1: "2014-09-30", RVS1: "2014-09-30", ATC1: "2014-09-30" };
export const AX6_HYPS: Record<string, AxHyp> = {
  FIA1: { id: "FIA1", name: "외국인·기관 부호 일치도", trial: 445, asc: false, startSignal: "2011-01-31", P0: { n: 30, keepRank: 60, a: 60, minA: 48, b: 0, minB: 0 }, nbs: [...N, ...W60] },
  IFC1: { id: "IFC1", name: "기관 수급-수익률 동행도", trial: 447, asc: false, startSignal: "2011-01-31", P0: { n: 30, keepRank: 60, a: 60, minA: 48, b: 0, minB: 0 }, nbs: [...N, ...W60] },
  SPC1: { id: "SPC1", name: "공매도 비중-수익률 상관", trial: 449, asc: false, startSignal: "2016-09-30", P0: { n: 30, keepRank: 60, a: 60, minA: 48, b: 0, minB: 0 }, nbs: [...N, ...W60] },
  STK1: { id: "STK1", name: "최장 연속 상승일", trial: 451, asc: false, startSignal: "2011-01-31", P0: { n: 30, keepRank: 60, a: 60, minA: 48, b: 0, minB: 0 }, nbs: [...N, ...W60] },
  TOM1: { id: "TOM1", name: "월말 구간 수익", trial: 453, asc: false, startSignal: "2011-01-31", P0: { n: 30, keepRank: 60, a: 12, minA: 10, b: 0, minB: 0 }, nbs: [...N, ["직전 9개월", { a: 9, minA: 8 }], ["직전 15개월", { a: 15, minA: 12 }]] },
  TLN1: { id: "TLN1", name: "추세 직선성", trial: 455, asc: false, startSignal: "2011-01-31", P0: { n: 30, keepRank: 60, a: 120, minA: 96, b: 0, minB: 0 }, nbs: [...N, ["창 90거래일", { a: 90, minA: 72 }], ["창 150거래일", { a: 150, minA: 120 }]] },
  KPS1: { id: "KPS1", name: "K200P 잔류 지속성", trial: 457, asc: false, startSignal: "2014-01-31", P0: { n: 30, keepRank: 60, a: 36, minA: 30, b: 0, minB: 0 }, nbs: [...N, ["직전 24개월", { a: 24, minA: 20 }], ["직전 48개월", { a: 48, minA: 40 }]] },
  OMG1: { id: "OMG1", name: "영업이익률 변화", trial: 459, asc: false, startSignal: AX6_FIN_START.OMG1, P0: FIN_P0, nbs: FIN_NB },
  RVS1: { id: "RVS1", name: "매출 가속", trial: 461, asc: false, startSignal: AX6_FIN_START.RVS1, P0: FIN_P0, nbs: FIN_NB },
  ATC1: { id: "ATC1", name: "자산회전율 변화", trial: 463, asc: false, startSignal: AX6_FIN_START.ATC1, P0: FIN_P0, nbs: FIN_NB },
};
