// 회차 24(IDM1 = 시험 548: 장중 수익 모멘텀) 기준값. 사전등록: docs/research/queue-20261222b.md(성과 계산 전 커밋).
// 값은 첫 시험 전에 고정했고 결과를 보고 바꾸지 않는다(구현의 논리 결함만 사유를 기록하고 고친다).
import type { FipP } from "@/lib/fip1cForwardConfig";
import { FIP1_P0 } from "@/lib/fip1cForwardConfig";

export const R24_TRIAL = 548;
/** 위성 종목 수와 유지 순위(= 2n): 회차 20·22·23의 소액 위성 6·12와 같다. 출처: queue-20261222b.md §1. */
export const R24_N = 6;
export const R24_KEEP_MULT = 2;
/** 형성 구간(신호월 직전 개월 수, 신호월 제외 = 통상의 12-2)와 이웃. 출처: Barardehi 등(2022) 장중 모멘텀, queue-20261222b.md §1에서 고정. */
export const R24_FORM = 11;
export const R24_FORM_NB: number[] = [8, 5];
/** 형성 구간 거래일 중 장중 수익 값이 있어야 하는 최소 비율. 출처: queue-20261222b.md §1. */
export const R24_MIN_FRAC = 0.8;
/** 점수 비교 반올림 단위(1e-9)와 독립 재계산 허용 오차·off-switch 일간 수익 허용 오차(회차 23과 같은 값). */
export const R24_SCORE_TOL = 1e-9;
export const R24_OFF_TOL = 1e-10;

/** src "fip"는 배선 점검용 off-switch(FIP1 순위표) — 시험 정의가 아니다. */
export interface R24P extends FipP { form: number; src: "idm" | "fip" }
export const R24_P0: R24P = { ...FIP1_P0, n: R24_N, keepRank: R24_N * R24_KEEP_MULT, form: R24_FORM, src: "idm" };
export const R24_NBS: [string, Partial<R24P>][] = [
  ["종목 수 4(유지 8)", { n: 4, keepRank: 8 }], ["종목 수 5(유지 10)", { n: 5, keepRank: 10 }],
  ...R24_FORM_NB.map((form): [string, Partial<R24P>] => [`형성 ${form}개월`, { form }]),
];
export const R24_TITLE = "IDM1: DS6 코어 2(40%) + 직전 12-2개월 장중 누적 수익이 큰 K200P 6종목 위성(60%), 월 리밸런스";
