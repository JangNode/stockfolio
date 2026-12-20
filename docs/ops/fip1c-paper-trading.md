# FIP1C KIS 모의투자 주문 방식 — 중단 기록

## 경과

- **2026-12-16: 구현.** PR #521(`c7ce21c`)로 KIS 모의투자 계좌에 FIP1C 주문을 내는 배치를 만들었다. 같은 날 마이그레이션 `20261216140000_create_fip1c_paper_tables.sql`을 적용했다.
- **2026-12-17: 중단(사용자 결정).** 이 방식은 쓰지 않는다. 대신 앱 자체 스크리닝 신호로 앱 안에서 가상 매매를 기록한다. 외부 주문은 없다.
- **실제 주문:** 한 건도 나가지 않았다.
  - 예약했던 시험 주문(12-17 09:12)은 실행 전에 취소했다.
  - `fip1c-paper.yml`은 한 번도 실행되지 않았다. 같은 날 GitHub에서 비활성으로 바꾼 뒤 지웠다.
  - KIS 모의투자 API 호출은 없었다.

## 되돌린 것(이 PR)

| 항목 | 처리 |
| --- | --- |
| 모의투자 클라이언트·가드·배치 | 삭제 |
| 워크플로 `fip1c-paper.yml` | 삭제 |
| `package.json` `test:fip1c-paper`·`fip1c:paper` | 삭제 |
| pg_cron `trigger-fip1c-paper-trade`(`5 6 * * 1-5`) | 마이그레이션 `20261217090000_disable_fip1c_paper_trade_cron.sql`로 active = false. 지우지는 않았다 |

삭제한 코드 파일:
- `lib/kisPaper.ts`
- `lib/fip1cPaper.ts`
- `lib/fip1cPaper.test.ts`
- `lib/fip1cPaperConfig.ts`
- `lib/fip1cPaperStorage.ts`
- `scripts/fip1c-paper.ts`

## 남겨 둔 것

| 항목 | 상태 |
| --- | --- |
| 표 `fip1c_paper_orders`·`fip1c_paper_daily`·`fip1c_paper_monthly` | 삭제하지 않는다. 2026-12-20부터 AI 모의투자 계좌가 `paper_*` 표를 쓰므로 더 쓰지 않는다(`docs/ops/fip1c-virtual-portfolio.md`) |
| 함수 `public.trigger_fip1c_paper_trade_dispatch()` | 남김(public·anon·authenticated 실행 권한 없음). 잡이 꺼져 있고 호출할 워크플로도 없다 |
| `schedule_scrape_status` source `FIP1C_PAPER` | 허용값으로만 남음 |
| GitHub Secrets `KIS_PAPER_*` | 이 저장소는 더 이상 읽지 않는다. 등록했다면 지워도 된다 |

## 확인·정리 SQL(필요할 때, Supabase SQL Editor 또는 새 마이그레이션)

잡 상태 확인:

```sql
select jobid, jobname, schedule, active from cron.job where jobname = 'trigger-fip1c-paper-trade';
```

잡과 함수를 완전히 지우려면:

```sql
select cron.unschedule('trigger-fip1c-paper-trade');
drop function if exists public.trigger_fip1c_paper_trade_dispatch();
```

표 삭제는 사용자 확인 뒤 새 마이그레이션으로만 한다.
