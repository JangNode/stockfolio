"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { authJsonFetcher } from "@/lib/authFetch";
import { useMarket } from "@/components/MarketContext";
import { KR_PRICE_SOURCE_LABEL } from "@/lib/fscConfig";
import { fip1cShares } from "@/lib/fip1cEngine";
import type { Fip1cSignalRow } from "@/lib/fip1cStorage";

interface Fip1cResponse {
  signals: Fip1cSignalRow[];
  status: { last_attempt_at: string | null; last_success_at: string | null; last_error: string | null } | null;
}

const won = (x: number): string => `${Math.round(x).toLocaleString("ko-KR")}원`;
const pct = (x: number, digits = 2): string => `${(x * 100).toFixed(digits)}%`;
const sleeveLabel = (s: "core" | "fip1"): string => (s === "core" ? "코어" : "FIP1");

/** 스크리닝 화면(국내)에서 FIP1C 전략을 골랐을 때의 결과: 월말 신호의 목표 종목·비중, 직전 신호 대비 편입·편출, 계좌 금액별 매수 수량. */
export default function Fip1cCandidates() {
  const { market } = useMarket();
  const { data, error, isLoading } = useSWR<Fip1cResponse>(market === "KR" ? "/api/strategies/fip1c" : null, authJsonFetcher);
  const [amountText, setAmountText] = useState("");
  const amount = Number(amountText) || 0;
  const latest = data?.signals[0];

  const rows = useMemo(() => {
    if (!latest) return [];
    return latest.targets.map((t) => {
      const shares = fip1cShares(amount, t.weight, t.close);
      return { ...t, shares, cost: t.close ? shares * t.close : 0 };
    });
  }, [latest, amount]);
  const invested = rows.reduce((a, r) => a + r.cost, 0);

  if (market !== "KR") return null;

  const statusFailed =
    data?.status?.last_error && (!data.status.last_success_at || (data.status.last_attempt_at ?? "") > data.status.last_success_at);

  return (
    <div className="w-full max-w-4xl rounded-card border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-base font-semibold text-ink">FIP1C 코어+꾸준한 상승 (월간)</p>
        <span className="rounded-full bg-est-soft px-2 py-0.5 text-[11px] font-medium text-est">검증 중인 후보(포워드 관찰 중), 매매 권유 아님</span>
        <Link href="/paper-trading" className="ml-auto text-xs font-medium text-ink-muted hover:text-ink">
          AI 모의투자 FIP1C 계좌 보기 →
        </Link>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-ink-muted">
        코어 40%(코스피 시총 상위 2종목, 5거래일 연속 밖이면 교체, 교체 때 시총 비율) + FIP1 60%(코스피 시총 상위 200 중 최근 252거래일 상승일 비율 − 하락일
        비율 상위 30종목 동일 비중, 기존 보유는 60위 안이면 유지). 매월 마지막 거래일 종가로 신호를 정하고 다음 거래일 종가에 맞춘다. 신호는 다음 달 첫 거래일
        오전에 계산된다.
      </p>

      {isLoading ? (
        <p className="mt-4 text-sm text-ink-muted">불러오는 중...</p>
      ) : error ? (
        <p className="mt-4 text-sm text-fall">불러오지 못했습니다.</p>
      ) : (
        <>
          {statusFailed && (
            <p className="mt-3 rounded-card bg-est-soft px-3 py-2 text-xs text-est">
              마지막 계산 실패({data?.status?.last_attempt_at?.slice(0, 10)}): {data?.status?.last_error}
            </p>
          )}

          {!latest ? (
            <p className="mt-4 text-sm text-ink-muted">아직 계산된 신호가 없습니다.</p>
          ) : (
            <>
              <div className="mt-4 grid gap-2 sm:grid-cols-3">
                <div className="rounded-card bg-surface-sunken px-3 py-2">
                  <p className="text-xs text-ink-muted">신호일(종가 기준)</p>
                  <p className="text-sm tabular-nums text-ink">{latest.signal_date}</p>
                </div>
                <div className="rounded-card bg-surface-sunken px-3 py-2">
                  <p className="text-xs text-ink-muted">체결 예정(종가)</p>
                  <p className="text-sm tabular-nums text-ink">{latest.exec_date ?? "신호일 다음 거래일"}</p>
                </div>
                <div className="rounded-card bg-surface-sunken px-3 py-2">
                  <p className="text-xs text-ink-muted">다음 신호일</p>
                  <p className="text-sm tabular-nums text-ink">{latest.next_signal_date ?? "다음 달 마지막 거래일"}</p>
                </div>
              </div>

              <div className="mt-3 text-xs leading-relaxed text-ink-muted">
                {latest.prev_signal_date ? (
                  <>
                    <p>
                      직전 신호({latest.prev_signal_date}) 대비 편입 {latest.added.length}:{" "}
                      {latest.added.length ? latest.added.map((x) => `${x.name}(${sleeveLabel(x.sleeve)})`).join(", ") : "없음"}
                    </p>
                    <p>
                      편출 {latest.removed.length}: {latest.removed.length ? latest.removed.map((x) => `${x.name}(${sleeveLabel(x.sleeve)})`).join(", ") : "없음"}
                    </p>
                  </>
                ) : (
                  <p>직전 신호 없음</p>
                )}
                {latest.core_state.pending && (
                  <p className="text-est">
                    코어 교체 예정: {latest.core_state.pending.sells.join(", ") || "-"} → {latest.core_state.pending.buys.join(", ") || "-"} (체결 때 시총 비율로 다시 맞춤)
                  </p>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <label htmlFor="fip1c-amount" className="text-xs text-ink-muted">
                  계좌 금액
                </label>
                <input
                  id="fip1c-amount"
                  inputMode="numeric"
                  placeholder="예: 10000000"
                  value={amountText}
                  onChange={(e) => setAmountText(e.target.value.replace(/[^0-9]/g, ""))}
                  className="w-40 rounded-card border border-border bg-surface px-2 py-1 text-sm tabular-nums text-ink placeholder:text-ink-faint"
                />
                {amount > 0 && (
                  <span className="text-xs text-ink-muted">
                    {won(amount)} · 매수 합계 {won(invested)} · 남는 금액 {won(amount - invested)}
                  </span>
                )}
              </div>

              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="text-ink-muted">
                      <th className="pb-2 pr-3 font-normal">구분</th>
                      <th className="pb-2 pr-3 font-normal">종목</th>
                      <th className="pb-2 pr-3 font-normal">목표 비중</th>
                      <th className="pb-2 pr-3 font-normal">신호일 종가</th>
                      {amount > 0 && <th className="pb-2 pr-3 font-normal">수량</th>}
                      {amount > 0 && <th className="pb-2 font-normal">금액</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={`${r.sleeve}-${r.code}`} className="border-t border-border">
                        <td className="py-1.5 pr-3 text-xs text-ink-muted">
                          {sleeveLabel(r.sleeve)}
                          {r.rank ? ` ${r.rank}위` : ""}
                        </td>
                        <td className="py-1.5 pr-3 text-ink">
                          {r.name} <span className="text-xs text-ink-faint">{r.code}</span>
                          {r.is_new && <span className="ml-1 rounded-full bg-rise-soft px-1.5 py-0.5 text-[10px] text-rise">신규</span>}
                        </td>
                        <td className="py-1.5 pr-3 tabular-nums text-ink">{pct(r.weight, 3)}</td>
                        <td className="py-1.5 pr-3 tabular-nums text-ink">
                          {r.close ? won(r.close) : "-"}
                          {r.close_date && (
                            <span className="ml-1 whitespace-nowrap rounded-full bg-est-soft px-1.5 py-0.5 text-[10px] text-est">
                              종가 없음(직전 종가 사용, {r.close_date})
                            </span>
                          )}
                        </td>
                        {amount > 0 && <td className="py-1.5 pr-3 tabular-nums text-ink">{r.shares.toLocaleString("ko-KR")}주</td>}
                        {amount > 0 && <td className="py-1.5 tabular-nums text-ink-muted">{won(r.cost)}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p className="mt-3 text-[11px] leading-relaxed text-ink-faint">
                수량 = 계좌 금액 × 목표 비중 ÷ 신호일 종가, 1주 단위 반올림(반올림 때문에 합계가 계좌 금액을 조금 넘을 수 있음). 신호일에 종가가 없는
                종목(거래정지 등)은 직전 종가로 계산한다. 체결은 체결 예정일 종가라 실제 금액은
                달라진다. 코어 비중은 신호일 종가 기준 보유 비중(교체 예정이면 교체 후 시총 비율). 계산 {latest.computed_at?.slice(0, 16).replace("T", " ")} UTC · 가격
                자료 ~{latest.data_end} · K200P {latest.k200_count}종목 중 신호값 {latest.valid_count}종목. {KR_PRICE_SOURCE_LABEL}.
              </p>
            </>
          )}
        </>
      )}
    </div>
  );
}
