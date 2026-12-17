"use client";

import { summarizeVirtual } from "@/lib/fip1cVirtual";
import type { VirtualView } from "@/lib/fip1cVirtualStorage";
import { FIP1C_VIRTUAL_CAPITAL, FIP1C_VIRTUAL_FIRST_SIGNAL, FIP1C_VIRTUAL_GAP_ALERT_PP, FIP1C_VIRTUAL_START } from "@/lib/fip1cVirtualConfig";

const won = (x: number): string => `${Math.round(x).toLocaleString("ko-KR")}원`;
const signed = (x: number, unit: string): string => `${x > 0 ? "+" : ""}${x.toFixed(2)}${unit}`;
const tone = (x: number): string => (x > 0 ? "text-rise" : x < 0 ? "text-fall" : "text-flat");

/** FIP1C 카드 아래: 앱 내부 가상 포트폴리오(외부 주문 없음) 누적 수익·최대 낙폭·069500 대비 차이와 포워드 장부 월별 비교. */
export default function Fip1cVirtualPortfolio({ view }: { view: VirtualView | { error: string } | undefined }) {
  const v = view && !("error" in view) ? view : null;
  const sum = v ? summarizeVirtual(v.daily, FIP1C_VIRTUAL_CAPITAL) : null;
  const failed = v?.status?.last_error && (!v.status.last_success_at || (v.status.last_attempt_at ?? "") > v.status.last_success_at);

  return (
    <div className="mt-5 border-t border-border pt-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm font-semibold text-ink">가상 포트폴리오</p>
        <span className="rounded-full bg-surface-sunken px-2 py-0.5 text-[11px] text-ink-muted">앱 내부 기록 · 외부 주문 없음</span>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-ink-muted">
        시작 금액 {won(FIP1C_VIRTUAL_CAPITAL)}. 매월 위 신호대로 체결 예정일 종가에 가상으로 매도한 뒤 매수(수량은 위 표와 같은 1주 단위 반올림), 수수료·매도세·슬리피지는 연구와 같은 값으로
        뺀다.
      </p>

      {view && "error" in view ? (
        <p className="mt-3 text-sm text-fall">가상 포트폴리오 기록을 불러오지 못했습니다.</p>
      ) : !sum || !v ? (
        <p className="mt-3 text-sm text-ink-muted">{FIP1C_VIRTUAL_START} 체결({FIP1C_VIRTUAL_FIRST_SIGNAL} 신호)부터 기록합니다. 체결일 종가는 다음 거래일 낮에 반영됩니다.</p>
      ) : (
        <>
          {failed && (
            <p className="mt-3 rounded-card bg-est-soft px-3 py-2 text-xs text-est">
              마지막 갱신 실패({v.status?.last_attempt_at?.slice(0, 10)}): {v.status?.last_error}
            </p>
          )}
          <div className="mt-3 grid gap-2 sm:grid-cols-4">
            <div className="rounded-card bg-surface-sunken px-3 py-2">
              <p className="text-xs text-ink-muted">평가액({sum.to})</p>
              <p className="text-sm tabular-nums text-ink">{won(v.daily[v.daily.length - 1].total)}</p>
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
            {v.latest && <>보유 {v.latest.holdings.length}종목 · 현금 {won(v.latest.cash)}</>}
            {v.lastRebalance && (
              <>
                {" "}
                · 마지막 리밸런싱 {v.lastRebalance.date}(매도 {v.lastRebalance.sells}건 · 매수 {v.lastRebalance.buys}건 · 비용 {won(v.lastRebalance.cost)})
              </>
            )}
          </p>

          {v.months.length > 0 && (
            <div className="mt-3 overflow-x-auto">
              <p className="text-xs text-ink-muted">연구 포워드 장부와 월별 비교(누적 차이 연환산 {FIP1C_VIRTUAL_GAP_ALERT_PP}%p 이상이면 원인 분해 표시 대상)</p>
              <table className="mt-1 w-full text-left text-sm">
                <thead>
                  <tr className="text-ink-muted">
                    <th className="pb-1 pr-3 font-normal">월말</th>
                    <th className="pb-1 pr-3 font-normal">가상</th>
                    <th className="pb-1 pr-3 font-normal">포워드 FIP1C</th>
                    <th className="pb-1 pr-3 font-normal">069500</th>
                    <th className="pb-1 font-normal">누적 차이(연환산)</th>
                  </tr>
                </thead>
                <tbody>
                  {v.months.map((m) => (
                    <tr key={m.month_end} className="border-t border-border tabular-nums">
                      <td className="py-1 pr-3 text-ink">{m.month_end}</td>
                      <td className={`py-1 pr-3 ${tone(m.paper_ret_pct)}`}>{signed(m.paper_ret_pct, "%")}</td>
                      <td className={`py-1 pr-3 ${tone(m.fwd_fip1c_ret_pct)}`}>{signed(m.fwd_fip1c_ret_pct, "%")}</td>
                      <td className={`py-1 pr-3 ${tone(m.fwd_b069500_ret_pct)}`}>{signed(m.fwd_b069500_ret_pct, "%")}</td>
                      <td className="py-1 text-ink">
                        {signed(m.gap_ann_pp, "%p")}
                        {m.alert && <span className="ml-1 rounded-full bg-est-soft px-1.5 py-0.5 text-[10px] text-est">{FIP1C_VIRTUAL_GAP_ALERT_PP}%p 이상</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
