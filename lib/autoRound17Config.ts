// 자동 연구 회차 17(시험 519~) 기준값 — 사용자 지시(2026-12-10): 유니버스 변경 우선 + SLM1 + OPN1(시가 자료 점검 통과 시).
// 사전등록: docs/research/queue-20261219.md (첫 시험 전 커밋). 값은 첫 시험 전에 고정했고 결과를 보고 바꾸지 않는다.
import { PIT_MIN_AVG_TRADING_VALUE_WON } from "@/lib/strategyBacktestSummaryConfig";

/** 위성 유니버스(K200P 밖 중형주군): 월말 시장 구분(PIT)이 KOSPI인 종목 중 신호일 시총 순위 201~400위 ∪ KOSDAQ 시총 상위 100. 제외 규칙(ETF·우선주·스팩·리츠)은 K200P와 같다. */
export const R17_KSP_FROM_RANK = 200; // slice(200, 400) = 201~400위
export const R17_KSP_TO_RANK = 400;
export const R17_KSQ_TOP = 100;
/** 거래대금 하한: 직전 20행 평균 거래대금 ≥ 5억 원(거래대금 0이면 종가×거래량) — 프로젝트 기존 PIT 유동성 규칙(lib/strategyBacktestSummaryConfig.ts, K200P 자격과 같은 값). 성과를 보기 전에 고정. */
export const R17_LIQ_WON = PIT_MIN_AVG_TRADING_VALUE_WON;
/** 재료 신호 기계적 선택 규칙: r15-selection.md의 단독 F ≥ 99 단일 신호 중(묶음 SBA1·SBF1·SBS1은 K200P 백분위 정의라 제외) 중형주군 계산 가능 비율의 연도 평균 ≥ 90%(r17data [R17-3], 성과 아님). */
export const R17_COVERAGE_MIN_PCT = 90;
/** 규칙을 적용한 결과(r17data 2026-12-10). 공매도 3종(SVD1·SVX1·SPC1, 연 0~13%)·DART 3종(BBK1·BND1·TEN1, 16~42%)은 탈락. */
export const R17_UNIV_SIGNALS = ["FIP1", "SRT1", "CGO1", "RWM1", "TLN1", "IRM1"] as const;
/** 가설 ID = 신호 ID + "M"(Mid). 구조는 FIP1C 등과 같은 DS6 코어 40% + 위성 60%, 위성만 중형주군. */
export const R17_UNIV_IDS = R17_UNIV_SIGNALS.map((s) => `${s}M`);

/** SLM1 계좌 간 상대 모멘텀 기울이기: 월말마다 직전 a거래일 위성 하위 계좌 누적 수익 − 코어 하위 계좌 누적 수익 > 0이면 코어 lo, 아니면 hi(창이 모자라면 40%). 다음 거래일 이동(combineV). 근거: Gupta·Kelly 2019, Ehsani·Linnainmaa 2022. */
export interface SlmP { a: number; lo: number; hi: number }
export const SLM_P0: SlmP = { a: 126, lo: 0.3, hi: 0.5 };
export const SLM_NB: [string, Partial<SlmP>][] = [["창 63거래일", { a: 63 }], ["창 252거래일", { a: 252 }], ["비중 35/45", { lo: 0.35, hi: 0.45 }], ["비중 25/55", { lo: 0.25, hi: 0.55 }]];

/** OPN1 시가 체결: 체결일 수정 시가가 전일 수정 종가 대비 ±31%(가격제한폭 30% + 1%p)를 넘으면 그 종목은 그날 종가로 체결·평가(조정 이벤트일 시가 불일치 의심 — r17data [R17-4]: 조정 이벤트 1,826일 중 45건). 시가 0·없음도 종가. */
export const OPN_MAX_GAP = 0.31;
