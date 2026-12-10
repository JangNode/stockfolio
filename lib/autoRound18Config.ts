// 자동 연구 회차 18 기준값 — 새 데이터 경로(사용자 승인 2026-12-10). 문서: docs/research/r18-data-probe.md, 사전등록: docs/research/queue-20261220.md(작성 시).
// 수집 범위 값은 점검(probe) 결과만 보고 정했다(성과 미계산).
import type { AxHyp, AxP } from "@/lib/autoRound1Config";

/** 신용잔고·대차거래 수집 대상: 이 날짜 이후 월말 K200P(PIT, loadK200P.kAt)에 든 종목. */
export const R18_UNIV_FROM = "2011-01-01";
/** 대차거래 일별추이 수집 시작(YYYYMMDD): 점검에서 005930의 2011-01~03·2013-01~03 창은 0행, 2014-01부터 행이 있었다(후속 점검 C2). 시작 전 구간은 빈 응답으로 끝난다. */
export const R18_LOAN_FROM = "20130101";
/** 편입 월 사이 공백이 이 개월 이하면 한 구간으로 이어 받는다. */
export const R18_SEG_GAP_MONTHS = 2;
/** 구간 앞뒤 여유(일): 신호에 필요한 직전 창(약 20거래일)과 결제일 시차를 덮는다. */
export const R18_SEG_PRE_DAYS = 45;
export const R18_SEG_POST_DAYS = 5;

// ---- 회차 18 가설(대기열 queue-20261220.md에서 확정; 2026-12-10 사용자 결정으로 가설마다 단독(trial)·코어 버전(trial + 1) 2시험, 527~532; 아래 값은 첫 시험 전에 고정하고 결과를 보고 바꾸지 않는다) ----
export const R18_FILES = { credit: "research/r18/credit.parquet", loan: "research/r18/loan.parquet", export: "research/r18/export.parquet", release: "research/r18/export_release.parquet" } as const;
/** Actions 캐시 키 접미사(수집본이 바뀌면 올린다). */
export const R18_DATA_VERSION = "v1";
export const AX18_IDS = ["CRB1", "LNB1", "EXM1"] as const;
const N: [string, Partial<AxP>][] = [["종목 수 20", { n: 20 }], ["종목 수 40", { n: 40 }]];
/** 대차거래 신호 시작: 자료는 2014-01-02~(전체 계산 가능 2014 97.3%), 그러나 나중에 소멸하는 종목의 행 보유율이 2014 75.6%·2015 90.0%·2016~ 100%(r18check run 48526314341) — 생존 편향을 피하려 "소멸 예정 종목 보유율 ≥ 95%인 첫 해"의 첫 월말로 시험 전에 고정. */
export const R18_LNB_START = "2016-01-29";
export const AX18_HYPS: Record<string, AxHyp> = {
  // H1 신용잔고율 하위: 결제일 ≤ 신호일인 직전 a거래일(결제일 기준) 융자 잔고율 평균 낮은 순(최소 행 minA). 이웃 창 10(8)·40(30).
  CRB1: { id: "CRB1", name: "신용잔고율 하위", trial: 527, asc: true, startSignal: "2011-01-31", P0: { n: 30, keepRank: 60, a: 20, minA: 15, b: 0, minB: 0 }, nbs: [...N, ["창 10거래일", { a: 10, minA: 8 }], ["창 40거래일", { a: 40, minA: 30 }]] },
  // H2 대차잔고 비율 하위: 일자 ≤ 신호일 − 1거래일인 직전 a행 대차 잔고 주수 ÷ 상장주식수(그날 시총 ÷ 원 종가) 평균 낮은 순. 이웃 창 10(8)·40(30).
  LNB1: { id: "LNB1", name: "대차잔고 비율 하위", trial: 529, asc: true, startSignal: R18_LNB_START, P0: { n: 30, keepRank: 60, a: 20, minA: 15, b: 0, minB: 0 }, nbs: [...N, ["창 10거래일", { a: 10, minA: 8 }], ["창 40거래일", { a: 40, minA: 30 }]] },
  // H3 업종 수출 모멘텀(시작 2011-06-30: 자료 2010-01~이라 3개월 전년비 첫 대상 월 2011-03, 그 보수적 공표일 2011-05-31 다음 신호일 — r18data 2011 계산 가능 25.88% = 6~12월만으로 확인): 종목 업종(KSIC → ECOS 수출금액지수 품목)의 공표된 최근 a개월 합 ÷ 1년 전 같은 a개월 합 − 1 높은 순. 이웃 창 1·6개월.
  EXM1: { id: "EXM1", name: "업종 수출 모멘텀", trial: 531, asc: false, startSignal: "2011-06-30", P0: { n: 30, keepRank: 60, a: 3, minA: 3, b: 0, minB: 0 }, nbs: [...N, ["창 1개월", { a: 1, minA: 1 }], ["창 6개월", { a: 6, minA: 6 }]] },
};
/**
 * KSIC(DART induty_code 앞자리, 가장 긴 접두어 우선) → ECOS 403Y001 수출금액지수 품목. 제조업(C10~C33)만, 그 밖 업종은 신호 없음(후보 제외).
 * 품목 값이 없는 달(예: 의약품 3054AA는 2016-01~)은 상위 품목(P_ITEM_CODE)으로 대신한다.
 */
export const R18_KSIC_TO_EXPORT: [string, string][] = [
  ["10", "3011AA"], ["11", "3011AA"], ["12", "3013AA"], ["13", "3021AA"], ["14", "3021AA"], ["15", "3022AA"], ["16", "303AA"], ["17", "3032AA"],
  ["19", "3041AA"], ["201", "3051AA"], ["202", "3052AA"], ["203", "3055AA"], ["204", "3056AA"], ["205", "3053AA"], ["20", "305AA"], ["21", "3054AA"],
  ["221", "3058AA"], ["222", "3057AA"], ["22", "305AA"], ["23", "3062AA"], ["241", "3071AA"], ["242", "3072AA"], ["24", "307AA"], ["25", "3081AA"],
  ["261", "3091AA"], ["2621", "3092AA"], ["262", "3093AA"], ["263", "3094AA"], ["264", "3095AA"], ["265", "3095AA"], ["26", "309AA"], ["27", "3096AA"],
  ["28", "3101AA"], ["291", "3111AA"], ["292", "3112AA"], ["29", "311AA"], ["30", "3121AA"], ["31", "312AA"], ["32", "3131AA"], ["33", "3131AA"],
];
/** 공표일 표에 없는 대상 월의 보수적 공표일: 대상 월 + R18_EXPORT_FALLBACK_MONTHS개월의 말일(그 다음 거래일부터 사용). */
export const R18_EXPORT_FALLBACK_MONTHS = 2;
/** 대상 월의 사용 가능일 = 그 달과 그 뒤 이 개월 수까지의 공표일 중 가장 이른 날(공표는 대상 월 순서 — 뒤 달이 나왔으면 앞 달도 나와 있음). */
export const R18_EXPORT_MONO_AHEAD = 6;
/** 공표된 최신 월을 찾을 때 신호일 달부터 거슬러 볼 최대 개월 수. */
export const R18_EXPORT_MAX_BACK = 4;
