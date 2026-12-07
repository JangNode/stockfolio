// 자동 회차 8 기관 세부 유형 수급 수집(scripts/flow-r4.ts MODE=dprobe|dneed|dcollect|dcheck) 기준값. 사전 승인 범위: PROTOCOL.md §9-3.
/** 새 파일(research/n_book/ 아래, 기존 파일은 건드리지 않음). */
export const FR8_FILL_FILE = "kis_flow_r8.parquet";
/** KIS 응답의 투자자별 순매수 금액(백만원) 필드 접두어 → 저장 열 이름. orgn은 세부 유형 합 대조용. */
export const FR8_TYPES: readonly (readonly [string, string])[] = [["scrt", "scrt"], ["ivtr", "ivtr"], ["pe_fund", "pe"], ["bank", "bank"], ["insu", "insu"], ["mrbn", "mrbn"], ["fund", "fund"], ["etc_orgt", "etc_orgt"], ["etc_corp", "etc_corp"], ["etc", "etc"], ["orgn", "orgn"], ["frgn", "frgn"], ["prsn", "prsn"]];
/** 호출 상한: 회차당 5만(사용자 승인 §9-3), 한 실행당 1.5만(5시간 제한 안에서 이어 받기), 하루 2만(하루 한도 80% 이내로 나눠 받는 보수적 해석). */
export const FR8_ROUND_CALL_CAP = 50_000;
export const FR8_RUN_CALL_CAP = 15_000;
export const FR8_DAY_CALL_CAP = 20_000;
/** 새 파일 상한(MiB)과 행당 바이트 추정(13열 DOUBLE + 문자열 2열). */
export const FR8_NEW_FILE_MIB = 60;
export const FR8_BYTES_PER_ROW = 28;
/** 점검 표본: 월말 K200P 소속 종목 20개 × 4개월(수급 보강 가능성 점검과 같은 틀). */
export const FR8_SAMPLE_SEED = 20261207;
/** 세부 유형 합 대조 허용 오차(백만원 단위 절대값, 반올림 오차) — 기관(orgn) − 세부 유형 합. */
export const FR8_IDENTITY_TOL = 1;
