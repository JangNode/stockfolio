// 자동 연구 회차 14(시험 513~) 기준값 — 애널리스트 의견·목표주가. 사전등록: docs/research/queue-20261216.md (첫 시험 전 커밋).
// 자료: KIS 종목투자의견 수집본(scripts/collect-r13.ts, docs/research/r13-data-probe.md). 값은 첫 시험 전에 고정했고 결과를 보고 바꾸지 않는다.
import type { AxP, AxHyp } from "./autoRound1Config";

export const R14_FILE = "research/r13/opinion.parquet";
/** Actions 캐시 이름 접미사(파일을 다시 쓰면 올린다). */
export const R14_DATA_VERSION = "v1";
/** 같은 증권사 "직전" 보고로 인정하는 최대 간격(달력일) — 1년 넘게 끊긴 뒤의 보고는 새 의견으로 본다. */
export const R14_PREV_MAX_DAYS = 365;
/**
 * 투자의견 이름(공백 제거·대문자) → 등급(높을수록 긍정). 수집본의 의견 이름 전체 목록(r13opcheck)을 보고 시험 전에 고정했다.
 * 등급표에 없는 이름(Not Rated·빈칸 등)은 등급 없음(REC1에서 제외).
 */
export const R14_RATING: Record<string, number> = {};

const N: [string, Partial<AxP>][] = [["종목 수 20", { n: 20 }], ["종목 수 40", { n: 40 }]];
export const AX14_IDS = ["TPR1", "REC1", "TPG1"] as const;
/** 시작 월말(K200P(PIT) 월말 계산 가능 비율 60% 유지, r14data — 시험 전 고정, 성과 미계산). */
export const AX14_START: Record<string, string> = { TPR1: "", REC1: "", TPG1: "" };
/** TPG1 업종 안 백분위의 최소 업종 동료 수(자신 포함, IRV1과 같은 값). */
export const R14_SECTOR_MIN = 3;

export const AX14_HYPS: Record<string, AxHyp> = {
  // a = 창(달력일), minA = 최소 건수(TPR1 변경 건수, REC1 의견 수, TPG1 증권사 수).
  TPR1: { id: "TPR1", name: "목표주가 수정 모멘텀", trial: 513, asc: false, startSignal: AX14_START.TPR1, P0: { n: 30, keepRank: 60, a: 91, minA: 1, b: 0, minB: 0 }, nbs: [...N, ["창 61일", { a: 61 }], ["창 182일", { a: 182 }]] },
  REC1: { id: "REC1", name: "투자의견 상향·하향", trial: 515, asc: false, startSignal: AX14_START.REC1, P0: { n: 30, keepRank: 60, a: 91, minA: 2, b: 0, minB: 0 }, nbs: [...N, ["창 61일", { a: 61 }], ["창 182일", { a: 182 }]] },
  TPG1: { id: "TPG1", name: "업종 안 목표주가 괴리", trial: 517, asc: false, startSignal: AX14_START.TPG1, P0: { n: 30, keepRank: 60, a: 182, minA: 2, b: 0, minB: 0 }, nbs: [...N, ["창 91일", { a: 91 }], ["창 365일", { a: 365 }]] },
};
