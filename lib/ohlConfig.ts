// 시가·고가·저가 정비(시험 아님) 기준값. 규칙·판정 기준: docs/research/ohl-correction.md §2·§3(점검 결과를 보기 전에 커밋 ae3acbd). 결과를 보고 바꾸지 않는다.

/** 보정 표 저장 경로(Storage research/ 아래, 원본 Parquet는 고치지 않는다). */
export const OHL_ADJUST_PATH = "research/corrections/ohl-adjust.json";
/** 이 정비의 Storage 사용 상한(MiB)과 전체 Storage 정지선(MiB). 출처: 2026-12-22 사용자 결정(PROTOCOL §9-7). */
export const OHL_MAX_MIB = 20;
export const OHL_STORAGE_STOP_MIB = 700;
/** C1 순서 위반·C2 결측·C3 갭 초과의 허용 비율 상한. 출처: ohl-correction.md §3. */
export const OHL_C1_MAX = 0.001;
export const OHL_C2_MAX = 0.001;
export const OHL_C3_MAX = 0.001;
/** C4: 사라진 K200P 종목의 K200P 행 중 OHL > 0 비율 하한, 그 하한을 채우는 종목 비율 하한. 출처: ohl-correction.md §3. */
export const OHL_C4_ROW_MIN = 0.95;
export const OHL_C4_STOCK_MIN = 0.95;
/** C5 독립 재계산: 표본(보정 영향 행·그 밖 각 절반)·시드·상대 오차. 출처: ohl-correction.md §3. */
export const OHL_SAMPLE_EACH = 100;
export const OHL_SEED = 20261022;
export const OHL_REL_TOL = 1e-9;
/** K200P 사용 행의 첫 월말(이 달부터). 출처: ohl-correction.md §3. */
export const OHL_FROM_MONTH = "2010-01";
