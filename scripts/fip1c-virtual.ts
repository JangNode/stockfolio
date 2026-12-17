/**
 * FIP1C 앱 내부 가상 포트폴리오 일일 배치(사용자 지정 2026-12-17, 외부 주문 없음). 운영 문서: docs/ops/fip1c-virtual-portfolio.md
 *
 * 매 실행마다 시작일(2027-01-04 체결)부터 지금까지를 처음부터 다시 계산해(lib/fip1cVirtual.ts) 기록 표를 맞춘다.
 * - 입력: fip1c_signals(체결일·목표 줄·신호일 원 종가), 연도별 Parquet 원 종가(앱 시세 자료), 분할·병합 조정 계수
 *   (stock_price_adjustment_events applied + FIP1C 가격 보정 17건 중 기간 안의 것), 069500 원 종가(KRX Open API, 날짜마다 1회 받아 일별 행에 저장).
 * - 처음부터 다시 계산하는 이유: 분할·병합 탐지는 주 1회라 늦게 들어오는데, 다시 계산하면 그 전 날짜 기록도 맞게 고쳐진다.
 * - 쓰기: fip1c_paper_daily(새 날짜·값이 바뀐 날짜만 upsert), fip1c_paper_orders(mode = virtual, upsert), fip1c_paper_monthly(끝난 달, upsert).
 *   삭제 없음. 다시 계산으로 없어진 매매 행은 경고만 남긴다. 쓰기 전에 DB 0.4 GB 가드를 확인한다.
 *
 * FIP1C_VIRTUAL_DRY_FROM=YYYY-MM-DD: 저장 없이(DB 쓰기 0) 그 체결일부터 계산해 출력만 한다(실데이터 확인용).
 *
 *   tsx --conditions=react-server scripts/fip1c-virtual.ts
 * 필요 환경변수: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY. 069500 종가: KRX_API_KEY(없으면 비교 열이 비고 경고).
 */
import { compareMonths, parseForwardLog, simulateVirtual, summarizeVirtual, type VirtualEvent, type VirtualSignal } from "@/lib/fip1cVirtual";
import {
  listStoredDaily, listVirtualSignals, listVirtualTradeKeys, recordVirtualAttempt, tradeKey, upsertMonthly, upsertVirtualDays, upsertVirtualTrades,
} from "@/lib/fip1cVirtualStorage";
import { assertDbGuard, getDbBytes } from "@/lib/fip1cStorage";
import { downloadYearPrices } from "@/lib/stockDailyPricesStorage";
import { loadAppliedAdjustmentsForCodes } from "@/lib/stockPriceAdjustmentsStorage";
import { fetchKrxEtfClose } from "@/lib/kodexSectorStorage";
import { getSecuritiesTaxRate } from "@/lib/transactionCost";
import { FEE_PCT_PER_SIDE } from "@/lib/transactionCostConfig";
import { FIP1C_ENDED_GRACE_DAYS, FIP1C_PRICE_OVERRIDES, FIP1C_SLIP_K200, FIP1C_VANISH_HALT_DAYS, FIP1C_VANISH_MIN_CLOSE, FIP1C_VANISH_WINDOW_DAYS } from "@/lib/fip1cConfig";
import { FIP1C_FORWARD_LOG_URL, FIP1C_VIRTUAL_CAPITAL, FIP1C_VIRTUAL_GAP_ALERT_PP, FIP1C_VIRTUAL_START } from "@/lib/fip1cVirtualConfig";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const won = (x: number): string => `${Math.round(x).toLocaleString("en-US")}원`;
const pct = (x: number): string => `${(x * 100).toFixed(2)}%`;
const todayKst = (): string => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Seoul" });

async function main(): Promise<void> {
  const dryFrom = process.env.FIP1C_VIRTUAL_DRY_FROM?.trim() || "";
  if (dryFrom && !DATE_RE.test(dryFrom)) throw new Error(`FIP1C_VIRTUAL_DRY_FROM=${dryFrom} 형식 오류(YYYY-MM-DD)`);
  const dry = dryFrom !== "";
  const start = dry ? dryFrom : FIP1C_VIRTUAL_START;
  console.log(`FIP1C 가상 포트폴리오 ${dry ? `확인 실행(저장 없음) 시작 ${start}` : `시작 ${start}`} · 시작 금액 ${won(FIP1C_VIRTUAL_CAPITAL)}`);

  const sigRows = await listVirtualSignals(start);
  if (sigRows.length === 0) { console.log(`체결일이 ${start} 이후인 신호가 아직 없음 — 기록 없음`); return; }
  const signals: VirtualSignal[] = sigRows.map((s) => ({ signalDate: s.signal_date, execDate: s.exec_date, rows: s.targets.map((t) => ({ code: t.code, name: t.name, weight: t.weight, close: t.close })) }));
  const codes = new Set(signals.flatMap((s) => s.rows.map((r) => r.code)));

  // 원 종가(관심 종목만)와 거래일(Parquet에 있는 날짜)
  const closes = new Map<string, Map<string, number>>();
  const cal = new Set<string>();
  for (let y = Number(start.slice(0, 4)); y <= Number(todayKst().slice(0, 4)); y++) {
    for (const r of await downloadYearPrices(y)) {
      if (r.tradeDate < start) continue;
      cal.add(r.tradeDate);
      if (codes.has(r.stockCode) && r.closePrice > 0) {
        let m = closes.get(r.stockCode);
        if (!m) closes.set(r.stockCode, (m = new Map()));
        m.set(r.tradeDate, r.closePrice);
      }
    }
  }
  const dates = [...cal].sort();
  if (dates.length === 0 || dates[0] > signals[0].execDate) {
    console.log(`시세 자료에 첫 체결일 ${signals[0].execDate} 종가가 아직 없음(연도별 Parquet은 다음 거래일 10:00 KST 갱신) — 기록 없음`);
    return;
  }
  const closeOn = (code: string, d: string): number | null => closes.get(code)?.get(d) ?? null;
  for (const s of signals) if (s.execDate <= dates[dates.length - 1] && !cal.has(s.execDate)) console.warn(`${s.signalDate} 신호의 체결일 ${s.execDate}이 시세 자료 거래일에 없음 — 그달 매매 없음(신호 행·시세 자료 확인)`);

  // 분할·병합: applied 조정 계수 + FIP1C 가격 보정(기간 안). 보정 계수는 lib/fip1cStorage.ts applyReturnOverride와 같은 식.
  const events = new Map<string, VirtualEvent[]>();
  for (const [code, list] of await loadAppliedAdjustmentsForCodes([...codes])) for (const a of list) if (a.eventDate >= start) events.set(code, [...(events.get(code) ?? []), { date: a.eventDate, factor: a.factor }]);
  for (const o of FIP1C_PRICE_OVERRIDES) {
    if (!codes.has(o.code) || o.date <= start) continue;
    const i = dates.indexOf(o.date), c1 = closeOn(o.code, o.date), c0 = i > 0 ? closeOn(o.code, dates[i - 1]) : null;
    if (c1 && c0) events.set(o.code, [...(events.get(o.code) ?? []), { date: o.date, factor: c1 / (1 + o.ret) / c0 }]);
  }
  for (const l of events.values()) l.sort((a, b) => (a.date < b.date ? -1 : 1));

  const costs = { fee: FEE_PCT_PER_SIDE, slipOf: () => FIP1C_SLIP_K200, taxRate: (d: string) => getSecuritiesTaxRate(d, "KR") };
  const vanish = { graceDays: FIP1C_ENDED_GRACE_DAYS, windowDays: FIP1C_VANISH_WINDOW_DAYS, haltDays: FIP1C_VANISH_HALT_DAYS, minClose: FIP1C_VANISH_MIN_CLOSE };
  const run = simulateVirtual({ dates, signals, closeOn, events, capital: FIP1C_VIRTUAL_CAPITAL, costs, vanish });
  const shadow = simulateVirtual({ dates, signals, closeOn, events, capital: FIP1C_VIRTUAL_CAPITAL, costs, vanish, fractional: true });
  for (const v of run.vanished) console.warn(`${v.date} ${v.code}: 거래가 끝난 종목(상장폐지 등) — 연구 소멸 규칙대로 ${v.loss ? "전액 손실" : "마지막 종가 청산"}`);
  for (const s of run.skipped) console.warn(`${s.date} ${s.code}: 체결일 종가 없음(거래정지 등) — 매매하지 않고 보유 유지`);

  // 069500 종가: 저장된 값을 쓰고, 없는 날짜만 KRX에서 받는다.
  const stored = dry ? [] : await listStoredDaily();
  const storedBy = new Map(stored.map((s) => [s.trade_date, s]));
  const bench = new Map<string, number | null>(stored.map((s) => [s.trade_date, s.b069500_close]));
  const fetched = new Set<string>();
  const apiKey = process.env.KRX_API_KEY?.trim();
  if (!apiKey) console.warn("KRX_API_KEY 없음 — 069500 종가를 받지 않음(비교 열이 빈 날짜는 다음 실행에서 채움)");
  for (const d of dates) {
    if (bench.get(d) != null || !apiKey) continue;
    const c = await fetchKrxEtfClose(d, apiKey);
    bench.set(d, c);
    if (c !== null) fetched.add(d);
  }

  const last = run.days[run.days.length - 1];
  const sum = summarizeVirtual(run.days.map((d) => ({ date: d.date, total: d.total, bench: bench.get(d.date) ?? null })), FIP1C_VIRTUAL_CAPITAL);
  const sLast = shadow.days[shadow.days.length - 1];
  console.log(`${dates[0]}~${last.date} ${dates.length}거래일 · 체결 ${signals.filter((s) => s.execDate <= last.date).length}회 · 매매 ${run.trades.length}건 · 비용 합 ${won(run.days.reduce((a, d) => a + d.costAmt, 0))}`);
  console.log(`평가액 ${won(last.total)}(현금 ${won(last.cash)}, 보유 ${last.holdings.length}종목) · 누적 ${sum ? pct(sum.cum) : "-"} · 최대 낙폭 ${sum ? pct(sum.mdd) : "-"} · 069500 ${sum?.benchCum != null ? pct(sum.benchCum) : "-"} · 차이 ${sum?.excess != null ? `${(sum.excess * 100).toFixed(2)}%p` : "-"} · 소수 주 계산 평가액 ${won(sLast.total)}(반올림 효과 ${((last.total / sLast.total - 1) * 100).toFixed(3)}%)`);
  for (const t of run.trades.filter((x) => x.date === run.trades[run.trades.length - 1]?.date)) console.log(`  ${t.date} ${t.side === "buy" ? "매수" : "매도"} ${t.name}(${t.code}) ${t.qty}주${t.plannedQty !== t.qty ? `(계획 ${t.plannedQty})` : ""} 종가 ${won(t.close)} 체결가 ${won(t.price)} 수수료 ${won(t.fee)} 세금 ${won(t.tax)}`);

  // 포워드 장부와 월별 비교
  // 장부를 못 읽어도 일별·매매 기록은 저장한다(월별 비교만 다음 실행으로).
  let log: ReturnType<typeof parseForwardLog> | null = null;
  try {
    const res = await fetch(FIP1C_FORWARD_LOG_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    log = parseForwardLog(await res.text());
  } catch (e) {
    console.warn(`포워드 장부를 읽지 못함(${e instanceof Error ? e.message : String(e)}) — 월별 비교는 다음 실행에서`);
  }
  const months = log ? compareMonths(run.days, shadow.days, run.trades, log, FIP1C_VIRTUAL_GAP_ALERT_PP) : [];
  for (const m of months) {
    const x = m.decomposition;
    console.log(`월 ${m.start_date}~${m.month_end}: 가상 ${m.paper_ret_pct.toFixed(2)}% · 포워드 FIP1C ${m.fwd_fip1c_ret_pct.toFixed(2)}% · 069500 ${m.fwd_b069500_ret_pct.toFixed(2)}% · 누적 차이 연환산 ${m.gap_ann_pp.toFixed(2)}%p${m.alert ? " [경고]" : ""} · 분해(그달 %p): 반올림 ${x.rounding_pp.toFixed(3)}, 그 밖 ${x.other_pp.toFixed(3)}, 비용 ${x.cost_pct.toFixed(3)}%`);
  }

  if (dry) { console.log("확인 실행 — 저장하지 않음"); return; }
  assertDbGuard(await getDbBytes());
  const changed = run.days.filter((d) => {
    const s = storedBy.get(d.date);
    return !s || fetched.has(d.date) || Math.abs(s.total_eval - d.total) > 0.5 || Math.abs(s.cash - d.cash) > 0.5;
  });
  await upsertVirtualDays(changed, bench);
  const oldKeys = await listVirtualTradeKeys();
  await upsertVirtualTrades(run.trades);
  const newKeys = new Set(run.trades.map(tradeKey));
  const stale = [...oldKeys].filter((k) => !newKeys.has(k));
  if (stale.length) console.warn(`다시 계산에서 없어진 매매 행 ${stale.length}건(삭제하지 않음): ${stale.slice(0, 10).join(", ")}`);
  await upsertMonthly(months);
  console.log(`저장: 일별 ${changed.length}행(전체 ${run.days.length}) · 매매 ${run.trades.length}행 · 월별 ${months.length}행`);
}

main()
  .then(async () => { if (!process.env.FIP1C_VIRTUAL_DRY_FROM?.trim()) await recordVirtualAttempt(null); })
  .catch(async (error) => {
    const msg = error instanceof Error ? error.message : String(error);
    console.error(`FIP1C 가상 포트폴리오 실패: ${msg}`);
    if (!process.env.FIP1C_VIRTUAL_DRY_FROM?.trim()) await recordVirtualAttempt(msg);
    process.exit(1);
  });
