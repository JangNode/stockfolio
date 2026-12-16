# FIP1C KIS 모의투자 매매 검증 운영 문서

FIP1C 카드(`docs/ops/fip1c-screening.md`)와 같은 신호·수량 규칙으로 **KIS 모의투자 계좌**에서 실제 주문을 내고, 주문·체결·비용·평가액을 기록한다. 그 기록을 포워드 장부(연구 브랜치)와 매달 나란히 비교한다. 사용자 승인 2026-12-16(병합·적용 위임). 검증용이며 매매 권유가 아니다.

## 모의투자 전용 장치

| 장치 | 내용 |
| --- | --- |
| 주소 | `lib/fip1cPaperConfig.ts` `KIS_PAPER_BASE_URL` = 모의 도메인 `openapivts.koreainvestment.com:29443` 상수. 환경 변수로 바꿀 수 없다 |
| 가드 | `lib/fip1cPaper.ts` `assertPaperRequest` — 모든 요청(토큰 포함) 전에 https·호스트·포트가 모의 도메인과 정확히 같은지, TR ID가 모의 목록(`VTTC0802U` 매수, `VTTC0801U` 매도, `VTTC8434R` 잔고, `VTTC8001R` 체결, `VTTC8908R` 매수가능, `FHKST01010100` 시세)에 있는지 확인한다. 아니면 즉시 throw |
| 실행 시 자체 점검 | `scripts/fip1c-paper.ts` 시작 때 가드에 실전 주소를 넣어 막히는지 확인하고, 막지 못하면 중단 |
| 키 | `KIS_PAPER_APP_KEY` / `KIS_PAPER_APP_SECRET` / `KIS_PAPER_ACCOUNT_NO`(GitHub Secrets). 실전 키는 워크플로에 넘기지 않는다. 토큰은 `kis_tokens` 행 `kis_paper`(실전 행 `kis`와 분리) |
| 리다이렉트 | `lib/kisPaper.ts`의 fetch 두 곳 모두 `redirect: "error"` — 모의 주소가 다른 주소로 넘겨도 따라가지 않는다 |
| 테스트 | `npm run test:fip1c-paper` — 가드(실전 도메인·변형 주소·실전 TR ID 거부), 모의 코드 파일에 실전 도메인(자체 점검 한 줄 외)·실전 TR ID·실전 키 이름·실전 클라이언트(`lib/kis.ts`) import가 없는지, fetch가 두 곳뿐이고 둘 다 리다이렉트를 막는지 검사 |

## 구성

| 항목 | 위치 |
| --- | --- |
| 상수·출처 | `lib/fip1cPaperConfig.ts` |
| 순수 로직(가드·수량·주문 계획·월 비교) | `lib/fip1cPaper.ts`, 테스트 `lib/fip1cPaper.test.ts` |
| 모의투자 클라이언트 | `lib/kisPaper.ts` |
| 저장 | `lib/fip1cPaperStorage.ts` |
| 배치 | `scripts/fip1c-paper.ts`(`npm run fip1c:paper`, `FIP1C_PAPER_MODE` = trade / daily / test), `.github/workflows/fip1c-paper.yml` |
| 표·예약 | `supabase/migrations/20261216140000_create_fip1c_paper_tables.sql` — `fip1c_paper_orders`, `fip1c_paper_daily`, `fip1c_paper_monthly`, `trigger_fip1c_paper_trade_dispatch()`, pg_cron `trigger-fip1c-paper-trade`, 상태 행 `FIP1C_PAPER` |

## 필요한 시크릿 (GitHub → Settings → Secrets and variables → Actions)

| 이름 | 값 |
| --- | --- |
| `KIS_PAPER_APP_KEY` | KIS Developers에서 **모의투자**로 신청한 앱키 |
| `KIS_PAPER_APP_SECRET` | 같은 앱의 시크릿 |
| `KIS_PAPER_ACCOUNT_NO` | 모의투자 계좌번호 10자리(`12345678-01` 형식도 됨) |

- 모의투자 앱키와 모의계좌는 KIS 쪽 사용 기간이 끝나면 다시 신청해야 한다. 재신청하면 세 값을 모두 새로 넣는다. 토큰 오류가 이어지면 먼저 이것을 확인한다.
- 주문 TR ID는 python-kis 2.1.6 기준 구 ID(`VTTC0802U`·`VTTC0801U`)다. 시험 주문(mode = test)이 접수되는지로 확인한다. 거부되면 응답 원문을 보고 `lib/fip1cPaperConfig.ts`의 `KIS_PAPER_TR`만 바꾼다.

## 일정과 순서 (체결일 = 그달 첫 거래일)

| 시각(KST) | 하는 일 |
| --- | --- |
| 11:10 | FIP1C 신호 배치가 카드 행을 만든다(`trigger-fip1c-signal`) |
| 15:05 | pg_cron `trigger-fip1c-paper-trade`(`5 6 * * 1-5` UTC)가 첫 거래일이면 `fip1c-paper.yml`(mode = trade)을 부른다 |
| 15:19 | 계좌 평가액(잔고 조회 총평가금액)으로 목표 수량을 계산한다. 카드 규칙과 같다: 줄마다 `Math.round(평가액 × 비중 ÷ 신호일 종가)`, 같은 종목은 더한다. 현재가와 주문가능현금을 읽는다. 돈이 모자라면(매수 대금은 지정가로 계산) "실제 비중 − 목표 비중"이 가장 큰 종목부터 1주씩 줄인다 |
| 15:20 | 종가 동시호가에 **매도 먼저**(시장가), **매수 나중**(지정가 = 현재가 × 1.01을 호가 단위로 올림, 주문가능현금 안에서 목표 비중 큰 순). 현금이 모자라는 매수는 미룬다 |
| 15:31 | 동시호가 체결을 확인하고, 잔고를 다시 읽어 목표 수량과의 차이를 남은 매도·매수로 잡는다 |
| 15:40 | 남은 수량(미체결·거부·미룬 수량)을 **장후 시간외 종가로 1회 재시도**한다(그때 주문가능현금 안에서) |
| 16:01 | 그래도 남은 수량은 **기록만** 한다. 일별 기록을 남긴다 |
| 평일 16:50 | GitHub schedule(daily): 평가액·그날 체결을 기록하고, 끝난 달을 월별 비교한다. 휴장일이나 첫 체결일 전이면 아무것도 하지 않는다. 예약이 밀려 다음 날 09:00 전에 돌면 전날 기록을 남기되, 전날 기록이 이미 있으면 덮어쓰지 않는다(자정 뒤에는 계좌의 금일 매매·비용 값이 바뀜) |

- 시장가 매수를 쓰지 않는 이유: 시장가 매수는 상한가 기준으로 증거금을 잡아 현금의 약 77%까지만 주문된다.
- 모의투자의 시간외 지원: python-kis 2.1.6은 장후 시간외(`06`)를 "모의투자 미지원"으로 분류한다. 거부되면 KIS 응답을 `fip1c_paper_orders.msg`에 그대로 남긴다.
  - 그 경우 동시호가에서 못 산 수량은 그달 현금으로 남는다. 월 비교의 "수량 오차·기타"에 나타난다.
- 첫 체결: 2026-12-30 신호 → **2027-01-04** 체결. 연초 첫 거래일은 10:00 개장이지만 종가 동시호가(15:20~15:30)는 같다.
- 첫 계좌 금액: 기준 1억 원. 실제 잔고가 다르면 잔고 기준으로 계산하고 로그에 "기준 금액과 다름"을 남긴다.

## 기록

| 표 | 내용 |
| --- | --- |
| `fip1c_paper_orders` | 주문마다 한 행: 단계(동시호가·시간외·시험), 수량·계획 수량, 주문 구분·지정가, 접수 여부·KIS 응답·주문번호, 체결 수량·평균가, 그날 종가와 차이(%, 양수 = 불리), 수수료·매도세 추정 |
| `fip1c_paper_daily` | 거래일마다 한 행: 총평가금액·예수금·D+2 예수금·주식 평가액, 금일 매수·매도·제비용(계좌 보고값), 보유 종목 |
| `fip1c_paper_monthly` | 끝난 달마다 한 행. 자세한 내용은 아래 "월별 비교" |

월별 비교(`fip1c_paper_monthly`) 내용:
- 모의계좌 수익, 같은 구간 포워드 장부 FIP1C·069500 수익(월·누적).
- 누적 차이 연환산: `((1 + 모의 누적) ÷ (1 + 포워드 누적))^(12 ÷ 개월 수) − 1`.
- 절댓값이 **1%p 이상이면 `alert`**. 분해는 매달 함께 저장한다. 분해는 **그달 값**이다(누적 아님). 누적 원인은 월 행의 분해 값을 더해서 본다.
  - 체결가: 종가 대비 불리하게 체결된 금액.
  - 비용: 계좌 실제 제비용 − 포워드 방식 비용(수수료 0.015% + 슬리피지 0.1% + 매도세).
  - 수량 오차·기타: 나머지. 정수 주, 남는 현금, 미체결, 코어 달 중간 교체 시점 차이 등.
- 함께 남기는 값: 그달 평균 현금 비중(D+2 예수금 ÷ 평가액), 미체결·거부 주문 수. 그달 마지막 날 모의 일별 기록이 빠졌으면 그 이하 마지막 기록을 쓰고 날짜를 `paper_end`(시작 쪽은 `paper_start`)로 남긴다. 그달 모의 일별 기록이 하나도 없으면 그 달은 비교하지 않는다.

참고:
- 포워드 장부: 연구 브랜치 `docs/research/fip1c-forward-log.csv`(`lib/fip1cPaperConfig.ts` `FIP1C_FORWARD_LOG_URL`). 토요일 포워드 실행 때 갱신된다.
- 달 끝: 포워드 장부에서 그달 마지막 날짜. 장부에 다음 달 날짜가 생겨야 끝난 달로 보고 비교한다(그 전엔 다음 실행에서 다시 본다). KRX 달력 표는 해마다 1월 2일에 지워져 지난달 확인에 쓰지 않는다.
- 시작점: 모의계좌는 첫 체결일(2027-01-04) 종가 평가액, 포워드는 같은 날 종가(누적 0%). 첫날 매수 비용은 월 수익에 들어가지 않는다. 주문 표에 따로 남는다.
- 용량: 연 1MB 안팎. 삭제 없이 보관한다. 쓰기 전에 DB 0.4GB 가드를 확인한다.
- 상태: `schedule_scrape_status` source `FIP1C_PAPER`.

## 수동 실행

- 시험 주문(경로 확인):
  - Actions → "FIP1C KIS 모의투자 매매 검증" → Run workflow → mode = `test`.
  - 개장일 09:10~15:00 KST에만 실행된다. 삼성전자 1주를 시장가로 매수하고, 체결을 확인한 뒤 1주를 시장가로 매도한다. 주문 표에 `mode = test`로 남는다.
- 체결일에 15:05 예약이 돌지 않았으면 15:15 전까지 mode = `trade`로 수동 실행한다. 15:27:30이 지나면 주문하지 않고 오류로 끝난다.
- 일별 기록이 빠진 날은 그날 15:45 뒤(또는 다음 날 09:00 전)에 mode = `daily`로 실행한다. 다음 날 09:00 전 실행은 전날 기록이 없을 때만 저장한다.

## 실패했을 때

- 신호 행이 없음: 11:10 신호 배치가 실패한 것이다. 신호를 수동 계산(`docs/ops/fip1c-screening.md`)한 뒤 15:15 전에 trade를 수동 실행한다. 늦으면 그달은 건너뛴다.
- 키 없음: 오류 "KIS_PAPER_APP_KEY / KIS_PAPER_APP_SECRET 환경 변수가 없다". 시크릿을 등록한다.
- 주문 거부: `fip1c_paper_orders.ok = false`, `msg`에 KIS 응답이 남는다. 배치는 다음 주문을 계속 낸다.
- DB 가드 초과: 저장하지 않고 멈춘다.

## 되돌리기

1. 예약 끄기(Supabase SQL Editor 또는 새 마이그레이션):
   ```sql
   select cron.unschedule('trigger-fip1c-paper-trade');
   ```
   일별 기록도 멈추려면 `.github/workflows/fip1c-paper.yml`의 `schedule:` 두 줄을 지우는 PR을 병합한다. 수동 실행만 남는다.
2. 함수 제거(선택):
   ```sql
   drop function if exists public.trigger_fip1c_paper_trade_dispatch();
   ```
3. 기록 표는 지우지 않는다(사용자 지정 "삭제 없음"). 지워야 하면 사용자 확인 뒤 새 마이그레이션으로 `drop table public.fip1c_paper_monthly, public.fip1c_paper_daily, public.fip1c_paper_orders;`를 실행한다.
4. 상태 행 `FIP1C_PAPER`·`kis_tokens` 행 `kis_paper`는 남겨도 무해하다.
5. 모의투자 시크릿 3개는 GitHub Secrets에서 지운다. 실전 키·실전 배치는 이 기능과 무관해 건드릴 것이 없다.
6. 코드 제거가 필요하면 이 문서 "구성" 표의 파일과 `package.json`의 `test:fip1c-paper`·`fip1c:paper` 항목을 지우는 PR을 만든다.
