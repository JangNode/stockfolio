// 시험 묶음 32(LZP1 정기보고서 본문이 전년과 가장 비슷한 종목) 기준값. 정의·판정 기준: docs/research/dart-text-probe.md "재점검 규칙"(새 표본을 받기 전 커밋). 결과를 보고 바꾸지 않는다
import type { FipP } from "@/lib/fip1cForwardConfig";
import { FIP1_P0 } from "@/lib/fip1cForwardConfig";

export const R32_STORE_PREFIX = "research/r32";
export const R32_FILE = `${R32_STORE_PREFIX}/text.parquet`;
export const R32_PROGRESS = `${R32_STORE_PREFIX}/_progress.json`;
/** 이미 받아 둔 정기공시 목록(접수일 2014-01-02~2026-10-23). 새 목록 호출은 하지 않는다. */
export const R32_FILINGS = "research/r_allcap/filings.parquet";
/** 목록이 시작하는 해. 비교에는 전년 같은 보고서가 필요해 값은 그다음 해 접수분부터 나온다. */
export const R32_LIST_FROM_YEAR = 2014;
export const R32_SIGNAL_FROM = "2015-03-01";
export const R32_SIGNAL_TO = "2026-10-31";
/** 분기 말이 신호일에서 이보다 오래되면 쓰지 않는다(R30_MAX_AGE_DAYS와 같음). */
export const R32_MAX_AGE_DAYS = 200;
/** 같은 종류·같은 기간 보고서끼리 백분위를 매길 때 필요한 최소 종목 수. */
export const R32_MIN_GROUP = 30;

// 재점검 표본. 1차(회차 3, 시드 20261223)에 뽑힌 회사는 뺀다
export const R32_PROBE = { seed: 20261229, live: 20, gone: 20, early: 10, earlyYear: 2015, goneBefore: "2025-01-01", callCap: 500, others: 5 } as const;
/** 통과선 P1~P6은 회차 3에서 정한 그대로(dart-text-probe.md). P3는 남긴 기간의 가장 이른 두 접수연도로 읽는다. */
export const R32_CRIT = { p1: 0.95, p2: 0.9, p3: 0.9, p3MinDocs: 40, p4Hangul: 20_000, p4: 0.95, p5: 0.95, maxCalls: 16_000, maxMib: 20, coverage: 0.6, startBy: "2015-06-30", minStocks: 60, minEntries: 100, maxCorr: 0.9 } as const;

export const R32_KEY_ENVS = ["DART_API_KEY_2", "DART_API_KEY_3"] as const;
/** 하루 20,000건의 80%(PROTOCOL §9-3·9-15). */
export const R32_KEY_DAILY_CAP = 16_000;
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
