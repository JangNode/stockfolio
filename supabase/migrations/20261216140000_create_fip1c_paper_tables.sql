-- FIP1C KIS 모의투자 매매 검증 기록 표와 체결일 예약(사용자 승인 2026-12-16, 병합·적용 위임).
-- scripts/fip1c-paper.ts가 KIS 모의투자 계좌(모의 도메인만)로 주문하고 결과를 쌓는다. 운영 문서·되돌리기: docs/ops/fip1c-paper-trading.md
--
-- 행 수·용량(RULES.md 3번): 주문 월 30~70행(행당 약 0.3KB), 일별 연 약 250행(행당 약 3KB: 보유 32종목 jsonb), 월별 월 1행.
-- 합쳐 연 1MB 안팎이라 삭제 없이 모두 보관한다(사용자 지정 "삭제 없음"). 배치가 쓰기 전에 DB 크기 0.4GB 가드를 확인한다.
-- 다른 운영 결과 표와 같이 RLS만 켜고 select 정책을 추가하지 않는다(service_role만 읽고 씀).
create table public.fip1c_paper_orders (
  id bigint generated always as identity primary key,
  trade_date date not null,
  -- trade: 체결일 주문, test: 경로 확인용 시험 주문
  mode text not null check (mode in ('trade', 'test')),
  -- auction: 종가 동시호가, after_hours: 장후 시간외 종가 재시도, test: 시험, external: 이 배치가 내지 않았지만 계좌 체결 내역에 있던 주문
  phase text not null check (phase in ('auction', 'after_hours', 'test', 'external')),
  side text not null check (side in ('buy', 'sell')),
  code text not null,
  name text not null,
  qty integer not null,
  -- 주문 계획 수량(현금이 모자라 일부만 동시호가에 넣었을 때 원래 수량)
  planned_qty integer,
  -- KIS ORD_DVSN: 00 지정가, 01 시장가, 06 장후 시간외
  ord_dvsn text not null,
  limit_price numeric,
  -- 접수 여부와 KIS 응답(msg_cd msg1) 또는 내지 않은 이유
  ok boolean not null,
  odno text,
  msg text,
  ordered_at timestamptz not null,
  signal_date date,
  filled_qty integer,
  avg_price numeric,
  -- 그날 종가와 체결가 차이(%, 양수 = 종가보다 불리)
  close_price numeric,
  fill_vs_close_pct numeric,
  -- 추정 수수료(체결 금액 × 0.015%)·매도세(체결 금액 × 그날 세율). 계좌가 보고한 실제 합계는 fip1c_paper_daily.cost_amt
  fee_est numeric,
  tax_est numeric,
  updated_at timestamptz not null default now()
);
create index fip1c_paper_orders_trade_date_idx on public.fip1c_paper_orders (trade_date);

create table public.fip1c_paper_daily (
  trade_date date primary key,
  -- KIS 잔고 조회 output2: 총평가금액·예수금총금액·D+2 예수금·유가평가금액·금일 매수·매도·제비용
  total_eval numeric not null,
  cash numeric not null,
  d2_cash numeric not null,
  stock_eval numeric not null,
  buy_amt numeric not null,
  sell_amt numeric not null,
  cost_amt numeric not null,
  -- [{code, name, qty, avg_price, close, eval}]
  holdings jsonb not null,
  recorded_at timestamptz not null default now()
);

create table public.fip1c_paper_monthly (
  month_end date primary key,
  start_date date not null,
  paper_ret_pct numeric not null,
  -- 포워드 장부(연구 브랜치 docs/research/fip1c-forward-log.csv) 같은 구간 FIP1C·069500
  fwd_fip1c_ret_pct numeric not null,
  fwd_b069500_ret_pct numeric not null,
  paper_cum_pct numeric not null,
  fwd_fip1c_cum_pct numeric not null,
  fwd_b069500_cum_pct numeric not null,
  -- 모의 누적 ÷ 포워드 누적의 연환산 차이(%p). 절댓값 1%p 이상이면 alert
  gap_ann_pp numeric not null,
  alert boolean not null,
  -- {gap_pp, fill_pp, cost_pp, qty_other_pp, avg_cash_pct, unfilled_orders}
  decomposition jsonb not null,
  recorded_at timestamptz not null default now()
);

alter table public.fip1c_paper_orders enable row level security;
alter table public.fip1c_paper_daily enable row level security;
alter table public.fip1c_paper_monthly enable row level security;

-- 마지막 성공/시도 시각은 기존 수집 상태 표를 재사용한다. 허용 값은 마지막으로 이 제약을 바꾼
-- 20261216120000_create_fip1c_tables.sql의 ('FOMC','MPC','KRX_CALENDAR','MARKET_REGIME','KODEX_SECTOR','FIP1C')에 'FIP1C_PAPER'를 더한 것이다 —
-- 이전 값 하나라도 빠지면 기존 행이 제약을 어겨 적용이 실패하므로 다음에 바꿀 때도 앞선 값을 모두 포함해야 한다.
alter table public.schedule_scrape_status drop constraint if exists schedule_scrape_status_source_check;
alter table public.schedule_scrape_status
  add constraint schedule_scrape_status_source_check
  check (source in ('FOMC', 'MPC', 'KRX_CALENDAR', 'MARKET_REGIME', 'KODEX_SECTOR', 'FIP1C', 'FIP1C_PAPER'));

insert into public.schedule_scrape_status (source) values ('FIP1C_PAPER') on conflict do nothing;

-- 체결일 판정은 FIP1C 신호 예약과 같은 함수(fip1c_should_dispatch: 그달 첫 거래일)를 쓴다.
create or replace function public.trigger_fip1c_paper_trade_dispatch()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text;
begin
  if not public.fip1c_should_dispatch((now() at time zone 'Asia/Seoul')::date) then
    raise notice '오늘(KST)은 휴장일이거나 그 달 첫 거래일이 아니라 FIP1C 모의 매매 트리거를 건너뜁니다.';
    return;
  end if;

  select decrypted_secret into v_token
  from vault.decrypted_secrets
  where name = 'GITHUB_ACTIONS_PAT'
  limit 1;

  if v_token is null then
    raise warning 'GITHUB_ACTIONS_PAT 시크릿이 없어 FIP1C 모의 매매 트리거를 건너뜁니다.';
    return;
  end if;

  perform net.http_post(
    url := 'https://api.github.com/repos/JangNode/stockfolio/actions/workflows/fip1c-paper.yml/dispatches',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || v_token,
      'Accept', 'application/vnd.github+json',
      'Content-Type', 'application/json',
      'X-GitHub-Api-Version', '2022-11-28'
    ),
    body := jsonb_build_object('ref', 'main', 'inputs', jsonb_build_object('mode', 'trade'))
  );
end;
$$;

revoke execute on function public.trigger_fip1c_paper_trade_dispatch() from public, anon, authenticated;

-- 평일 06:05 UTC = 15:05 KST. 워크플로가 15:19에 현재가를 읽고 15:20 종가 동시호가에 주문한다.
-- 국내 스크리닝(14:30 KST)·FIP1C 신호(11:10 KST)와 겹치지 않는다. 되돌리기: docs/ops/fip1c-paper-trading.md
select cron.schedule(
  'trigger-fip1c-paper-trade',
  '5 6 * * 1-5',
  $$select public.trigger_fip1c_paper_trade_dispatch();$$
);

do $$
declare
  r record;
begin
  for r in select jobid, jobname, schedule, active from cron.job where jobname = 'trigger-fip1c-paper-trade' loop
    raise notice 'FIP1C paper cron: jobid=% name=% schedule=% active=%', r.jobid, r.jobname, r.schedule, r.active;
  end loop;
end;
$$;
