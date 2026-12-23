// 회차 27(GMO1 = 시험 549: 계열사 모멘텀) 기준값. 사전등록: docs/research/queue-20261223-gmo.md(성과 계산 전 커밋 367e0a2).
// 값은 첫 시험 전에 고정했고 결과를 보고 바꾸지 않는다(구현의 논리 결함만 사유를 기록하고 고친다).
import type { FipP } from "@/lib/fip1cForwardConfig";
import { FIP1_P0 } from "@/lib/fip1cForwardConfig";

export const R27_TRIAL = 549;
/** 위성 종목 수와 유지 순위(= 2n): 회차 23·24의 소액 위성과 같다. 출처: queue-20261223-gmo.md §1-1. */
export const R27_N = 6;
export const R27_KEEP_MULT = 2;
/** 형성 구간(개월, 신호월 포함 직전)과 이웃. 출처: 선행 연구의 직전 1개월 수익 예측, queue-20261223-gmo.md §1-1. */
export const R27_FORM = 1;
export const R27_FORM_NB: number[] = [2, 3];
/** 계열사 수익에 필요한 구간 거래일 중 가격 행 비율, 점수에 필요한 최소 계열사 수. 출처: 같은 문서 §1-1. */
export const R27_MIN_FRAC = 0.8;
export const R27_MIN_PEERS = 1;
/** 명단 사용 시작 = 게시 등록일과 첨부 파일명 날짜 중 늦은 날(이 날보다 뒤의 신호일부터). 출처: ftc.go.kr 게시물(queue-20261223-gmo.md §0). */
export const R27_LIST_DATES: Readonly<Record<string, string>> = {
  2015: "2015-05-01", 2016: "2016-04-04", 2017: "2017-09-04", 2018: "2018-05-02", 2019: "2019-05-16", 2020: "2020-05-04",
  2021: "2021-04-30", 2022: "2022-04-28", 2023: "2023-04-26", 2024: "2024-05-16", 2025: "2025-05-02", 2026: "2026-04-30",
};
export const R27_GROUPS_PATH = "research/ftc-group/groups.json";
export const R27_SCORE_TOL = 1e-9;
export const R27_OFF_TOL = 1e-10;

/** src "fip"는 배선 점검용 off-switch(FIP1 순위표) — 시험 정의가 아니다. */
export interface R27P extends FipP { form: number; src: "gmo" | "fip" }
export const R27_P0: R27P = { ...FIP1_P0, n: R27_N, keepRank: R27_N * R27_KEEP_MULT, form: R27_FORM, src: "gmo" };
export const R27_NBS: [string, Partial<R27P>][] = [
  ["종목 수 4(유지 8)", { n: 4, keepRank: 8 }], ["종목 수 5(유지 10)", { n: 5, keepRank: 10 }],
  ...R27_FORM_NB.map((form): [string, Partial<R27P>] => [`형성 ${form}개월`, { form }]),
];
export const R27_TITLE = "GMO1: DS6 코어 2(40%) + 같은 기업집단의 다른 상장 계열사가 직전 1개월에 많이 오른 K200P 6종목 위성(60%), 월 리밸런스";
