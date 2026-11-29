-- 미국 시장 스크리닝 일시 중지(운영 작업, 사용자 요청 2026-11-29). 삭제하지 않고 pg_cron 잡만 비활성화한다.
-- 대상은 20260827040000_add_us_screening_dispatch_cron.sql이 등록한 미국 전용 잡 2개뿐이다
-- (trigger-us-screening-edt / trigger-us-screening-est). 한국 스크리닝·금리·시장 국면·KODEX 잡은 건드리지 않는다.
-- 잡 이름으로 찾으므로 jobid를 몰라도 되고, 잡이 없거나 이미 비활성이어도 오류 없이 지나간다(재실행 안전).
-- 적용 로그의 notice에 jobid·원래 일정이 찍힌다 — docs/ops/us-screening-pause.md의 복원 표에 옮겨 적는다.
-- 복원: 같은 문서의 SQL(active := true).
do $$
declare
  r record;
  n int := 0;
begin
  for r in
    select jobid, jobname, schedule, active
    from cron.job
    where jobname in ('trigger-us-screening-edt', 'trigger-us-screening-est')
    order by jobname
  loop
    n := n + 1;
    raise notice 'US screening pause: jobid=% name=% schedule=% was_active=%', r.jobid, r.jobname, r.schedule, r.active;
    perform cron.alter_job(r.jobid, active := false);
  end loop;
  if n = 0 then
    raise warning 'US screening pause: 대상 pg_cron 잡(trigger-us-screening-edt/est)을 찾지 못했다. 이미 지워졌거나 이름이 다르다 — 수동 확인 필요';
  end if;
end;
$$;
