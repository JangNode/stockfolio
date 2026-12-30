-- 국내 일별 시세의 기본 자료가 KRX Open API에서 금융위원회(공공데이터포털)로 바뀌면서 평일 배치 시각을 뒤로 옮긴다.
-- 이유: 금융위원회 자료는 다음 영업일 13시 이후에 올라온다고 안내돼 있다(실측 2026-12-28~30은 08:13~11:56 이전). 그날 종가에 체결하는
-- 신호라 장 마감(15:30) 전에 끝나야 하고, 서버에 연결하지 못하면 10분 간격으로 최대 3회 다시 돈다(한 작업에 최대 약 31분).
--   시장 국면(가격 파일 갱신 포함) 13:00 → FIP1C·KODEX 업종 13:35 → SM3 14:00 KST
-- 잡 이름으로 찾아 시각만 바꾼다(명령·활성 여부는 그대로). 되돌리기: 아래 표의 예전 시각으로 같은 방식의 새 마이그레이션을 추가한다.
--   trigger-market-regime '0 1 * * 1-5', trigger-kodex-sector-signal '0 1 * * 1-5', trigger-fip1c-signal '10 2 * * 1-5', trigger-sm3-daily '30 2 * * 1-5'
do $$
declare
  t record;
  j record;
begin
  for t in
    select * from (values
      ('trigger-market-regime', '0 4 * * 1-5'),
      ('trigger-fip1c-signal', '35 4 * * 1-5'),
      ('trigger-kodex-sector-signal', '35 4 * * 1-5'),
      ('trigger-sm3-daily', '0 5 * * 1-5')
    ) as v(jobname, new_schedule)
  loop
    select jobid, schedule, active into j from cron.job where jobname = t.jobname;
    if not found then
      -- 하나라도 없으면 전체를 되돌린다(일부만 옮기면 순서가 어긋난다).
      raise exception 'pg_cron 잡 %을(를) 찾지 못했다', t.jobname;
    end if;
    perform cron.alter_job(j.jobid, schedule := t.new_schedule);
    raise notice 'reschedule: jobid=% name=% % -> % active=%', j.jobid, t.jobname, j.schedule, t.new_schedule, j.active;
  end loop;
end;
$$;
