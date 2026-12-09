// 자동 연구 회차 15(시험 513~515) 기준값 — 틀 변경(비중 배분·갱신 주기·코어와 위성의 관계). 사전등록: docs/research/queue-20261217.md (첫 시험 전 커밋).
// 세 가설 모두 FIP1C(관문 A~H 통과: DS6 코어 40% + FIP1 위성 60%, 월 리밸)와 같은 재료(DS6 코어·FIP1 신호·LV1)를 쓰고 틀만 바꾼다. 값은 첫 시험 전에 고정했고 결과를 보고 바꾸지 않는다.

export const R15_IDS = ["CRP1", "WKS1", "SDL1"] as const;
export const R15_TRIAL: Record<string, number> = { CRP1: 513, WKS1: 514, SDL1: 515 };
/** 비교 기준이 되는 FIP1C의 코어 비중(DS6과 같은 40%). */
export const R15_CORE_W = 0.4;

/** ① CRP1 코어·위성 위험 균형: 월말마다 직전 a거래일 일간 수익률 표준편차 σ코어·σ위성으로 코어 비중 = σ위성 ÷ (σ코어 + σ위성)을 [lo, hi]로 자른다(두 계좌의 위험 기여가 같아지는 비중). */
export interface CrpP { a: number; lo: number; hi: number }
export const CRP_P0: CrpP = { a: 60, lo: 0.25, hi: 0.55 };
export const CRP_NB: [string, Partial<CrpP>][] = [["창 40거래일", { a: 40 }], ["창 120거래일", { a: 120 }], ["범위 30~50%", { lo: 0.3, hi: 0.5 }], ["범위 20~60%", { lo: 0.2, hi: 0.6 }]];
/** 창 안 두 계좌 모두 값이 있는 날이 창 × 이 비율 미만이면(시작 직후) 코어 40% 그대로. */
export const CRP_MIN_FRAC = 2 / 3;

/** ② WKS1 위성 주간 갱신 + 넓은 유지: 매주 마지막 거래일에 FIP1 순위로 n종목 채우기, 보유 종목은 keep위 안이면 그대로 둔다(비중 재조정 없음 — 시뮬레이터의 유지 표지 −1). 월말에만 n종목 동일 비중으로 재조정. 코어 40%와 월 리밸 합성은 FIP1C와 같다. */
export interface WksP { n: number; keep: number }
export const WKS_P0: WksP = { n: 30, keep: 90 };
export const WKS_NB: [string, Partial<WksP>][] = [["종목 수 20", { n: 20 }], ["종목 수 40", { n: 40 }], ["유지 60위", { keep: 60 }], ["유지 120위", { keep: 120 }]];

/** ③ SDL1 위성 낙폭 연동: 위성(FIP1 전략) 자체 가치의 고점 대비 낙폭이 −on% 이하가 되면 다음 거래일에 위성 몫의 shift를 LV1으로, −off% 이내로 회복하면 되돌림. 월말에는 그때 상태의 비중으로 재조정. */
export interface SdlP { on: number; off: number; shift: number }
export const SDL_P0: SdlP = { on: 15, off: 5, shift: 0.5 };
export const SDL_NB: [string, Partial<SdlP>][] = [["진입 −10%", { on: 10 }], ["진입 −20%", { on: 20 }], ["해제 −2.5%", { off: 2.5 }], ["해제 −7.5%", { off: 7.5 }]];
