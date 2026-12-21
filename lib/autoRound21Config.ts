// 회차 21(8종목 이하 소액 가설 SM1·SM2·SM3, 시험 541~543, 예비 544~546) 기준값. 사전등록: docs/research/queue-small.md(첫 시험 전 커밋 b0fb168).
// 값은 첫 시험 전에 고정했고 결과를 보고 바꾸지 않는다(구현의 논리 결함만 사유를 기록하고 고친다).
import type { FipP } from "@/lib/fip1cForwardConfig";
import { FIP1_P0 } from "@/lib/fip1cForwardConfig";

export const SM_FIRST_TRIAL = 541;
export const SM_PRIOR_TESTS = 540;
/** 예비 번호(쓰지 않으면 쓰지 않았다고 보고). 출처: 사용자 지시 "544~546은 예비 번호". */
export const SM_RESERVE_TRIALS = [544, 545, 546] as const;
/** 슬리브 몫(계좌 대비): 코어 40%(B5_CORE_W)는 코드에서 가져온다. SM1·SM3 = FIP 30% + LV 30%, SM2 = FIP 60%. 출처: 사용자 지시 "코어 40% / FIP 30% / LV 30%", "코어 40% / FIP 60%". */
export const SM_W_FIP_SPLIT = 0.3;
export const SM_W_LV_SPLIT = 0.3;
export const SM_W_FIP_ALONE = 0.6;
/** FIP 슬리브 종목 수와 유지 순위(= 2n, FIPS1 6·12와 같은 비율). SM1·SM3 n 3(유지 6), SM2 n 6(유지 12). 출처: 사용자 지시 "FIP1 상위 3 / 상위 6". */
export const SM_FIP_N_SPLIT = 3;
export const SM_FIP_N_ALONE = 6;
export const SM_KEEP_MULT = 2;
/** LV 슬리브: LE2(슬롯 5·유지 순위 10)를 3슬롯·유지 순위 6으로(같은 2배 비율). 출처: 사용자 지시 "LV1 상위 3". */
export const SM_LV_SLOTS = 3;
export const SM_LV_KEEP = SM_LV_SLOTS * SM_KEEP_MULT;
/** 손절: 진입 후 최고 종가 대비 하락률(0.2 = −20%). 출처: 사용자 지시 "−20% 손절"(lib/stopConfig.ts RM1S_P0.stop과 같은 값). */
export const SM_STOP = 0.2;
/** 게이트 D 이웃(가설당 1개). 출처: 사용자 지시 "각 1개 이웃", 값은 FIPS1 이웃 창 189·RM1S 이웃 손절 −25%와 같다. */
export const SM_NB_WINDOW: Partial<FipP> = { a: 189, minA: 152 };
export const SM_NB_STOP = 0.25;
/** 소수점 매매(관문 J ②) 키움 공개 조건(docs/research/fractional-kr.md): 최소 주문 금액(원), 전월 말 종가 하한(원). 출처: 키움증권 소수점 거래 안내(공개 자료 발췌). */
export const SM_FRAC_MIN_ORDER_WON = 1_000;
export const SM_FRAC_MIN_PRICE_WON = 10_000;
/** 사전 점검 허용 오차(시뮬레이터 정확 비중 모드 ↔ 엔진 합성): 일간 상관 하한, CAGR 차이 상한(%p), MDD 차이 상한(%p). 출처: queue-small.md §5-7. */
export const SM_REPRO_MIN_CORR = 0.99;
export const SM_REPRO_MAX_CAGR_PP = 0.5;
export const SM_REPRO_MAX_MDD_PP = 2.0;
/** DS13L 재현 기록값(CAGR / MDD, 2011-02-01 틀) — 엔진 확장 무변경 점검용. 출처: 회차 20 보고(DS13L 12.47 / 37.91), 허용 0.01%p. */
export const SM_DS13L_REF = { cagr: 12.47, mdd: 37.91, tol: 0.01 } as const;

export interface SmHyp {
  id: "SM1" | "SM2" | "SM3";
  trial: number;
  /** FIP 슬리브 */
  fip: FipP & { stop?: number };
  wFip: number;
  /** LV 슬리브(없으면 위성은 FIP 하나) */
  lv?: { slots: number; keepRank: number; stop?: number };
  wLv: number;
  /** 게이트 D 이웃(1개). 창이면 FIP 신호 창만, 손절이면 존재하는 손절 슬리브 전체. */
  nb: { label: string; fip?: Partial<FipP>; stop?: number };
  title: string;
}
const FIP_BASE = { ...FIP1_P0 };
export const SM_HYPS: Record<"SM1" | "SM2" | "SM3", SmHyp> = {
  SM1: { id: "SM1", trial: 541, fip: { ...FIP_BASE, n: SM_FIP_N_SPLIT, keepRank: SM_FIP_N_SPLIT * SM_KEEP_MULT }, wFip: SM_W_FIP_SPLIT, lv: { slots: SM_LV_SLOTS, keepRank: SM_LV_KEEP }, wLv: SM_W_LV_SPLIT, nb: { label: "FIP 창 189거래일(minA 152)", fip: SM_NB_WINDOW }, title: "SM1: 코어 2(40%) + FIP1 상위 3(30%) + LV1 상위 3슬롯(30%), 슬리브 안 동일 비중, 월 리밸런스, 손절 없음" },
  SM2: { id: "SM2", trial: 542, fip: { ...FIP_BASE, n: SM_FIP_N_ALONE, keepRank: SM_FIP_N_ALONE * SM_KEEP_MULT, stop: SM_STOP }, wFip: SM_W_FIP_ALONE, wLv: 0, nb: { label: "손절 -25%", stop: SM_NB_STOP }, title: "SM2: 코어 2(40%) + FIP1 상위 6(60%) + 위성 −20% 손절(진입 후 최고 종가 대비, 다음 월말까지 재진입 없음, RM1S와 같은 규칙)" },
  SM3: { id: "SM3", trial: 543, fip: { ...FIP_BASE, n: SM_FIP_N_SPLIT, keepRank: SM_FIP_N_SPLIT * SM_KEEP_MULT, stop: SM_STOP }, wFip: SM_W_FIP_SPLIT, lv: { slots: SM_LV_SLOTS, keepRank: SM_LV_KEEP, stop: SM_STOP }, wLv: SM_W_LV_SPLIT, nb: { label: "손절 -25%(양 슬리브)", stop: SM_NB_STOP }, title: "SM3: 코어 2(40%) + FIP1 상위 3(30%) + LV1 상위 3슬롯(30%) + 양 슬리브 −20% 손절(SM1과 SM2 결합)" },
};
