import type { FipP } from "@/lib/fip1cForwardConfig";
import { FIP1_P0 } from "@/lib/fip1cForwardConfig";
// 시험 묶음 34(IPE1 같은 업종 다른 회사들의 이익 변화) 기준값. 정의·판정 기준: docs/research/ipe-probe.md(점검을 돌리기 전 커밋). 결과를 보고 바꾸지 않는다
/** 가장 최근 보고서가 접수된 지 이 일수(달력일) 안일 때만 이익 변화를 낸다. 3분기 보고서(11월 중순)에서 다음 사업보고서(3월 말)까지 약 135일이라 여유를 둔 값. */
export const R34_MAX_AGE = 200;
/** 이익 변화가 있는 같은 업종의 다른 K200P 회사가 최소 이만큼 있어야 점수를 낸다(IRV1의 업종 동료 최소 수와 같은 3). */
export const R34_MIN_PEERS = 3;
/** 점검 I2·I3에 못 미칠 때 한 번만 쓰는 대신 규칙(ipe-probe.md §3). */
export const R34_MIN_PEERS_FALLBACK = 2;
/** 억원 → 원(시가총액 열의 단위). */
export const R34_EOK = 1e8;
/** oi 영업이익, ni 당기순이익(이웃값). */
export type R34Item = "oi" | "ni";
export const R34_SIGNAL_FROM = "2011-05-01";
export const R34_SIGNAL_TO = "2026-10-31";
/** 자료 점검 통과선(docs/research/ipe-probe.md §3, 점검 전 고정). 숫자는 앞 회차(ESN1)와 같고 시작 기한만 자료가 있는 시기에 맞췄다. */
export const R34_CRIT = { coverage: 0.6, startBy: "2012-12-31", minStocks: 60, goneCoverage: 0.6, maxCorr: 0.9, minEntries: 100 } as const;

export const R34_N = 6;
export const R34_KEEP_MULT = 2;
/** cap: 순위표에서 한 업종이 연달아 차지할 수 있는 종목 수(시가총액 큰 순). 점수가 업종 단위라 상한이 없으면 6종목이 한 업종이 된다. */
export interface R34Pick { n: number; keepRank: number; cap: number; item: R34Item }
export const R34_P0: R34Pick = { n: R34_N, keepRank: R34_N * R34_KEEP_MULT, cap: 2, item: "oi" };

// ---- 시험(IPE1). 사전등록: docs/research/queue-20261227-ipe.md ----
/** 직전까지 쓴 번호 다음. 시험 직전에 실제 누적으로 확인한다. */
export const R34_TRIAL = 554;
/** 자료 점검 I2가 정한 첫 월말(docs/research/ipe-probe.md §4). */
export const R34_FIRST_SIGNAL = "2011-05-31";
export const R34_SCORE_TOL = 1e-12;
export const R34_OFF_TOL = 1e-10;
/** src "fip"는 배선 점검용 off-switch(FIP1 순위표) — 시험 정의가 아니다. */
export interface R34P extends FipP { cap: number; item: R34Item; src: "ipe" | "fip" }
export const R34_TP0: R34P = { ...FIP1_P0, ...R34_P0, src: "ipe" };
export const R34_NBS: [string, Partial<R34P>][] = [
  ["종목 수 4(유지 8)", { n: 4, keepRank: 8 }], ["종목 수 5(유지 10)", { n: 5, keepRank: 10 }],
  ["업종당 3종목", { cap: 3 }], ["영업이익 대신 순이익", { item: "ni" }],
];
export const R34_TITLE = "IPE1: DS6 코어 2(40%) + 같은 업종 다른 회사들의 이익이 좋아진 K200P 6종목 위성(60%, 업종당 2종목), 월 리밸런스";
