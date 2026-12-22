// 회차 23(TOW1 = 시험 547: 장중 반전 빈도) 기준값. 사전등록: docs/research/queue-20261222.md(첫 시험 전 커밋 d92a06b).
// 값은 첫 시험 전에 고정했고 결과를 보고 바꾸지 않는다(구현의 논리 결함만 사유를 기록하고 고친다).
import type { FipP } from "@/lib/fip1cForwardConfig";
import { FIP1_P0 } from "@/lib/fip1cForwardConfig";

export const R23_TRIAL = 547;
/** 위성 종목 수와 유지 순위(= 2n): 회차 20·22의 소액 위성 6·12와 같다. 출처: queue-20261222.md §1. */
export const R23_N = 6;
export const R23_KEEP_MULT = 2;
/** 월 NR을 만들 최소 값 있는 날 수(한 달 약 20거래일의 3/4). 출처: queue-20261222.md §1. */
export const R23_MIN_DAYS = 15;
/** 기준 기간(직전 개월 수)·그중 값 있는 달의 최소 수(이웃 6·9). 출처: queue-20261222.md §1(Akbas 등 2022의 "비정상" 빈도를 직전 12개월 평균 대비 비율로 고정). */
export const R23_BASE = 12;
export const R23_BASE_MIN = 10;
export const R23_BASE_NB: [number, number][] = [[6, 5], [9, 8]];
/** 점수 독립 재계산 허용 오차·off-switch 일간 수익 허용 오차. 출처: queue-20261222.md §3(회차 22와 같은 값). */
export const R23_SCORE_TOL = 1e-9;
export const R23_OFF_TOL = 1e-10;

/** src "fip"는 배선 점검용 off-switch(FIP1 순위표) — 시험 정의가 아니다. */
export interface R23P extends FipP { base: number; baseMin: number; src: "tow" | "fip" }
export const R23_P0: R23P = { ...FIP1_P0, n: R23_N, keepRank: R23_N * R23_KEEP_MULT, base: R23_BASE, baseMin: R23_BASE_MIN, src: "tow" };
export const R23_NBS: [string, Partial<R23P>][] = [
  ["종목 수 4(유지 8)", { n: 4, keepRank: 8 }], ["종목 수 5(유지 10)", { n: 5, keepRank: 10 }],
  ...R23_BASE_NB.map(([base, baseMin]): [string, Partial<R23P>] => [`기준 기간 ${base}개월(최소 ${baseMin})`, { base, baseMin }]),
];
export const R23_TITLE = "TOW1: DS6 코어 2(40%) + 장중 반전 빈도(야간 상승 후 장중 하락)의 직전 12개월 대비 비율이 큰 K200P 6종목 위성(60%), 월 리밸런스";
