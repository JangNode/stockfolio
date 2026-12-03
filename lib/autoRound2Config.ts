// 자동 연구 회차 2(시험 365~384) 기준값. 사전등록: docs/research/queue-20261204.md (첫 시험 전 커밋, 커밋 406afdb).
// 값은 첫 시험 전에 고정했고 결과를 보고 바꾸지 않는다(구현의 논리 결함만 사유를 기록하고 고친다).
// 회차 1의 파라미터 형식(AxP)·공통 상수(AX_*)를 그대로 쓴다.
import type { AxP, AxHyp } from "./autoRound1Config";

/** 독립 재계산(사전 점검) 값 허용 오차(상대). 순위·목록·선정은 완전 일치해야 한다. PROTOCOL §5-3의 1e-12 대신 이번 회차 1e-9(queue-20261204.md §1). */
export const AX2_RECALC_REL_TOL = 1e-9;
/** LTM1: 최근 이 거래일 수는 건너뛰고(수익률 구간 끝 = c − 252) 장기 수익률을 본다. */
export const AX2_LTM_SKIP = 252;
/** LTM1: 첫 계산 가능 월말 = 달력 인덱스가 이 값(L) 이상인 첫 월말(기본 L = 756). */
export const AX2_LTM_START_MIN_IDX = 756;
/** 정보용: 일간 상관표에 함께 싣는 회차 1 가설(단독·코어 버전). */
export const AX2_CORR_WITH: Record<string, string[]> = { DBT1: ["BAB1"], ACR1: ["ILQ1", "REV1"] };

/** 종목 수 이웃 두 개(모든 가설 공통). */
const N: [string, Partial<AxP>][] = [["종목 수 20", { n: 20 }], ["종목 수 40", { n: 40 }]];
const P252 = { n: 30, keepRank: 60, a: 252, minA: 202, b: 0, minB: 0 } as const;
/** 창 189·315 이웃(252 기본 가설 공통). minA = 창 × 0.8 올림. */
const W: [string, Partial<AxP>][] = [["창 189거래일", { a: 189, minA: 152 }], ["창 315거래일", { a: 315, minA: 252 }]];

/** 10개 가설(대기열 순서). 정의·이웃값은 queue-20261204.md §2와 같다. startSignal "" = 코드가 달력에서 정함(LTM1). */
export const AX2_HYPS: Record<string, AxHyp> = {
  // H1 상승일 우위: (상승일 − 하락일) ÷ 표본 수, 창 252(최소 202), 높은 순.
  FIP1: { id: "FIP1", name: "상승일 우위", trial: 365, asc: false, startSignal: "2011-01-31", P0: { ...P252 }, nbs: [...N, ...W] },
  // H2 장기 반전: 최근 252거래일 직전까지 L(756) 거래일 수익률(최소 행 404), 낮은 순. 이웃 L 630(303)·882(504).
  LTM1: { id: "LTM1", name: "장기 반전", trial: 367, asc: true, startSignal: "", P0: { n: 30, keepRank: 60, a: 756, minA: 404, b: 0, minB: 0 }, nbs: [...N, ["L 630거래일", { a: 630, minA: 303 }], ["L 882거래일", { a: 882, minA: 504 }]] },
  // H3 변동성 변화: 21일 표준편차 ÷ 252일 표준편차(최소 15·202), 낮은 순. 이웃 단기 창 10(8)·42(30).
  VCR1: { id: "VCR1", name: "변동성 변화", trial: 369, asc: true, startSignal: "2011-01-31", P0: { n: 30, keepRank: 60, a: 21, minA: 15, b: 252, minB: 202 }, nbs: [...N, ["단기 창 10거래일", { a: 10, minA: 8 }], ["단기 창 42거래일", { a: 42, minA: 30 }]] },
  // H4 일간 왜도: 창 252(최소 202) 모집단 모멘트 왜도, 낮은 순.
  SKW1: { id: "SKW1", name: "일간 왜도", trial: 371, asc: true, startSignal: "2011-01-31", P0: { ...P252 }, nbs: [...N, ...W] },
  // H5 하방 베타: 069500 하락일만의 OLS 기울기, 창 252(최소 80일), 낮은 순. 이웃 창 189(60)·315(100).
  DBT1: { id: "DBT1", name: "하방 베타", trial: 373, asc: true, startSignal: "2011-01-31", P0: { n: 30, keepRank: 60, a: 252, minA: 80, b: 0, minB: 0 }, nbs: [...N, ["창 189거래일", { a: 189, minA: 60 }], ["창 315거래일", { a: 315, minA: 100 }]] },
  // H6 가격 지연: 1 − R²(시장 당일) ÷ R²(시장 당일 + 지연 b일), 창 252(최소 202), 높은 순. 이웃 지연 2·6.
  PDL1: { id: "PDL1", name: "가격 지연", trial: 375, asc: false, startSignal: "2011-01-31", P0: { n: 30, keepRank: 60, a: 252, minA: 202, b: 4, minB: 0 }, nbs: [...N, ["지연 2일", { b: 2 }], ["지연 6일", { b: 6 }]] },
  // H7 공왜도: Harvey–Siddique, 창 252(최소 202), 낮은 순.
  CSK1: { id: "CSK1", name: "공왜도", trial: 377, asc: true, startSignal: "2011-01-31", P0: { ...P252 }, nbs: [...N, ...W] },
  // H8 상승일 거래대금 비중: 창 63(최소 51), 높은 순. 이웃 창 42(34)·126(101).
  UVR1: { id: "UVR1", name: "상승일 거래대금 비중", trial: 379, asc: false, startSignal: "2011-01-31", P0: { n: 30, keepRank: 60, a: 63, minA: 51, b: 0, minB: 0 }, nbs: [...N, ["창 42거래일", { a: 42, minA: 34 }], ["창 126거래일", { a: 126, minA: 101 }]] },
  // H9 일간 자기상관: 창 252(최소 202쌍) 피어슨 상관, 낮은 순.
  ACR1: { id: "ACR1", name: "일간 자기상관", trial: 381, asc: true, startSignal: "2011-01-31", P0: { ...P252 }, nbs: [...N, ...W] },
  // H10 명목 주가: 원 종가(분할 조정 안 함) 높은 순. a = 신호일 시차(거래일). 이웃 a 5·21.
  NPX1: { id: "NPX1", name: "명목 주가", trial: 383, asc: false, startSignal: "2011-01-31", P0: { n: 30, keepRank: 60, a: 0, minA: 0, b: 0, minB: 0 }, nbs: [...N, ["시차 5거래일", { a: 5 }], ["시차 21거래일", { a: 21 }]] },
};
