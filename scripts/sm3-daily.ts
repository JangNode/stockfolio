/**
 * SM3 소액 8종목(관찰) 계좌 일일 배치(사용자 결정 2026-12-21, 외부 주문 없음). 운영 문서: docs/ops/sm3-observe.md
 * 정식 후보가 아니다 — 관문 I 미확인, 관찰용, 매매 권유 아님. 기록 대상은 AI 모의투자의 "SM3 소액 8종목(관찰)" 계좌(paper_portfolios style = sm3)다.
 *
 * 매 실행마다 첫 신호일(2026-12-30, 빈 계좌 1,000만 원)부터 지금까지를 처음부터 다시 계산한다(lib/sm3Engine.ts). 같은 데이터·같은 순서면 같은 결과이고,
 * 분할·병합 탐지가 늦게 들어와도 지난 날짜 기록이 맞게 고쳐진다. 마지막 데이터일 종가 판단으로 정해진 다음 거래일 종가 주문(손절·편출·편입)은
 * sm3_state 한 행에 남겨 스크리닝 화면이 보여준다.
 * - 입력: 연도별 Parquet(2025~, 앱 시세 자료) · 분할·병합 조정 · 월말 KOSPI 목록(연구 수집 파일 + fip1c_kospi_month_end; 없는 월말만 KRX 1회) · 069500 종가(날짜마다 1회).
 * - 쓰기: paper_daily_snapshots(바뀐 날짜만 upsert) · paper_trades(없는 행만 추가) · paper_positions(지금 보유에 맞춤) · paper_portfolios.cash · sm3_state(1행 덮어쓰기).
 *   매매 원장은 지우지 않는다. 쓰기 전에 DB 0.4 GB 가드를 확인한다.
 *
 * SM3_DRY_FROM=YYYY-MM-DD(월 마지막 거래일): 저장 없이(DB·Storage 쓰기 0) 그 날을 첫 신호일로 빈 계좌에서 시작해 계산해 출력만 한다(연구 대조·실데이터 확인용).
 *
 *   tsx --conditions=react-server scripts/sm3-daily.ts
 * 필요 환경변수: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY. 069500 종가·새 월말 KOSPI 목록: DATA_GO_KR_KEY(기본) 또는 KRX_API_KEY(예비).
 */
import { prepareFip1c, type Fip1cData } from "@/lib/fip1cEngine";
import {
  assertDbGuard, fetchKrxKospiCodes, getDbBytes, getNextOpenDay, insertKospiMonthEnds, listKospiMonthEnds, loadFip1cData, readKospiSnapshotFile, type KospiMonthEnd,
} from "@/lib/fip1cStorage";
import { listStoredSnapshots } from "@/lib/fip1cVirtualStorage";
import { summarizeVirtual } from "@/lib/fip1cVirtual";
import { fetchKrxEtfClose } from "@/lib/kodexSectorStorage";
import { hasKrxDaySource } from "@/lib/krxDailySource";
import { getSecuritiesTaxRate } from "@/lib/transactionCost";
import { FEE_PCT_PER_SIDE } from "@/lib/transactionCostConfig";
import { buildSm3State, expectedPriceEnd, toLedgerRows, toPositionRows } from "@/lib/sm3Account";
import { makeSm3Kit, simSm3, type Sm3Env } from "@/lib/sm3Engine";
import { SM3_CAPITAL, SM3_DATA_START_YEAR, SM3_ENDED_GRACE_DAYS, SM3_FIRST_SIGNAL, SM3_MAX_STOCKS, SM3_PRICE_READY_HM, SM3_START } from "@/lib/sm3Config";
import { getSm3Account, insertMissingSm3Trades, listRecentOpenDays, listSm3TradeKeys, recordSm3Attempt, saveSm3State, syncSm3Positions, updateSm3Cash, upsertSm3Snapshots } from "@/lib/sm3Storage";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const won = (x: number): string => `${Math.round(x).toLocaleString("en-US")}원`;
const pct = (x: number): string => `${(x * 100).toFixed(2)}%`;

async function main(): Promise<void> {
  const dryFrom = process.env.SM3_DRY_FROM?.trim() || "";
  if (dryFrom && !DATE_RE.test(dryFrom)) throw new Error(`SM3_DRY_FROM=${dryFrom} 형식 오류(YYYY-MM-DD)`);
  const dry = dryFrom !== "";
  const firstSignal = dry ? dryFrom : SM3_FIRST_SIGNAL;
  const hasSource = hasKrxDaySource();
  console.log(`SM3 소액 8종목(관찰) ${dry ? `확인 실행(저장 없음) 첫 신호일 ${firstSignal}` : `첫 신호일 ${firstSignal}(체결 ${SM3_START})`} · 시작 금액 ${won(SM3_CAPITAL)} · 관문 I 미확인, 관찰용, 매매 권유 아님`);

  // ---- 월말 KOSPI 목록: 연구 수집 파일(~2026-10-23) + 그 뒤 월말(fip1c_kospi_month_end) ----
  const fileSnaps = await readKospiSnapshotFile();
  if (!fileSnaps.length) throw new Error("월말 시장 구분 파일에 KOSPI 행이 없다");
  const fileEnd = fileSnaps[fileSnaps.length - 1].date;
  const stored: KospiMonthEnd[] = [...fileSnaps, ...(await listKospiMonthEnds()).filter((r) => r.date > fileEnd)];
  const snapshots: Fip1cData["kospiSnapshots"] = stored.map((r) => ({ date: r.date, codes: new Set(r.codes) }));

  // ---- 가격·제외 규칙(2025~, 첫 신호일 앞 252거래일 + 여유) ----
  const T0 = Date.now();
  const loaded = await loadFip1cData(snapshots, SM3_DATA_START_YEAR);
  const { data, nameOf, dataEnd } = loaded;
  console.log(`가격: 종목 ${data.stocks.length}개, 거래일 ${data.cal.length}일 ${data.cal[0]}~${dataEnd} | 제외 규칙 ${data.excluded.size}종목 | 월말 KOSPI 목록 ${stored.length}개 | 읽기 ${((Date.now() - T0) / 1000).toFixed(0)}초`);
  const name = (code: string): string => nameOf.get(code) ?? code;
  // 가격 자료가 직전 거래일까지 없으면 월말 신호를 놓치거나 지난 주문을 다시 보여 주게 된다 — 저장하지 않고 실패로 알린다.
  if (!dry) {
    const now = new Date().toLocaleString("sv-SE", { timeZone: "Asia/Seoul" });
    const expected = expectedPriceEnd(await listRecentOpenDays(now.slice(0, 10)), now, SM3_PRICE_READY_HM);
    if (expected === null) throw new Error(`거래일 캘린더에 ${now.slice(0, 10)} 앞 거래일이 없어 신호일을 확인할 수 없다 — 저장하지 않는다`);
    if (dataEnd < expected) throw new Error(`가격 자료가 ${dataEnd}까지만 있다(${expected}까지 있어야 함) — 저장하지 않는다. 시장 국면 배치의 가격 갱신을 확인한 뒤 다시 실행한다`);
  }
  const startIdx = data.cal.indexOf(firstSignal);
  if (startIdx < 0) {
    console.log(`첫 신호일 ${firstSignal} 가격 자료가 아직 없음(데이터 마지막 ${dataEnd}) — 기록 없음`);
    return;
  }
  if (startIdx + 1 < data.cal.length && data.cal[startIdx + 1].slice(0, 7) === firstSignal.slice(0, 7)) throw new Error(`${firstSignal}은 그 달 마지막 거래일이 아니다(다음 거래일 ${data.cal[startIdx + 1]})`);

  // 마지막 데이터일의 다음 거래일(캘린더)이 다른 달이면 마지막 데이터일이 월말이다 — 그 월말 KOSPI 목록도 필요하다.
  const nextExecDate = await getNextOpenDay(dataEnd);
  if (nextExecDate === null) throw new Error(`거래일 캘린더에 ${dataEnd} 다음 거래일이 없어 월말인지 확인할 수 없다 — 저장하지 않는다`);
  const finalIsMonthEnd = nextExecDate.slice(0, 7) !== dataEnd.slice(0, 7);
  const lastSnap = stored[stored.length - 1].date;
  const needed: string[] = [];
  for (let k = 0; k < data.cal.length; k++) {
    const d = data.cal[k];
    if (d <= lastSnap || k < startIdx) continue;
    const isMonthEnd = k + 1 < data.cal.length ? data.cal[k + 1].slice(0, 7) !== d.slice(0, 7) : finalIsMonthEnd;
    if (isMonthEnd) needed.push(d);
  }
  const fetched: KospiMonthEnd[] = [];
  if (needed.length && !hasSource) throw new Error(`월말 KOSPI 목록(${needed.join(", ")})이 없는데 시세를 받을 키(DATA_GO_KR_KEY·KRX_API_KEY)가 없다`);
  for (const d of needed) {
    const codes = await fetchKrxKospiCodes(d);
    fetched.push({ date: d, codes });
    snapshots.push({ date: d, codes: new Set(codes) });
    console.log(`월말 KOSPI 목록 ${d}: KRX ${codes.length}종목`);
  }
  snapshots.sort((a, b) => (a.date < b.date ? -1 : 1));

  // ---- 계산 ----
  const kit = makeSm3Kit(prepareFip1c(data), SM3_ENDED_GRACE_DAYS);
  const env: Sm3Env = { buyMult: data.buyMult, sellRate: data.sellRate, baseSlip: data.baseSlip, feeRate: FEE_PCT_PER_SIDE, taxRate: (d) => getSecuritiesTaxRate(d, "KR") };
  const run = simSm3(kit, env, { startIdx, capital: SM3_CAPITAL, finalIsMonthEnd });
  for (const v of run.vanished) console.warn(`${v.date} ${v.code}: 거래가 끝난 종목(상장폐지 등) — 연구 소멸 규칙대로 ${v.loss ? "전액 손실" : "마지막 종가 청산"}`);
  const closeOf = (code: string): number | null => loaded.rawCloseAsOf(code, dataEnd)?.close ?? null;
  const state = buildSm3State(run, { firstSignal, start: SM3_START, nextExecDate, nameOf: name, closeOf });
  const last = run.days[run.days.length - 1];
  const ledger = toLedgerRows(run.trades, name);

  // ---- 069500 종가: 저장된 값을 쓰고 없는 날짜만 받는다 ----
  const account = dry ? null : await getSm3Account();
  const stored2 = account ? await listStoredSnapshots(account.portfolioId) : [];
  const storedBy = new Map(stored2.map((s) => [s.snapshot_date, s]));
  const bench = new Map<string, number | null>(stored2.map((s) => [s.snapshot_date, s.benchmark_close]));
  const fetchedBench = new Set<string>();
  if (!hasSource) console.warn("DATA_GO_KR_KEY·KRX_API_KEY 없음 — 069500 종가를 받지 않음(비교 열이 빈 날짜는 다음 실행에서 채움)");
  if (!dry) for (const day of run.days) {
    if (bench.get(day.date) != null || !hasSource) continue;
    const c = await fetchKrxEtfClose(day.date);
    bench.set(day.date, c);
    if (c !== null) fetchedBench.add(day.date);
  }

  console.log(`\n데이터 ${dataEnd}까지 | 체결 거래일 ${run.days.length}일 | 매매 ${ledger.length}건(원 주문 ${run.trades.length}) | 손절 FIP ${run.stopsFip} · LV ${run.stopsLv} | 최대 보유 ${run.maxHold}종목(상한 ${SM3_MAX_STOCKS})`);
  if (last) {
    const sum = summarizeVirtual(run.days.map((d) => ({ date: d.date, total: d.total, bench: bench.get(d.date) ?? null })), SM3_CAPITAL);
    console.log(`평가액 ${won(last.total)}(현금 ${won(last.cash)}, 보유 ${new Set(last.holdings.map((h) => h.code)).size}종목) · 누적 ${sum ? pct(sum.cum) : "-"} · 최대 낙폭 ${sum ? pct(sum.mdd) : "-"}`);
  }
  console.log(`마지막 월말 신호 ${run.lastMonthEnd?.date ?? "-"} · FIP1 선정 ${run.lastMonthEnd?.fip.map(name).join(", ") ?? "-"} · LV 변동성 배율 ${run.lvMult}`);
  console.log(`다음 거래일(${nextExecDate}) 종가 체결 예정 주문 ${run.pending.length}건: ${run.pending.map((p) => `${p.side === "buy" ? "매수" : "매도"} ${name(p.code)}(${p.role}, ${p.reason})`).join(" · ") || "없음"}`);
  console.log(`목표: ${run.targets.map((t) => `${name(t.code)}(${t.role}) ${(t.weight * 100).toFixed(1)}%`).join(", ")}`);
  if (dry) {
    // 연구 시뮬레이터 대조용 출력(주문·일별 평가). 형식은 docs/research/sm3-crosscheck-fresh-*.csv와 같은 열 순서로 맞춘다.
    for (const t of run.trades) console.log(`SM3_TRADE,${t.date},${t.role},${t.side},${t.code},${t.qty},${t.close},${t.reason}`);
    for (const d of run.days) console.log(`SM3_DAY,${d.date},${Math.round(d.cash)},${Math.round(d.total)},${d.holdings.map((h) => `${h.role}:${h.code}:${h.qty}`).sort().join("|")}`);
    console.log("확인 실행 — 저장하지 않음");
    return;
  }
  if (!account) return;
  assertDbGuard(await getDbBytes());
  await insertKospiMonthEnds(fetched);
  const changed = new Set(run.days.filter((d) => {
    const s = storedBy.get(d.date);
    return !s || fetchedBench.has(d.date) || Math.abs(s.equity - d.total) > 0.5 || Math.abs(s.cash - d.cash) > 0.5;
  }).map((d) => d.date));
  await upsertSm3Snapshots(account.portfolioId, run.days, bench, SM3_CAPITAL, changed);
  const oldKeys = await listSm3TradeKeys(account.portfolioId);
  const added = await insertMissingSm3Trades(account, ledger, oldKeys);
  const newKeys = new Set(ledger.map((t) => `${t.date}|${t.code}|${t.side}`));
  const stale = [...oldKeys].filter((k) => !newKeys.has(k));
  if (stale.length) console.warn(`다시 계산에서 없어진 매매 행 ${stale.length}건(삭제하지 않음): ${stale.slice(0, 10).join(", ")}`);
  if (last) {
    await syncSm3Positions(account, toPositionRows(last, name));
    await updateSm3Cash(account.portfolioId, last.cash);
  }
  await saveSm3State(dataEnd, state);
  console.log(`저장: 일별 ${changed.size}행(전체 ${run.days.length}) · 새 매매 ${added}행(전체 ${ledger.length}) · sm3_state 1행 · 월말 KOSPI 목록 ${fetched.length}행 추가`);
}

main()
  .then(async () => { if (!process.env.SM3_DRY_FROM?.trim()) await recordSm3Attempt(null); })
  .catch(async (error) => {
    const msg = error instanceof Error ? error.message : String(error);
    console.error(`SM3 일일 배치 실패: ${msg}`);
    if (!process.env.SM3_DRY_FROM?.trim()) await recordSm3Attempt(msg);
    process.exit(1);
  });
