"use client";

import Link from "next/link";
import useSWR from "swr";
import { authJsonFetcher } from "@/lib/authFetch";
import { summarizeVirtual } from "@/lib/fip1cVirtual";
import { SM3_BADGE, SM3_CAPITAL, SM3_FIRST_SIGNAL, SM3_START } from "@/lib/sm3Config";
import { SM3_ROLE_LABEL, type Sm3State } from "@/lib/sm3Account";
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

/** AI 모의투자 "SM3 소액(관찰)" 계좌 요약. 정식 후보가 아니다(관문 I 미확인) — 관찰용, 매매 권유 아님. 값은 매일 배치(scripts/sm3-daily.ts)가 쌓은 일별 기록이다.
 * 다음 거래일 매도 예정(손절 포함)은 스크리닝과 같은 상태 한 행(/api/strategies/sm3)에서 읽는다. */
export default function Sm3VirtualPortfolio({ snapshots, cash, holdingCount, trades }: Props) {
  const sum = summarizeVirtual(snapshots.map((s) => ({ date: s.snapshot_date, total: s.equity, bench: s.benchmark_close })), SM3_CAPITAL);
  const { data } = useSWR<{ row: { state: Sm3State } | null }>("/api/strategies/sm3", authJsonFetcher);
  const st = data?.row?.state;
  const sells = st?.pending.filter((p) => p.side === "sell") ?? [];
  const lastDate = trades.length > 0 ? trades.map((t) => toKstDateString(t.traded_at)).sort().pop()! : null;
  const lastTrades = lastDate ? trades.filter((t) => toKstDateString(t.traded_at) === lastDate) : [];

  return (
    <div className="mb-4 rounded-card border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm font-semibold text-ink">SM3 소액 8종목 가상 계좌</p>
        <span className="rounded-full bg-est-soft px-2 py-0.5 text-[11px] font-medium text-est">{SM3_BADGE}</span>
        <span className="rounded-full bg-surface-sunken px-2 py-0.5 text-[11px] text-ink-muted">앱 내부 기록 · 외부 주문 없음</span>
        <Link href="/screening" className="ml-auto text-xs font-medium text-ink-muted hover:text-ink">
          스크리닝에서 이번 목표 보기 →
        </Link>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-ink-muted">
        시작 금액 {won(SM3_CAPITAL)}, 1주 단위. 월말 신호의 목표 종목을 다음 거래일 종가에 맞추고, FIP1·LV1 종목은 진입 후 고점 대비 −20%에서 손절해 다음 거래일 종가에 팝니다. 수수료·매도세·슬리피지는 연구와 같은 값을 뺍니다.
      </p>

      {sells.length > 0 && (
        <div className="mt-3 rounded-card bg-est-soft px-3 py-2 text-xs text-est">
          <p className="font-medium">다음 거래일 종가 매도 예정 ({st?.next_exec_date ?? "다음 거래일"})</p>
          <ul className="mt-1 space-y-0.5">
            {sells.map((s) => (
              <li key={`${s.role}-${s.code}`}>
                {s.name} <span className="opacity-70">{s.code}</span> · {SM3_ROLE_LABEL[s.role]} · {s.reason}
              </li>
            ))}
          </ul>
        </div>
      )}

      {!sum ? (
        <p className="mt-3 text-sm text-ink-muted">
          {SM3_START} 체결({SM3_FIRST_SIGNAL} 신호, 빈 계좌에서 시작)부터 기록합니다. 체결일 종가는 다음 거래일 낮에 반영됩니다.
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
            {lastDate && ` · 마지막 거래일 ${lastDate}(매도 ${lastTrades.filter((t) => t.side === "sell").length}건 · 매수 ${lastTrades.filter((t) => t.side === "buy").length}건)`}
            {st && ` · 손절 누적 FIP1 ${st.stops.fip}회 · LV1 ${st.stops.lv}회`}
          </p>
        </>
      )}
    </div>
  );
}
