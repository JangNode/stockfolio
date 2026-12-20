# FIP1C 가상 포트폴리오 운영 문서

FIP1C 신호대로 **앱 안에서 가상 매매**를 기록한다. 외부 주문은 없다. 사용자 결정은 2026-12-17이다. KIS 모의투자 주문 방식(`docs/ops/fip1c-paper-trading.md`)을 대신한다. 검증용 기록이며 매매 권유가 아니다.

**2026-12-20부터 기존 앱 구조에 연결돼 있다.**
- **전략 관리·스크리닝:** "FIP1C 코어+꾸준한 상승 (월간)"(`strategies.rule_type = fip1c_monthly`, 국내)이 등록돼 있다. 스크리닝(국내)에서 이 전략을 고르면 월말 신호 결과(`components/Fip1cCandidates.tsx`)가 나온다. 스크리닝 배치는 이 행을 돌리지 않는다(`lib/strategyVersions.ts` 계보 밖).
- **AI 모의투자:** "FIP1C" 계좌(`paper_portfolios.style = fip1c`, 시작 1억 원, 국내 전용)에 기록한다. 개요에 계좌 카드가, 전략 상세에 요약(`components/Fip1cVirtualPortfolio.tsx`)·보유·전략 조건이 나온다. 매일 도는 AI 모의투자 배치(`scripts/paper-trade.ts`)는 이 계좌를 건드리지 않는다(`lib/paperStyles.ts`의 `PAPER_STYLE_ORDER`에 없음).
- **이전 표:** 2026-12-16~17에 만든 `fip1c_paper_*` 표와 월별 포워드 비교(`fip1c_paper_monthly`)는 더 쓰지 않는다. 비어 있고 지우지 않았다.
- 새로 가입하는 사용자의 전략 목록에는 이 행이 자동으로 생기지 않는다(기존 시드 전략과 같은 한계).

## 규칙

| 항목 | 내용 |
| --- | --- |
| 시작 | 2026-12-30 신호 → **2027-01-04 종가 체결**부터. 시작 금액 **1억 원**(`lib/fip1cVirtualConfig.ts`) |
| 체결 | 매월 FIP1C 신호(`fip1c_signals`)의 체결 예정일 종가. 앱 연도별 Parquet 원 종가를 쓴다. **매도 먼저, 매수 나중** |
| 수량 | 스크리닝 카드와 같은 규칙이다. 줄(코어·FIP1)마다 `Math.round(평가액 × 계좌 대비 비중 ÷ 신호일 원 종가)`, 같은 종목은 더한다. 평가액은 체결일 종가 기준 매매 전 값 |
| 비용 | 연구와 같은 값을 쓴다. 수수료 편도 0.015%(`FEE_PCT_PER_SIDE`), 슬리피지 편도 0.1%(`FIP1C_SLIP_K200`, 종가보다 불리한 체결가), 매도 증권거래세(그날 세율, `getSecuritiesTaxRate`) |
| 현금 부족 | 반올림으로 합이 100%를 조금 넘으면 "매매 뒤 비중 − 목표 비중"이 가장 큰 종목부터 1주씩 줄인다 |
| 종가 없음 | 체결일에 종가가 없는 종목(거래정지 등)은 매매하지 않고 그대로 둔다. 평가는 마지막 종가로 한다. 로그에 남긴다 |
| 거래 종료 | 상장폐지 등으로 자료 끝까지 다시 거래되지 않고, 마지막 종가가 자료 끝보다 14일(`FIP1C_ENDED_GRACE_DAYS`) 넘게 앞선 종목은 연구 소멸 규칙을 따른다. 마지막 종가 다음 거래일에 마지막 원 종가로 청산(매도 비용 차감)한다. 단 마지막 20거래일 중 거래정지 5일 이상이거나 마지막 원 종가 1,000원 미만이면 전액 손실로 본다(`FIP1C_VANISH_*`). 로그에 남긴다 |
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
| 상수 | `lib/fip1cVirtualConfig.ts`, 전략 이름·rule_type `lib/fip1cConfig.ts`, 계좌 스타일 `lib/paperStyles.ts` |
| 계산 | `lib/fip1cVirtual.ts` |
| 저장 | `lib/fip1cVirtualStorage.ts` |
| 배치 | `scripts/fip1c-virtual.ts`(`npm run fip1c:virtual`), `.github/workflows/fip1c-virtual.yml` |
| 화면 | 스크리닝 전략 선택(`components/Screening.tsx`) → `components/Fip1cCandidates.tsx`, 전략 관리 카드(`components/StrategyManager.tsx`), AI 모의투자(`components/PaperTrading.tsx`) |
| 표·시드 | `supabase/migrations/20261220100000_fip1c_strategy_and_paper_account.sql` |

## 기록 표(AI 모의투자 FIP1C 계좌)

| 표 | 내용 |
| --- | --- |
| `paper_daily_snapshots` | 거래일마다 1행. `equity` 평가액, `cash`, `holdings_value`, 일간·누적 수익률(%, 누적은 시작 금액 대비), `benchmark_close` 069500 종가. (계좌, 날짜) 고유 |
| `paper_trades` | 매매 원장. 체결가 = 슬리피지 반영가, `realized_pnl` = 받은 금액 − 수수료 − 세금 − 평단가 × 수량(매도), `traded_at` = 체결일 15:30 KST. 다시 계산해도 이미 있는 (체결일, 종목, 구분) 행은 건드리지 않고 새 행만 추가한다 |
| `paper_positions` | 지금 보유. 평단가(분할·병합 반영), `last_price` 마지막 종가. 이 계좌 행만 지금 보유에 맞춰 갱신·정리한다(현재 상태 표) |
| `paper_portfolios.cash` | 마지막 날 현금 |

- 용량: 연 1MB 안팎이다. 쓰기 전에 DB 0.4GB 가드를 확인한다.
- 다시 계산해서 없어진 매매 행은 지우지 않고 경고 로그만 남긴다.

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
| 워크플로 실패 | 워크플로 로그와 `schedule_scrape_status` source `FIP1C_PAPER`의 `last_error`를 본다. 다음 실행이 처음부터 다시 계산하므로 원인을 고친 뒤 수동 실행하면 된다 |
| "FIP1C 계좌·전략 행이 없음" | 마이그레이션 `20261220100000`이 적용됐는지 확인한다 |
| "시세 자료에 첫 체결일 종가가 아직 없음" | 정상이다(Parquet 갱신 전). 다음 날 채워진다 |
| 069500 비교가 비어 있음 | `KRX_API_KEY` 또는 KRX 응답을 확인한다. 다음 실행에서 빈 날짜만 다시 받는다 |

## 되돌리기

1. 예약 끄기: `.github/workflows/fip1c-virtual.yml`의 `schedule:` 두 줄을 지우는 PR을 병합한다.
2. 화면에서 빼기: `lib/paperStyles.ts`의 `PAPER_DISPLAY_STYLE_ORDER`에서 `FIP1C_PAPER_STYLE`을 빼면 AI 모의투자에서 계좌가 사라진다. 스크리닝 선택 목록은 `components/StrategyManager.tsx`의 `fetchStrategyRows`에서 FIP1C 행을 통과시키는 부분을 뺀다.
3. 기록 행은 지우지 않는다. 지워야 하면 사용자 확인 뒤 새 마이그레이션으로 한다.
