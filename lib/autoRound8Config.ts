// 자동 연구 회차 8(시험 475~) 기준값. 사전등록: docs/research/queue-20261210.md (첫 시험 전 커밋).
// 값은 첫 시험 전에 고정했고 결과를 보고 바꾸지 않는다(구현의 논리 결함만 사유를 기록하고 고친다). 파라미터 형식(AxP)·공통 상수는 회차 1~7과 같다.
import type { AxP, AxHyp } from "./autoRound1Config";

const N: [string, Partial<AxP>][] = [["종목 수 20", { n: 20 }], ["종목 수 40", { n: 40 }]];
const W60: [string, Partial<AxP>][] = [["창 45거래일", { a: 45, minA: 36 }], ["창 75거래일", { a: 75, minA: 60 }]];
const FIN_P0: AxP = { n: 30, keepRank: 60, a: 400, minA: 0, b: 0, minB: 0 };
const FIN_NB: [string, Partial<AxP>][] = [...N, ["최대 경과일 300", { a: 300 }], ["최대 경과일 500", { a: 500 }]];

/** 기관 세부 유형 수급 신호 id(회차 8 수집본 research/n_book/kis_flow_r8.parquet, 금액 백만원): PNS1(연기금 순매수 강도)·ITR1(투신 순매도 압력)·PEF1(사모 순매수 강도). */
export const AX8_FLOW8_IDS = ["PNS1", "ITR1", "PEF1"] as const;
/** 세부 유형 신호 id → 수집본 열 접두어(`${열}_amt`). */
export const AX8_FLOW8_COL: Record<string, string> = { PNS1: "fund", ITR1: "ivtr", PEF1: "pe" };
/** 재무 신호 id: RST1(재무제표 정정 빈도). */
export const AX8_FIN_IDS = ["RST1"] as const;
/** RST1: 평균을 내는 최근 연속 보고서 수. */
export const RST1_REPORTS = 4;
export const AX8_FIN_START: Record<string, string> = { RST1: "2016-11-30" };
export const AX8_HYPS: Record<string, AxHyp> = {
  PNS1: { id: "PNS1", name: "연기금 순매수 강도", trial: 475, asc: false, startSignal: "2011-01-31", P0: { n: 30, keepRank: 60, a: 60, minA: 48, b: 0, minB: 0 }, nbs: [...N, ...W60] },
  ITR1: { id: "ITR1", name: "투신 순매도 압력", trial: 477, asc: true, startSignal: "2011-01-31", P0: { n: 30, keepRank: 60, a: 60, minA: 48, b: 0, minB: 0 }, nbs: [...N, ...W60] },
  PEF1: { id: "PEF1", name: "사모 순매수 강도", trial: 479, asc: false, startSignal: "2011-01-31", P0: { n: 30, keepRank: 60, a: 60, minA: 48, b: 0, minB: 0 }, nbs: [...N, ...W60] },
  RST1: { id: "RST1", name: "재무제표 정정 빈도", trial: 481, asc: true, startSignal: AX8_FIN_START.RST1, P0: FIN_P0, nbs: FIN_NB },
};
