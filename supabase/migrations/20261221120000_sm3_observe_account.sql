-- SM3 소액 8종목(관찰) 계좌를 앱 기존 구조에 연결(사용자 결정 2026-12-21, 외부 주문 없음). 운영 문서: docs/ops/sm3-observe.md
-- 정식 후보가 아니다 — 관문 I(2001~2010 신호 확인) 미확인, 관찰용, 매매 권유 아님. 정의: 연구 브랜치 docs/research/sm3-forward-freeze.md.
-- 1) 전략 관리·스크리닝 전략 목록에 SM3 전략(rule_type = sm3_small, 국내) 등록 — FIP1C(20261220100000)와 같은 방식으로 지금 있는 사용자마다 한 행.
--    스크리닝 배치(screen-all-stocks.ts 등)는 lib/strategyVersions.ts 계보 밖의 rule_type을 돌리지 않으므로 이 행은 배치에 영향이 없다.
-- 2) AI 모의투자에 SM3 계좌(시작 1,000만 원, 국내)와 고정 전략 행을 추가. 허용 스타일 목록에만 'sm3'를 더한다(기존 스타일·행은 그대로).
-- 3) 화면이 읽는 최신 상태 한 행(sm3_state, id = 1): 마지막 데이터일 종가 판단의 목표·다음 거래일 주문(손절 포함)·보유. 거래·일별 평가액은 기존 paper_* 표를 쓴다.
--    행 수 1, 행당 수 KB라 보관 기간 정책이 필요 없다(RULES.md 3번). 공유 전략 결과 표와 같이 RLS만 켜고 select 정책을 추가하지 않는다(service_role만 읽고 씀).

insert into public.strategies (user_id, name, rule_type, rule_params, market)
select u.id, 'SM3 소액 8종목 (관찰)', 'sm3_small', '{}'::jsonb, 'KR'
from auth.users u
where not exists (
  select 1
  from public.strategies s
  where s.user_id = u.id
    and s.rule_type = 'sm3_small'
    and s.market = 'KR'
);

alter table public.paper_strategies drop constraint if exists paper_strategies_style_check;
alter table public.paper_strategies add constraint paper_strategies_style_check
  check (style in ('aggressive', 'conservative', 'custom', 'surge_stock', 'experimental_blend', 'fip1c', 'sm3'));

alter table public.paper_portfolios drop constraint if exists paper_portfolios_style_check;
alter table public.paper_portfolios add constraint paper_portfolios_style_check
  check (style in ('aggressive', 'conservative', 'custom', 'surge_stock', 'experimental_blend', 'fip1c', 'sm3'));

insert into public.paper_portfolios (style, market, initial_capital, cash)
values ('sm3', 'KR', 10000000, 10000000)
on conflict (style, market) do nothing;

insert into public.paper_strategies (
  style, version, label, entry_conditions, exit_conditions, stock_selection_criteria,
  rationale, model, raw_response, is_active
)
select
  'sm3',
  1,
  'SM3 소액 8종목 (관찰)',
  '{"signal": "월말 종가(코어·FIP1)와 매일 종가(LV1·손절) 판단", "execution": "신호 다음 거래일 종가에 가상 체결", "sizing": "계좌 평가액 × 목표 비중 ÷ 원 종가, 1주 단위 반올림, 1주 가격이 계좌 평가액의 15%를 넘는 종목은 후보에서 제외", "costs": "수수료 0.015% · 슬리피지(코어·FIP1 0.1~0.2%, LV1 0.1%) · 매도 증권거래세(그날 세율), 연구와 같은 값"}'::jsonb,
  '{"rule": "FIP1·LV1 슬리브는 진입 후 최고 종가 대비 −20% 이하이면 다음 거래일 종가에 전량 매도(손절). FIP1은 다음 월말 신호 전까지, LV1은 20거래일 동안 재진입 없음", "take_profit": "없음", "stop_loss": "−20%"}'::jsonb,
  '{"core": "코스피 시총 상위 2종목 40%(5거래일 연속 밖이면 교체)", "fip1": "코스피 시총 상위 200 중 FIP 상위 3종목 30% 동일 비중(기존 보유는 6위 안이면 유지)", "lv1": "시총 상위 30 모멘텀 앙상블(3·6·12-1개월) 상위 3슬롯 30%, 변동성 목표 20%, 12-1개월 수익률 양수일 때만 편입"}'::jsonb,
  '연구 동결 정의 SM3(코어 2 + FIP1 3 + LV1 3, 총 8종목 이하, 손절 −20%)를 1,000만 원 빈 계좌에서 1주 단위로 그대로 따라 가상 매매하는 고정 전략 계좌입니다. 외부 주문 없이 앱 안에서만 기록합니다(2026-12-30 신호, 2027-01-04 체결부터). 정식 후보가 아닙니다: 관문 I(2001~2010 신호 확인) 미확인, 관찰용, 매매 권유 아님.',
  'fixed-config',
  null,
  true
where not exists (
  select 1 from public.paper_strategies where style = 'sm3' and is_active
);

-- 마지막 성공/시도 시각은 기존 수집 상태 표를 재사용한다. 허용 source 값은 마지막으로 이 제약을 바꾼
-- 20261216140000_create_fip1c_paper_tables.sql의 ('FOMC','MPC','KRX_CALENDAR','MARKET_REGIME','KODEX_SECTOR','FIP1C','FIP1C_PAPER')에 'SM3'를 더한 것이다 —
-- 이전 값 하나라도 빠지면 기존 행이 제약을 어겨 적용이 실패하므로 다음에 바꿀 때도 앞선 값을 모두 포함해야 한다.
alter table public.schedule_scrape_status drop constraint if exists schedule_scrape_status_source_check;
alter table public.schedule_scrape_status
  add constraint schedule_scrape_status_source_check
  check (source in ('FOMC', 'MPC', 'KRX_CALENDAR', 'MARKET_REGIME', 'KODEX_SECTOR', 'FIP1C', 'FIP1C_PAPER', 'SM3'));

insert into public.schedule_scrape_status (source) values ('SM3') on conflict do nothing;

create table public.sm3_state (
  id smallint primary key default 1 check (id = 1),
  -- 계산에 쓴 가격 자료 마지막 거래일(이 날 종가 판단 기준)
  as_of date not null,
  computed_at timestamptz not null default now(),
  -- lib/sm3Account.ts Sm3State: {first_signal, start, last_month_end, next_exec_date, lv_mult, equity, cash, stops, targets[], pending[], holdings[]}
  state jsonb not null
);

alter table public.sm3_state enable row level security;
