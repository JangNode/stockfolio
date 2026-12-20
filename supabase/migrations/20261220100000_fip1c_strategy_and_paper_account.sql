-- FIP1C를 앱 기존 구조에 정식 연결(사용자 결정 2026-12-20, 외부 주문 없음). 운영 문서: docs/ops/fip1c-virtual-portfolio.md
-- 1) 전략 관리·스크리닝 전략 목록에 FIP1C 월간 전략(rule_type = fip1c_monthly, 국내) 등록 — 기존 시드(peg_lynch 등)와 같은 방식으로 지금 있는 사용자마다 한 행.
--    스크리닝 배치(screen-all-stocks.ts 등)는 lib/strategyVersions.ts 계보 밖의 rule_type을 돌리지 않으므로 이 행은 배치에 영향이 없다.
-- 2) AI 모의투자에 FIP1C 계좌(시작 1억 원, 국내)와 고정 전략 행을 추가. 허용 스타일 목록에만 'fip1c'를 더한다(기존 스타일·행은 그대로).
-- 3) 이 계좌가 쓰는 열 2개: 보유 종목의 마지막 종가(paper_positions.last_price), 069500 종가(paper_daily_snapshots.benchmark_close).
-- 2026-12-16에 만든 fip1c_paper_* 표는 더 쓰지 않는다(비어 있고 삭제하지 않음).

insert into public.strategies (user_id, name, rule_type, rule_params, market)
select u.id, 'FIP1C 코어+꾸준한 상승 (월간)', 'fip1c_monthly', '{}'::jsonb, 'KR'
from auth.users u
where not exists (
  select 1
  from public.strategies s
  where s.user_id = u.id
    and s.rule_type = 'fip1c_monthly'
    and s.market = 'KR'
);

alter table public.paper_strategies drop constraint if exists paper_strategies_style_check;
alter table public.paper_strategies add constraint paper_strategies_style_check
  check (style in ('aggressive', 'conservative', 'custom', 'surge_stock', 'experimental_blend', 'fip1c'));

alter table public.paper_portfolios drop constraint if exists paper_portfolios_style_check;
alter table public.paper_portfolios add constraint paper_portfolios_style_check
  check (style in ('aggressive', 'conservative', 'custom', 'surge_stock', 'experimental_blend', 'fip1c'));

alter table public.paper_positions add column if not exists last_price numeric;
alter table public.paper_daily_snapshots add column if not exists benchmark_close numeric;

insert into public.paper_portfolios (style, market, initial_capital, cash)
values ('fip1c', 'KR', 100000000, 100000000)
on conflict (style, market) do nothing;

insert into public.paper_strategies (
  style, version, label, entry_conditions, exit_conditions, stock_selection_criteria,
  rationale, model, raw_response, is_active
)
select
  'fip1c',
  1,
  'FIP1C 코어+꾸준한 상승 (월간)',
  '{"signal": "fip1c_signals 월말 신호(매월 마지막 거래일 종가 기준)", "execution": "신호일 다음 거래일 종가에 가상 체결", "sizing": "체결일 평가액 × 목표 비중 ÷ 신호일 종가, 줄마다 Math.round(1주 단위)", "costs": "수수료 0.015% · 슬리피지 0.1% · 매도 증권거래세(그날 세율), 연구와 같은 값"}'::jsonb,
  '{"rule": "다음 월말 신호에서 빠진 종목은 체결일에 전량 매도(편출)", "take_profit": "없음", "stop_loss": "없음"}'::jsonb,
  '{"core": "코스피 시총 상위 2종목 40%(5거래일 연속 밖이면 교체)", "fip1": "코스피 시총 상위 200 중 최근 252거래일 상승일 비율 − 하락일 비율 상위 30종목 60% 동일 비중(기존 보유는 60위 안이면 유지)"}'::jsonb,
  '연구 동결 정의 FIP1C(코어 40% + FIP1 60%)를 월 1회 신호대로 그대로 따라 가상 매매하는 고정 전략 계좌입니다. 공격형/안정형과 달리 AI가 매일 다시 만들지 않으며, 외부 주문 없이 앱 안에서만 기록합니다(시작 1억 원, 2027-01-04 체결부터). 검증 중인 후보(포워드 관찰 중)이고 매매 권유가 아닙니다.',
  'fixed-config',
  null,
  true
where not exists (
  select 1 from public.paper_strategies where style = 'fip1c' and is_active
);
