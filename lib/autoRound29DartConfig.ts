// 자율 회차 5(시험 묶음 29) DART 이사·감사 보수 / 감사용역 시간 점검·수집(scripts/collect-r29.ts R29_MODE=probe|collect|check) 기준값.
// 호출 전에 고정했고 결과를 보고 바꾸지 않는다. 문서: docs/research/dart-pay-audit-probe.md. 호출·풀·대상 규칙은 회차 10과 같다(PROTOCOL §9-3).
export const R29_STORE_PREFIX = "research/r29";
/** 연구 자료 파일 캐시 이름에 붙이는 판(수집본이 바뀌면 올린다). */
export const R29_DATA_VERSION = "v1";
/** 수집 API: 이사·감사 전체 보수(보수지급금액), 감사용역 체결현황. 사업보고서만. */
export const R29_EPS = [
  { key: "pay", api: "hmvAuditAllSttus", reprts: ["11011"] },
  { key: "aud", api: "adtServcCncluSttus", reprts: ["11011"] },
] as const;
export const R29_DROP_FIELDS = ["corp_name", "corp_cls", "corp_code"] as const;
export const R29_FILE = (key: string): string => `${R29_STORE_PREFIX}/${key}.parquet`;
export const R29_PROGRESS = `${R29_STORE_PREFIX}/_progress.json`;
export const R29_SIGNAL_FROM = "2016-01-01";
export const R29_SIGNAL_TO = "2026-10-31";
export const R29_FY_FROM = 2015;
export const R29_FY_TO = 2025;
export const R29_KEY_ENVS = ["DART_API_KEY_3", "DART_API_KEY_2"] as const;
export const R29_KEY_DAILY_CAP = 16_000;
export const R29_ROUND_CALL_CAP = 40_000;
/** 회차 시작 전 오늘 쓴 호출: 0(키 사용은 progress에 누적). */
export const R29_PRESPENT: Record<string, Record<string, number>> = {};
export const R29_PROBE_CALL_CAP = 500;
export const R29_PROBE_RANDOM = 25;
export const R29_PROBE_SEED = 20261224;
export const R29_PROBE_FYS = [2015, 2018, 2021, 2024] as const;
export const R29_GAP_MS = 150;
export const R29_CONCURRENCY = 16;
export const R29_MAX_RETRIES = 2;
export const R29_RETRY_BASE_MS = 1000;
export const R29_FETCH_TIMEOUT_MS = 90_000;
export const R29_SOFT_DEADLINE_MINUTES = 240;
export const R29_FLUSH_EVERY_CORPS = 50;
export const R29_NEW_FILE_MIB = 10;
/** 점검 기준(docs/research/dart-pay-audit-probe.md §3). */
export const R29_CRIT = { dead: 0.8, fy2015: 0.8, rcept: 0.99, value: 0.9, late: 0.2, avgTol: 0.1, avgOk: 0.9, range: 0.99 } as const;
export const R29_PAY_RANGE = [1e8, 1e12] as const;
export const R29_AUD_RANGE = [100, 200_000] as const;
