// 회차 22(SDF1 544·LCF1 545·CXF1 546: 소액 집중 분산형 위성) 기준값. 사전등록: docs/research/queue-20261221b.md(첫 시험 전 커밋 fd6c265).
// 값은 첫 시험 전에 고정했고 결과를 보고 바꾸지 않는다(구현의 논리 결함만 사유를 기록하고 고친다).
import type { FipP } from "@/lib/fip1cForwardConfig";
import { FIP1_P0 } from "@/lib/fip1cForwardConfig";

export const R22_FIRST_TRIAL = 544;
export const R22_IDS = ["SDF1", "LCF1", "CXF1"] as const;
export type R22Id = (typeof R22_IDS)[number];
/** 위성 종목 수와 유지 순위(= 2n): FIPS1·FIPS1C(회차 20, 6·12)와 같다. 출처: 사용자 지시 "코어 2 + FIP 6", queue-20261221b.md §1. */
export const R22_N = 6;
export const R22_KEEP_MULT = 2;
/** SDF1: 업종당 최대 종목 수(1 = 업종 하나에 1종목). 이웃 2. 출처: 사용자 지시 "같은 업종은 순위 높은 1종목만". */
export const R22_SDF_CAP = 1;
export const R22_SDF_CAP_NB = 2;
/** LCF1: 후보 풀(FIP 상위 몇 개 안에서 탐욕 선택; 0이면 끔) · 상관 창(거래일)·최소 유효 쌍. 출처: 사용자 지시 "FIP 상위 20 중 직전 120거래일 수익 상관 합이 가장 작은 6종목". 최소 쌍 100 = 창의 약 5/6(FIP 최소 표본 202/252와 같은 비율). */
export const R22_LCF_POOL = 20;
export const R22_LCF_POOL_NB = 30;
export const R22_CORR_WIN = 120;
export const R22_CORR_MIN = 100;
export const R22_CORR_WIN_NB = 60;
export const R22_CORR_MIN_NB = 50;
/** CXF1: 기준 코어 종목 수(= 코어 종목 수 2)·코어와의 상관 임계(이상이면 제외; 2는 제외 없음 = off-switch). 출처: 사용자 지시 "코어 종목과 일간 상관 0.6 이상인 종목을 뺀 FIP 상위 6". */
export const R22_CXF_REFS = 2;
export const R22_CXF_THR = 0.6;
export const R22_CXF_THR_NB: [number, number] = [0.5, 0.7];
/** 업종 배정 비율 하한: 이보다 낮으면 데이터 문제로 SDF1을 건너뛴다(번호 소모 없음). 출처: queue-20261221b.md §2-1(d), 회차 12 점검 95~99%에서 여유를 둔 값. */
export const R22_SECTOR_MIN_COVER = 0.8;
/** 점검 허용 오차: 상관 값 독립 재계산 1e-9, off-switch 일간 수익 일치 1e-10. 출처: queue-20261221b.md §6. */
export const R22_CORR_TOL = 1e-9;
export const R22_OFF_TOL = 1e-10;
/** 관문 I(LCF1만 계산 가능) 사전 선언: SDF1·CXF1은 2001~2010에 업종 지수·시총 자료가 없어 "미확인". */
export const R22_GATE_I_UNKNOWN: Record<string, string> = { SDF1: "2001~2010 KRX 업종 지수 자료 없음(2010-01부터)", CXF1: "2001~2010 시총 자료 없음(기준 코어를 정할 수 없음)" };

/** FIP 신호 기본값(FIP1과 같음: 창 252·최소 202). */
export interface R22P extends FipP {
  /** SDF1 업종당 최대 종목 수(99 = 끔) */ cap: number;
  /** LCF1 후보 풀(0 = 끔) */ pool: number;
  /** 상관 창·최소 쌍(LCF1·CXF1) */ cw: number; cm: number;
  /** CXF1 코어 상관 임계(2 = 끔) */ thr: number;
}
export const R22_P0: R22P = { ...FIP1_P0, n: R22_N, keepRank: R22_N * R22_KEEP_MULT, cap: 99, pool: 0, cw: R22_CORR_WIN, cm: R22_CORR_MIN, thr: 2 };
const NB_N: [string, Partial<R22P>][] = [["종목 수 4(유지 8)", { n: 4, keepRank: 8 }], ["종목 수 5(유지 10)", { n: 5, keepRank: 10 }], ["FIP 창 189거래일(최소 152)", { a: 189, minA: 152 }], ["FIP 창 315거래일(최소 252)", { a: 315, minA: 252 }]];
/** 가설별 기본값과 이웃(한 번에 하나만 바꿈). */
export const R22_HYPS: Record<R22Id, { id: R22Id; trial: number; name: string; P0: R22P; nbs: [string, Partial<R22P>][]; title: string }> = {
  SDF1: { id: "SDF1", trial: 544, name: "업종 분산 FIP", P0: { ...R22_P0, cap: R22_SDF_CAP }, nbs: [...NB_N, ["업종당 최대 2종목", { cap: R22_SDF_CAP_NB }]], title: "SDF1: DS6 코어 2(40%) + FIP1 위성 6(60%), 같은 업종은 순위 높은 1종목만(업종 = 점-시점 가격 복원)" },
  LCF1: { id: "LCF1", trial: 545, name: "저상관 선택 FIP", P0: { ...R22_P0, pool: R22_LCF_POOL }, nbs: [...NB_N, ["후보 풀 30", { pool: R22_LCF_POOL_NB }], ["상관 창 60거래일(최소 50)", { cw: R22_CORR_WIN_NB, cm: R22_CORR_MIN_NB }]], title: "LCF1: DS6 코어 2(40%) + FIP1 상위 20 중 직전 120거래일 일간 수익 상관 합이 작은 순 탐욕 선택 위성 6(60%)" },
  CXF1: { id: "CXF1", trial: 546, name: "코어 비중복 위성", P0: { ...R22_P0, thr: R22_CXF_THR }, nbs: [...NB_N, ["상관 임계 0.5", { thr: R22_CXF_THR_NB[0] }], ["상관 임계 0.7", { thr: R22_CXF_THR_NB[1] }]], title: "CXF1: DS6 코어 2(40%) + FIP1 위성 6(60%), 신호일 시총 상위 2종목과 직전 120거래일 상관 0.6 이상 종목 제외" },
};
