// 시험 묶음 31(DFQ1 = 시험 552: 거래소공시가 적은 종목) 기준값. 사전등록: docs/research/queue-20261227-dfq.md, 정의는 docs/research/dfq-probe.md §1·§3(자료를 받기 전 커밋 55646fd). 결과를 보고 바꾸지 않는다.
import type { FipP } from "@/lib/fip1cForwardConfig";
import { FIP1_P0 } from "@/lib/fip1cForwardConfig";
import { DFQ_WINDOW_DAYS } from "@/lib/dfqConfig";

export const R31_TRIAL = 552;
/** 첫 신호일: 가격 기록(2010-01-04~)이 365일 이상 쌓이는 첫 월말. */
export const R31_FIRST_SIGNAL = "2011-01-31";
export const R31_N = 6;
export const R31_KEEP_MULT = 2;
/** 이웃: 세는 기간(일). 6개월·9개월. */
export const R31_WIN_NB: [string, number][] = [["6개월", 182], ["9개월", 274]];
export const R31_OFF_TOL = 1e-10;
/** src "fip"는 배선 점검용 off-switch(FIP1 순위표) — 시험 정의가 아니다. */
export interface R31P extends FipP { win: number; src: "dfq" | "fip" }
export const R31_P0: R31P = { ...FIP1_P0, n: R31_N, keepRank: R31_N * R31_KEEP_MULT, win: DFQ_WINDOW_DAYS, src: "dfq" };
export const R31_NBS: [string, Partial<R31P>][] = [
  ["종목 수 4(유지 8)", { n: 4, keepRank: 8 }], ["종목 수 5(유지 10)", { n: 5, keepRank: 10 }],
  ...R31_WIN_NB.map(([label, win]): [string, Partial<R31P>] => [`세는 기간 ${label}`, { win }]),
];
export const R31_TITLE = "DFQ1: DS6 코어 2(40%) + 최근 12개월 동안 거래소공시를 가장 적게 낸 K200P 6종목 위성(60%), 월 리밸런스";
