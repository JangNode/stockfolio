// 자동 회차 8 기관 세부 유형 수급 수집(scripts/flow-r4.ts MODE=dprobe|dneed|dcollect|dcheck) 기준값. 사전 승인 범위: PROTOCOL.md §9-3.
/** 새 파일(research/n_book/ 아래, 기존 파일은 건드리지 않음). */
export const FR8_FILL_FILE = "kis_flow_r8.parquet";
/** KIS 응답의 투자자별 순매수 금액(백만원) 필드 접두어 → 저장 열 이름. orgn은 세부 유형 합 대조용. */
export const FR8_TYPES: readonly (readonly [string, string])[] = [["scrt", "scrt"], ["ivtr", "ivtr"], ["pe_fund", "pe"], ["bank", "bank"], ["insu", "insu"], ["mrbn", "mrbn"], ["fund", "fund"], ["etc_orgt", "etc_orgt"], ["etc_corp", "etc_corp"], ["etc", "etc"], ["orgn", "orgn"], ["frgn", "frgn"], ["prsn", "prsn"]];
/** 호출 상한: 회차당 5만(사용자 승인 §9-3), 한 실행당 3만(PROTOCOL §9-3: 하루 총 호출 한도가 없을 때 허용되는 값).
 * 하루 한도 확인(2026-12-07): KIS 공식 문서에 하루 총 호출 한도 수치는 없고(초당 제한 EGW00201만), 이 저장소 실측으로
 * 2026-10-21 KST 하루 81,330건(run 39502218917·39533371470·39561307548), 2026-10-20 KST 59,535건을 한도 오류 없이 호출했다.
 * 그래서 하루 상한은 두지 않고, 초당 제한은 lib/kis.ts 버킷(배치 초당 12건)과 순차 호출로 지킨다. */
export const FR8_ROUND_CALL_CAP = 50_000;
export const FR8_RUN_CALL_CAP = 30_000;
/** 한 실행 시간 상한(분): 워크플로 timeout 300분보다 먼저 저장하고 끝내도록(호출당 약 0.84초라 3만 건은 7시간 가까이 걸릴 수 있다). */
export const FR8_RUN_MINUTES_CAP = 270;
/** 새 파일 상한(MiB)과 행당 바이트 추정(13열 DOUBLE + 문자열 2열). */
export const FR8_NEW_FILE_MIB = 60;
export const FR8_BYTES_PER_ROW = 28;
/** 점검 표본: 월말 K200P 소속 종목 20개 × 4개월(수급 보강 가능성 점검과 같은 틀). */
export const FR8_SAMPLE_SEED = 20261207;
/** 세부 유형 합 대조 허용 오차(백만원 단위 절대값, 반올림 오차) — 기관(orgn) − 세부 유형 합. */
export const FR8_IDENTITY_TOL = 1;
