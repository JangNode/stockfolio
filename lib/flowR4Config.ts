// 연구 회차 4 수급 수집(scripts/flow-r4.ts) 기준값. 사용자 지정(2026-12-03) 또는 기존 수급 수집 규칙을 그대로 따른다.

/** 가능성 점검 표본: 월말 K200P 소속 종목 N개 × 월 4개(각 1개월 구간, 호출 1회 = 최대 30거래일). */
export const FR4_SAMPLE_STOCKS = 20;
export const FR4_SAMPLE_MONTHS = ["2011-06", "2016-06", "2021-06", "2026-06"] as const;
/** 표본에 가능하면 넣을 '이후 상장폐지·거래 소멸' 종목 수(그 달 소속 종목 중, 없으면 있는 만큼). 상장폐지 판정: 마지막 가격일이 데이터 끝보다 이 일수 이상 앞. */
export const FR4_SAMPLE_ENDED_MIN = 6;
export const FR4_ENDED_GRACE_DAYS = 14;
export const FR4_SAMPLE_SEED = 20261203;
/** KRX 가능성 점검 호출 상한(사용자 지정 상한 1만 건과 별개의 점검용 상한)과, 수집 중단 기준(사용자 지정). */
export const FR4_KRX_PROBE_CAP = 10;
export const FR4_STOP_CALLS = 10_000;
export const FR4_STOP_NEW_FILES_MIB = 60;
/** KRX 후보 경로: 2026-10-19 프로브에서 이미 404였던 4개(sto/invstr_bydd_trd, sto/stk_invstr_trd, sto/stk_bydd_invstr, idx/kospi_invstr_dd_trd)는 제외. 첫 항목은 인증 대조용(알려진 일별매매정보). */
export const FR4_KRX_PATHS = ["sto/stk_bydd_trd", "sto/invstr_trd_bydd", "sto/stk_invstr_bydd_trd", "sto/stk_bydd_invstr_trd", "sto/inv_bydd_trd", "sto/stk_trd_invstr", "sto/kospi_invstr_bydd_trd", "sto/stk_invst_bydd_trd"] as const;
export const FR4_KRX_BASE = "https://data-dbg.krx.co.kr/svc/apis";
export const FR4_KRX_BASDD = "20261016";
export const FR4_KRX_GAP_MS = 300;
/** 수급 신호에 쓰는 가장 긴 거래일 창(회차 4 이웃값 창 75거래일 + 여유, 월말 신호일 포함 직전 N거래일). 필요 종목-일 계산에 쓴다. */
export const FR4_LOOKBACK_DAYS = 80;
/** 필요 구간 계산 시작일(회차 4 첫 월말은 2011-01 이후). */
export const FR4_NEED_FROM = "2011-01-01";
/** 구간 병합 간격(거래일)과 호출 1회 행 수: 기존 N 연구 수급 보완과 같다. */
export const FR4_GAP_MERGE = 20;
export const FR4_PAGE_ROWS = 30;
/** 저장 용량 추정용 행당 바이트(기존 정리본 18.27 MiB / 1.44M행 ≈ 13.3B에 여유 포함, 새 행은 6열). */
export const FR4_BYTES_PER_ROW = 24;
/** 수집 결과 파일(research/n_book/ 아래, 기존 파일은 건드리지 않는 새 파일)과 월말 계산 가능 판정 기준(신호 창 중 수급 보유 비율). */
export const FR4_FILL_FILE = "kis_flow_r4.parquet";
export const FR4_COMPUTABLE_MIN = 0.95;
/** 공개 값 대조 후보(종목, 월): 대형주 월간 외국인 순매수. 실제 대조 5건은 이 중 공개 기사로 확인되는 것을 쓴다. */
export const FR4_SPOT_CANDIDATES: readonly (readonly [string, string])[] = [["005930", "2020-03"], ["005930", "2021-01"], ["005930", "2016-06"], ["005930", "2011-08"], ["000660", "2020-03"], ["000660", "2018-10"], ["005380", "2020-03"], ["005380", "2012-06"], ["035420", "2021-07"], ["005490", "2021-02"]];
/** 공개 기사 값과의 대조 5건(종목, 시작일, 종료일, 투자자 0=외국인 1=기관 2=개인, 공개 값(억원), 출처). 공개 값은 기사 본문 수치(기간·종목 기준이 같은 것만). */
export const FR4_SPOT_PUBLIC: readonly { code: string; from: string; to: string; who: 0 | 1 | 2; won100m: number; src: string }[] = [
  { code: "005930", from: "2020-03-02", to: "2020-03-18", who: 0, won100m: -39280, src: "머니투데이 2020-03-19 '삼성전자 무섭게 파는 외국인'(3/1~3/18 삼성전자 외국인 순매도 3조9280억)" },
  { code: "000660", from: "2020-03-02", to: "2020-03-18", who: 0, won100m: -9031, src: "머니투데이 2020-03-19(3/1~3/18 SK하이닉스 외국인 순매도 9031억)" },
  { code: "005930", from: "2020-02-21", to: "2020-03-18", who: 0, won100m: -54948, src: "머니투데이 2020-03-19 '외국인은 삼성전자를 왜 던지나'(2/21~3/18 외국인 5조4948억 순매도)" },
  { code: "005380", from: "2020-01-02", to: "2020-12-30", who: 0, won100m: -22857, src: "뉴데일리 2024-03-26(외국인 현대차 2020년 순매도 2조2857억)" },
  { code: "005930", from: "2021-01-04", to: "2021-01-29", who: 2, won100m: 97167, src: "브런치 블로그(개인 1월 삼성전자 보통주 순매수 9조7167억, 2차 출처라 약한 대조)" },
];

// ---- 회차 5 공매도 수집 가능성 점검(MODE=sprobe) ----
/** 표본: 2020-04는 전 종목 공매도 금지 기간(2020-03-16~2021-05-02) 안, 2023-06은 2023-11 금지 직전, 2026-06은 현재. */
export const FR5_SAMPLE_MONTHS = ["2016-06", "2020-04", "2023-06", "2026-06"] as const;
export const FR5_SAMPLE_SEED = 20261204;
/** KRX Open API 후보 경로(추측; 404 = 경로 없음). */
export const FR5_KRX_PATHS = ["sto/stk_bydd_trd", "sto/short_bydd_trd", "sto/shrt_bydd_trd", "sto/stk_short_bydd_trd", "sto/srt_bydd_trd", "sto/short_balance_bydd", "sto/stk_shrt_bal_bydd"] as const;
/** KRX 데이터 포털 JSON 후보: 개별종목 공매도 순보유잔고(30502)·거래(30102)·종합(30101). */
export const FR5_KRX_PORTAL_BLDS = ["dbms/MDC/STAT/srt/MDCSTAT30502", "dbms/MDC/STAT/srt/MDCSTAT30102", "dbms/MDC/STAT/srt/MDCSTAT30001"] as const;
/** 공매도 신호 창(거래일)과 수집 시작 월(사용자 지정 2016-06 이후). */
export const FR5_WINDOW = 80;
export const FR5_FROM = "2016-06-01";
export const FR5_FILL_FILE = "kis_short_r5.parquet";
export const FR5_PAGE_ROWS = 100;
/** 공매도 금지 기간(금융위원회 발표; 전 종목 금지). 2021-05-03~2023-11-05는 코스피200·코스닥150만 허용(부분 금지). */
export const FR5_BAN_FULL: readonly (readonly [string, string])[] = [["2020-03-16", "2021-05-02"], ["2023-11-06", "2025-03-30"]];
/** 공개 값 대조 후보(종목, 날짜): 공매도 비중이 보도된 날(2016~2019, 2026 중 대형주). */
export const FR5_SPOT_CANDIDATES: readonly (readonly [string, string])[] = [["005930", "2016-06-30"], ["005930", "2018-05-04"], ["005930", "2019-08-05"], ["000660", "2018-10-30"], ["035420", "2017-11-10"], ["005380", "2019-08-05"], ["005930", "2026-09-30"]];
