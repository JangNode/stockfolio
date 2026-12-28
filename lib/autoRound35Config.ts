import type { FipP } from "@/lib/fip1cForwardConfig";
import { FIP1_P0 } from "@/lib/fip1cForwardConfig";
// 시험 묶음 35(SBE1 자회사 이익의 변화) 기준값. 정의·판정 기준: docs/research/sbe-probe.md(점검을 돌리기 전 커밋). 결과를 보고 바꾸지 않는다
/** 가장 최근 보고서가 접수된 지 이 일수(달력일) 안일 때만 점수를 낸다(IPE1과 같은 값). */
export const R35_MAX_AGE = 200;
/** 억원 → 원(시가총액 열의 단위). */
export const R35_EOK = 1e8;
/** ni 당기순이익, oi 영업이익(이웃값). */
export type R35Item = "ni" | "oi";
/** ttm 최근 4개 분기 합계의 1년 변화, ytd 이번 누적 − 지난해 같은 기간 누적(점검 B2·B3에 못 미칠 때 한 번만 쓰는 대신 규칙). */
export type R35Span = "ttm" | "ytd";
export const R35_SIGNAL_FROM = "2016-01-01";
export const R35_SIGNAL_TO = "2026-10-31";
/** 자료 점검 통과선(docs/research/sbe-probe.md §3, 점검 전 고정). */
export const R35_CRIT = { coverage: 0.6, startBy: "2017-06-30", minStocks: 60, goneCoverage: 0.6, maxCorr: 0.9, minEntries: 100, maxSame: 0.05 } as const;

export const R35_N = 6;
export const R35_KEEP_MULT = 2;
/** den: 나누는 값(mcap 시가총액, assets 연결 총자산 — 이웃값). */
export interface R35Pick { n: number; keepRank: number; item: R35Item; den: "mcap" | "assets" }
export const R35_P0: R35Pick = { n: R35_N, keepRank: R35_N * R35_KEEP_MULT, item: "ni", den: "mcap" };
export const R35_SCORE_TOL = 1e-12;
export interface R35P extends FipP { item: R35Item; den: "mcap" | "assets"; src: "sbe" | "fip" }
export const R35_TP0: R35P = { ...FIP1_P0, ...R35_P0, src: "sbe" };
