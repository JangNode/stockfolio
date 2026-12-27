// 시험 묶음 32(LZP1 정기보고서 본문이 전년과 가장 비슷한 종목) 기준값. 정의·판정 기준: docs/research/dart-text-probe.md "재점검 규칙"(새 표본을 받기 전 커밋). 결과를 보고 바꾸지 않는다
import type { FipP } from "@/lib/fip1cForwardConfig";
import { FIP1_P0 } from "@/lib/fip1cForwardConfig";

export const R32_STORE_PREFIX = "research/r32";
export const R32_FILE = `${R32_STORE_PREFIX}/text.parquet`;
export const R32_PROGRESS = `${R32_STORE_PREFIX}/_progress.json`;
/** 이미 받아 둔 정기공시 목록(접수일 2014-01-02~2026-10-23). */
export const R32_FILINGS = "research/r_allcap/filings.parquet";
/** 이미 받아 둔 정기공시 목록(접수일 2014-01-02~2026-10-23)에 없는 앞 1년은 시장 전체 목록(3개월 창 4개)으로 더 받는다. */
export const R32_LIST_EXTRA_YEAR = 2013;
export const R32_LIST_EXTRA_WINDOWS: [string, string][] = [["0101", "0331"], ["0401", "0630"], ["0701", "0930"], ["1001", "1231"]];
export const R32_LIST_EXTRA_FILE = `${R32_STORE_PREFIX}/list2013.parquet`;
/** 가장 이른 신호일. 2013년과 2014년에 접수된 같은 보고서를 비교할 수 있는 첫 월말을 고르기 위한 하한. */
export const R32_SIGNAL_FROM = "2014-03-01";
export const R32_SIGNAL_TO = "2026-10-31";
/** 분기 말이 신호일에서 이보다 오래되면 쓰지 않는다(R30_MAX_AGE_DAYS와 같음). */
export const R32_MAX_AGE_DAYS = 200;
/** 같은 종류·같은 기간 보고서끼리 백분위를 매길 때 필요한 최소 종목 수. */
export const R32_MIN_GROUP = 30;

// 재점검 표본. 1차(회차 3, 시드 20261223)에 뽑힌 회사는 뺀다
export const R32_PROBE = { seed: 20261229, live: 20, gone: 20, early: 10, earlyYear: 2014, goneBefore: "2025-01-01", callCap: 500, others: 5 } as const;
/** 통과선 P1~P6은 회차 3에서 정한 그대로(dart-text-probe.md). P3는 남긴 기간의 가장 이른 두 접수연도로 읽는다. */
export const R32_CRIT = { p1: 0.95, p2: 0.9, p3: 0.9, p3MinDocs: 40, p4Hangul: 20_000, p4: 0.95, p5: 0.95, maxCalls: 16_000, maxMib: 20, coverage: 0.6, startBy: "2014-06-30", minStocks: 60 } as const;

export const R32_KEY_ENVS = ["DART_API_KEY_2", "DART_API_KEY_3"] as const;
/** 하루 20,000건의 80%(PROTOCOL §9-3·9-15). */
export const R32_KEY_DAILY_CAP = 16_000;
/** 같은 날 다른 점검·수집이 이미 쓴 호출 수(키별 하루 상한에 넣는다). 실행 전에 실제 값으로 채운다. */
export const R32_PRESPENT: Record<string, Record<string, number>> = { "2026-12-27": { DART_API_KEY_3: 11_500, DART_API_KEY_2: 400 } };
export const R32_ROUND_CALL_CAP = 40_000;
/** 회차 9~11과 같은 속도(PROTOCOL §9-18 5번). */
export const R32_GAP_MS = 150;
export const R32_CONCURRENCY = 16;
export const R32_RETRY_BASE_MS = 1_000;
export const R32_MAX_RETRIES = 2;
export const R32_NET_FAIL_STOP = 3;
export const R32_FETCH_TIMEOUT_MS = 90_000;
export const R32_SOFT_DEADLINE_MINUTES = 255;
/** 회사 단위로 저장한다(같은 회사의 보고서를 이어서 비교하므로). */
export const R32_FLUSH_EVERY_CORPS = 40;

// ---- 시험(LZP1). 사전등록: docs/research/queue-20261227-lzp.md ----
/** 직전까지 쓴 번호 다음(553은 먼저 시험하는 ESN1이 쓴다). 시험 직전에 실제 누적으로 확인한다. */
export const R32_TRIAL = 554;
/** 수집 뒤 점검(only=r32check) P7이 정한 첫 월말. 성과 계산 전에 채운다. */
export const R32_FIRST_SIGNAL = "2014-05-30";
export const R32_N = 6;
export const R32_KEEP_MULT = 2;
export const R32_SCORE_TOL = 1e-9;
export const R32_OFF_TOL = 1e-10;
/** sim: 비교 방법, win: 최근 몇 개 보고서의 백분위를 평균하는지. src "fip"는 배선 점검용 off-switch — 시험 정의가 아니다. */
export interface R32P extends FipP { sim: "cos" | "jac"; win: number; src: "lzp" | "fip" }
export const R32_P0: R32P = { ...FIP1_P0, n: R32_N, keepRank: R32_N * R32_KEEP_MULT, sim: "cos", win: 1, src: "lzp" };
export const R32_NBS: [string, Partial<R32P>][] = [
  ["종목 수 4(유지 8)", { n: 4, keepRank: 8 }], ["종목 수 5(유지 10)", { n: 5, keepRank: 10 }],
  ["비교 방법 자카드", { sim: "jac" }], ["최근 2개 보고서 평균", { win: 2 }],
];
export const R32_TITLE = "LZP1: DS6 코어 2(40%) + 정기보고서 본문이 전년 같은 보고서와 가장 비슷한 K200P 6종목 위성(60%), 월 리밸런스";
