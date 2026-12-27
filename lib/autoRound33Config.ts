// 시험 묶음 33(ESN1 이익의 계절성) 기준값. 정의·판정 기준: docs/research/esn-probe.md(점검을 돌리기 전 커밋). 결과를 보고 바꾸지 않는다
/** 순위를 매기는 창은 발표될 분기보다 이만큼 앞선 분기에서 끝난다(논문: 직전 1년은 뺀다). */
export const R33_GAP_Q = 4;
/** 발표될 분기와 같은 분기의 값이 창 안에 최소 이만큼 있어야 점수를 낸다(창이 모두 차면 20개 창에서 5개, 16개 창에서 4개). */
export const R33_MIN_SAME = 4;
/** ni 당기순이익(NIG1과 같은 항목), oi 영업이익(이웃값). */
export type R33Item = "ni" | "oi";
/** 창 20개 분기가 2010년 1분기부터 시작하는 첫 월말. 재무 자료가 2011년 보고서(전년 칸 2010년)부터라 그 앞은 만들 수 없다. */
export const R33_SIGNAL_FROM = "2015-11-01";
export const R33_SIGNAL_TO = "2026-10-31";

/** 사전 점검 통과선(docs/research/esn-probe.md §3, 점검 전 고정). 숫자는 앞 회차와 같다. */
export const R33_CRIT = { coverage: 0.6, startBy: "2017-06-30", minStocks: 60, goneCoverage: 0.6, maxCorr: 0.9, minEntries: 100 } as const;

export const R33_N = 6;
export const R33_KEEP_MULT = 2;
/** look: 창의 분기 수, minShare: 창 안에 값이 있어야 하는 분기의 비율(1 = 모두, 논문과 같음). */
export interface R33Pick { n: number; keepRank: number; look: number; minShare: number; item: R33Item }
export const R33_P0: R33Pick = { n: R33_N, keepRank: R33_N * R33_KEEP_MULT, look: 20, minShare: 1, item: "ni" };
/** 창이 모두 찬 종목만으로 E2·E3에 못 미칠 때 한 번만 쓰는 대신 규칙(점검 전 고정). */
export const R33_FALLBACK_SHARE = 0.8;
export const r33MinQ = (look: number, minShare: number): number => Math.ceil(look * minShare - 1e-9);
