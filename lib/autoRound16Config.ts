// 자동 연구 회차 16(시험 516~518) 기준값 — 틀 변경 2차. 사전등록: docs/research/queue-20261218.md (첫 시험 전 커밋).
// 세 가설 모두 FIP1C(DS6 코어 40% + FIP1 위성 60%, 월 리밸)의 재료를 그대로 쓰고 틀만 바꾼다. 값은 첫 시험 전에 고정했고 결과를 보고 바꾸지 않는다.

export const R16_IDS = ["RBB1", "STG1", "OVX1"] as const;

/** ① RBB1 비중 이탈 폭 리밸: 코어-위성 재조정을 월말 고정 대신, 매일 종가에 코어 비중이 40%에서 band 넘게 벗어났을 때만 다음 거래일에 40:60으로 되돌림. */
export interface RbbP { band: number }
export const RBB_P0: RbbP = { band: 0.08 };
export const RBB_NB: [string, Partial<RbbP>][] = [["폭 4%p", { band: 0.04 }], ["폭 6%p", { band: 0.06 }], ["폭 10%p", { band: 0.1 }], ["폭 12%p", { band: 0.12 }]];

/** ② STG1 위성 시차 분할: 위성을 k묶음(각 위성의 1/k)으로 나눠, 묶음 j는 매월 그 달 거래일 d_0..d_{L-1} 중 d_{L-1-floor(j·L/k)}에 FIP1 순위로 n종목(묶음 안 이전 구성은 keep위 안이면 유지)을 다시 고른다. 첫 신호일에는 모든 묶음을 그날 순위로 채운다. */
export interface StgP { k: number; n: number; keep: number }
export const STG_P0: StgP = { k: 3, n: 30, keep: 60 };
export const STG_NB: [string, Partial<StgP>][] = [["묶음 2개", { k: 2 }], ["묶음 4개", { k: 4 }], ["종목 수 20", { n: 20 }], ["종목 수 40", { n: 40 }]];

/** ③ OVX1 코어·위성 겹침 제거: FIP1 위성 후보에서 신호일 K200P 시총 상위 m종목(= 코어가 보유하는 시총 상위 2와 같은 기준)을 뺀다. 나머지는 FIP1C 그대로. */
export interface OvxP { n: number; keepRank: number; m: number }
export const OVX_P0: OvxP = { n: 30, keepRank: 60, m: 2 };
export const OVX_NB: [string, Partial<OvxP>][] = [["제외 상위 1", { m: 1 }], ["제외 상위 3", { m: 3 }], ["종목 수 20", { n: 20 }], ["종목 수 40", { n: 40 }]];
