-- FIP1C 앱 내부 가상 포트폴리오(사용자 지정 2026-12-17, 외부 주문 없음). 운영 문서: docs/ops/fip1c-virtual-portfolio.md
-- 2026-12-16에 만든 빈 표 fip1c_paper_orders·daily·monthly(20261216140000)를 지우지 않고 재사용한다.
-- - fip1c_paper_orders: 가상 매매 행 mode = 'virtual', phase = 'close'를 허용하고, 다시 계산해도 같은 매매가 한 행이 되도록 (mode, trade_date, code, side) 고유.
-- - fip1c_paper_daily: 069500 원 종가 열(비교용).
-- 용량(RULES.md 3번): 매매 월 30~70행, 일별 연 약 250행(행당 약 3KB, 보유 jsonb), 월별 월 1행 — 연 1MB 안팎, 삭제 없음.
-- 쓰기는 scripts/fip1c-virtual.ts(service_role)만. 표에는 select 정책이 없고 화면은 /api/strategies/fip1c로 읽는다.

alter table public.fip1c_paper_orders drop constraint if exists fip1c_paper_orders_mode_check;
alter table public.fip1c_paper_orders
  add constraint fip1c_paper_orders_mode_check check (mode in ('trade', 'test', 'virtual'));

alter table public.fip1c_paper_orders drop constraint if exists fip1c_paper_orders_phase_check;
alter table public.fip1c_paper_orders
  add constraint fip1c_paper_orders_phase_check check (phase in ('auction', 'after_hours', 'test', 'external', 'close'));

create unique index if not exists fip1c_paper_orders_mode_date_code_side_key
  on public.fip1c_paper_orders (mode, trade_date, code, side);

alter table public.fip1c_paper_daily add column if not exists b069500_close numeric;
