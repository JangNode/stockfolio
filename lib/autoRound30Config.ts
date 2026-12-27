// 시험 묶음 30(TXM1 분기 법인세비용 증가) 기준값. 읽는 규칙·판정 기준: docs/research/tax-probe.md(자료를 받기 전 커밋 7cc0f3e). 결과를 보고 바꾸지 않는다.
import type { FipP } from "@/lib/fip1cForwardConfig";
import { FIP1_P0 } from "@/lib/fip1cForwardConfig";

export const R30_STORE_PREFIX = "research/r30";
export const R30_FILE = `${R30_STORE_PREFIX}/tax.parquet`;
/** 표본에서 받은 원 응답(손익 줄 전체와 자산총계). 읽는 코드에 오류가 있어도 다시 요청하지 않기 위해 둔다. */
export const R30_RAW_SAMPLE = `${R30_STORE_PREFIX}/sample-raw.json.gz`;
export const R30_PROGRESS = `${R30_STORE_PREFIX}/_progress.json`;
export const R30_API = "fnlttSinglAcntAll";
/** 보고서 순서(1분기 1 · 반기 2 · 3분기 3 · 사업 4) → DART 보고서 코드. */
export const R30_REPRT: Readonly<Record<number, string>> = { 1: "11013", 2: "11012", 3: "11014", 4: "11011" };
/** API가 재무제표를 주는 첫 사업연도. */
export const R30_FIRST_FY = 2015;
/** K200P 월말 목록을 보는 기간(첫 월말 2015-05-29). */
export const R30_SIGNAL_FROM = "2015-05-01";
export const R30_SIGNAL_TO = "2026-10-31";

/** 분기 말이 신호일에서 이보다 오래되면 쓰지 않는다(tax-probe.md §1). */
export const R30_MAX_AGE_DAYS = 200;
/** 수집 대상: 구성 월말 직전 이 기간에 처음 접수된 보고서. 최신 분기(최대 230일) + 이웃값 "2·3분기 합"에 필요한 앞 두 분기. */
export const R30_NEED_LOOKBACK_DAYS = 415;
/** 세전이익 − 계속영업이익과 표의 세금 값을 같다고 보는 오차(tax-probe.md §1). */
export const R30_TAX_TOL = { rel: 0.005, abs: 2_000_000 } as const;

export const R30_PROBE_FYS = [2015, 2016, 2022] as const;
export const R30_PROBE_N = 20;
export const R30_PROBE_SEED = 20261225;
/** 표본 점검 누적 상한. 처음 500은 "연결 없음 → 별도" 두 번째 요청을 세지 않아 407개 분기 중 333개에서 멈췄다(판정 전). 남은 74개 × 최대 2회 = 148(tax-probe.md §3). */
export const R30_PROBE_CALL_CAP = 650;
/** 점검 T6·T7의 허용 오차, T8의 늦은 정정본 기준일(tax-probe.md §2). */
export const R30_SUM_TOL = { rel: 0.01, abs: 3_000_000 } as const;
export const R30_LATE_DAYS = 60;
export const R30_CRIT = { dead: 0.9, fy2016: 0.8, inList: 0.95, value: 0.9, identity: 0.95, threeM: 0.9, prevCol: 0.8, late: 0.2, maxMib: 20, coverage: 0.6, startBy: "2017-06-30", minStocks: 60, maxCorr: 0.9 } as const;

export const R30_KEY_ENVS = ["DART_API_KEY_3", "DART_API_KEY_2"] as const;
/** 하루 20,000건의 80%(PROTOCOL §9-3·9-15). */
export const R30_KEY_DAILY_CAP = 16_000;
export const R30_ROUND_CALL_CAP = 40_000;
/** 같은 날 회차 6·7이 쓴 호출(g2b-probe.md 432 + award-probe.md 100 이내)을 넉넉히 센 값. */
export const R30_PRESPENT: Record<string, Record<string, number>> = { "2026-12-25": { DART_API_KEY_3: 600 } };
/** 요청 간격 2초(PROTOCOL §9-9·9-15). */
export const R30_GAP_MS = 2_000;
export const R30_CONCURRENCY = 3;
export const R30_MAX_RETRIES = 2;
export const R30_NET_FAIL_STOP = 3;
export const R30_FETCH_TIMEOUT_MS = 90_000;
export const R30_SOFT_DEADLINE_MINUTES = 255;
export const R30_FLUSH_EVERY = 1_000;

// ---- 시험(TXM1 552). 사전등록: docs/research/queue-20261225-txm.md(표본 결과를 보기 전 커밋 b4e35f7) ----
export const R30_TRIAL = 552; // 552는 DFQ1(자율 회차 9)이 썼다. 되살리면 다음 새 번호로 바꾼다
/** 첫 신호일 = T10이 정한 월말. 수집 뒤 점검(r30check)이 다른 날을 내면 성과 계산 전에 그 날로 적는다. */
export const R30_FIRST_SIGNAL = "2015-05-29";
export const R30_N = 6;
export const R30_KEEP_MULT = 2;
/** 이웃: 최근 k개 분기 증감의 합. */
export const R30_WIN_NB: number[] = [2, 3];
export const R30_SCORE_TOL = 1e-9;
export const R30_OFF_TOL = 1e-10;
/** src "fip"는 배선 점검용 off-switch(FIP1 순위표) — 시험 정의가 아니다. */
export interface R30P extends FipP { win: number; src: "txm" | "fip" }
export const R30_P0: R30P = { ...FIP1_P0, n: R30_N, keepRank: R30_N * R30_KEEP_MULT, win: 1, src: "txm" };
export const R30_NBS: [string, Partial<R30P>][] = [
  ["종목 수 4(유지 8)", { n: 4, keepRank: 8 }], ["종목 수 5(유지 10)", { n: 5, keepRank: 10 }],
  ...R30_WIN_NB.map((win): [string, Partial<R30P>] => [`최근 ${win}개 분기 합`, { win }]),
];
export const R30_TITLE = "TXM1: DS6 코어 2(40%) + 최근 분기 법인세비용이 1년 전보다 자산 대비 많이 늘어난 K200P 6종목 위성(60%), 월 리밸런스";
