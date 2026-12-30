"use client";

import Link from "next/link";
import useSWR from "swr";
import { authJsonFetcher } from "@/lib/authFetch";
import { useMarket } from "@/components/MarketContext";
import { KR_PRICE_SOURCE_LABEL } from "@/lib/fscConfig";
import { fip1cShares } from "@/lib/fip1cEngine";
import { SM3_BADGE, SM3_CAPITAL, SM3_FIRST_SIGNAL, SM3_START, SM3_STRATEGY_LABEL } from "@/lib/sm3Config";
import { SM3_ROLE_LABEL, type Sm3State } from "@/lib/sm3Account";

interface Sm3Response {
  row: { as_of: string; computed_at: string; state: Sm3State } | null;
  status: { last_attempt_at: string | null; last_success_at: string | null; last_error: string | null } | null;
}

const won = (x: number): string => `${Math.round(x).toLocaleString("ko-KR")}원`;
const pct = (x: number, digits = 1): string => `${(x * 100).toFixed(digits)}%`;

/** 스크리닝 화면(국내)에서 SM3 소액 8종목(관찰)을 골랐을 때의 결과: 월말 목표 8종목과 1,000만 원 기준 매수 수량, 손절로 다음 거래일 종가에 팔 종목.
 * 정식 후보가 아니다(관문 I 미확인) — 관찰용, 매매 권유 아님. 값은 매일 배치(scripts/sm3-daily.ts)가 남긴 한 행이다. */
export default function Sm3Candidates() {
  const { market } = useMarket();
  const { data, error, isLoading } = useSWR<Sm3Response>(market === "KR" ? "/api/strategies/sm3" : null, authJsonFetcher);

  if (market !== "KR") return null;

  const st = data?.row?.state;
  const statusFailed =
    data?.status?.last_error && (!data.status.last_success_at || (data.status.last_attempt_at ?? "") > data.status.last_success_at);
  const sells = st?.pending.filter((p) => p.side === "sell") ?? [];
  const buys = st?.pending.filter((p) => p.side === "buy") ?? [];
  const targets = st?.targets ?? [];
  // 코어 종목은 목표가 1주에 못 미쳐 0주여도 자리를 차지한다(다음 월 체결까지 교체하지 않음)
  const zeroCore = targets.filter((t) => t.role === "core" && t.close && fip1cShares(SM3_CAPITAL, t.weight, t.close) === 0);
  const invested = targets.reduce((a, t) => a + (t.close ? fip1cShares(SM3_CAPITAL, t.weight, t.close) * t.close : 0), 0);

  return (
    <div className="w-full max-w-4xl rounded-card border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-base font-semibold text-ink">{SM3_STRATEGY_LABEL}</p>
        <span className="rounded-full bg-est-soft px-2 py-0.5 text-[11px] font-medium text-est">{SM3_BADGE}</span>
        <Link href="/paper-trading" className="ml-auto text-xs font-medium text-ink-muted hover:text-ink">
          AI 모의투자 SM3 계좌 보기 →
        </Link>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-ink-muted">
        코어 40%(코스피 시총 상위 2종목) + FIP1 30%(꾸준한 상승 상위 3종목, 고점 대비 −20% 손절) + LV1 30%(시총 상위 30 중 모멘텀 상위 3종목, 변동성 목표 20%, −20% 손절)의 합쳐서 최대 8종목.
        1,000만 원 계좌 기준으로 1주 단위 반올림, 종가가 계좌의 15%를 넘는 고가주는 제외합니다. 월말 종가로 목표를 정하고 다음 거래일 종가에 맞춥니다. 정식 후보가 아니며(관문 I 미확인) 관찰용입니다.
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

          {!st ? (
            <p className="mt-4 text-sm text-ink-muted">
              {SM3_FIRST_SIGNAL} 월말 신호부터 계산합니다(빈 계좌로 {SM3_START} 종가 체결 시작). 아직 계산된 결과가 없습니다.
            </p>
          ) : (
            <>
              <div className="mt-4 grid gap-2 sm:grid-cols-3">
                <div className="rounded-card bg-surface-sunken px-3 py-2">
                  <p className="text-xs text-ink-muted">마지막 월말 신호일</p>
                  <p className="text-sm tabular-nums text-ink">{st.last_month_end?.date ?? "-"}</p>
                </div>
                <div className="rounded-card bg-surface-sunken px-3 py-2">
                  <p className="text-xs text-ink-muted">다음 체결 예정(종가)</p>
                  <p className="text-sm tabular-nums text-ink">{st.next_exec_date ?? "다음 거래일"}</p>
                </div>
                <div className="rounded-card bg-surface-sunken px-3 py-2">
                  <p className="text-xs text-ink-muted">자료 기준일</p>
                  <p className="text-sm tabular-nums text-ink">{data?.row?.as_of}</p>
                </div>
              </div>

              {sells.length > 0 && (
                <div className="mt-3 rounded-card bg-est-soft px-3 py-2 text-xs text-est">
                  <p className="font-medium">다음 거래일 종가 매도 예정 ({st.next_exec_date ?? "다음 거래일"})</p>
                  <ul className="mt-1 space-y-0.5">
                    {sells.map((s) => (
                      <li key={`${s.role}-${s.code}`}>
                        {s.name} <span className="opacity-70">{s.code}</span> · {SM3_ROLE_LABEL[s.role]} · {s.reason}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {buys.length > 0 && (
                <p className="mt-2 text-xs text-ink-muted">
                  같은 날 매수 예정: {buys.map((b) => `${b.name}(${SM3_ROLE_LABEL[b.role]})`).join(", ")}
                </p>
              )}

              <p className="mt-4 text-sm font-medium text-ink">월말 목표 {targets.length}종목 · 1,000만 원 기준 매수 수량</p>
              <div className="mt-2 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="text-ink-muted">
                      <th className="pb-2 pr-3 font-normal">구분</th>
                      <th className="pb-2 pr-3 font-normal">종목</th>
                      <th className="pb-2 pr-3 font-normal">목표 비중</th>
                      <th className="pb-2 pr-3 font-normal">신호일 종가</th>
                      <th className="pb-2 pr-3 font-normal">수량</th>
                      <th className="pb-2 font-normal">금액</th>
                    </tr>
                  </thead>
                  <tbody>
                    {targets.map((t) => {
                      const shares = t.close ? fip1cShares(SM3_CAPITAL, t.weight, t.close) : 0;
                      return (
                        <tr key={`${t.role}-${t.code}`} className="border-t border-border">
                          <td className="py-1.5 pr-3 text-xs text-ink-muted">{SM3_ROLE_LABEL[t.role]}</td>
                          <td className="py-1.5 pr-3 text-ink">
                            {t.name} <span className="text-xs text-ink-faint">{t.code}</span>
                          </td>
                          <td className="py-1.5 pr-3 tabular-nums text-ink">{pct(t.weight)}</td>
                          <td className="py-1.5 pr-3 tabular-nums text-ink">{t.close ? won(t.close) : "-"}</td>
                          <td className="py-1.5 pr-3 tabular-nums text-ink">{shares.toLocaleString("ko-KR")}주</td>
                          <td className="py-1.5 tabular-nums text-ink-muted">{won(t.close ? shares * t.close : 0)}</td>
                        </tr>
                      );
                    })}
                    {targets.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-3 text-sm text-ink-muted">
                          목표 종목이 없습니다.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-xs text-ink-muted">
                매수 합계 {won(invested)} · 남는 금액 {won(SM3_CAPITAL - invested)} · LV1 변동성 배율 {st.lv_mult.toFixed(2)}
              </p>
              {zeroCore.length > 0 && (
                <p className="mt-1 text-xs text-ink-muted">
                  코어 {zeroCore.map((t) => t.name).join(", ")}: 목표 금액이 1주 가격에 못 미쳐 0주입니다. 자리는 유지하고, 못 산 금액은 다음 월 체결까지 현금으로 둡니다.
                </p>
              )}

              {st.holdings.length > 0 && (
                <>
                  <p className="mt-4 text-sm font-medium text-ink">보유 중 · 손절 감시(고점 대비 −20%에서 다음 거래일 매도)</p>
                  <ul className="mt-1 space-y-0.5 text-xs text-ink-muted">
                    {st.holdings
                      .filter((h) => h.role !== "core")
                      .map((h) => (
                        <li key={`${h.role}-${h.code}`}>
                          {h.name} <span className="text-ink-faint">{h.code}</span> · {SM3_ROLE_LABEL[h.role]} · {h.qty}주 · 진입 후 고점 대비{" "}
                          <span className={h.from_peak <= -0.15 ? "text-est" : "text-ink"}>{pct(h.from_peak)}</span>
                        </li>
                      ))}
                  </ul>
                </>
              )}

              <p className="mt-3 text-[11px] leading-relaxed text-ink-faint">
                수량 = 1,000만 원 × 목표 비중 ÷ 신호일 종가, 1주 단위 반올림. 체결은 체결 예정일 종가라 실제 금액은 달라집니다. 이 화면은 {SM3_BADGE}.
                손절 누적: FIP1 {st.stops.fip}회 · LV1 {st.stops.lv}회. 계산 {data?.row?.computed_at?.slice(0, 16).replace("T", " ")} UTC. {KR_PRICE_SOURCE_LABEL}.
              </p>
            </>
          )}
        </>
      )}
    </div>
  );
}
