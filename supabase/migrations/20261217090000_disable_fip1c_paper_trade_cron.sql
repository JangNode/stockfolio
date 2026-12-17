-- FIP1C KIS 모의투자 주문 방식 중단(사용자 결정 2026-12-17): 앱 내부 가상 포트폴리오로 바꾼다.
-- 20261216140000_create_fip1c_paper_tables.sql이 등록한 pg_cron 'trigger-fip1c-paper-trade'를 지우지 않고 비활성(active = false)만 한다.
-- 호출 대상 워크플로(fip1c-paper.yml)도 같은 PR에서 지워져, 다시 켜도 아무 것도 실행되지 않는다.
-- 표(fip1c_paper_orders·daily·monthly)와 함수 trigger_fip1c_paper_trade_dispatch()는 남긴다(표는 비어 있음, 삭제 없음).
-- 되돌리기·확인: docs/ops/fip1c-paper-trading.md
do $$
declare
  r record;
begin
  for r in select jobid from cron.job where jobname = 'trigger-fip1c-paper-trade' loop
    perform cron.alter_job(job_id := r.jobid, active := false);
  end loop;
end;
$$;
