// 자동 연구 회차 12(시험 501~) 기준값. 사전등록: docs/research/queue-20261214.md (첫 시험 전 커밋).
// 값은 첫 시험 전에 고정했고 결과를 보고 바꾸지 않는다. 데이터: KRX Open API 코스피 지수 일별 research/r12/krx_idx.parquet,
// KIS 해외 ETF 일별(수정주가, 분배금 미반영 가격 수익) research/r12/us_etf.parquet — docs/research/r12-data-probe.md.
import type { AxP, AxHyp } from "./autoRound1Config";

export const R12_IDX_FILE = "research/r12/krx_idx.parquet";
export const R12_US_FILE = "research/r12/us_etf.parquet";
/** Actions 캐시 이름 접미사(파일을 다시 쓰면 올린다). */
export const R12_DATA_VERSION = "v1";

/**
 * 점-시점 업종 복원에 쓰는 KRX 코스피 업종 지수(이름은 KRX Open API idx_nm 그대로)와 대응 미국 ETF(USL1 전용, 매매 없음 — 신호 입력만).
 * 집계 지수 "제조"와 코스피 200 섹터 지수(다른 분류 체계)·규모·전략 지수는 쓰지 않는다. 늦게 생긴 지수(오락·문화·IT 서비스·부동산)는 자료가 생긴 뒤부터 후보가 된다.
 * 대응은 GICS 관례를 따랐다: 자동차 중심 운송장비·부품 → XLY, 반도체 비중이 큰 전기전자 → SOXX, 정유사가 속한 화학 → XLB(XLE는 쓰지 않음).
 * XLC(2018-06-19~)·XLRE(2015-10-08~) 이전에는 그 업종의 USL1 값이 없다(NaN).
 */
export const R12_US_OF_SECTOR: Record<string, string> = {
  "음식료·담배": "XLP", "섬유·의류": "XLY", "종이·목재": "XLB", "화학": "XLB", "제약": "XLV", "비금속": "XLB", "금속": "XLB",
  "기계·장비": "XLI", "전기전자": "SOXX", "의료·정밀기기": "XLV", "운송장비·부품": "XLY", "유통": "XLY", "전기·가스": "XLU",
  "건설": "XLI", "운송·창고": "XLI", "통신": "XLC", "금융": "XLF", "증권": "XLF", "보험": "XLF", "일반서비스": "XLY",
  "오락·문화": "XLC", "IT 서비스": "XLK", "부동산": "XLRE",
};
/** 업종 배정 상관 창(거래일)과 최소 유효 쌍 수. */
export const R12_ASSIGN_WIN = 252;
export const R12_ASSIGN_MIN = 200;
/** IRM1 형성 기간 끝을 신호일 전 21거래일로(최근 1개월 제외, 모멘텀 관례). */
export const R12_IRM_SKIP = 21;
/** USL1: 신호일보다 이른 마지막 미국 거래일이 신호일보다 이만큼(달력일)보다 오래되면 값 없음. */
export const R12_US_MAX_STALE_DAYS = 7;

const N: [string, Partial<AxP>][] = [["종목 수 20", { n: 20 }], ["종목 수 40", { n: 40 }]];
export const AX12_IDS = ["IRM1", "USL1", "IRV1"] as const;
/** 시작 월말(K200P(PIT) 월말 계산 가능 비율 60% 유지, r12data run 48248229069 — 시험 전 고정, 성과 미계산). */
export const AX12_START: Record<string, string> = { IRM1: "2011-01-31", USL1: "2011-01-31", IRV1: "2011-05-31" };

export const AX12_HYPS: Record<string, AxHyp> = {
  // a = 형성 시작(신호일 전 거래일), minA = 형성 기간 최소 가격 행 수.
  IRM1: { id: "IRM1", name: "업종 상대 모멘텀", trial: 501, asc: false, startSignal: AX12_START.IRM1, P0: { n: 30, keepRank: 60, a: 252, minA: 189, b: 0, minB: 0 }, nbs: [...N, ["형성 창 189거래일", { a: 189, minA: 126 }], ["형성 창 315거래일", { a: 315, minA: 252 }]] },
  // a = 미국 업종 ETF 수익률 창(미국 거래일).
  USL1: { id: "USL1", name: "미국 동종 업종 모멘텀 전이", trial: 503, asc: false, startSignal: AX12_START.USL1, P0: { n: 30, keepRank: 60, a: 21, minA: 0, b: 0, minB: 0 }, nbs: [...N, ["창 10거래일", { a: 10 }], ["창 63거래일", { a: 63 }]] },
  // a = 재무 최대 경과일(VB1과 같은 400), minA = 업종 동료 최소 수(자신 포함).
  IRV1: { id: "IRV1", name: "업종 상대 저PBR", trial: 505, asc: true, startSignal: AX12_START.IRV1, P0: { n: 30, keepRank: 60, a: 400, minA: 3, b: 0, minB: 0 }, nbs: [...N, ["동료 최소 5", { minA: 5 }], ["최대 경과일 300", { a: 300 }]] },
};
