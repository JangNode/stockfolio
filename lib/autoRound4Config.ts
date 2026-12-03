// 자동 연구 회차 4(시험 405~424) 기준값. 사전등록: docs/research/queue-20261206.md (첫 시험 전 커밋).
// 값은 첫 시험 전에 고정했고 결과를 보고 바꾸지 않는다(구현의 논리 결함만 사유를 기록하고 고친다). 파라미터 형식(AxP)·공통 상수(AX_*)·허용 오차(AX2_RECALC_REL_TOL)는 회차 1~3과 같다.
import type { AxP, AxHyp } from "./autoRound1Config";

const N: [string, Partial<AxP>][] = [["종목 수 20", { n: 20 }], ["종목 수 40", { n: 40 }]];
/** 수급 가설: a = 창(거래일), minA = 창 × 0.8 올림(수급 행이 있는 최소 일수). 기본 60·이웃 45·75(±25%). */
const FW: [string, Partial<AxP>][] = [["창 45거래일", { a: 45, minA: 36 }], ["창 75거래일", { a: 75, minA: 60 }]];
const FLOW_P0: AxP = { n: 30, keepRank: 60, a: 60, minA: 48, b: 0, minB: 0 };
/** 재무 가설: a = 최신 보고서 최대 경과일(maxAge), 나머지 0. 이웃 300·500. */
const FIN_P0: AxP = { n: 30, keepRank: 60, a: 400, minA: 0, b: 0, minB: 0 };
const FIN_NB: [string, Partial<AxP>][] = [...N, ["최대 경과일 300", { a: 300 }], ["최대 경과일 500", { a: 500 }]];

/** KIS 종목별 투자자 순매수 금액 단위(백만원, 2026-12-03 공개 기사 대조 5건 중 4건 99.5~99.8% 일치로 확인)와 시가총액(억원) → 백만원 환산 계수. */
export const AX4_FLOW_UNIT_WON = 1e6;
export const AX4_MCAP_EOK_TO_UNIT = 1e8 / AX4_FLOW_UNIT_WON;
/** 수급 가설 id(시험 전에 수급 파일을 읽어야 한다). */
export const AX4_FLOW_IDS = ["FGN1", "ORG1", "FOC1", "PSL1", "FPD1", "FPS1"] as const;
/** 재무 가설 id(시험 전에 2011~2015 백필 + R 재무를 읽어야 한다). */
export const AX4_FIN_IDS = ["IQ1", "RSB1", "OCS1", "DEQ1"] as const;
/** 분기 계열(RSB1·OCS1): 최신 보고서 분기부터 거슬러 올라가는 분기 수와 계산 가능해야 하는 최소 분기 수. */
export const AX4_Q_COUNT = 8;
export const AX4_Q_MIN = 6;
/** 재무 보고서 유효 기간 기본값(일). */
export const AX4_FIN_MAX_AGE = 400;
/** 재무 가설의 시작 월말(2011~2015 보강 재무의 K200P(PIT) 월말 계산 가능 비율 60% 이상이 처음 되고 이후 유지되는 첫 월말; 값은 시험 전 axdata4 결과로 queue-20261206.md에 고정). */
export const AX4_FIN_START: Record<string, string> = { IQ1: "2018-07-31", RSB1: "2014-09-30", OCS1: "2014-09-30", DEQ1: "2018-06-29" };
/** 10개 가설(대기열 순서). 정의·이웃값·시작일은 queue-20261206.md §2·§3과 같다. */
export const AX4_HYPS: Record<string, AxHyp> = {
  // H1~H6 수급(시작 2011-01-31, 기존 3구간)
  FGN1: { id: "FGN1", name: "외국인 순매수 강도", trial: 405, asc: false, startSignal: "2011-01-31", P0: FLOW_P0, nbs: [...N, ...FW] },
  ORG1: { id: "ORG1", name: "기관 순매수 강도", trial: 407, asc: false, startSignal: "2011-01-31", P0: FLOW_P0, nbs: [...N, ...FW] },
  FOC1: { id: "FOC1", name: "외국인·기관 동반 매수", trial: 409, asc: false, startSignal: "2011-01-31", P0: FLOW_P0, nbs: [...N, ...FW] },
  PSL1: { id: "PSL1", name: "개인 순매도 강도", trial: 411, asc: false, startSignal: "2011-01-31", P0: FLOW_P0, nbs: [...N, ...FW] },
  FPD1: { id: "FPD1", name: "수급-가격 괴리", trial: 413, asc: false, startSignal: "2011-01-31", P0: FLOW_P0, nbs: [...N, ...FW] },
  FPS1: { id: "FPS1", name: "외국인 순매수 지속성", trial: 415, asc: false, startSignal: "2011-01-31", P0: FLOW_P0, nbs: [...N, ...FW] },
  // H7~H10 재무(보강 재무, 시작은 AX4_FIN_START, 3구간)
  IQ1: { id: "IQ1", name: "이익의 질", trial: 417, asc: false, startSignal: AX4_FIN_START.IQ1, P0: FIN_P0, nbs: FIN_NB },
  RSB1: { id: "RSB1", name: "ROE 안정성", trial: 419, asc: true, startSignal: AX4_FIN_START.RSB1, P0: FIN_P0, nbs: FIN_NB },
  OCS1: { id: "OCS1", name: "흑자 지속성", trial: 421, asc: false, startSignal: AX4_FIN_START.OCS1, P0: FIN_P0, nbs: FIN_NB },
  DEQ1: { id: "DEQ1", name: "자본 성장률", trial: 423, asc: true, startSignal: AX4_FIN_START.DEQ1, P0: FIN_P0, nbs: FIN_NB },
};
