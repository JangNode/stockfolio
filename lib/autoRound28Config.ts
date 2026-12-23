// 회차 28(WAT1 = 시험 550: 관심 급증, WAT2 = 시험 551: 방치 종목) 기준값. 사전등록: docs/research/queue-20261223-wat.md(성과 계산 전 커밋 a5dea2b).
// 값은 첫 시험 전에 고정했고 결과를 보고 바꾸지 않는다(구현의 논리 결함만 사유를 기록하고 고친다).
import type { FipP } from "@/lib/fip1cForwardConfig";
import { FIP1_P0 } from "@/lib/fip1cForwardConfig";

export type R28Id = "WAT1" | "WAT2";
export const R28_IDS: R28Id[] = ["WAT1", "WAT2"];
export const R28_TRIAL: Record<R28Id, number> = { WAT1: 550, WAT2: 551 };
/** 위성 종목 수와 유지 순위(= 2n). 출처: queue-20261223-wat.md §1. */
export const R28_N = 6;
export const R28_KEEP_MULT = 2;
/** WAT1 기준 평균 개월 수(m−13..m−2), WAT2 수준 평균 개월 수(m−12..m−1). 출처: 같은 문서 §1. */
export const R28_WIN = 12;
export const R28_NB_WIN: Record<R28Id, number[]> = { WAT1: [6, 9], WAT2: [6, 3] };
/** 첫 신호일(13개월 값이 처음 갖춰지는 달). 출처: 같은 문서 §1. */
export const R28_FIRST_SIGNAL = "2016-08-31";
export const R28_VIEWS_PATH = "research/wiki/views.json";
export const R28_SCORE_TOL = 1e-9;
export const R28_OFF_TOL = 1e-10;

/** src "fip"는 배선 점검용 off-switch(FIP1 순위표) — 시험 정의가 아니다. */
export interface R28P extends FipP { hyp: R28Id; win: number; src: "wiki" | "fip" }
export const r28P0 = (hyp: R28Id): R28P => ({ ...FIP1_P0, n: R28_N, keepRank: R28_N * R28_KEEP_MULT, hyp, win: R28_WIN, src: "wiki" });
export const r28Nbs = (hyp: R28Id): [string, Partial<R28P>][] => [
  ["종목 수 4(유지 8)", { n: 4, keepRank: 8 }], ["종목 수 5(유지 10)", { n: 5, keepRank: 10 }],
  ...R28_NB_WIN[hyp].map((win): [string, Partial<R28P>] => [`${hyp === "WAT1" ? "기준" : "평균"} 창 ${win}개월`, { win }]),
];
export const R28_TITLE: Record<R28Id, string> = {
  WAT1: "WAT1: DS6 코어 2(40%) + 위키백과 조회수가 직전 12개월 평균 대비 가장 많이 늘어난 K200P 6종목 위성(60%), 월 리밸런스",
  WAT2: "WAT2: DS6 코어 2(40%) + 시가총액에 비해 위키백과 조회수가 가장 낮은 K200P 6종목 위성(60%), 월 리밸런스",
};
