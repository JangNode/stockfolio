# 미국 시장 스크리닝 일시 중지 / 복원

사용자 요청(2026-11-29)으로 미국 시장 스크리닝을 일시 중지한다. **삭제는 하지 않는다** — 일정만 비활성화하며 코드·테이블·데이터·Storage는 그대로다. 한국 시장 스크리닝·운영 코드와 데이터는 건드리지 않는다.

- 중지 일시: **2026-11-30(정확한 시각 미기록)**
- 현재 상태: **적용 완료(2026-11-30, SQL Editor 직접 실행, 두 잡 active=false 확인)** — 경위는 아래 "적용 경위" 참고

## 중지한 항목 (미국 전용)

| 항목 | 종류 | 원래 일정 | 중지 방법 | jobid |
|---|---|---|---|---|
| `trigger-us-screening-edt` | Supabase pg_cron | `0 19 * * 1-5` (UTC, 서머타임 시 뉴욕 15:00) | `cron.alter_job(jobid, active := false)` | 2 |
| `trigger-us-screening-est` | Supabase pg_cron | `0 20 * * 1-5` (UTC, 표준시 시 뉴욕 15:00) | 위와 같음 | 3 |

두 잡은 `public.trigger_us_screening_dispatch(schedule_cron)`을 호출해 GitHub Actions `screening-us.yml`을 `workflow_dispatch`로 띄운다. 이 워크플로는 **미국 스크리닝(`npm run screen:us-stocks`) + 미국 AI 모의투자(`PAPER_TRADE_MARKET=US npm run paper:trade`)** 두 스텝이라 잡이 멈추면 둘 다 멈춘다(미국 모의 계좌 평가·매매도 정지, 보유 종목·현금은 그대로 보존).

### 건드리지 않은 것
- `.github/workflows/screening-us.yml`: `schedule` 트리거가 원래 없다(pg_cron이 유일한 예약 주체). 워크플로를 disable하면 수동 실행(`workflow_dispatch`)까지 막히므로 하지 않았다 → **수동 실행은 그대로 가능**(`schedule_cron` 입력을 비우면 서머타임 가드 없이 항상 실행).
- Vercel cron: 없음(`vercel.json`은 `ignoreCommand`만 있다). 변경 불필요.

## 복원 방법

Supabase SQL Editor(또는 새 마이그레이션)에서 실행한다. 이름으로 찾으므로 jobid를 몰라도 된다.

```sql
select cron.alter_job(jobid, active := true)
from cron.job
where jobname in ('trigger-us-screening-edt', 'trigger-us-screening-est');
```

복원 후 확인 쿼리(두 행이 모두 `active = true`이고 일정이 위 표의 원래 일정과 같아야 한다 — `trigger-us-screening-edt` `0 19 * * 1-5`, `trigger-us-screening-est` `0 20 * * 1-5`):

```sql
select jobid, jobname, schedule, active from cron.job where jobname like 'trigger-us-screening-%';
```

복원 후 바로 한 번 돌려 보려면 GitHub Actions → "US Stock Screening Batch" → Run workflow(`schedule_cron` 비움). 일정이 사라졌거나 이름이 바뀐 경우의 재등록 SQL은 `supabase/migrations/20260827040000_add_us_screening_dispatch_cron.sql` 하단의 `cron.schedule(...)` 두 문장 그대로다.

복원 뒤 유의: 중지 기간의 미국 스크리닝 결과·모의투자 평가는 비어 있다(소급 계산 없음). 모의 계좌는 중지 직전 상태에서 이어진다.

## 공용 항목 — 미국 부분만 건너뛰게 하려면 (변경하지 않음)

| 공용 항목 | 미국과의 관계 | 건너뛰려면 |
|---|---|---|
| KIS 키·토큰(`KIS_APP_KEY/SECRET`, `lib/kis.ts`) | 국내·해외 시세 호출 공용 | 변경 없음. 잡이 멈추면 미국 호출은 자연히 0 |
| `screening_results` / `screening_runs` / 전략·모의투자 테이블 | `market` 컬럼으로 KR/US 공용 | 변경 없음(미국 행은 그대로 남는다). 화면의 "마지막 스캔"은 시장 구분 없이 최신 1건이라 미국 화면에서도 한국 스캔 시각이 보인다(기존 동작) |
| `check-rate-announcement.yml` + `trigger-fomc-*`/`trigger-mpc-*` pg_cron | 미국 FOMC 금리 발표 확인(스크리닝 아님) | 이번 중지 범위 아님. 끄려면 `trigger-fomc-*` 8개만 비활성화하는 별도 요청 필요 |
| `sync-rate-schedules.yml`, `sync-central-bank-news.yml`, 시장 지표 화면 | 한·미 금리·뉴스 공용 | 해당 없음(스크리닝과 무관) |
| `screening.yml`(국내) | `PAPER_TRADE_MARKET=KR`만 처리, 미국 전략은 건너뜀(`screen-all-stocks.ts` 주석) | 변경 불필요 |

## 앱 화면

미국 스크리닝 화면은 코드상 빈 데이터로 오류를 내지 않는다(결과 쿼리가 빈 배열이면 빈 표). 다만 중지 중엔 저장된 마지막 결과가 갱신 없이 그대로 보여 최신으로 오인될 수 있다. 안내 문구 제안은 PR 설명 참고(승인 전 구현하지 않음).

## 적용 경위 (2026-11-30 기록)

- "Apply Supabase Migrations" 워크플로로 적용하려 했으나 두 번 실패했다. 1차: 최신 Supabase CLI가 `db push` 기본 대상을 로컬 스택으로 바꿔 연결 실패(run 46312415156) → `--remote` 추가(#502). 2차: 운영 대상 적용 전 확인을 요구하는데 Actions는 터미널이 아니라 중단(run 46318369717, "Nothing was changed") → `--yes` 추가.
- 그래서 마이그레이션 SQL(`20261129040000_pause_us_screening_cron.sql`의 `do $$ ... $$` 블록)을 **Supabase SQL Editor에서 직접 실행**해 적용했다. 이 방식은 **`schema_migrations`에 기록되지 않는다.**
- 따라서 이후 "Apply Supabase Migrations"를 실행하면 같은 마이그레이션이 **1회 재실행**된다. 이 SQL은 잡 이름으로 찾아 `active := false`만 하므로 **재실행해도 안전**하다(이미 비활성이어도 오류 없음). 재실행되면 `schema_migrations`에 기록돼 이후엔 다시 실행되지 않는다.
- 2026-11-30 사용자가 SQL Editor에서 두 잡 `active = false`를 확인했다.
- 2026-12-16 "Apply Supabase Migrations"(run 49775504433, CLI 3.6.0 고정 뒤)로 이 마이그레이션이 1회 재실행돼 `schema_migrations`에 기록됐다. 같은 날 읽기 전용 조회로 확인한 값: jobid 2 `trigger-us-screening-edt` `0 19 * * 1-5` active false, jobid 3 `trigger-us-screening-est` `0 20 * * 1-5` active false(위 표에 jobid 기입). 복원 SQL은 그대로 jobname 기준이라 jobid가 바뀌어도 동작한다.
