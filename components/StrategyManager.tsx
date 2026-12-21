"use client";

import { useMemo } from "react";
import Link from "next/link";
import useSWR from "swr";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import type { StrategyRule, StrategyRuleType } from "@/lib/backtest";
import { isOperatingRuleType } from "@/lib/strategyVersions";
import { FIP1C_STRATEGY_LABEL, FIP1C_STRATEGY_RULE_TYPE } from "@/lib/fip1cConfig";
import { SM3_BADGE, SM3_STRATEGY_LABEL, SM3_STRATEGY_RULE_TYPE } from "@/lib/sm3Config";
import { useMarket } from "@/components/MarketContext";
import { MARKET_LABELS, type Market } from "@/lib/market";
import SubTabs, { STRATEGY_BACKTEST_TABS } from "@/components/SubTabs";
import {
  computeScreeningResultStats,
  type ScreeningResultStatRow,
  type ScreeningResultStats,
} from "@/lib/screeningResultStats";
import { formatPercent } from "@/lib/formatNumber";
import { authJsonFetcher } from "@/lib/authFetch";
import { fetchAllRows } from "@/lib/supabasePagination";
import {
  applyMaCrossV3,
  isMaCrossV2Signal,
  isMaCrossV3Signal,
  MA_CROSS_NEAR_HIGH_LOOKBACK_BARS,
  MA_CROSS_NEAR_HIGH_MIN_GAP,
  MA_CROSS_V2_LABEL,
  MA_CROSS_V3_LABEL,
} from "@/lib/maCrossConfig";
import {
  STRATEGY_BACKTEST_WINDOW_START_YEAR,
  STRATEGY_BACKTEST_TARGET_RULE_TYPES,
  STRATEGY_BACKTEST_ENDED_STRATEGIES,
  STRATEGY_BACKTEST_CONCENTRATION_WARNING_RATIO,
  STRATEGY_BACKTEST_HIGH_FORCED_LIQUIDATION_RATIO_THRESHOLD,
  STRATEGY_BACKTEST_BENCHMARK_CARDS,
  STRATEGY_BACKTEST_UNIVERSE_BENCHMARK_TYPE,
  STRATEGY_BACKTEST_MIN_TRADES_PER_YEAR,
  STRATEGY_BACKTEST_SIGNAL_LIMITED_FROM,
  STRATEGY_BACKTEST_SIGNAL_START_RULE_TYPES,
  STRATEGY_BACKTEST_EXTENDED_WINDOW_START_YEAR,
} from "@/lib/strategyBacktestSummaryConfig";
import { benchmarkVerdict, isLowSampleSize } from "@/lib/strategyBacktestBadges";

export type StrategyRow = StrategyRule & {
  id: string;
  name: string | null;
  market: Market;
  created_at: string;
};

/** FIP1C 월간 전략 행. 스크리닝 배치·백테스트·성과 비교 대상이 아니라서(월 1회 신호는 별도 배치) StrategyRule 유니언에 넣지 않고 따로 둔다. */
export type Fip1cStrategyRow = {
  rule_type: typeof FIP1C_STRATEGY_RULE_TYPE;
  rule_params: Record<string, never>;
  id: string;
  name: string | null;
  market: Market;
  created_at: string;
};

/** SM3 소액 8종목(관찰) 행. FIP1C와 같은 이유로 StrategyRule 유니언 밖에 따로 둔다(스크리닝 배치·백테스트·성과 비교 대상 아님). 정식 후보가 아니다(관문 I 미확인). */
export type Sm3StrategyRow = {
  rule_type: typeof SM3_STRATEGY_RULE_TYPE;
  rule_params: Record<string, never>;
  id: string;
  name: string | null;
  market: Market;
  created_at: string;
};

export type ListedStrategyRow = StrategyRow | Fip1cStrategyRow | Sm3StrategyRow;

export function isSm3Strategy(strategy: ListedStrategyRow | undefined): strategy is Sm3StrategyRow {
  return strategy?.rule_type === SM3_STRATEGY_RULE_TYPE;
}

export function isFip1cStrategy(strategy: ListedStrategyRow | undefined): strategy is Fip1cStrategyRow {
  return strategy?.rule_type === FIP1C_STRATEGY_RULE_TYPE;
}

const RULE_TYPE_LABELS: Record<StrategyRuleType, string> = {
  ma_cross: MA_CROSS_V3_LABEL,
  peg_lynch: "피터린치 PEG전략",
  reversal_breakout_v2: "급등주 찾기 v2 (역배열 반등 - 강화)",
};

const STRATEGY_DESCRIPTIONS: Record<StrategyRuleType, string> = {
  ma_cross:
    `단기(50일) 이동평균선이 장기(200일) 이동평균선을 아래에서 위로 뚫는 골든크로스가 발생하고, 그날 종가가 직전 ${MA_CROSS_NEAR_HIGH_LOOKBACK_BARS}거래일 고가의 ${(MA_CROSS_NEAR_HIGH_MIN_GAP * 100).toFixed(2)}% 이내(52주 고가 -18% 이내)일 때만 매수 신호로 판단하고, 반대로 위에서 아래로 뚫고 내려가는 데드크로스가 발생하면 매도 신호입니다(손절·익절은 쓰지 않고, 닫힌 뒤 재등록은 다음 골든크로스에서만 됩니다). 2026-10-08 기존 5/20 규칙을 50/200(v2)으로, 2026-10-12 여기에 52주 고가 조건을 더한 v3으로 교체했습니다(이전 신호는 "구 규칙(5/20)"·"v2(구)"로 따로 구분되며, 성과 비교에는 v3 신호만 집계합니다). 52주 고가 조건은 같은 데이터(2010~현재)로 39회 시도한 연구에서 고른 in-sample 임시 채택값이라 과적합 위험이 있습니다. 국내 후보는 시총 5천억 이상·20일 평균 거래대금 5억 이상만 저장하고 점수 게이트(50점)는 적용하지 않습니다(검증한 조건과 같게 맞춤). 장기 백테스트 카드는 이 규칙 적용 이후 처음 계산되는 주간 배치부터 v3 기준이며, 그 이전에 계산된 수치는 v2 규칙(52주 고가 조건 없음) 기준입니다.`,
  peg_lynch:
    "피터 린치의 PEG(주가수익성장비율) 지표를 쓰는 전략입니다. 적자기업은 제외하고, PEG(=PER÷최근 5년 EPS 성장률)가 기준값 이하인 저평가 성장주를 point-in-time 재무 데이터로 판정합니다. 기준값은 서버 설정(lib/pegConfig.ts)에서 관리됩니다. 스크리닝은 조건을 처음 충족한 날(전일 미충족 → 오늘 충족)에만 신호를 저장하고, 조건이 깨지면(적자·PEG 초과) 신호를 종료합니다(손절·익절 미사용, 조건이 계속 참인 동안 재등록 안 함). 이 규칙 적용 이전에 저장된 신호는 기존 방식(손절 7% / 익절 20%)으로 계속 추적됩니다.",
  reversal_breakout_v2:
    "역배열(하락 추세) 상태에서 바닥을 다지다 대량 거래를 동반한 반등이 시작되는 시점을 포착하는 전략입니다. ① 최근 60거래일 중 90% 이상 이동평균이 역배열(20일선<60일선<112일선<244일선<448일선)이었고, ② 최근 20거래일 내 거래량이 직전 평균 대비 3배 이상인 양봉(매집봉)이 있었으며, ③ 현재가가 20일선을 최근 5거래일 이내에 돌파했으면 신호로 판단합니다. 기준값은 서버 설정(lib/reversalBreakoutConfig.ts)에서 관리됩니다. 스크리닝은 조건을 처음 충족한 날(전일 미충족 → 오늘 충족)에만 신호를 저장하고, 시총 5천억 이상·20일 평균 거래대금 5억 이상만 후보로 삼으며, 조건이 깨지면 신호를 종료합니다(손절·익절 미사용, 조건이 계속 참인 동안 재등록 안 함). 이 규칙 적용 이전에 저장된 신호는 기존 방식(손절 7% / 익절 20%)으로 계속 추적됩니다.",
};

// 종료된 신호 수가 이보다 적으면 승률/평균·중앙값 수익률이 통계적으로 신뢰하기
// 어려워 "표본 부족" 배지를 붙인다.
const MIN_CLOSED_SAMPLES_FOR_RELIABLE_STATS = 10;

// 전략 성과 비교 섹션 조회용 최소 필드.
interface ScreeningComparisonRow {
  strategy_id: string;
  status: "active" | "stopped" | "profited" | "price_unavailable" | "price_anomaly";
  return_pct: number;
  matched_at: string;
  signal_details: unknown;
}

function formatPct(value: number | null): string {
  return value === null ? "-" : formatPercent(value);
}

// "장기 백테스트(2016~오늘)" 섹션 — scripts/compute-strategy-backtest-summary.ts가
// 매주 재계산해 strategy_backtest_summary에 쌓아둔 캐시를 읽는다. 실계좌 스크리닝
// 추적 기반의 위 "전략 성과 비교"와는 별개 지표라 섹션을 분리했다.
interface StrategyBacktestSummaryRow {
  rule_type: string;
  market: Market;
  period_start_date: string;
  period_end_date: string;
  computed_at: string;
  universe_stock_count: number;
  win_rate: number | null;
  avg_return_pct: number | null;
  median_return_pct: number | null;
  mdd_pct: number | null;
  cagr_pct: number | null;
  total_trades: number;
  closed_trades: number;
  forced_liquidation_count: number;
  forced_liquidation_ratio: number | null;
  top5_exclude_return_pct: number | null;
  avg_win_pct: number | null;
  avg_loss_pct: number | null;
  payoff_ratio: number | null;
  cost_included: boolean;
  data_widen_stage: string | null;
}

interface BenchmarkSummaryRow {
  benchmark_type: string;
  period_start_date: string;
  period_end_date: string;
  computed_at: string;
  cagr_pct: number | null;
  mdd_pct: number | null;
  cost_included: boolean;
  data_widen_stage: string | null;
}

interface StrategyBacktestSummaryResponse {
  summaries: StrategyBacktestSummaryRow[];
  benchmarks: BenchmarkSummaryRow[];
  // 확장 기간(2010~) stage — ma_cross 카드의 기간별 두 줄용. 아직 계산 전이면 빈 배열.
  extendedSummaries?: StrategyBacktestSummaryRow[];
  extendedBenchmarks?: BenchmarkSummaryRow[];
  // 신호 기간 기준 stage(첫 신호가 늦은 전략의 보조 줄용). 아직 계산 전이면 빈 배열.
  signalSummaries?: StrategyBacktestSummaryRow[];
  signalBenchmarks?: BenchmarkSummaryRow[];
}

function formatMdd(value: number | null): string {
  return value === null ? "-" : `-${value.toFixed(2)}%`;
}

/** top5_exclude_return_pct(상위 5개 제외 후 연환산 수익률)가 cagr_pct(원래 연환산
 * 수익률)와 부호가 다르거나 STRATEGY_BACKTEST_CONCENTRATION_WARNING_RATIO 이상
 * 차이나면 "소수 종목 의존"으로 판단한다. 둘 다 연환산(CAGR) 스케일이라 직접
 * 비교할 수 있다 — top5_exclude_return_pct 자체가 배치에서 이미 그렇게 저장된다. */
function isConcentrationWarning(cagrPct: number | null, top5ExcludeReturnPct: number | null): boolean {
  if (cagrPct === null || top5ExcludeReturnPct === null || cagrPct === 0) return false;
  const differentSign = Math.sign(cagrPct) !== Math.sign(top5ExcludeReturnPct);
  const diffRatio = Math.abs(top5ExcludeReturnPct - cagrPct) / Math.abs(cagrPct);
  return differentSign || diffRatio >= STRATEGY_BACKTEST_CONCENTRATION_WARNING_RATIO;
}

/** forced_liquidation_ratio가 임계값 이상이면 true — 승률에 "정상 매도"와 "기간
 * 종료로 강제 청산"이 많이 섞여 있어 다른 전략과 직접 비교하면 오해할 수 있다는
 * 신호(peg_lynch처럼 max_holding_days가 없는 전략에서 특히 자주 발생). */
function isHighForcedLiquidationRatio(forcedLiquidationRatio: number | null): boolean {
  return (
    forcedLiquidationRatio !== null &&
    forcedLiquidationRatio >= STRATEGY_BACKTEST_HIGH_FORCED_LIQUIDATION_RATIO_THRESHOLD
  );
}

function describeParams(strategy: StrategyRow): string {
  if (strategy.rule_type === "peg_lynch" || strategy.rule_type === "reversal_breakout_v2") {
    return "서버 설정 기준값 적용";
  }
  const { short_period, long_period } = strategy.rule_params;
  return `단기 ${short_period}일 / 장기 ${long_period}일`;
}

/** 미국 ma_cross는 이번 규칙 변경(v3) 범위 밖이라 v2 규칙(52주 고가 조건 없음)을 그대로 쓴다 — 표기도 v2로 둔다. */
function ruleTypeLabel(ruleType: StrategyRuleType, market: Market): string {
  return ruleType === "ma_cross" && market === "US" ? MA_CROSS_V2_LABEL : RULE_TYPE_LABELS[ruleType];
}

const FIP1C_DESCRIPTION =
  "코어 40%(코스피 시총 상위 2종목, 5거래일 연속 밖이면 교체) + FIP1 60%(코스피 시총 상위 200 중 최근 252거래일 상승일 비율 − 하락일 비율 상위 30종목 동일 비중)로 매월 마지막 거래일 종가에 신호를 정하고 다음 거래일 종가에 맞춥니다. 신호는 월 1회 배치(pg_cron → fip1c-signal)가 계산하며 손절·익절은 없습니다. 검증 중인 후보(포워드 관찰 중)이고 매매 권유가 아닙니다. 위 성과 비교·장기 백테스트 카드는 스크리닝 신호 기반이라 이 전략에는 없고, 성과는 AI 모의투자 FIP1C 계좌(시작 1억 원, 외부 주문 없음)에서 확인합니다.";

const SM3_DESCRIPTION = `코어 40%(코스피 시총 상위 2종목) + FIP1 30%(꾸준한 상승 상위 3종목, 고점 대비 −20% 손절) + LV1 30%(시총 상위 30 중 모멘텀 상위 3종목, 변동성 목표 20%, −20% 손절)로 최대 8종목. 1,000만 원 계좌 기준 1주 단위이고 종가가 계좌의 15%를 넘는 고가주는 제외합니다. 매월 마지막 거래일 종가로 목표를 정하고 다음 거래일 종가에 맞추며, 손절이 나면 다음 거래일 종가에 팝니다. 정식 후보가 아닙니다 — ${SM3_BADGE}. 위 성과 비교·장기 백테스트 카드는 스크리닝 신호 기반이라 이 전략에는 없고, 성과는 AI 모의투자 SM3 계좌(시작 1,000만 원, 외부 주문 없음)에서 확인합니다.`;

const MA_CROSS_US_DESCRIPTION =
  "단기(50일) 이동평균선이 장기(200일) 이동평균선을 아래에서 위로 뚫고 올라가는 골든크로스가 발생하면 매수 신호로, 반대로 위에서 아래로 뚫고 내려가는 데드크로스가 발생하면 매도 신호로 판단합니다(v2 규칙). 국내 전략과 달리 52주 고가 조건·신호 이탈 종료(v3)는 적용되지 않았고, 손절 7% / 익절 20%로 추적하며 점수 게이트(50점)를 적용합니다. 미국 종목은 장기 백테스트 검증이 없습니다.";

function strategyDescription(strategy: StrategyRow): string {
  return strategy.rule_type === "ma_cross" && strategy.market === "US" ? MA_CROSS_US_DESCRIPTION : STRATEGY_DESCRIPTIONS[strategy.rule_type];
}

export function describeStrategy(strategy: ListedStrategyRow): string {
  if (isFip1cStrategy(strategy)) return `${FIP1C_STRATEGY_LABEL} · 월말 신호, 다음 거래일 종가`;
  if (isSm3Strategy(strategy)) return `${SM3_STRATEGY_LABEL} · 월말 신호 + 손절, 다음 거래일 종가`;
  return `${ruleTypeLabel(strategy.rule_type, strategy.market)} · ${describeParams(strategy)}`;
}

async function fetchStrategyRows(userId: string): Promise<ListedStrategyRow[]> {
  const { data, error } = await supabase
    .from("strategies")
    .select("id, name, rule_type, rule_params, market, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  if (error) throw error;
  // 종료된 전략(minervini, v1 등)의 행은 DB에 보존돼 있지만 화면에는 내보내지 않는다. FIP1C 행은 스크리닝 배치 대상이 아니라 계보 밖이므로 따로 통과시킨다.
  return (data as ListedStrategyRow[]).filter((strategy) => isFip1cStrategy(strategy) || isSm3Strategy(strategy) || isOperatingRuleType(strategy.rule_type));
}

/** 스크리닝·전략 관리 화면용 전략 목록(FIP1C 월간 전략 포함). 백테스트 화면은 useStrategies를 쓴다. */
export function useListedStrategies(user: User) {
  return useSWR(["strategies-listed", user.id], async ([, userId]: [string, string]) =>
    (await fetchStrategyRows(userId)).map((s) => (isFip1cStrategy(s) || isSm3Strategy(s) ? s : applyMaCrossV3(s)))
  );
}

export function useStrategies(user: User) {
  return useSWR(["strategies", user.id], async ([, userId]: [string, string]) =>
    (await fetchStrategyRows(userId))
      .filter((s): s is StrategyRow => !isFip1cStrategy(s) && !isSm3Strategy(s))
      .map(applyMaCrossV3) // ma_cross는 DB의 rule_params 대신 현행 규칙(50/200)을 쓴다(52주 고가 조건은 서버 판정 함수에 있다).
  );
}

function MetricRow({ label, title, children }: { label: string; title?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className="tabular-nums text-ink" title={title}>
        {children}
      </dd>
    </div>
  );
}

/** 첫 신호가 늦은 전략(peg_lynch)의 "신호 기간 기준" 보조 줄. 화면 기준 기간(2010~) 줄 아래에 같은 신호 시작일부터 계산한 전략·벤치마크
 * 수치를 판정 문구 없이 나란히 보여준다. 전략 수익률은 보유한 날의 평균이고 벤치마크는 전액 투자라 단순 비교에는 한계가 있다. */
function SignalPeriodSection({
  fromLabel,
  summary,
  benchmarks,
}: {
  fromLabel: string;
  summary: StrategyBacktestSummaryRow | undefined;
  benchmarks: Map<string, BenchmarkSummaryRow>;
}) {
  const universe = benchmarks.get(STRATEGY_BACKTEST_UNIVERSE_BENCHMARK_TYPE);
  const kospi = benchmarks.get("kospi");
  const kosdaq = benchmarks.get("kosdaq");
  return (
    <div className="mt-3 border-t border-border pt-3">
      <p className="text-xs font-medium text-ink-muted">신호 기간 기준({fromLabel}~)</p>
      {summary ? (
        <>
          <dl className="mt-2 space-y-2 text-sm">
            <p className="text-[11px] text-ink-faint">
              기준 기간 {summary.period_start_date} ~ {summary.period_end_date}
            </p>
            <MetricRow label="CAGR(연환산)">{formatPct(summary.cagr_pct)}</MetricRow>
            <MetricRow label="MDD">{formatMdd(summary.mdd_pct)}</MetricRow>
            <MetricRow label="동일가중 · KOSPI · KOSDAQ CAGR">
              {formatPct(universe?.cagr_pct ?? null)} · {formatPct(kospi?.cagr_pct ?? null)} · {formatPct(kosdaq?.cagr_pct ?? null)}
            </MetricRow>
            <MetricRow label="동일가중 · KOSPI · KOSDAQ MDD">
              {formatMdd(universe?.mdd_pct ?? null)} · {formatMdd(kospi?.mdd_pct ?? null)} · {formatMdd(kosdaq?.mdd_pct ?? null)}
            </MetricRow>
          </dl>
          <p className="mt-2 text-[10px] leading-relaxed text-ink-faint">
            신호가 시작된 시점부터의 짧은 기간(약 5~6년)이고 과거 데이터에 맞춘 값(in-sample)입니다. 전략 수익률은 보유한 날의
            평균이고 벤치마크는 전액 투자라 단순 비교에는 한계가 있습니다.
          </p>
        </>
      ) : (
        <p className="mt-2 text-xs text-ink-muted">계산 전</p>
      )}
    </div>
  );
}

/** 장기 백테스트 요약 카드. 운영 전략과 종료된 전략(ended)이 같은 형식을 쓴다 — 종료된 전략은
 * "종료됨" 라벨과 갱신 중단 안내, 마지막 계산 기준일을 함께 보여주는 읽기 전용 카드다. */
function BacktestSummaryCard({
  label,
  summary,
  universeCagrPct,
  signalLimitedFrom,
  ended = false,
  signalPeriod,
}: {
  label: string;
  summary: StrategyBacktestSummaryRow | undefined;
  universeCagrPct: number | null;
  signalLimitedFrom?: string;
  ended?: boolean;
  // 있으면 카드 아래에 "신호 기간 기준" 줄을 붙인다(첫 신호가 늦은 전략).
  signalPeriod?: React.ComponentProps<typeof SignalPeriodSection>;
}) {
  const concentrationWarning = summary ? isConcentrationWarning(summary.cagr_pct, summary.top5_exclude_return_pct) : false;
  const highForcedLiquidation = summary ? isHighForcedLiquidationRatio(summary.forced_liquidation_ratio) : false;
  // 신호가 특정 시점 이후에만 가능한 전략은 비교 기간이 벤치마크와 달라 우세/열세 대신 "비교 참고"로 표기한다.
  const verdict = summary && !signalLimitedFrom ? benchmarkVerdict(summary.cagr_pct, universeCagrPct) : null;
  const lowSample = summary
    ? isLowSampleSize(
        summary.total_trades,
        summary.period_start_date,
        summary.period_end_date,
        STRATEGY_BACKTEST_MIN_TRADES_PER_YEAR
      )
    : false;

  return (
    <div className="rounded-card border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium text-ink">{label}</span>
        {ended && (
          <span className="rounded-full border border-border bg-surface-sunken px-2 py-0.5 text-[10px] font-medium text-ink-muted">
            종료됨
          </span>
        )}
        {verdict === "behind" && (
          <span className="rounded-full bg-est-soft px-2 py-0.5 text-[10px] font-medium text-est">
            벤치마크 열세(검증 결과)
          </span>
        )}
        {verdict === "ahead" && (
          <span className="rounded-full border border-border bg-surface-sunken px-2 py-0.5 text-[10px] font-medium text-ink-muted">
            벤치마크 우세
          </span>
        )}
        {signalLimitedFrom && (
          <>
            <span className="rounded-full bg-est-soft px-2 py-0.5 text-[10px] font-medium text-est">
              비교 참고(신호가 {signalLimitedFrom} 이후라 기간이 벤치마크와 다름)
            </span>
            <span className="rounded-full bg-est-soft px-2 py-0.5 text-[10px] font-medium text-est">
              표본 제한(신호 {signalLimitedFrom} 이후)
            </span>
          </>
        )}
        {lowSample && (
          <span className="rounded-full bg-est-soft px-2 py-0.5 text-[10px] font-medium text-est">표본 적음</span>
        )}
        {concentrationWarning && (
          <span className="rounded-full bg-est-soft px-2 py-0.5 text-[10px] font-medium text-est">소수 종목 의존</span>
        )}
        {highForcedLiquidation && (
          <span className="rounded-full border border-border bg-surface-sunken px-2 py-0.5 text-[10px] font-medium text-ink-muted">
            강제청산 비중 높음
          </span>
        )}
      </div>
      {highForcedLiquidation && (
        <p className="mt-1 text-[11px] leading-relaxed text-ink-muted">
          승률에 정상 매도와 기간 종료로 강제 청산된 거래가 섞여 있습니다. 강제청산은 실제 매도 판단이 아니라 백테스트
          기간이 끝나 임의로 닫힌 거래라, 이 승률을 다른 전략과 직접 비교하면 오해할 수 있습니다.
        </p>
      )}

      {summary ? (
        <dl className="mt-3 space-y-2 text-sm">
          <p className="text-[11px] text-ink-faint">
            기준 기간 {summary.period_start_date} ~ {summary.period_end_date}
          </p>
          <MetricRow label="승률">
            {summary.win_rate === null ? "-" : formatPercent(summary.win_rate * 100, { sign: false })}
          </MetricRow>
          <MetricRow label="평균 수익률">{formatPct(summary.avg_return_pct)}</MetricRow>
          <MetricRow label="중앙값 수익률">{formatPct(summary.median_return_pct)}</MetricRow>
          <MetricRow
            label="손익비"
            title={summary.payoff_ratio === null ? "승 또는 패 트레이드가 없어 계산 불가" : undefined}
          >
            {summary.payoff_ratio === null
              ? "-"
              : `${summary.payoff_ratio.toFixed(2)}:1 (${formatPct(summary.avg_win_pct)} / ${formatPct(summary.avg_loss_pct)})`}
          </MetricRow>
          <MetricRow label="MDD">{formatMdd(summary.mdd_pct)}</MetricRow>
          <MetricRow label="CAGR(연환산)">{formatPct(summary.cagr_pct)}</MetricRow>
          <MetricRow label="종료(정상매도 · 기간종료강제청산)">
            {summary.total_trades}건 ({summary.closed_trades}건 · {summary.forced_liquidation_count}건)
          </MetricRow>
          <MetricRow label="강제청산 비율">
            {summary.forced_liquidation_ratio === null
              ? "-"
              : formatPercent(summary.forced_liquidation_ratio * 100, { sign: false })}
          </MetricRow>
          {ended && (
            <MetricRow label="기준일">
              {summary.period_start_date} ~ {summary.period_end_date}
            </MetricRow>
          )}
        </dl>
      ) : (
        <p className="mt-3 text-xs text-ink-muted">{ended ? "저장된 검증 결과가 없습니다" : "재정비 중"}</p>
      )}
      {signalPeriod && <SignalPeriodSection {...signalPeriod} />}
    </div>
  );
}

export default function StrategyManager({ user }: { user: User }) {
  const { market } = useMarket();
  const { data: strategies, error, isLoading } = useListedStrategies(user);

  const marketStrategies = useMemo(
    () => strategies?.filter((s) => s.market === market) ?? [],
    [strategies, market]
  );

  // 각 rule_type에서 첫 번째 전략만 골라 "전략 성과 비교" 대상으로 삼는다. 현재 구조상
  // rule_type별로 계정당 하나씩만 있는 게 정상이라 중복은 방어적 처리일 뿐이다.
  const comparableStrategies = useMemo(() => {
    const seen = new Set<StrategyRuleType>();
    const result: { ruleType: StrategyRuleType; strategy: StrategyRow }[] = [];
    for (const s of marketStrategies) {
      if (isFip1cStrategy(s) || isSm3Strategy(s) || seen.has(s.rule_type)) continue;
      seen.add(s.rule_type);
      result.push({ ruleType: s.rule_type, strategy: s });
    }
    return result;
  }, [marketStrategies]);

  const comparisonStrategyIds = useMemo(
    () => comparableStrategies.map((c) => c.strategy.id),
    [comparableStrategies]
  );

  const { data: strategyComparisonRows } = useSWR(
    comparisonStrategyIds.length > 0
      ? ["strategy-performance-comparison", comparisonStrategyIds.join(",")]
      : null,
    async () => {
      // 서버 응답 상한(1,000행)을 넘는 전략도 있어 페이지를 돌며 전부 읽는다.
      return fetchAllRows<ScreeningComparisonRow>((from, to) =>
        supabase
          .from("screening_results")
          .select("strategy_id, status, return_pct, matched_at, signal_details")
          .in("strategy_id", comparisonStrategyIds)
          .order("id")
          .range(from, to)
      );
    }
  );

  const strategyStats = useMemo(() => {
    if (!strategyComparisonRows) return null;

    const ruleTypeById = new Map(comparableStrategies.map((c) => [c.strategy.id, c.ruleType]));
    const rowsByRuleType = new Map<StrategyRuleType, ScreeningResultStatRow[]>();
    for (const row of strategyComparisonRows) {
      const ruleType = ruleTypeById.get(row.strategy_id);
      if (!ruleType) continue;
      // 이평선은 규칙을 교체했으므로(5/20 → 50/200 v2 → 52주 고가 조건이 붙은 v3) 현재 규칙(v3)으로 만든 한국 신호만 성과에 집계한다.
      // 미국 ma_cross는 이번 변경 범위 밖이라 v2 규칙·표식을 그대로 쓰므로 v2 표식 신호만 집계한다(이전과 동일).
      if (ruleType === "ma_cross" && !(market === "US" ? isMaCrossV2Signal(row.signal_details) : isMaCrossV3Signal(row.signal_details))) continue;
      const rows = rowsByRuleType.get(ruleType) ?? [];
      rows.push({ status: row.status, returnPct: row.return_pct, matchedAt: row.matched_at });
      rowsByRuleType.set(ruleType, rows);
    }

    const stats = new Map<StrategyRuleType, ScreeningResultStats>();
    for (const { ruleType } of comparableStrategies) {
      stats.set(ruleType, computeScreeningResultStats(rowsByRuleType.get(ruleType) ?? []));
    }
    return stats;
  }, [strategyComparisonRows, comparableStrategies, market]);

  const { data: backtestSummaryData } = useSWR<StrategyBacktestSummaryResponse>(
    "/api/strategies/backtest-summary",
    authJsonFetcher
  );

  // 화면 기준은 2010~ stage(STRATEGY_BACKTEST_EXTENDED_STAGE) 하나다. 운영 전략 카드와 벤치마크는 이 stage만 쓴다.
  const summaryByRuleType = useMemo(() => {
    const map = new Map<string, StrategyBacktestSummaryRow>();
    for (const row of backtestSummaryData?.extendedSummaries ?? []) {
      if (row.market === "KR") map.set(row.rule_type, row);
    }
    return map;
  }, [backtestSummaryData]);

  const benchmarkByType = useMemo(
    () => new Map((backtestSummaryData?.extendedBenchmarks ?? []).map((b) => [b.benchmark_type, b])),
    [backtestSummaryData]
  );
  const universeBenchmark = benchmarkByType.get(STRATEGY_BACKTEST_UNIVERSE_BENCHMARK_TYPE) ?? null;

  // 신호 기간 기준 stage(peg_lynch 보조 줄).
  const signalSummaryByRuleType = useMemo(() => {
    const map = new Map<string, StrategyBacktestSummaryRow>();
    for (const row of backtestSummaryData?.signalSummaries ?? []) {
      if (row.market === "KR") map.set(row.rule_type, row);
    }
    return map;
  }, [backtestSummaryData]);
  const signalBenchmarkByType = useMemo(
    () => new Map((backtestSummaryData?.signalBenchmarks ?? []).map((b) => [b.benchmark_type, b])),
    [backtestSummaryData]
  );

  // 종료된 전략은 운영 종료 시점의 마지막 값(2016~ stage)을 그대로 보여준다. 2016~ stage 행은 DB에 남아 있고 화면에서는 여기서만 읽는다.
  const endedSummaryByRuleType = useMemo(() => {
    const map = new Map<string, StrategyBacktestSummaryRow>();
    for (const row of backtestSummaryData?.summaries ?? []) {
      if (row.market === "KR") map.set(row.rule_type, row);
    }
    return map;
  }, [backtestSummaryData]);
  const endedUniverseBenchmark =
    (backtestSummaryData?.benchmarks ?? []).find((b) => b.benchmark_type === STRATEGY_BACKTEST_UNIVERSE_BENCHMARK_TYPE) ?? null;
  // 새 기본 stage에 행이 없는 전략(계산 전/누락)은 카드 대신 "재정비 중"으로 두고 이름을 알려준다.
  const missingBacktestRuleTypes = STRATEGY_BACKTEST_TARGET_RULE_TYPES.filter(
    (ruleType) => !summaryByRuleType.has(ruleType)
  );

  return (
    <div className="w-full max-w-4xl">
      <SubTabs tabs={STRATEGY_BACKTEST_TABS} />

      {comparableStrategies.length > 0 && (
        <div className="mb-6 rounded-card border border-border bg-surface p-4">
          <h3 className="mb-3 text-sm font-medium text-ink">전략 성과 비교</h3>

          {strategyStats ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {comparableStrategies.map(({ ruleType }) => {
                const stats = strategyStats.get(ruleType);
                const isLowSample = !stats || stats.closedCount < MIN_CLOSED_SAMPLES_FOR_RELIABLE_STATS;
                return (
                  <div
                    key={ruleType}
                    className="rounded-card border border-border bg-surface p-4"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-ink">{ruleTypeLabel(ruleType, market)}</span>
                      {isLowSample && (
                        <span className="rounded-full bg-est-soft px-2 py-0.5 text-[10px] font-medium text-est">
                          표본 부족
                        </span>
                      )}
                    </div>
                    <dl className="mt-3 space-y-2 text-sm">
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-xs text-ink-muted">신호 수(전체/추적 중/종료)</dt>
                        <dd className="tabular-nums text-ink">
                          {stats ? `${stats.total} / ${stats.activeCount} / ${stats.closedCount}` : "-"}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-xs text-ink-muted">승률(종료 기준)</dt>
                        <dd className="tabular-nums text-ink">
                          {stats?.winRate == null ? "-" : formatPercent(stats.winRate * 100, { sign: false })}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-xs text-ink-muted">평균 수익률(종료 기준)</dt>
                        <dd className="tabular-nums text-ink">{formatPct(stats?.avgReturnPct ?? null)}</dd>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-xs text-ink-muted">중앙값 수익률(종료 기준)</dt>
                        <dd className="tabular-nums text-ink">{formatPct(stats?.medianReturnPct ?? null)}</dd>
                      </div>
                    </dl>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-ink-muted">비교 데이터를 불러오는 중...</p>
          )}
        </div>
      )}

      <div className="mb-6 rounded-card border border-border bg-surface p-4">
        <h3 className="text-sm font-medium text-ink">
          장기 백테스트({STRATEGY_BACKTEST_EXTENDED_WINDOW_START_YEAR}~오늘)
        </h3>
        <p className="mt-1 mb-2 text-xs text-ink-muted">
          실계좌 스크리닝 추적(위 전략 성과 비교)과 달리, {STRATEGY_BACKTEST_EXTENDED_WINDOW_START_YEAR}년부터의 장기 성과를
          과거 시점 기준으로 다시 계산한 결과입니다. ma_cross는 200일선 워밍업 때문에 첫 신호가 2010년 말경부터 나옵니다.
        </p>
        <div className="mb-3 space-y-1 rounded-card bg-surface-sunken px-3 py-2 text-[11px] leading-relaxed text-ink-muted">
          <p>
            <span className="font-medium text-ink">유니버스</span>: 시총 5천억 이상(당시 기준), 상장폐지 종목 포함,
            비용(수수료·세금·슬리피지) 반영, 액면분할·병합 보정
          </p>
          <p>
            <span className="font-medium text-ink">한계</span>: 전략 수익률은 보유한 날의 평균이고 벤치마크는 전액
            투자라 단순 비교에는 한계가 있습니다. 슬리피지는 소형주에 낙관적일 수 있습니다. 과거 성과가 미래를
            보장하지 않습니다.
          </p>
        </div>
        {market !== "US" && missingBacktestRuleTypes.length > 0 && (
          <p className="mb-3 rounded-card bg-est-soft px-3 py-2 text-xs text-est">
            재정비 중: {missingBacktestRuleTypes.map((ruleType) => RULE_TYPE_LABELS[ruleType]).join(", ")}
          </p>
        )}
        {market !== "US" && (
          <div className="mb-4">
            <h4 className="mb-2 text-xs font-medium text-ink-muted">벤치마크(같은 기간)</h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {STRATEGY_BACKTEST_BENCHMARK_CARDS.map(({ type, label }) => {
                const benchmark = benchmarkByType.get(type);
                return (
                  <div key={type} className="rounded-card border border-border bg-surface p-3">
                    <p className="text-xs font-medium text-ink">{label}</p>
                    {benchmark ? (
                      <dl className="mt-2 space-y-1 text-sm">
                        <div className="flex items-center justify-between gap-3">
                          <dt className="text-xs text-ink-muted">CAGR(연환산)</dt>
                          <dd className="tabular-nums text-ink">{formatPct(benchmark.cagr_pct)}</dd>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <dt className="text-xs text-ink-muted">MDD</dt>
                          <dd className="tabular-nums text-ink">{formatMdd(benchmark.mdd_pct)}</dd>
                        </div>
                        <p className="text-[10px] text-ink-faint">
                          {benchmark.period_start_date} ~ {benchmark.period_end_date}
                        </p>
                      </dl>
                    ) : (
                      <p className="mt-2 text-xs text-ink-muted">재정비 중</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {market === "US" ? (
          <p className="text-sm text-ink-muted">국내(KR) 종목만 제공됩니다.</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {STRATEGY_BACKTEST_TARGET_RULE_TYPES.map((ruleType) => {
              return (
                <BacktestSummaryCard
                  key={ruleType}
                  label={RULE_TYPE_LABELS[ruleType]}
                  summary={summaryByRuleType.get(ruleType)}
                  universeCagrPct={universeBenchmark?.cagr_pct ?? null}
                  signalLimitedFrom={STRATEGY_BACKTEST_SIGNAL_LIMITED_FROM[ruleType]}
                  signalPeriod={
                    (STRATEGY_BACKTEST_SIGNAL_START_RULE_TYPES as readonly string[]).includes(ruleType) &&
                    STRATEGY_BACKTEST_SIGNAL_LIMITED_FROM[ruleType]
                      ? {
                          fromLabel: STRATEGY_BACKTEST_SIGNAL_LIMITED_FROM[ruleType]!,
                          summary: signalSummaryByRuleType.get(ruleType),
                          benchmarks: signalBenchmarkByType,
                        }
                      : undefined
                  }
                />
              );
            })}
          </div>
        )}
      </div>

      {market !== "US" && (
        <div className="mb-6 rounded-card border border-border bg-surface p-4">
          <h3 className="text-sm font-medium text-ink">종료된 전략 (마지막 검증 결과)</h3>
          <p className="mt-1 mb-3 text-xs text-ink-muted">
            운영을 종료한 전략입니다. 더 이상 갱신되지 않으며, 종료 시점에 저장된 마지막 장기 백테스트 결과만
            읽기 전용으로 보여줍니다. 위 운영 전략({STRATEGY_BACKTEST_EXTENDED_WINDOW_START_YEAR}~)과 기간이 다르며(
            {STRATEGY_BACKTEST_WINDOW_START_YEAR}~ 기준), 각 카드의 기준 기간과 벤치마크 비교도 그 기간 기준입니다.
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {STRATEGY_BACKTEST_ENDED_STRATEGIES.map(({ ruleType, label }) => (
              <BacktestSummaryCard
                key={ruleType}
                ended
                label={label}
                summary={endedSummaryByRuleType.get(ruleType)}
                universeCagrPct={endedUniverseBenchmark?.cagr_pct ?? null}
              />
            ))}
          </div>
        </div>
      )}

      {isLoading ? (
        <p className="text-sm text-ink-muted">전략을 불러오는 중...</p>
      ) : error ? (
        <p className="text-sm text-blue-600 dark:text-blue-400">전략을 불러오지 못했습니다.</p>
      ) : marketStrategies.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {marketStrategies.map((strategy) => (
            <div
              key={strategy.id}
              className="rounded-card border border-border bg-surface p-4"
            >
              <p className="font-medium text-ink">
                <span className="mr-2 rounded-full bg-black/[.06] px-2 py-0.5 text-xs font-normal text-ink-muted dark:bg-white/[.1]">
                  {MARKET_LABELS[strategy.market]}
                </span>
                {isFip1cStrategy(strategy) ? FIP1C_STRATEGY_LABEL : isSm3Strategy(strategy) ? SM3_STRATEGY_LABEL : ruleTypeLabel(strategy.rule_type, strategy.market)}
              </p>
              {isFip1cStrategy(strategy) ? (
                <>
                  <p className="mt-2 text-sm text-ink-muted">월 1회 신호 · 다음 거래일 종가 체결</p>
                  <p className="mt-3 border-t border-border pt-3 text-xs text-ink-muted">{FIP1C_DESCRIPTION}</p>
                  <div className="mt-3 flex flex-wrap gap-3 text-xs font-medium text-ink-muted">
                    <Link href="/screening" className="hover:text-ink">
                      스크리닝에서 보기 →
                    </Link>
                    <Link href="/paper-trading" className="hover:text-ink">
                      AI 모의투자 FIP1C 계좌 →
                    </Link>
                  </div>
                </>
              ) : isSm3Strategy(strategy) ? (
                <>
                  <p className="mt-2 text-sm text-ink-muted">월 1회 신호 + 손절 · 다음 거래일 종가 체결</p>
                  <p className="mt-2">
                    <span className="rounded-full bg-est-soft px-2 py-0.5 text-[11px] font-medium text-est">{SM3_BADGE}</span>
                  </p>
                  <p className="mt-3 border-t border-border pt-3 text-xs text-ink-muted">{SM3_DESCRIPTION}</p>
                  <div className="mt-3 flex flex-wrap gap-3 text-xs font-medium text-ink-muted">
                    <Link href="/screening" className="hover:text-ink">
                      스크리닝에서 보기 →
                    </Link>
                    <Link href="/paper-trading" className="hover:text-ink">
                      AI 모의투자 SM3 계좌 →
                    </Link>
                  </div>
                </>
              ) : (
                <>
                  <p className="mt-2 text-sm text-ink-muted">
                    {describeParams(strategy)}
                  </p>
                  <p className="mt-3 border-t border-border pt-3 text-xs text-ink-muted">
                    {strategyDescription(strategy)}
                  </p>
                </>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-ink-muted">
          등록된 {MARKET_LABELS[market]} 전략이 없습니다.
        </p>
      )}
    </div>
  );
}
