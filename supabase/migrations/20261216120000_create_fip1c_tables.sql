-- FIP1C(코어 40% + FIP1 60%) 전략 후보 운영 표와 월간 예약(사용자 승인 2026-12-16, 병합·적용 위임).
-- 정의는 연구 docs/research/fip1c-forward-freeze.md §1(동결 24b8947). scripts/fip1c-signal.ts가 매월 첫 거래일 오전에
-- 전월 마지막 거래일(신호일) 종가 기준 목표를 계산해 fip1c_signals에 한 행을 쓰고, 스크리닝 화면이
-- app/api/strategies/fip1c 라우트를 거쳐 읽는다. 검증 중인 후보(포워드 관찰 중)이며 매매 권유가 아니다.
--
-- 행 수·용량(RULES.md 3번): fip1c_signals 월 1행(행당 약 15~20KB: 목표 32종목 + 신호 순위 상위 60),
-- fip1c_kospi_month_end 월 1행(행당 약 8KB: 그 월말 KOSPI 종목 코드 900여 개 — 2026-10-23까지는 연구 수집 파일을 읽고
-- DB에 옮기지 않는다). 둘 다 연 300KB 안팎이라 보관 기간 정책을 두지 않는다. 배치가 쓰기 전에 DB 크기 0.4GB 가드를 확인한다.
-- 덮어쓰기·삭제 없음(같은 날짜 행이 있으면 배치가 건드리지 않음).
--
-- 다른 공유 전략 결과 표와 같이 RLS만 켜고 select 정책을 추가하지 않는다(service_role만 읽고 씀).
create table public.fip1c_signals (
  signal_date date primary key,
  -- 체결 예정일(신호 다음 거래일, 그날 종가) — 캘린더에 없으면 null
  exec_date date,
  -- 다음 신호일(다음 달 마지막 거래일) — 캘린더가 그 달을 덮지 않으면 null
  next_signal_date date,
  -- 계산에 쓴 가격 자료 마지막 거래일
  data_end date not null,
  first_signal_date date not null,
  prev_signal_date date,
  k200_count integer not null,
  valid_count integer not null,
  -- [{sleeve: core|fip1, code, name, weight(계좌 대비), weight_in_sleeve, close(신호일 원 종가), rank?, score?, kept?, is_new}]
  targets jsonb not null,
  -- 직전 신호 대비 [{sleeve, code, name}]
  added jsonb not null,
  removed jsonb not null,
  -- {holdings: [{code, name, weight_in_core}], pending: {sells, buys} | null, out_days: {code: n}}
  core_state jsonb not null,
  -- 신호 순위 상위 60 [{rank, code, name, score, k200_rank, selected}]
  candidates jsonb not null,
  computed_at timestamptz not null default now()
);

create table public.fip1c_kospi_month_end (
  trade_date date primary key,
  -- KRX 일별매매정보(stk_bydd_trd) 그날 KOSPI 상장 종목 단축코드
  codes text[] not null,
  fetched_at timestamptz not null default now()
);

alter table public.fip1c_signals enable row level security;
alter table public.fip1c_kospi_month_end enable row level security;

-- 마지막 성공/시도 시각은 기존 수집 상태 표를 재사용한다. 허용 source 값은 마지막으로 이 제약을 바꾼
-- 20261027120000_create_kodex_sector_tables.sql의 ('FOMC','MPC','KRX_CALENDAR','MARKET_REGIME','KODEX_SECTOR')에 'FIP1C'를 더한 것이다 —
-- 이전 값 하나라도 빠지면 기존 행이 제약을 어겨 적용이 실패하므로 다음에 바꿀 때도 앞선 값을 모두 포함해야 한다.
alter table public.schedule_scrape_status drop constraint if exists schedule_scrape_status_source_check;
alter table public.schedule_scrape_status
  add constraint schedule_scrape_status_source_check
  check (source in ('FOMC', 'MPC', 'KRX_CALENDAR', 'MARKET_REGIME', 'KODEX_SECTOR', 'FIP1C'));

insert into public.schedule_scrape_status (source) values ('FIP1C') on conflict do nothing;

-- 첫 거래일 판정(docs/kodex-sector/pg_cron_register.sql의 kodex_sector_should_dispatch와 같은 규칙): 오늘(KST)이 krx_trading_calendar상
-- 개장일이고(캘린더에 없으면 개장으로 간주), 직전 개장일(10일 안)이 이번 달보다 이른 달일 때만 true. 직전 개장일을 캘린더에서 못 찾으면
-- (매년 초 캘린더가 오늘부터로 교체돼 전년도 말일이 없는 1월 첫 거래일) true로 보내고 최종 판정은 scripts/fip1c-signal.ts가 한다.
create or replace function public.fip1c_should_dispatch(p_date date)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select is_open from public.krx_trading_calendar where trade_date = p_date), true)
    and coalesce(
      (select date_trunc('month', max(trade_date)::timestamp) < date_trunc('month', p_date::timestamp)
         from public.krx_trading_calendar
        where is_open and trade_date < p_date and trade_date >= p_date - 10),
      true);
$$;

revoke execute on function public.fip1c_should_dispatch(date) from public, anon, authenticated;

create or replace function public.trigger_fip1c_signal_dispatch()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text;
begin
  if not public.fip1c_should_dispatch((now() at time zone 'Asia/Seoul')::date) then
    raise notice '오늘(KST)은 휴장일이거나 그 달 첫 거래일이 아니라 FIP1C 신호 워크플로 트리거를 건너뜁니다.';
    return;
  end if;

  select decrypted_secret into v_token
  from vault.decrypted_secrets
  where name = 'GITHUB_ACTIONS_PAT'
  limit 1;

  if v_token is null then
    raise warning 'GITHUB_ACTIONS_PAT 시크릿이 없어 FIP1C 신호 워크플로 트리거를 건너뜁니다.';
    return;
  end if;

  perform net.http_post(
    url := 'https://api.github.com/repos/JangNode/stockfolio/actions/workflows/fip1c-signal.yml/dispatches',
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

revoke execute on function public.trigger_fip1c_signal_dispatch() from public, anon, authenticated;

-- 평일(월~금) 02:10 UTC = 11:10 KST. 국내 스크리닝(14:30 KST)·시장 국면(10:00 KST)·KODEX(10:00 KST)와 겹치지 않는다.
-- 같은 이름으로 다시 부르면 기존 잡을 갱신한다(중복 등록 없음). 되돌리기: docs/ops/fip1c-screening.md.
select cron.schedule(
  'trigger-fip1c-signal',
  '10 2 * * 1-5',
  $$select public.trigger_fip1c_signal_dispatch();$$
);

do $$
declare
  r record;
begin
  for r in select jobid, jobname, schedule, active from cron.job where jobname = 'trigger-fip1c-signal' loop
    raise notice 'FIP1C cron: jobid=% name=% schedule=% active=%', r.jobid, r.jobname, r.schedule, r.active;
  end loop;
end;
$$;
