# FIP1C 전략 후보 (스크리닝 전략 선택 화면) 운영 문서

> 2026-12-20: 이 결과는 스크리닝(국내)에서 전략 "FIP1C 코어+꾸준한 상승 (월간)"을 고르면 나온다(이전에는 화면 아래 카드). 가상 매매 계좌는 AI 모의투자 "FIP1C"(`docs/ops/fip1c-virtual-portfolio.md`).

검증 중인 후보(포워드 관찰 중)이며 매매 권유가 아니다. 정의는 연구 브랜치
`docs/research/fip1c-forward-freeze.md` §1(동결 24b8947)을 그대로 따른다. 연구 브랜치는 병합하지 않았고,
필요한 계산 코드만 옮겼다.

## 구성

| 항목 | 위치 |
| --- | --- |
| 계산(순수 함수) | `lib/fip1cEngine.ts` — 연구 `lib/ds13Engine.ts`(rank200·fipScore·fipList·pickKeep·simCore)와 `lib/rebalSim.ts`를 옮긴 것. 매번 첫 신호일(2011-01-31)부터 다시 따라가 유지 규칙·코어 교체 상태를 만든다. |
| 상수·출처 | `lib/fip1cConfig.ts` (가격 보정 17건 포함) |
| 입출력 | `lib/fip1cStorage.ts` |
| 배치 | `scripts/fip1c-signal.ts`(`npm run fip1c:signal`), `.github/workflows/fip1c-signal.yml` |
| 표·예약 | `supabase/migrations/20261216120000_create_fip1c_tables.sql` — `fip1c_signals`, `fip1c_kospi_month_end`, `fip1c_should_dispatch(date)`, `trigger_fip1c_signal_dispatch()`, pg_cron `trigger-fip1c-signal` |
| 화면 | `components/Fip1cCandidates.tsx` (스크리닝 화면, 국내만), `app/api/strategies/fip1c/route.ts` |
| 테스트 | `npm run test:fip1c` |

## 일정

- pg_cron `trigger-fip1c-signal`: 평일 02:10 UTC(11:10 KST)에 실행된다. SQL `fip1c_should_dispatch`가 그 달 첫 거래일만
  통과시켜 `fip1c-signal.yml`을 `workflow_dispatch`로 부른다.
- 배치는 직전 거래일(= 전월 마지막 거래일)을 신호일로 계산한다. 체결 기준은 신호 다음 거래일(= 실행일) 종가다.
- 마지막 거래일 저녁이 아니라 다음 날 오전에 계산하는 이유:
  - 신호일 종가·시총은 KRX Open API 자료로 만든 연도별 Parquet에서 읽는다(연구와 같은 출처).
  - 그 자료는 다음 영업일 오전에야 나온다.
  - Parquet는 시장 국면 배치(10:00 KST)가 갱신한다.
- **신호일 확인**: 신호일은 거래일 캘린더의 직전 거래일이고, 그날 가격 자료가 있고 그 달 마지막 거래일이어야 한다. 캘린더에서 직전 거래일을 찾지
  못하거나 둘 중 하나라도 아니면 **저장하지 않고 실패한다**(워크플로 실패 + `FIP1C` 행의 `last_error`). 가격 자료의 마지막 날로 대신 정하지 않는다.
- 국내 스크리닝(14:30 KST), 시장 국면(10:00 KST), KODEX(10:00 KST)와 시각이 겹치지 않는다.

## 데이터

- 가격: 운영 Parquet `stock-daily-prices`(2010~올해, 원자료)에 다음 두 가지를 적용해 수정 종가를 만든다.
  - `stock_price_adjustment_events`(applied)
  - 가격 보정 17건(`FIP1C_PRICE_OVERRIDES`)
- 월말 KOSPI 목록:
  - 2026-10-23까지는 연구 수집 파일 `stock-daily-prices/research/market_membership/month_end.parquet`을 매번 읽는다. 시장 국면 백필도 읽는 파일이라, 이 파일이 지워지면 배치가 명확한 오류로 멈춘다.
  - 그 뒤 월말은 신호 계산 때 KRX `stk_bydd_trd`를 월 1회 불러 `fip1c_kospi_month_end`에 쌓는다.
- 제외 규칙: 우선주·ETF·스팩·리츠·명시 코드. `lib/kodexSectorSatellite.ts` `isKssExcluded` + ETF 표를 쓰며, 연구와 같다.
- 저장: 덮어쓰기·삭제 없음. 같은 신호일 행이 있으면 건드리지 않는다. 저장 전에 DB 크기 0.4 GB 가드를 확인한다.
- 상태: `schedule_scrape_status`의 source `FIP1C` 행.
  - `last_success_at`, `last_error`
  - `last_meeting_count`(목표 종목 수)

## 실패했을 때

- 가장 흔한 원인은 Parquet에 신호일 행이 아직 없는 경우다(시장 국면 배치 지연·실패). 오류 메시지에 그렇게 나온다.
- 복구: 시장 국면 배치가 끝난 뒤 Actions에서 "FIP1C 전략 후보 월간 신호"를 `signal_date = 신호일(YYYY-MM-DD)`로 수동 실행한다.
- 체결이 그날 종가라 장 마감 전까지 복구하면 된다.
- KRX 호출이 들어가므로 14:00~15:40 KST에는 수동 실행하지 않는다.
- 신호일에 목표 종목의 종가 행이 없으면(거래정지 등) 배치를 멈추지 않는다. 그 종목은 신호일 이전 마지막 원 종가로 수량을 계산하고, 행의 `close_date`에 그 날짜를 남긴다. 화면 카드에는 "종가 없음(직전 종가 사용, 날짜)"으로 표시되고, 배치 로그에도 경고가 찍힌다. 신호일 이전 종가가 하나도 없을 때만 실패로 멈춘다.

## 되돌리기

### 1. 예약 끄기 (데이터·화면 유지)

Supabase SQL 편집기에서 실행한다.

```sql
-- 끄기
select cron.alter_job((select jobid from cron.job where jobname = 'trigger-fip1c-signal'), active := false);
-- 확인
select jobid, jobname, schedule, active from cron.job where jobname = 'trigger-fip1c-signal';
-- 다시 켜기
select cron.alter_job((select jobid from cron.job where jobname = 'trigger-fip1c-signal'), active := true);
```

예약을 영구히 없애려면 SQL을 직접 실행하지 말고, `cron.unschedule('trigger-fip1c-signal')`를 담은 새 마이그레이션을 추가한다.
이미 적용된 마이그레이션 파일은 수정하지 않는다(RULES.md 5번).

### 2. 화면 숨기기

`components/Screening.tsx`에서 `selectedIsFip1c` 분기(`<Fip1cCandidates />`)를 지우고, `components/StrategyManager.tsx`의 `fetchStrategyRows`에서 FIP1C 행을 통과시키는 부분을 빼는 PR을 병합한다.

- 라우트·표는 그대로 남는다.
- 선택 목록에서 FIP1C가 사라진다.
- 다른 스크리닝 기능에는 영향이 없다.

### 3. 표 삭제

신호 행은 사용자 확인 없이 지우지 않는다(RULES.md 6번). 필요하면 확인을 받은 뒤 새 마이그레이션으로
`drop table public.fip1c_signals, public.fip1c_kospi_month_end;`를 적용한다.
`schedule_scrape_status`의 `FIP1C` 행은 남겨 두어도 무방하다.

## 연구 대조

병합 전 확인(PR 설명 참고): 2026-09-30, 10-30, 11-30 세 월말에 대해 운영 배치 대조 모드(`FIP1C_VERIFY_DATES`)의
목표 종목·비중을 연구 포워드 도구(`scripts/fip1cForwardRecord.ts` 테스트 모드) 출력과 비교했다.
