# FIP1C 가상 포트폴리오 운영 문서

FIP1C 신호대로 **앱 안에서 가상 매매**를 기록한다. 외부 주문은 없다. 사용자 결정은 2026-12-17이다. KIS 모의투자 주문 방식(`docs/ops/fip1c-paper-trading.md`)을 대신한다. 검증용 기록이며 매매 권유가 아니다.

## 규칙

| 항목 | 내용 |
| --- | --- |
| 시작 | 2026-12-30 신호 → **2027-01-04 종가 체결**부터. 시작 금액 **1억 원**(`lib/fip1cVirtualConfig.ts`) |
| 체결 | 매월 FIP1C 신호(`fip1c_signals`)의 체결 예정일 종가. 앱 연도별 Parquet 원 종가를 쓴다. **매도 먼저, 매수 나중** |
| 수량 | 스크리닝 카드와 같은 규칙이다. 줄(코어·FIP1)마다 `Math.round(평가액 × 계좌 대비 비중 ÷ 신호일 원 종가)`, 같은 종목은 더한다. 평가액은 체결일 종가 기준 매매 전 값 |
| 비용 | 연구와 같은 값을 쓴다. 수수료 편도 0.015%(`FEE_PCT_PER_SIDE`), 슬리피지 편도 0.1%(`FIP1C_SLIP_K200`, 종가보다 불리한 체결가), 매도 증권거래세(그날 세율, `getSecuritiesTaxRate`) |
| 현금 부족 | 반올림으로 합이 100%를 조금 넘으면 "매매 뒤 비중 − 목표 비중"이 가장 큰 종목부터 1주씩 줄인다 |
| 종가 없음 | 체결일에 종가가 없는 종목(거래정지 등)은 매매하지 않고 그대로 둔다. 평가는 마지막 종가로 한다. 로그에 남긴다 |
| 분할·병합 | 조정 계수(`stock_price_adjustment_events` applied + FIP1C 가격 보정 중 기간 안의 것)만큼 보유 수량을 바꾼다. 병합으로 생긴 1주 미만은 그날 종가로 현금화한다 |
| 069500 | 비교용 원 종가(가격 기준, 분배금 제외). KRX Open API `etp/etf_bydd_trd`로 새 날짜마다 1회 받아 일별 행에 저장한다 |

계산은 `lib/fip1cVirtual.ts`(순수 함수, 테스트 `lib/fip1cVirtual.test.ts`)가 한다.

**매번 시작일부터 다시 계산한다.** 분할·병합 탐지는 주 1회라 늦게 들어올 수 있다. 다시 계산하면 그 전 날짜 기록도 맞게 고쳐진다.

**연구와 다른 점**(월 비교의 "그 밖"에 나타남):
- 연구 FIP1C는 코어가 5거래일 연속 상위 2위 밖이면 **달 중간에** 교체한다. 가상 포트폴리오는 월 1회 신호대로만 맞춘다.
- 연구는 코스피 시총 상위 200을 벗어난 종목을 팔 때 슬리피지를 0.2%로 잡는다. 가상은 모두 0.1%로 잡는다. 해당 종목이 드물어 차이는 작다.
- 수량은 카드처럼 신호일 종가로 정한다. 신호일과 체결일 사이에 분할·병합이 있으면 그 종목은 그달 목표 수량이 어긋난다. 분할이면 목표의 약 절반만 사고, 병합이면 현금 부족 줄이기에서 흡수된다. 다음 달 신호에서 바로잡힌다.

## 구성

| 항목 | 위치 |
| --- | --- |
| 상수 | `lib/fip1cVirtualConfig.ts` |
| 계산 | `lib/fip1cVirtual.ts` |
| 저장·화면 조회 | `lib/fip1cVirtualStorage.ts` |
| 배치 | `scripts/fip1c-virtual.ts`(`npm run fip1c:virtual`), `.github/workflows/fip1c-virtual.yml` |
| 화면 | 스크리닝(국내) "FIP1C 전략 후보" 카드 아래(`components/Fip1cVirtualPortfolio.tsx`). 데이터는 `/api/strategies/fip1c`의 `virtual` |
| 표 | 2026-12-16에 만든 빈 표를 재사용한다. `supabase/migrations/20261217100000_fip1c_virtual_portfolio.sql` |

## 기록 표

| 표 | 내용 |
| --- | --- |
| `fip1c_paper_orders` | `mode = virtual`, `phase = close`. 매매 1건이 1행이고 (mode, trade_date, code, side)가 고유하다. 열: 수량·계획 수량(줄이기 전), `close_price` 종가, `avg_price` 슬리피지 반영 체결가, `fill_vs_close_pct` 종가 대비 불리한 정도(%), `fee_est` 수수료, `tax_est` 매도세 |
| `fip1c_paper_daily` | 거래일마다 1행. 열: `total_eval` 평가액, `cash`(`d2_cash`도 같은 값), `stock_eval`, `buy_amt`·`sell_amt` 그날 매매 금액, `cost_amt` 수수료+세금+슬리피지, `holdings`(종목·수량·종가·평가액), `b069500_close` |
| `fip1c_paper_monthly` | 끝난 달마다 1행. 아래 "월별 비교". 다시 계산 결과로 upsert한다 |

- 용량: 연 1MB 안팎이고 삭제 없이 보관한다. 쓰기 전에 DB 0.4GB 가드를 확인한다.
- 다시 계산해서 없어진 매매 행은 지우지 않고 경고 로그만 남긴다.

## 월별 비교(연구 포워드 장부)

**비교 대상:** 연구 브랜치 `docs/research/fip1c-forward-log.csv`의 FIP1C·069500이다. 장부는 토요일 포워드 실행 때 갱신된다.

**구간:**
- 달 끝은 장부에서 그달 마지막 날짜다. 장부에 다음 달 날짜가 생겨야 끝난 달로 본다. 가상 기록(시세 자료)이 그 날짜까지 와 있어야 비교한다.
- 시작점은 가상 첫날(2027-01-04) 종가, 매매 뒤 값이다. 장부도 같은 날 종가에서 시작한다.

**저장하는 값:**
- 그달 수익: 가상, 포워드 FIP1C, 069500.
- 누적 수익.
- 누적 차이 연환산: `((1 + 가상 누적) ÷ (1 + 포워드 누적))^(12 ÷ 개월 수) − 1`. 절댓값이 **1%p 이상이면 `alert`**.
- 분해(그달 값, 누적 아님 — 누적은 월 행을 더해서 본다):
  - `rounding_pp`: 가상 − 같은 규칙을 소수 주로 계산한 가상. 1주 반올림과 남는 현금의 효과다.
  - `other_pp`: 소수 주 가상 − 포워드. 코어 달 중간 교체, 슬리피지 근사, 자료 차이 등이다.
  - `cost_pct`: 그달 비용(수수료·세금·슬리피지) ÷ 월초 평가액.
  - `gap_pp`: `rounding_pp` + `other_pp`.

## 일정

| 시각(KST) | 하는 일 |
| --- | --- |
| 체결일 11:10 | FIP1C 신호 배치가 신호 행을 만든다(`trigger-fip1c-signal`) |
| 다음 거래일 10:00 | 시장 국면 배치가 연도별 Parquet에 체결일 종가를 넣는다 |
| 평일 12:40 | `fip1c-virtual.yml`(GitHub schedule)이 시작일부터 다시 계산해 저장한다 |

- 몇 시간 밀려도 결과는 같아 pg_cron을 쓰지 않는다.
- 2027-01-04 전에는 신호가 없어 기록 없이 끝난다.

## 수동 실행

Actions → "FIP1C 가상 포트폴리오" → Run workflow.
- `dry_from` 비움: 정상 실행(저장).
- `dry_from = YYYY-MM-DD`: 그 체결일부터 저장 없이 계산만 한다(DB 쓰기 0). 실데이터 확인용이다.

## 실패했을 때

| 증상 | 확인할 것 |
| --- | --- |
| 화면에 "마지막 갱신 실패" | `schedule_scrape_status` source `FIP1C_PAPER`의 `last_error`와 워크플로 로그를 본다. 다음 실행이 처음부터 다시 계산하므로 원인을 고친 뒤 수동 실행하면 된다 |
| "시세 자료에 첫 체결일 종가가 아직 없음" | 정상이다(Parquet 갱신 전). 다음 날 채워진다 |
| 069500 비교가 비어 있음 | `KRX_API_KEY` 또는 KRX 응답을 확인한다. 다음 실행에서 빈 날짜만 다시 받는다 |

## 되돌리기

1. 예약 끄기: `.github/workflows/fip1c-virtual.yml`의 `schedule:` 두 줄을 지우는 PR을 병합한다.
2. 화면에서 빼기: `components/Fip1cCandidates.tsx`에서 `<Fip1cVirtualPortfolio …/>` 한 줄을 지운다.
3. 기록 표는 지우지 않는다. 지워야 하면 사용자 확인 뒤 새 마이그레이션으로 한다.
4. 코드 제거가 필요하면 위 "구성" 표의 파일과 `package.json`의 `fip1c:virtual`, `test:fip1c`의 `lib/fip1cVirtual.test.ts`를 지운다.
