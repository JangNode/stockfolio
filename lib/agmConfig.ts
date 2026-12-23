// 정기주주총회 일정(KIS 예탁원정보 sharehld-meet) 점검 기준값. 출처: docs/research/agm-probe.md(자료를 보기 전 고정, 결과를 보고 바꾸지 않는다).
export const AGM_API_PATH = "/uapi/domestic-stock/v1/ksdinfo/sharehld-meet";
export const AGM_TR = "HHKDB669111C0";
export const AGM_FROM = "19990101";
export const AGM_STORE = "research/agm/meetings.json";
export const AGM_GAP_MS = 2000;
export const AGM_CALL_CAP = 1500;
/** 마지막 정기주총이 신호일로부터 이 날수 안이면 유효(다음 해 총회가 늦어지는 경우까지 15개월). */
export const AGM_VALID_DAYS = 456;
export const AGM_MIN_COVER = 0.9;
export const AGM_MIN_COVER_ENDED = 0.8;
export const AGM_MAX_BYTES = 20 * 1048576;
/** 공개 보도로 널리 알려진 정기주총일(기억으로 적고 자료를 보기 전에 고정). 어긋나는 건은 보도로 어느 쪽이 맞는지 확인해 기록한다. */
export const AGM_KNOWN: readonly (readonly [string, string])[] = [
  ["005930", "2012-03-16"], ["005930", "2013-03-15"], ["005930", "2014-03-14"], ["005930", "2015-03-13"], ["005930", "2016-03-11"], ["005930", "2017-03-24"], ["005930", "2018-03-23"],
  ["005930", "2019-03-20"], ["005930", "2020-03-18"], ["005930", "2021-03-17"], ["005930", "2022-03-16"], ["005930", "2023-03-15"], ["005930", "2024-03-20"], ["005930", "2025-03-19"],
  ["005380", "2015-03-13"], ["005380", "2016-03-11"], ["005380", "2017-03-17"], ["005380", "2018-03-16"], ["005380", "2019-03-22"], ["005380", "2020-03-19"], ["005380", "2021-03-24"],
  ["005380", "2022-03-24"], ["005380", "2023-03-23"], ["005380", "2024-03-21"], ["005380", "2025-03-20"],
];
export const AGM_KNOWN_MIN_MATCH = 23;
