"use client";

import Link from "next/link";
import { summarizeVirtual } from "@/lib/fip1cVirtual";
import { FIP1C_VIRTUAL_CAPITAL, FIP1C_VIRTUAL_FIRST_SIGNAL, FIP1C_VIRTUAL_START } from "@/lib/fip1cVirtualConfig";
import { toKstDateString } from "@/lib/formatKst";

const won = (x: number): string => `${Math.round(x).toLocaleString("ko-KR")}원`;
const signed = (x: number, unit: string): string => `${x > 0 ? "+" : ""}${x.toFixed(2)}${unit}`;
const tone = (x: number): string => (x > 0 ? "text-rise" : x < 0 ? "text-fall" : "text-flat");

interface Props {
  snapshots: { snapshot_date: string; equity: number; benchmark_close: number | null }[];
  cash: number;
  holdingCount: number;
  trades: { side: "buy" | "sell"; traded_at: string }[];
}

/** AI 모의투자 "FIP1C" 계좌 요약(전략 상세 화면): 누적 수익·최대 낙폭·069500 대비 차이·마지막 리밸런싱. 값은 매일 배치(scripts/fip1c-virtual.ts)가 쌓은 일별 기록이다. */
export default function Fip1cVirtualPortfolio({ snapshots, cash, holdingCount, trades }: Props) {
  const sum = summarizeVirtual(snapshots.map((s) => ({ date: s.snapshot_date, total: s.equity, bench: s.benchmark_close })), FIP1C_VIRTUAL_CAPITAL);
  const lastDate = trades.length > 0 ? trades.map((t) => toKstDateString(t.traded_at)).sort().pop()! : null;
  const lastTrades = lastDate ? trades.filter((t) => toKstDateString(t.traded_at) === lastDate) : [];

  return (
    <div className="mb-4 rounded-card border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm font-semibold text-ink">FIP1C 월간 신호 가상 계좌</p>
        <span className="rounded-full bg-surface-sunken px-2 py-0.5 text-[11px] text-ink-muted">앱 내부 기록 · 외부 주문 없음</span>
        <Link href="/screening" className="ml-auto text-xs font-medium text-ink-muted hover:text-ink">
          스크리닝에서 이번 신호 보기 →
        </Link>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-ink-muted">
        시작 금액 {won(FIP1C_VIRTUAL_CAPITAL)}. 매월 FIP1C 신호대로 체결 예정일 종가에 가상으로 매도한 뒤 매수합니다(1주 단위 반올림). 수수료·매도세·슬리피지는 연구와 같은 값으로 뺍니다.
      </p>

      {!sum ? (
        <p className="mt-3 text-sm text-ink-muted">
          {FIP1C_VIRTUAL_START} 체결({FIP1C_VIRTUAL_FIRST_SIGNAL} 신호)부터 기록합니다. 체결일 종가는 다음 거래일 낮에 반영됩니다.
        </p>
      ) : (
        <>
          <div className="mt-3 grid gap-2 sm:grid-cols-4">
            <div className="rounded-card bg-surface-sunken px-3 py-2">
              <p className="text-xs text-ink-muted">평가액({sum.to})</p>
              <p className="text-sm tabular-nums text-ink">{won(snapshots[snapshots.length - 1].equity)}</p>
            </div>
            <div className="rounded-card bg-surface-sunken px-3 py-2">
              <p className="text-xs text-ink-muted">누적 수익({sum.from}~)</p>
              <p className={`text-sm tabular-nums ${tone(sum.cum)}`}>{signed(sum.cum * 100, "%")}</p>
            </div>
            <div className="rounded-card bg-surface-sunken px-3 py-2">
              <p className="text-xs text-ink-muted">최대 낙폭</p>
              <p className="text-sm tabular-nums text-ink">{sum.mdd > 0 ? `−${(sum.mdd * 100).toFixed(2)}%` : "0.00%"}</p>
              {sum.troughDate && <p className="text-[11px] text-ink-faint">{sum.peakDate ?? sum.from} → {sum.troughDate}</p>}
            </div>
            <div className="rounded-card bg-surface-sunken px-3 py-2">
              <p className="text-xs text-ink-muted">069500 대비</p>
              {sum.excess === null || sum.benchCum === null ? (
                <p className="text-sm text-ink-faint">069500 종가 대기</p>
              ) : (
                <>
                  <p className={`text-sm tabular-nums ${tone(sum.excess)}`}>{signed(sum.excess * 100, "%p")}</p>
                  <p className="text-[11px] text-ink-faint">069500 {signed(sum.benchCum * 100, "%")}(가격 기준)</p>
                </>
              )}
            </div>
          </div>
          <p className="mt-2 text-xs text-ink-muted">
            보유 {holdingCount}종목 · 현금 {won(cash)}
            {lastDate && ` · 마지막 리밸런싱 ${lastDate}(매도 ${lastTrades.filter((t) => t.side === "sell").length}건 · 매수 ${lastTrades.filter((t) => t.side === "buy").length}건)`}
          </p>
        </>
      )}
    </div>
  );
}
