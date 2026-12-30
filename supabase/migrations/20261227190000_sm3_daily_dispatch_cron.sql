-- SM3 소액 8종목(관찰) 일일 기록(.github/workflows/sm3-daily.yml)을 평일 11:30 KST에 pg_cron이 workflow_dispatch로 부른다.
-- 이유: SM3 주문은 그날 종가에 체결하는 규칙인데(월말 신호 → 다음 거래일, 손절 → 신호 다음 거래일), GitHub schedule(12:55 KST 예약)은
-- 실제로 18:59~20:09 KST에 시작했다(2026-12-17~12-25, SM3 4회·FIP1C 가상 7회 모두). 그러면 그날 주문이 장이 끝난 뒤에야 화면에 나온다.
-- 11:30인 이유: 가격 파일 갱신(시장 국면 배치, 10:00 KST)과 FIP1C 월간 신호(11:10 KST)가 끝난 뒤, 장 마감 전.
-- 하루에 두 번 돌아도 같은 매매를 다시 넣지 않는다(scripts/sm3-daily.ts가 이미 있는 (날짜·종목·방향)을 건너뜀).
-- 선행 조건: GITHUB_ACTIONS_PAT Vault 시크릿(이미 존재, 다른 배치가 사용 중). 되돌리기: docs/ops/sm3-observe.md.
create or replace function public.trigger_sm3_daily_dispatch()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_token text;
begin
  -- 캘린더에 없는 날은 개장으로 본다(다른 배치와 같은 규칙).
  if not coalesce((select is_open from public.krx_trading_calendar where trade_date = v_today), true) then
    raise notice '오늘(KST)은 휴장일이라 SM3 일일 기록 워크플로 트리거를 건너뜁니다.';
    return;
  end if;

  select decrypted_secret into v_token
  from vault.decrypted_secrets
  where name = 'GITHUB_ACTIONS_PAT'
  limit 1;

  if v_token is null then
    raise warning 'GITHUB_ACTIONS_PAT 시크릿이 없어 SM3 일일 기록 워크플로 트리거를 건너뜁니다.';
    return;
  end if;

  perform net.http_post(
    url := 'https://api.github.com/repos/JangNode/stockfolio/actions/workflows/sm3-daily.yml/dispatches',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || v_token,
      'Accept', 'application/vnd.github+json',
      'Content-Type', 'application/json',
      'X-GitHub-Api-Version', '2022-11-28'
    ),
    body := jsonb_build_object('ref', 'main')
  );
end;
$$;

revoke execute on function public.trigger_sm3_daily_dispatch() from public, anon, authenticated;

-- 평일(월~금) 02:30 UTC = 11:30 KST. 같은 이름으로 다시 부르면 기존 잡을 갱신한다(중복 등록 없음).
select cron.schedule(
  'trigger-sm3-daily',
  '30 2 * * 1-5',
  $$select public.trigger_sm3_daily_dispatch();$$
);

do $$
declare
  r record;
begin
  for r in select jobid, jobname, schedule, active from cron.job where jobname = 'trigger-sm3-daily' loop
    raise notice 'SM3 cron: jobid=% name=% schedule=% active=%', r.jobid, r.jobname, r.schedule, r.active;
  end loop;
end;
$$;
