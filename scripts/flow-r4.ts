/**
 * [연구 회차 4 — 임시, 병합 금지] 종목별 투자자 수급 수집 가능성 점검(MODE=probe)과 필요 구간 추정(MODE=need).
 * need: 외부 요청 0. probe: KRX ≤ FR4_KRX_PROBE_CAP건 + KIS 표본(20종목 × 4개월 × 호출 1회). DB·Storage 쓰기 0. 가격 성과·게이트 계산 없음.
 */
import { decodeTable, readTable, writeTable, storageUsage, MiB, kstTime, type ColDef, type Row } from "@/lib/nBookStore";
import { N_KIS_RETRY_WAITS_SEC, N_KIS_BLOCK_UTC_FROM_MIN, N_KIS_BLOCK_UTC_TO_MIN, R_STORE_PREFIX } from "@/lib/kodexSectorSatConfig";
import { VEQ_DATA_FILE, VEQ_AR_DATA_FILE } from "@/lib/valueEquityConfig";
import { buildRp4, iq1At, deq1At, rsb1At, ocs1At, ops1At, doi1At, oqm1At, nig1At, oar1At, omg1At, rvs1At, atc1At, dol1At, rlg1At, rst1At, type Rp4 } from "@/lib/autoRound4Fin";
import { AX4_FIN_MAX_AGE } from "@/lib/autoRound4Config";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { kisGetForResearch, getKisCallStats } from "@/lib/kis";
import { INVESTOR_FLOW_STOCK_STORE_BUCKET, INVESTOR_FLOW_STOCK_CLEAN_PREFIX } from "@/lib/investorFlowConfig";
import * as C from "@/lib/flowR4Config";
import * as F8 from "@/lib/flowR8Config";
import { loadHarness, loadK200P, verifySnapshotManifest, storageLine, xfer, SNAP_END, f2, mulberry32 } from "./researchHarness";

const MODE = (process.env.MODE ?? "need").trim();
const STK = "/uapi/domestic-stock/v1/quotations/investor-trade-by-stock-daily";
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const numK = (v: unknown): number => { const n = Number(String(v ?? "").replace(/,/g, "")); return Number.isFinite(n) ? n : NaN; };
const isoK = (s: string): string => `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;

type Held = Map<string, Map<string, [number, number, number]>>; // code → date → [frgn, orgn, prsn] 금액
async function dl(path: string): Promise<Record<string, unknown>[]> {
  const r = await supabaseAdmin.storage.from(INVESTOR_FLOW_STOCK_STORE_BUCKET).download(path);
  if (r.error || !r.data) throw new Error(`${path} 없음`);
  xfer.bytes += (r.data as Blob).size;
  return (await decodeTable(await r.data.arrayBuffer())) as unknown as Record<string, unknown>[];
}
async function loadHeld(only?: Set<string>): Promise<{ held: Held; rows: number }> {
  const held: Held = new Map(); let rows = 0;
  const add = (r: Record<string, unknown>): void => {
    const c = String(r.stock_code); if (only && !only.has(c)) return;
    let m = held.get(c); if (!m) { m = new Map(); held.set(c, m); }
    const d = String(r.trade_date); if (!m.has(d)) rows++;
    m.set(d, [Number(r.frgn_ntby_amt), Number(r.orgn_ntby_amt), Number(r.prsn_ntby_amt)]);
  };
  const { data: ls, error } = await supabaseAdmin.storage.from(INVESTOR_FLOW_STOCK_STORE_BUCKET).list(INVESTOR_FLOW_STOCK_CLEAN_PREFIX, { limit: 100 });
  if (error) throw new Error(error.message);
  for (const f of (ls ?? []).filter((x) => x.name.endsWith(".parquet")).map((x) => x.name).sort()) for (const r of await dl(`${INVESTOR_FLOW_STOCK_CLEAN_PREFIX}/${f}`)) add(r);
  for (const r of await dl("research/n_book/kis_flow_fill.parquet")) add(r);
  for (const r of await readTable(C.FR4_FILL_FILE)) add(r as Record<string, unknown>);
  return { held, rows };
}

function calls(m: Map<string, number[]>): { stocks: number; ranges: number; calls: number; days: number } {
  let ranges = 0, cl = 0, days = 0;
  for (const l of m.values()) {
    l.sort((a, b) => a - b);
    let start = l[0], prev = l[0];
    const close = (a: number, b: number): void => { ranges++; cl += Math.ceil((b - a + 1) / C.FR4_PAGE_ROWS); };
    for (let k = 1; k < l.length; k++) { if (l[k] - prev > C.FR4_GAP_MERGE) { close(start, prev); start = l[k]; } prev = l[k]; }
    close(start, prev); days += l.length;
  }
  return { stocks: m.size, ranges, calls: cl, days };
}

async function main(): Promise<void> {
  const T0 = Date.now();
  console.log(`수급 회차 4 MODE=${MODE} 시작: ${new Date().toISOString()} (KST ${new Date(Date.now() + 9 * 3600e3).toISOString().slice(11, 16)})`);
  if (!SNAP_END || process.env.PARQUET_CACHE_FROZEN !== "1") throw new Error("고정 스냅샷 모드가 아니면 실행하지 않는다");
  console.log(await verifySnapshotManifest());
  const h = await loadHarness();
  const { kAt } = await loadK200P(h);
  const { CAL, nCal, calIdx } = h;
  const endDay = CAL[nCal - 1];
  const endedLimit = new Date(Date.parse(endDay) - C.FR4_ENDED_GRACE_DAYS * 86_400_000).toISOString().slice(0, 10);

  /** 월말 신호일 s에 K200P였던 종목 × 신호일 포함 직전 FR4_LOOKBACK_DAYS 거래일(그 종목 가격 행이 있는 날만) 중 수급 없는 종목-일. */
  const computeNeed = (held: Held): { need: Map<string, Set<number>>; miss: Map<string, number[]>; sig: number; reqDays: number; haveDays: number; perYear: Map<string, { req: number; have: number }> } => {
    const need = new Map<string, Set<number>>(), miss = new Map<string, number[]>();
    let sig = 0, reqDays = 0, haveDays = 0;
    const perYear = new Map<string, { req: number; have: number }>();
    for (const s of h.monthEnds) {
      if (s < C.FR4_NEED_FROM) continue;
      const c = calIdx.get(s); if (c === undefined) continue;
      sig++;
      for (const st of kAt(s)) {
        let set = need.get(st.code); if (!set) { set = new Set(); need.set(st.code, set); }
        for (let k = Math.max(0, c - C.FR4_LOOKBACK_DAYS + 1); k <= c; k++) { const d = CAL[k]; if (st.idx.get(d) !== undefined) set.add(k); }
      }
    }
    for (const [code, set] of need) for (const k of set) {
      const d = CAL[k], y = d.slice(0, 4);
      const v = perYear.get(y) ?? { req: 0, have: 0 }; v.req++; reqDays++;
      if (held.get(code)?.has(d)) { v.have++; haveDays++; } else { const l = miss.get(code) ?? []; l.push(k); miss.set(code, l); }
      perYear.set(y, v);
    }
    return { need, miss, sig, reqDays, haveDays, perYear };
  };
  const reportNeed = (held: Held, label: string): { calls: number; days: number } => {
    const { need, miss, sig, reqDays, haveDays, perYear } = computeNeed(held);
    console.log(`\n[${label}] 월말 신호일 ${sig}개(${C.FR4_NEED_FROM} 이후), K200P에 한 번이라도 든 종목 ${need.size}개, 신호 창(${C.FR4_LOOKBACK_DAYS}거래일)에 필요한 종목-일 ${reqDays}, 보유 ${haveDays} (${f2((haveDays / Math.max(reqDays, 1)) * 100)}%)`);
    console.log(`| 연도 | 필요 종목-일 | 보유 | % |\n|---|---|---|---|`);
    for (const y of [...perYear.keys()].sort()) { const v = perYear.get(y)!; console.log(`| ${y} | ${v.req} | ${v.have} | ${f2((v.have / Math.max(v.req, 1)) * 100)} |`); }
    const g = calls(miss);
    const ended = [...miss.keys()].filter((c) => (h.byCode.get(c)?.last ?? "9999") < endedLimit).length;
    console.log(`빠진 종목-일을 채우는 호출(추정): 종목 ${g.stocks}개(소멸 ${ended}개), 빠진 종목-일 ${g.days}, 구간 ${g.ranges}개, 호출 약 ${g.calls}건`);
    return { calls: g.calls, days: g.days };
  };

  if (MODE === "need") {
    const { held, rows } = await loadHeld();
    console.log(`보유 수급: ${rows}행, 종목 ${held.size}개`);
    const g = reportNeed(held, "필요 구간");
    console.log(`새 행 추정 저장 ${(g.days * C.FR4_BYTES_PER_ROW / 1048576).toFixed(2)} MiB (중단 기준 ${C.FR4_STOP_NEW_FILES_MIB} MiB) | 추정 시간 ${(g.calls * 0.4 / 60).toFixed(1)}분(호출당 0.4초) | 중단 기준 호출 ${C.FR4_STOP_CALLS}건`);
    console.log(`\n${storageLine()} | 외부 요청 0 | 쓰기 0 | 가격 성과 계산 없음`);
    return;
  }

  if (MODE === "collect") {
    const before = await storageUsage();
    console.log(`\n=== Storage 시작 전: 합계 ${(before.total / MiB).toFixed(2)} MiB | research/n_book ${(before.nBook / MiB).toFixed(2)} MiB ===`);
    const { held } = await loadHeld();
    const { miss } = computeNeed(held);
    const est = calls(miss);
    console.log(`수집 대상: 종목 ${est.stocks}개, 빠진 종목-일 ${est.days}, 구간 ${est.ranges}개, 호출 추정 ${est.calls}건`);
    if (est.calls > C.FR4_STOP_CALLS || est.days * C.FR4_BYTES_PER_ROW > C.FR4_STOP_NEW_FILES_MIB * MiB) { console.log("중단 기준 초과 → 수집하지 않고 멈춥니다."); return; }
    interface Rng { code: string; s: number; e: number }
    const ranges: Rng[] = [];
    for (const [code, cs] of [...miss].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
      cs.sort((a, b) => a - b);
      let st = cs[0], pv = cs[0];
      for (let i = 1; i < cs.length; i++) { if (cs[i] - pv - 1 > C.FR4_GAP_MERGE) { ranges.push({ code, s: st, e: pv }); st = cs[i]; } pv = cs[i]; }
      ranges.push({ code, s: st, e: pv });
    }
    const COLS: ColDef[] = [{ name: "stock_code", type: "STRING" }, { name: "trade_date", type: "STRING" }, { name: "frgn_ntby_amt", type: "DOUBLE" }, { name: "orgn_ntby_amt", type: "DOUBLE" }, { name: "prsn_ntby_amt", type: "DOUBLE" }, { name: "frgn_ntby_qty", type: "DOUBLE" }, { name: "orgn_ntby_qty", type: "DOUBLE" }, { name: "prsn_ntby_qty", type: "DOUBLE" }];
    const fill = new Map<string, Row>();
    for (const r of await readTable(C.FR4_FILL_FILE)) fill.set(`${r.stock_code}|${r.trade_date}`, r);
    const startRows = fill.size;
    let runCalls = 0, stopWhy: string | null = null, dropped = 0, lastCk = Date.now();
    const perStock = new Map<string, number>();
    const checkpoint = async (why: string): Promise<void> => { const b = await writeTable(C.FR4_FILL_FILE, COLS, [...fill.values()]); lastCk = Date.now(); console.log(`  [저장] ${why}: ${fill.size}행 (${(b / MiB).toFixed(2)} MiB), 호출 ${runCalls}, KST ${kstTime()}`); };
    const waitIfBlocked = async (): Promise<void> => { for (;;) { const n = new Date(), m = n.getUTCHours() * 60 + n.getUTCMinutes(); if (m >= N_KIS_BLOCK_UTC_FROM_MIN && m < N_KIS_BLOCK_UTC_TO_MIN) { console.log(`  [대기] KST ${kstTime()} 호출 금지 시간대`); await sleep(60_000); } else return; } };
    const page = async (code: string, anchor: string): Promise<Record<string, unknown>[] | null> => {
      for (let a = 0; a <= N_KIS_RETRY_WAITS_SEC.length; a++) {
        await waitIfBlocked();
        if (runCalls >= C.FR4_STOP_CALLS) { stopWhy = `호출 ${C.FR4_STOP_CALLS}건 도달`; return null; }
        runCalls++;
        try {
          const body = await kisGetForResearch(STK, "FHPTJ04160001", { FID_COND_MRKT_DIV_CODE: "J", FID_INPUT_ISCD: code, FID_INPUT_DATE_1: anchor, FID_ORG_ADJ_PRC: "", FID_ETC_CLS_CODE: "" });
          return (body.output2 as Record<string, unknown>[] | undefined) ?? [];
        } catch (e) {
          console.log(`  [오류 KST ${kstTime()}] ${code} ${anchor}: ${e instanceof Error ? e.message.slice(0, 160) : String(e)} (시도 ${a + 1})`);
          if (a >= N_KIS_RETRY_WAITS_SEC.length) { stopWhy = "재시도 3회 모두 실패"; return null; }
          await sleep(N_KIS_RETRY_WAITS_SEC[a] * 1000);
        }
      }
      return null;
    };
    for (const r of ranges) {
      if (stopWhy) break;
      const lo = CAL[r.s], hi = CAL[r.e], st = h.byCode.get(r.code)!;
      let anchor = hi.replace(/-/g, "");
      for (;;) {
        const out = await page(r.code, anchor);
        if (out === null) break;
        const mapped = out.filter((x) => x.stck_bsop_date).map((x) => ({ d: isoK(String(x.stck_bsop_date)), x }));
        for (const m of mapped) {
          if (m.d < lo || m.d > hi) continue;
          if (!st.idx.has(m.d)) { dropped++; continue; } // 가격 없는 날(휴장·정지)은 정리본과 같이 넣지 않는다
          const o = m.x;
          fill.set(`${r.code}|${m.d}`, { stock_code: r.code, trade_date: m.d, frgn_ntby_amt: numK(o.frgn_ntby_tr_pbmn), orgn_ntby_amt: numK(o.orgn_ntby_tr_pbmn), prsn_ntby_amt: numK(o.prsn_ntby_tr_pbmn), frgn_ntby_qty: numK(o.frgn_ntby_qty), orgn_ntby_qty: numK(o.orgn_ntby_qty), prsn_ntby_qty: numK(o.prsn_ntby_qty) });
          perStock.set(r.code, (perStock.get(r.code) ?? 0) + 1);
        }
        const oldest = mapped.length ? mapped[mapped.length - 1].d : null;
        if (!oldest || oldest <= lo || out.length < C.FR4_PAGE_ROWS) break;
        const prev = new Date(Date.parse(oldest) - 86_400_000).toISOString().slice(0, 10).replace(/-/g, "");
        if (prev === anchor) break;
        anchor = prev;
      }
      if (Date.now() - lastCk >= 10 * 60e3 || runCalls % 300 === 0) await checkpoint("주기 저장");
      await sleep(150);
    }
    await checkpoint("종료");
    const empties = [...new Set(ranges.map((r) => r.code))].filter((c) => !perStock.has(c));
    const emptyEnded = empties.filter((c) => (h.byCode.get(c)?.last ?? "9999") < endedLimit);
    const after = await storageUsage();
    console.log(`\n=== 수집 요약 ===\n| 항목 | 값 |\n|---|---|\n| KIS 호출 | ${runCalls} |\n| KRX 호출 | 0 |\n| 중단 사유 | ${stopWhy ?? "없음(남은 구간 없음)"} |\n| 새 행 | ${fill.size - startRows} (파일 합계 ${fill.size}) |\n| 가격 없는 날이라 버린 행 | ${dropped} |\n| 응답이 하나도 없던 종목 | ${empties.length} (소멸 ${emptyEnded.length}) ${empties.slice(0, 20).join(",")} |\n| Storage 합계 전 → 후 | ${(before.total / MiB).toFixed(2)} → ${(after.total / MiB).toFixed(2)} MiB (+${((after.total - before.total) / MiB).toFixed(2)}) |\n| 소요 | ${((Date.now() - T0) / 60000).toFixed(1)}분 |`);
    return;
  }

  if (MODE === "check") {
    const { held, rows } = await loadHeld();
    console.log(`보유 수급(보강 후): ${rows}행, 종목 ${held.size}개`);
    reportNeed(held, "보강 후 필요 구간");
    // 월말 K200P 계산 가능 비율: 신호일 포함 직전 FR4_LOOKBACK_DAYS 거래일 중 그 종목 가격 행이 있는 날의 수급 보유 비율 ≥ 기준
    const yr = new Map<string, { n: number; ok: number; full: number }>();
    let tn = 0, tok = 0, tfull = 0; const bad: string[] = [];
    for (const s of h.monthEnds) {
      if (s < C.FR4_NEED_FROM) continue;
      const c = calIdx.get(s); if (c === undefined) continue;
      const v = yr.get(s.slice(0, 4)) ?? { n: 0, ok: 0, full: 0 };
      for (const st of kAt(s)) {
        let req = 0, got = 0;
        for (let k = Math.max(0, c - C.FR4_LOOKBACK_DAYS + 1); k <= c; k++) { const d = CAL[k]; if (st.idx.get(d) === undefined) continue; req++; if (held.get(st.code)?.has(d)) got++; }
        v.n++; tn++;
        if (req > 0 && got / req >= C.FR4_COMPUTABLE_MIN) { v.ok++; tok++; } else if (bad.length < 15) bad.push(`${s} ${st.code} ${got}/${req}`);
        if (req > 0 && got === req) { v.full++; tfull++; }
      }
      yr.set(s.slice(0, 4), v);
    }
    console.log(`\n=== 월말 K200P 계산 가능 비율 (신호 창 ${C.FR4_LOOKBACK_DAYS}거래일 중 수급 보유 ≥ ${C.FR4_COMPUTABLE_MIN * 100}%, 참고: 100%) ===\n| 연도 | 월말×종목 | 계산 가능 | % | 100% 보유 | % |\n|---|---|---|---|---|---|`);
    for (const y of [...yr.keys()].sort()) { const v = yr.get(y)!; console.log(`| ${y} | ${v.n} | ${v.ok} | ${f2((v.ok / v.n) * 100)} | ${v.full} | ${f2((v.full / v.n) * 100)} |`); }
    console.log(`| 합계 | ${tn} | ${tok} | ${f2((tok / tn) * 100)} | ${tfull} | ${f2((tfull / tn) * 100)} |`);
    console.log(`계산 불가 예(최대 15): ${bad.join("; ") || "없음"}`);
    // 종목·일 커버리지: 정리본·보강 합쳐 K200P 소속 종목-일
    let kd = 0, kh = 0;
    for (let c = 0; c < nCal; c++) { const d = CAL[c]; if (d < "2010-01-01") continue; for (const st of kAt(d)) { if (st.idx.get(d) === undefined) continue; kd++; if (held.get(st.code)?.has(d)) kh++; } }
    console.log(`\nK200P 소속 종목-일(2010~): ${kd}, 수급 있음 ${kh} (${f2((kh / kd) * 100)}%)`);
    // 대조용 월간 합계(공개 값과 비교할 후보): 종목·월별 외국인·기관·개인 순매수 금액(억원)
    console.log(`\n=== 월간 순매수 합계 — 공개 값 대조 후보(KIS 금액 단위 = 백만원 가정, 억원 = 값 ÷ 100) ===\n| 종목 | 월 | 외국인(억원) | 기관(억원) | 개인(억원) | 거래일 수 |\n|---|---|---|---|---|---|`);
    for (const [code, ym] of C.FR4_SPOT_CANDIDATES) {
      const m = held.get(code); let f = 0, o = 0, p = 0, n = 0;
      if (m) for (const [d, v] of m) if (d.slice(0, 7) === ym) { f += v[0]; o += v[1]; p += v[2]; n++; }
      console.log(`| ${code} | ${ym} | ${f2(f / 100)} | ${f2(o / 100)} | ${f2(p / 100)} | ${n} |`);
    }
    console.log(`\n=== 공개 값 대조 5건 (KIS 금액 단위 백만원 → 억원 = ÷ 100) ===\n| # | 종목 | 기간 | 투자자 | 보유 값(억원) | 공개 값(억원) | 차이 | 비율 | 거래일 | 출처 |\n|---|---|---|---|---|---|---|---|---|---|`);
    C.FR4_SPOT_PUBLIC.forEach((q, i) => {
      const m = held.get(q.code); let sum = 0, n = 0;
      if (m) for (const [d, v] of m) if (d >= q.from && d <= q.to) { sum += v[q.who]; n++; }
      const mine = sum / 100;
      console.log(`| ${i + 1} | ${q.code} | ${q.from}~${q.to} | ${["외국인", "기관", "개인"][q.who]} | ${f2(mine)} | ${q.won100m} | ${f2(mine - q.won100m)} | ${f2((mine / q.won100m) * 100)}% | ${n} | ${q.src} |`);
    });
    console.log(`\n${storageLine()} | 외부 요청 0 | 쓰기 0`);
    return;
  }

  if (MODE === "fin") {
    const rowsOf = async (path: string): Promise<Record<string, unknown>[]> => (await dl(path)) as unknown as Record<string, unknown>[];
    const R = await rowsOf(`${R_STORE_PREFIX}/fin.parquet`), PRE = await rowsOf(VEQ_DATA_FILE), AR = await rowsOf(VEQ_AR_DATA_FILE);
    console.log(`재무 적재: R fin ${R.length}행, 백필 ${PRE.length}행, 재무 보강 ${AR.length}행`);
    const nn = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
    // (1) 재무 보강 행 확보율(보고서 종류별·연도별)
    const pct = (a: number, b: number): string => f2((a / Math.max(b, 1)) * 100);
    console.log(`\n=== [F1] 재무 보강(fin_pre2016_ar2) 확보율 (보고서 기준 행 단위; 분모 = 처리된 행) ===\n| 종류 | 행 | 총자산 | 매출(당기) | 매출(전기) | 영업이익(당기) | 영업이익(전기) | 세 항목 모두 없음 |\n|---|---|---|---|---|---|---|---|`);
    for (const k of ["annual", "half", "quarter"]) {
      const x = AR.filter((r) => r.kind === k), c = (f: (r: Record<string, unknown>) => boolean): number => x.filter(f).length;
      console.log(`| ${k} | ${x.length} | ${pct(c((r) => r.assets_total !== null), x.length)} | ${pct(c((r) => r.rev_ytd !== null), x.length)} | ${pct(c((r) => r.rev_prev_ytd !== null), x.length)} | ${pct(c((r) => r.oi_ytd !== null), x.length)} | ${pct(c((r) => r.oi_prev_ytd !== null), x.length)} | ${pct(c((r) => r.ar_status === "none"), x.length)} |`);
    }
    // (2) K200P(PIT) 월말 계산 가능 비율
    const { byCode, nonDec } = buildRp4(R, PRE, AR);
    console.log(`\n보고서 목록: 종목 ${byCode.size}개(12월 결산이 아닌 백필 제외 종목 ${nonDec.size}개)`);
    const metrics: [string, (l: Rp4[], d: string) => number | null][] = [["IQ1", (l, d) => iq1At(l, d, AX4_FIN_MAX_AGE)], ["RSB1", (l, d) => rsb1At(l, d, AX4_FIN_MAX_AGE)], ["OCS1", (l, d) => ocs1At(l, d, AX4_FIN_MAX_AGE)], ["DEQ1", (l, d) => deq1At(l, d, AX4_FIN_MAX_AGE)], ["OPS1", (l, d) => ops1At(l, d, AX4_FIN_MAX_AGE)], ["DOI1", (l, d) => doi1At(l, d, AX4_FIN_MAX_AGE)], ["OQM1", (l, d) => oqm1At(l, d, AX4_FIN_MAX_AGE)], ["NIG1", (l, d) => nig1At(l, d, AX4_FIN_MAX_AGE)], ["OAR1", (l, d) => oar1At(l, d, AX4_FIN_MAX_AGE)], ["OMG1", (l, d) => omg1At(l, d, AX4_FIN_MAX_AGE)], ["RVS1", (l, d) => rvs1At(l, d, AX4_FIN_MAX_AGE)], ["ATC1", (l, d) => atc1At(l, d, AX4_FIN_MAX_AGE)], ["DOL1", (l, d) => dol1At(l, d, AX4_FIN_MAX_AGE)], ["RLG1", (l, d) => rlg1At(l, d, AX4_FIN_MAX_AGE)], ["RST1", (l, d) => rst1At(l, d, AX4_FIN_MAX_AGE)]];
    const months: { d: string; n: number; ok: number[] }[] = [];
    for (const d of h.monthEnds) {
      if (d < C.FR4_NEED_FROM) continue;
      const c = calIdx.get(d); if (c === undefined) continue;
      const mem = kAt(d), ok = metrics.map(() => 0);
      for (const st of mem) { const l = byCode.get(st.code) ?? []; metrics.forEach(([, f], k) => { if (f(l, d) !== null) ok[k]++; }); }
      months.push({ d, n: mem.length, ok });
    }
    console.log(`\n=== [F2] K200P(PIT) 월말 계산 가능 비율(연도별 월말 평균 %, 접수일 < 신호일·${AX4_FIN_MAX_AGE}일 이내 보고서만, R + 2011~2015 보강 재무) ===\n| 연도 | 월수 | ${metrics.map(([n]) => n).join(" | ")} |\n|---|---|${metrics.map(() => "---").join("|")}|`);
    for (const y of [...new Set(months.map((m) => m.d.slice(0, 4)))].sort()) { const ms = months.filter((m) => m.d.startsWith(y)); console.log(`| ${y} | ${ms.length} | ${metrics.map((_, k) => pct(ms.reduce((a, m) => a + m.ok[k], 0), ms.reduce((a, m) => a + m.n, 0))).join(" | ")} |`); }
    const m1115 = months.filter((m) => m.d >= "2011-01-01" && m.d <= "2015-12-31");
    console.log(`\n2011~2015 월말 전체 평균: ${metrics.map(([n], k) => `${n} ${pct(m1115.reduce((a, m) => a + m.ok[k], 0), m1115.reduce((a, m) => a + m.n, 0))}%`).join(" · ")}`);
    console.log(`\n=== [F3] 시작 가능 월말(계산 가능 비율 60% 이상이 처음 되고 이후 계속 유지되는 첫 월말) · 그 뒤 월별 최소 계산 가능 종목 수 ===`);
    metrics.forEach(([nm], k) => {
      let first = "없음", mn = 0;
      for (let i = 0; i < months.length; i++) if (months.slice(i).every((m) => m.ok[k] / m.n >= 0.6)) { first = months[i].d; mn = Math.min(...months.slice(i).map((m) => m.ok[k])); break; }
      console.log(`${nm} ${first}(최소 ${mn}종목)`);
      const low = months.filter((m) => m.d >= "2013-01-01" && m.ok[k] / m.n < 0.6);
      console.log(`  ${nm} 2013-01 이후 60% 미만인 월 ${low.length}개: ${low.slice(0, 24).map((m) => `${m.d.slice(0, 7)}(${pct(m.ok[k], m.n)})`).join(", ")}`);
    });
    // (3) 연결 점검: 같은 회사 2015 사업보고서(R fin vs 백필·보강) 100건
    const arBy = new Map<string, Record<string, unknown>>();
    for (const r of AR) arBy.set(String(r.rcept_no), r);
    const rBy = new Map<string, Record<string, unknown>>();
    for (const r of R) if (String(r.reprt_code) === "11011" && Number(r.bsns_year) === 2015) { const k = String(r.stock_code); const o = rBy.get(k); if (!o || (String(r.fs_div) === "CFS" && String(o.fs_div) !== "CFS")) rBy.set(k, r); }
    const pairs: { code: string; r: Record<string, unknown>; pre: Record<string, unknown>; a: Record<string, unknown> }[] = [];
    for (const p of PRE) {
      if (String(p.kind) !== "annual" || Number(p.bsns_year) !== 2015 || !String(p.period_end).startsWith("2015-12")) continue;
      const a = arBy.get(String(p.rcept_no)), r = rBy.get(String(p.stock_code));
      if (a && r) pairs.push({ code: String(p.stock_code), r, pre: p, a });
    }
    const rng = mulberry32(C.FR4_SAMPLE_SEED);
    for (let i = pairs.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [pairs[i], pairs[j]] = [pairs[j], pairs[i]]; }
    const pick = pairs.slice(0, 100);
    console.log(`\n=== [F4] 연결 점검: 같은 회사 2015 사업보고서 값 대조(R fin.parquet 대 백필·보강; 두 자료에 모두 있는 ${pairs.length}개사 중 무작위 ${pick.length}건, 시드 ${C.FR4_SAMPLE_SEED}) ===`);
    const cmp = (label: string, f: (x: typeof pick[number]) => [number | null, number | null]): void => {
      let both = 0, exact = 0, near = 0, bad = 0;
      const ex: string[] = [];
      for (const x of pick) {
        const [a, b] = f(x);
        if (a === null || b === null) continue;
        both++;
        const rel = Math.abs(a - b) / Math.max(1, Math.abs(a));
        if (rel === 0) exact++; else if (rel <= 0.005) near++; else { bad++; if (ex.length < 3) ex.push(`${x.code} R ${a} / 백필 ${b}`); }
      }
      console.log(`| ${label} | ${both} | ${exact} | ${near} | ${bad} | ${ex.join("; ") || "-"} |`);
    };
    console.log(`| 항목 | 둘 다 값 있음 | 완전 일치 | 0.5% 이내 | 어긋남 | 어긋남 예 |\n|---|---|---|---|---|---|`);
    cmp("총자산", (x) => [nn(x.r.assets_c), nn(x.a.assets_total)]);
    cmp("매출(당기)", (x) => [nn(x.r.rev_c), nn(x.a.rev_ytd)]);
    cmp("영업이익(당기)", (x) => [nn(x.r.oi_c), nn(x.a.oi_ytd)]);
    cmp("당기순이익(당기)", (x) => [nn(x.r.ni_c), nn(x.pre.ni_ytd)]);
    cmp("자본총계", (x) => [nn(x.r.eq_c), nn(x.pre.eq_total)]);
    console.log(`\n${storageLine()} | 외부 요청 0 | 쓰기 0`);
    return;
  }


  // ======================= 회차 8: 기관 세부 유형 수급(PROTOCOL §9-3 사전 승인 수집) =======================
  type H8 = Map<string, Map<string, number[]>>; // code → date → FR8_TYPES 순서 금액 + 거래량(마지막)
  const loadH8 = async (): Promise<{ h8: H8; rows: number }> => {
    const h8: H8 = new Map(); let rows = 0;
    for (const r of await readTable(F8.FR8_FILL_FILE)) {
      const o = r as Record<string, unknown>, c = String(o.stock_code); let m = h8.get(c); if (!m) { m = new Map(); h8.set(c, m); }
      m.set(String(o.trade_date), [...F8.FR8_TYPES.map(([, k]) => Number(o[`${k}_amt`])), Number(o.acml_vol)]); rows++;
    }
    return { h8, rows };
  };
  const heldOf8 = (h8: H8): Held => { const m: Held = new Map(); for (const [c, dm] of h8) { const x = new Map<string, [number, number, number]>(); for (const d of dm.keys()) x.set(d, [0, 0, 0]); m.set(c, x); } return m; };
  const COLS8: ColDef[] = [{ name: "stock_code", type: "STRING" }, { name: "trade_date", type: "STRING" }, ...F8.FR8_TYPES.map(([, k]) => ({ name: `${k}_amt`, type: "DOUBLE" as const })), { name: "acml_vol", type: "DOUBLE" }];
  const rowOf8 = (code: string, d: string, o: Record<string, unknown>): Row => { const r: Row = { stock_code: code, trade_date: d, acml_vol: numK(o.acml_vol) }; for (const [pre, k] of F8.FR8_TYPES) r[`${k}_amt`] = numK(o[`${pre}_ntby_tr_pbmn`]); return r; };
  if (MODE === "dneed") {
    const { h8, rows } = await loadH8();
    console.log(`보유 세부 유형 수급(회차 8 파일): ${rows}행, 종목 ${h8.size}개`);
    const g = reportNeed(heldOf8(h8), "세부 유형 필요 구간(기존 수급 보유와 무관하게 전 구간)");
    console.log(`새 행 추정 저장 ${(g.days * F8.FR8_BYTES_PER_ROW / 1048576).toFixed(2)} MiB (중단 기준 ${F8.FR8_NEW_FILE_MIB} MiB) | 추정 시간 ${(g.calls * 0.6 / 60).toFixed(1)}분(호출당 0.6초) | 회차 호출 상한 ${F8.FR8_ROUND_CALL_CAP}건, 한 실행 ${F8.FR8_RUN_CALL_CAP}건`);
    console.log(`\n${storageLine()} | 외부 요청 0 | 쓰기 0 | 가격 성과 계산 없음`);
    return;
  }
  if (MODE === "dprobe") {
    // 표본 20종목 × 4개월(월말 K200P 소속, 소멸 6종목 포함): 세부 유형 필드 확보·0 비율·기관 합 대조·기존 기관 금액과 일치. KIS 80건 이내.
    const rng = mulberry32(F8.FR8_SAMPLE_SEED), { held } = await loadHeld();
    console.log(`=== P1. 세부 유형 필드 표본(KIS ≤ 80건) ===\n| 월 | 종목 | 행 | 필드 누락 열 | 기관(orgn) − 세부 합 절대값 최대 | 기존 기관 금액과 일치/비교 |\n|---|---|---|---|---|---|`);
    let calls_ = 0; const nz = new Map<string, { n: number; nz: number }>();
    for (const month of C.FR4_SAMPLE_MONTHS) {
      const s = h.monthEnds.filter((d) => d.startsWith(month)).pop(); if (!s) continue;
      const pool = kAt(s).map((x) => x.code), picks: string[] = [];
      while (picks.length < C.FR4_SAMPLE_STOCKS && pool.length) picks.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
      for (const code of picks) {
        calls_++;
        let out: Record<string, unknown>[] = [];
        try { const body = await kisGetForResearch(STK, "FHPTJ04160001", { FID_COND_MRKT_DIV_CODE: "J", FID_INPUT_ISCD: code, FID_INPUT_DATE_1: s.replace(/-/g, ""), FID_ORG_ADJ_PRC: "", FID_ETC_CLS_CODE: "" }); out = (body.output2 as Record<string, unknown>[] | undefined) ?? []; } catch (e) { console.log(`| ${month} | ${code} | 오류 ${e instanceof Error ? e.message.slice(0, 80) : String(e)} |`); await sleep(400); continue; }
        let miss = 0, mx = 0, cmp = 0, eq = 0;
        for (const o of out) {
          const r = rowOf8(code, isoK(String(o.stck_bsop_date)), o);
          for (const [, k] of F8.FR8_TYPES) { const v = r[`${k}_amt`] as number; if (!Number.isFinite(v)) miss++; else { const a = nz.get(`${month}|${k}`) ?? { n: 0, nz: 0 }; a.n++; if (v !== 0) a.nz++; nz.set(`${month}|${k}`, a); } }
          const sub = ["scrt", "ivtr", "pe", "bank", "insu", "mrbn", "fund", "etc_orgt"].reduce((a, k) => a + (r[`${k}_amt`] as number), 0), d = Math.abs((r.orgn_amt as number) - sub);
          if (Number.isFinite(d)) mx = Math.max(mx, d);
          const hv = held.get(code)?.get(String(r.trade_date)); if (hv) { cmp++; if (hv[1] === r.orgn_amt) eq++; }
        }
        console.log(`| ${month} | ${code} | ${out.length} | ${miss} | ${mx.toFixed(0)} | ${eq}/${cmp} |`);
        await sleep(250);
      }
    }
    console.log(`\n=== P2. 월별 비영(非零) 비율(%, 행 기준) ===\n| 월 | ${F8.FR8_TYPES.map(([, k]) => k).join(" | ")} |\n|---|${F8.FR8_TYPES.map(() => "---").join("|")}|`);
    for (const month of C.FR4_SAMPLE_MONTHS) console.log(`| ${month} | ${F8.FR8_TYPES.map(([, k]) => { const a = nz.get(`${month}|${k}`); return a ? f2((a.nz / Math.max(a.n, 1)) * 100) : "-"; }).join(" | ")} |`);
    console.log(`\n외부 요청: KIS ${calls_}건(시도 ${getKisCallStats().total}) | KRX 0 | ${storageLine()} | 쓰기 0 | 가격 성과 계산 없음`);
    return;
  }
  if (MODE === "dcollect") {
    const before = await storageUsage();
    console.log(`\n=== Storage 시작 전: 합계 ${(before.total / MiB).toFixed(2)} MiB | research/n_book ${(before.nBook / MiB).toFixed(2)} MiB ===`);
    const { h8 } = await loadH8();
    const { miss } = computeNeed(heldOf8(h8));
    const est = calls(miss);
    console.log(`수집 대상(남은 것): 종목 ${est.stocks}개, 종목-일 ${est.days}, 구간 ${est.ranges}개, 호출 추정 ${est.calls}건 | 한 실행 상한 ${F8.FR8_RUN_CALL_CAP}건`);
    if (est.days * F8.FR8_BYTES_PER_ROW + [...h8.values()].reduce((a, m) => a + m.size, 0) * F8.FR8_BYTES_PER_ROW > F8.FR8_NEW_FILE_MIB * MiB) { console.log("새 파일 상한 초과 추정 → 수집하지 않고 멈춥니다."); return; }
    interface Rng { code: string; s: number; e: number }
    const ranges: Rng[] = [];
    for (const [code, cs] of [...miss].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
      cs.sort((a, b) => a - b);
      let st = cs[0], pv = cs[0];
      for (let i = 1; i < cs.length; i++) { if (cs[i] - pv - 1 > C.FR4_GAP_MERGE) { ranges.push({ code, s: st, e: pv }); st = cs[i]; } pv = cs[i]; }
      ranges.push({ code, s: st, e: pv });
    }
    const fill = new Map<string, Row>();
    for (const r of await readTable(F8.FR8_FILL_FILE)) fill.set(`${r.stock_code}|${r.trade_date}`, r);
    const startRows = fill.size;
    let runCalls = 0, stopWhy: string | null = null, dropped = 0, lastCk = Date.now();
    const runT0 = Date.now();
    const perStock = new Map<string, number>();
    const checkpoint = async (why: string): Promise<void> => { const b = await writeTable(F8.FR8_FILL_FILE, COLS8, [...fill.values()]); lastCk = Date.now(); console.log(`  [저장] ${why}: ${fill.size}행 (${(b / MiB).toFixed(2)} MiB), 호출 ${runCalls}, KST ${kstTime()}`); };
    const waitIfBlocked = async (): Promise<void> => { for (;;) { const n = new Date(), m = n.getUTCHours() * 60 + n.getUTCMinutes(); if (m >= N_KIS_BLOCK_UTC_FROM_MIN && m < N_KIS_BLOCK_UTC_TO_MIN) { console.log(`  [대기] KST ${kstTime()} 호출 금지 시간대`); await sleep(60_000); } else return; } };
    const page = async (code: string, anchor: string): Promise<Record<string, unknown>[] | null> => {
      for (let a = 0; a <= N_KIS_RETRY_WAITS_SEC.length; a++) {
        await waitIfBlocked();
        if (runCalls >= F8.FR8_RUN_CALL_CAP) { stopWhy = `한 실행 호출 상한 ${F8.FR8_RUN_CALL_CAP}건 도달(다음 실행에서 이어 받음)`; return null; }
        if (Date.now() - runT0 >= F8.FR8_RUN_MINUTES_CAP * 60_000) { stopWhy = `한 실행 시간 상한 ${F8.FR8_RUN_MINUTES_CAP}분 도달(다음 실행에서 이어 받음)`; return null; }
        runCalls++;
        try {
          const body = await kisGetForResearch(STK, "FHPTJ04160001", { FID_COND_MRKT_DIV_CODE: "J", FID_INPUT_ISCD: code, FID_INPUT_DATE_1: anchor, FID_ORG_ADJ_PRC: "", FID_ETC_CLS_CODE: "" });
          return (body.output2 as Record<string, unknown>[] | undefined) ?? [];
        } catch (e) {
          console.log(`  [오류 KST ${kstTime()}] ${code} ${anchor}: ${e instanceof Error ? e.message.slice(0, 160) : String(e)} (시도 ${a + 1})`);
          if (a >= N_KIS_RETRY_WAITS_SEC.length) { stopWhy = "재시도 3회 모두 실패"; return null; }
          await sleep(N_KIS_RETRY_WAITS_SEC[a] * 1000);
        }
      }
      return null;
    };
    for (const r of ranges) {
      if (stopWhy) break;
      const lo = CAL[r.s], hi = CAL[r.e], st = h.byCode.get(r.code)!;
      let anchor = hi.replace(/-/g, "");
      for (;;) {
        const out = await page(r.code, anchor);
        if (out === null) break;
        const mapped = out.filter((x) => x.stck_bsop_date).map((x) => ({ d: isoK(String(x.stck_bsop_date)), x }));
        for (const m of mapped) {
          if (m.d < lo || m.d > hi) continue;
          if (!st.idx.has(m.d)) { dropped++; continue; }
          fill.set(`${r.code}|${m.d}`, rowOf8(r.code, m.d, m.x));
          perStock.set(r.code, (perStock.get(r.code) ?? 0) + 1);
        }
        const oldest = mapped.length ? mapped[mapped.length - 1].d : null;
        if (!oldest || oldest <= lo || out.length < C.FR4_PAGE_ROWS) break;
        const prev = new Date(Date.parse(oldest) - 86_400_000).toISOString().slice(0, 10).replace(/-/g, "");
        if (prev === anchor) break;
        anchor = prev;
      }
      if (Date.now() - lastCk >= 10 * 60e3 || runCalls % 300 === 0) await checkpoint("주기 저장");
      await sleep(150);
    }
    await checkpoint("종료");
    const after = await storageUsage();
    console.log(`\n=== 수집 요약(회차 8 세부 유형) ===\n| 항목 | 값 |\n|---|---|\n| KIS 호출 | ${runCalls} |\n| KRX 호출 | 0 |\n| 중단 사유 | ${stopWhy ?? "없음(남은 구간 없음)"} |\n| 새 행 | ${fill.size - startRows} (파일 합계 ${fill.size}) |\n| 가격 없는 날이라 버린 행 | ${dropped} |\n| Storage 전→후 | ${(before.total / MiB).toFixed(2)} → ${(after.total / MiB).toFixed(2)} MiB |\n| 남은 구간(추정) | ${stopWhy ? "있음" : "없음"} |`);
    console.log(`\n${storageLine()} | 연구 DB 쓰기 0 | KIS 시도 ${getKisCallStats().total}(재시도 ${getKisCallStats().retried}) | 소요 ${((Date.now() - T0) / 60e3).toFixed(1)}분`);
    return;
  }
  if (MODE === "dcheck") {
    const { h8, rows } = await loadH8();
    console.log(`보유 세부 유형 수급: ${rows}행, 종목 ${h8.size}개`);
    reportNeed(heldOf8(h8), "수집 후 남은 필요 구간");
    const { held } = await loadHeld();
    const T = F8.FR8_TYPES.map(([, k]) => k), idx = (k: string): number => T.indexOf(k);
    const yr = new Map<string, { n: number; nz: number[]; idMax: number; idBad: number; sumBad: number; ocmp: number; oeq: number }>();
    for (const [code, dm] of h8) for (const [d, v] of dm) {
      const y = d.slice(0, 4), a = yr.get(y) ?? { n: 0, nz: T.map(() => 0), idMax: 0, idBad: 0, sumBad: 0, ocmp: 0, oeq: 0 }; a.n++;
      T.forEach((_, i) => { if (v[i] !== 0 && Number.isFinite(v[i])) a.nz[i]++; });
      const sub = ["scrt", "ivtr", "pe", "bank", "insu", "mrbn", "fund", "etc_orgt"].reduce((s, k) => s + v[idx(k)], 0), diff = Math.abs(v[idx("orgn")] - sub);
      if (Number.isFinite(diff)) { a.idMax = Math.max(a.idMax, diff); if (diff > F8.FR8_IDENTITY_TOL) a.idBad++; } else a.idBad++;
      const tot = Math.abs(v[idx("frgn")] + v[idx("orgn")] + v[idx("prsn")] + v[idx("etc_corp")] + v[idx("etc")]); if (!(tot <= 5)) a.sumBad++;
      const hv = held.get(code)?.get(d); if (hv) { a.ocmp++; if (hv[1] === v[idx("orgn")]) a.oeq++; }
      yr.set(y, a);
    }
    console.log(`\n=== C1. 연도별 세부 유형 비영 비율(%)·항등식 점검 ===\n| 연도 | 행 | ${T.join(" | ")} | 기관−세부합 허용 초과 행 | (외+기+개+기타법인+기타) 5 초과 행 | 기존 기관 금액 일치/비교 |\n|---|---|${T.map(() => "---").join("|")}|---|---|---|`);
    for (const y of [...yr.keys()].sort()) { const a = yr.get(y)!; console.log(`| ${y} | ${a.n} | ${a.nz.map((x) => f2((x / a.n) * 100)).join(" | ")} | ${a.idBad} (최대 ${a.idMax.toFixed(0)}) | ${a.sumBad} | ${a.oeq}/${a.ocmp} |`); }
    // 월말 K200P 계산 가능 비율(신호 창 80거래일 중 보유 ≥ 95%)
    let tn = 0, tok = 0; const byY = new Map<string, { n: number; ok: number }>();
    for (const s of h.monthEnds) {
      if (s < C.FR4_NEED_FROM) continue;
      const c = calIdx.get(s); if (c === undefined) continue;
      const v = byY.get(s.slice(0, 4)) ?? { n: 0, ok: 0 };
      for (const st of kAt(s)) {
        let req = 0, got = 0;
        for (let k = Math.max(0, c - C.FR4_LOOKBACK_DAYS + 1); k <= c; k++) { const d = CAL[k]; if (st.idx.get(d) === undefined) continue; req++; if (h8.get(st.code)?.has(d)) got++; }
        v.n++; tn++; if (req > 0 && got / req >= C.FR4_COMPUTABLE_MIN) { v.ok++; tok++; }
      }
      byY.set(s.slice(0, 4), v);
    }
    console.log(`\n=== C2. 월말 K200P 계산 가능 비율(신호 창 ${C.FR4_LOOKBACK_DAYS}거래일 중 보유 ≥ ${C.FR4_COMPUTABLE_MIN * 100}%) ===\n| 연도 | 월말×종목 | 계산 가능 | % |\n|---|---|---|---|`);
    for (const y of [...byY.keys()].sort()) { const v = byY.get(y)!; console.log(`| ${y} | ${v.n} | ${v.ok} | ${f2((v.ok / v.n) * 100)} |`); }
    console.log(`| 합계 | ${tn} | ${tok} | ${f2((tok / tn) * 100)} |`);
    // 공개 값 대조 후보: 월간 연기금(fund)·투신 합계(억원)
    console.log(`\n=== C3. 공개 값 대조 후보 — 월간 순매수 합계(억원 = 값 ÷ 100) ===\n| 종목 | 월 | 연기금(fund) | 투신(ivtr) | 사모(pe) | 기관(orgn) | 거래일 수 |\n|---|---|---|---|---|---|---|`);
    for (const [code, month] of C.FR4_SPOT_CANDIDATES) { const dm = h8.get(code); if (!dm) continue; let f = 0, i = 0, p = 0, o = 0, n = 0; for (const [d, v] of dm) if (d.startsWith(month)) { f += v[idx("fund")]; i += v[idx("ivtr")]; p += v[idx("pe")]; o += v[idx("orgn")]; n++; } if (n) console.log(`| ${code} | ${month} | ${(f / 100).toFixed(0)} | ${(i / 100).toFixed(0)} | ${(p / 100).toFixed(0)} | ${(o / 100).toFixed(0)} | ${n} |`); }
    console.log(`\n${storageLine()} | 외부 요청 0 | 쓰기 0 | 가격 성과 계산 없음`);
    return;
  }

  if (MODE === "sprobe") {
    // 공매도 잔고·거래 수집 가능성 점검(회차 5): KRX Open API 후보 → KRX 데이터 포털(JSON) → KIS 순서. 표본 20종목(소멸 포함) × 월 4개.
    const key = process.env.KRX_API_KEY ?? "";
    let krx = 0;
    const isin = (code: string): string => { const body = `KR7${code}00`; const digits = body.split("").map((c) => (/[A-Z]/.test(c) ? String(c.charCodeAt(0) - 55) : c)).join(""); let sum = 0, dbl = true; for (let i = digits.length - 1; i >= 0; i--) { let d = Number(digits[i]); if (dbl) { d *= 2; if (d > 9) d -= 9; } sum += d; dbl = !dbl; } return `${body}${(10 - (sum % 10)) % 10}`; };
    console.log(`=== S1. KRX Open API 후보 경로(기준일 20260930) ===\n| 경로 | HTTP | respCode | 행 수 | 첫 행 필드 |\n|---|---|---|---|---|`);
    for (const p of C.FR5_KRX_PATHS) {
      krx++; await sleep(C.FR4_KRX_GAP_MS);
      try {
        const r = await fetch(`${C.FR4_KRX_BASE}/${p}?basDd=20260930`, { headers: { AUTH_KEY: key } });
        const t = await r.text(); let j: Record<string, unknown> | null = null; try { j = JSON.parse(t); } catch { j = null; }
        const ob = (j?.OutBlock_1 as Record<string, unknown>[] | undefined) ?? [];
        console.log(`| ${p} | ${r.status} | ${String(j?.respCode ?? "-")} | ${ob.length} | ${ob[0] ? Object.keys(ob[0]).join(",").slice(0, 100) : t.slice(0, 60).replace(/\n/g, " ")} |`);
      } catch (e) { console.log(`| ${p} | fetch 실패 | - | 0 | ${e instanceof Error ? e.message.slice(0, 60) : "-"} |`); }
    }
    console.log(`\n=== S2. KRX 데이터 포털(data.krx.co.kr, 로그인 없는 JSON) ===\n| bld | HTTP | 응답 앞부분 |\n|---|---|---|`);
    for (const bld of C.FR5_KRX_PORTAL_BLDS) {
      krx++; await sleep(C.FR4_KRX_GAP_MS);
      try {
        const body = new URLSearchParams({ bld, locale: "ko_KR", isuCd: isin("005930"), strtDd: "20260901", endDd: "20260930", trdDd: "20260930", mktTpCd: "STK", share: "1", money: "1", csvxls_isNo: "false" });
        const r = await fetch("https://data.krx.co.kr/comm/bldAttendant/getJsonData.cmd", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Referer: "https://data.krx.co.kr/contents/MDC/MDI/mdiLoader/index.cmd", "User-Agent": "Mozilla/5.0" }, body });
        const t = await r.text();
        console.log(`| ${bld} | ${r.status} | ${t.slice(0, 160).replace(/\n/g, " ")} |`);
      } catch (e) { console.log(`| ${bld} | fetch 실패 | ${e instanceof Error ? e.message.slice(0, 80) : "-"} |`); }
    }
    console.log(`\n=== S3. KIS 후보 TR 단건 점검(삼성전자 005930, 2026-09) ===`);
    const k1 = async (label: string, path: string, tr: string, params: Record<string, string>): Promise<void> => {
      try { const b = await kisGetForResearch(path, tr, params); const arr = Object.entries(b).filter(([, v]) => Array.isArray(v)) as [string, Record<string, unknown>[]][]; console.log(`[KIS ${label}] rt_cd=${String(b.rt_cd)} msg=${String(b.msg1).slice(0, 60)} | ${arr.map(([k, v]) => `${k} ${v.length}행 필드 ${v[0] ? Object.keys(v[0]).join(",").slice(0, 300) : "-"} 첫행 ${v[0] ? JSON.stringify(v[0]).slice(0, 300) : "-"}`).join(" | ")}`); }
      catch (e) { console.log(`[KIS ${label}] 오류: ${e instanceof Error ? e.message.slice(0, 160) : String(e)}`); }
    };
    await k1("공매도 일별추이", "/uapi/domestic-stock/v1/quotations/daily-short-sale", "FHPST04830000", { FID_COND_MRKT_DIV_CODE: "J", FID_INPUT_ISCD: "005930", FID_INPUT_DATE_1: "20260901", FID_INPUT_DATE_2: "20260930" });
    await k1("대차거래 일별추이", "/uapi/domestic-stock/v1/quotations/daily-loan-trans", "HHPST074500C0", { MKSC_SHRN_ISCD: "005930", START_DATE: "20260901", END_DATE: "20260930", MARY_DIV_CLS_CODE: "1", CTS: "" });
    console.log(`\n=== S4. KIS 공매도 일별추이 표본: 20종목 × ${C.FR5_SAMPLE_MONTHS.join("·")} 각 1개월(월 전체 범위 1건씩) ===`);
    const rnd5 = mulberry32(C.FR5_SAMPLE_SEED);
    const SH = "/uapi/domestic-stock/v1/quotations/daily-short-sale";
    console.log(`| 월 | 종목 | 소멸 | 오류 | 응답 0행 | 가격 거래일 | 응답일 | 가격일인데 없음 | 가격 없는 날 응답 | 공매도 수량 0인 응답일 | 첫 행 |\n|---|---|---|---|---|---|---|---|---|---|---|`);
    for (const ym of C.FR5_SAMPLE_MONTHS) {
      const sig = [...h.monthEnds].filter((d) => d.slice(0, 7) === ym).pop(); if (!sig) { console.log(`${ym}: 월말 없음`); continue; }
      const mem = kAt(sig).map((s) => s.code), endedC = mem.filter((c) => (h.byCode.get(c)?.last ?? "9999") < endedLimit).sort(() => rnd5() - 0.5), aliveC = mem.filter((c) => !endedC.includes(c)).sort(() => rnd5() - 0.5);
      const e = endedC.slice(0, C.FR4_SAMPLE_ENDED_MIN), codes = [...e, ...aliveC.slice(0, C.FR4_SAMPLE_STOCKS - e.length)];
      let err = 0, empty = 0, exp = 0, got = 0, miss = 0, extra = 0, zero = 0, first = "";
      for (const code of codes) {
        const s = h.byCode.get(code)!, first1 = `${ym}-01`, expDays = s.dates.filter((d) => d >= first1 && d <= sig);
        let out: Record<string, unknown>[] = [];
        try { const b = await kisGetForResearch(SH, "FHPST04830000", { FID_COND_MRKT_DIV_CODE: "J", FID_INPUT_ISCD: code, FID_INPUT_DATE_1: first1.replace(/-/g, ""), FID_INPUT_DATE_2: sig.replace(/-/g, "") }); out = (b.output2 as Record<string, unknown>[] | undefined) ?? []; } catch { err++; await sleep(2000); continue; }
        const rows = out.filter((x) => x.stck_bsop_date).map((x) => ({ d: isoK(String(x.stck_bsop_date)), x }));
        if (!rows.length) empty++;
        if (!first && rows.length) first = JSON.stringify(rows[0].x).slice(0, 200);
        const gd = new Set(rows.map((r) => r.d)), es = new Set(expDays);
        exp += expDays.length; got += rows.length; miss += expDays.filter((d) => !gd.has(d)).length; extra += rows.filter((r) => !es.has(r.d)).length;
        zero += rows.filter((r) => numK(r.x.ssts_cntg_qty) === 0 || numK(r.x.acml_ssts_cntg_qty) === 0).length;
        await sleep(250);
      }
      console.log(`| ${ym} | ${codes.length} | ${e.length} | ${err} | ${empty} | ${exp} | ${got} | ${miss} | ${extra} | ${zero} | ${first} |`);
    }
    console.log(`\n외부 요청: KRX ${krx} + KIS 시도 ${getKisCallStats().total} | ${storageLine()} | 쓰기 0`);
    return;
  }

  if (MODE === "sprobe2") {
    // 공매도 일별추이 1회 응답 행 수 확인 + 필요 호출 추정(월말 K200P(PIT) × 직전 FR5_WINDOW거래일, 2016-06 이후)
    const SH = "/uapi/domestic-stock/v1/quotations/daily-short-sale";
    const rowsN: number[] = [];
    for (const [a, b] of [["20160601", "20261030"], ["20240101", "20260930"], ["20260101", "20260930"]]) {
      try { const r = await kisGetForResearch(SH, "FHPST04830000", { FID_COND_MRKT_DIV_CODE: "J", FID_INPUT_ISCD: "005930", FID_INPUT_DATE_1: a, FID_INPUT_DATE_2: b }); const o = (r.output2 as Record<string, unknown>[] | undefined) ?? []; rowsN.push(o.length); console.log(`범위 ${a}~${b}: 응답 ${o.length}행, 첫 ${String(o[0]?.stck_bsop_date)} 끝 ${String(o[o.length - 1]?.stck_bsop_date)}; output1 ${JSON.stringify(r.output1 ?? null).slice(0, 200)}`); } catch (e) { console.log(`범위 ${a}~${b}: 오류 ${e instanceof Error ? e.message.slice(0, 120) : String(e)}`); }
      await sleep(300);
    }
    const page = Math.max(...rowsN, 1);
    const need = new Map<string, Set<number>>();
    for (const sg of h.monthEnds) {
      if (sg < C.FR5_FROM) continue;
      const c = calIdx.get(sg); if (c === undefined) continue;
      for (const st of kAt(sg)) { let set = need.get(st.code); if (!set) { set = new Set(); need.set(st.code, set); } for (let k = Math.max(0, c - C.FR5_WINDOW + 1); k <= c; k++) if (st.idx.get(CAL[k]) !== undefined) set.add(k); }
    }
    let days = 0, callsEst = 0;
    for (const set of need.values()) { const l = [...set].sort((x, y) => x - y); days += l.length; let st0 = l[0], pv = l[0]; const close = (x: number, y: number): void => { callsEst += Math.ceil((y - x + 1) / page); }; for (let i = 1; i < l.length; i++) { if (l[i] - pv > C.FR4_GAP_MERGE) { close(st0, pv); st0 = l[i]; } pv = l[i]; } close(st0, pv); }
    console.log(`\n필요: 2016-06 이후 월말 K200P(PIT) 종목 ${need.size}개, 직전 ${C.FR5_WINDOW}거래일 종목-일 ${days}, 1회 최대 ${page}행 가정 호출 약 ${callsEst}건(중단 기준 ${C.FR4_STOP_CALLS}건), 새 파일 약 ${(days * C.FR4_BYTES_PER_ROW / 1048576).toFixed(2)} MiB(중단 기준 ${C.FR4_STOP_NEW_FILES_MIB} MiB), 추정 시간 ${(callsEst * 0.4 / 60).toFixed(0)}분`);
    console.log(`외부 요청 KIS ${getKisCallStats().total} | ${storageLine()}`);
    return;
  }

  if (MODE === "scollect" || MODE === "scheck") {
    const SH = "/uapi/domestic-stock/v1/quotations/daily-short-sale";
    const COLS: ColDef[] = [{ name: "stock_code", type: "STRING" }, { name: "trade_date", type: "STRING" }, { name: "ssts_qty", type: "DOUBLE" }, { name: "ssts_vol_rlim", type: "DOUBLE" }, { name: "ssts_tr_pbmn", type: "DOUBLE" }, { name: "ssts_tr_pbmn_rlim", type: "DOUBLE" }, { name: "acml_vol", type: "DOUBLE" }, { name: "acml_tr_pbmn", type: "DOUBLE" }];
    const fill = new Map<string, Row>();
    for (const r of await readTable(C.FR5_FILL_FILE)) fill.set(`${r.stock_code}|${r.trade_date}`, r);
    const needSet = (): Map<string, number[]> => {
      const need = new Map<string, Set<number>>();
      for (const sg of h.monthEnds) {
        if (sg < C.FR5_FROM) continue;
        const c = calIdx.get(sg); if (c === undefined) continue;
        for (const st of kAt(sg)) { let set = need.get(st.code); if (!set) { set = new Set(); need.set(st.code, set); } for (let k = Math.max(0, c - C.FR5_WINDOW + 1); k <= c; k++) if (CAL[k] >= C.FR5_FROM && st.idx.get(CAL[k]) !== undefined) set.add(k); }
      }
      const miss = new Map<string, number[]>();
      for (const [code, set] of need) for (const k of set) if (!fill.has(`${code}|${CAL[k]}`)) { const l = miss.get(code) ?? []; l.push(k); miss.set(code, l); }
      return miss;
    };
    if (MODE === "scollect") {
      const before = await storageUsage();
      console.log(`Storage 시작 전: 합계 ${(before.total / MiB).toFixed(2)} MiB`);
      const miss = needSet();
      let calls0 = 0, days0 = 0;
      const ranges: { code: string; s: number; e: number }[] = [];
      for (const [code, cs] of [...miss].sort((a, b) => (a[0] < b[0] ? -1 : 1))) { cs.sort((a, b) => a - b); let st0 = cs[0], pv = cs[0]; for (let i = 1; i < cs.length; i++) { if (cs[i] - pv - 1 > C.FR4_GAP_MERGE) { ranges.push({ code, s: st0, e: pv }); calls0 += Math.ceil((pv - st0 + 1) / C.FR5_PAGE_ROWS); st0 = cs[i]; } pv = cs[i]; } ranges.push({ code, s: st0, e: pv }); calls0 += Math.ceil((pv - st0 + 1) / C.FR5_PAGE_ROWS); days0 += cs.length; }
      console.log(`수집 대상: 종목 ${miss.size}개, 빠진 종목-일 ${days0}, 구간 ${ranges.length}개, 호출 추정 ${calls0}건(중단 기준 ${C.FR4_STOP_CALLS}), 새 파일 추정 ${(days0 * C.FR4_BYTES_PER_ROW / MiB).toFixed(2)} MiB(중단 기준 ${C.FR4_STOP_NEW_FILES_MIB})`);
      if (calls0 > C.FR4_STOP_CALLS || days0 * C.FR4_BYTES_PER_ROW > C.FR4_STOP_NEW_FILES_MIB * MiB) { console.log("중단 기준 초과 → 수집하지 않고 멈춥니다."); return; }
      let runCalls = 0, stopWhy: string | null = null, lastCk = Date.now(), dropped = 0;
      const startRows = fill.size;
      const checkpoint = async (why: string): Promise<void> => { const b = await writeTable(C.FR5_FILL_FILE, COLS, [...fill.values()]); lastCk = Date.now(); console.log(`  [저장] ${why}: ${fill.size}행 (${(b / MiB).toFixed(2)} MiB), 호출 ${runCalls}, KST ${kstTime()}`); };
      const waitIfBlocked = async (): Promise<void> => { for (;;) { const n = new Date(), m = n.getUTCHours() * 60 + n.getUTCMinutes(); if (m >= N_KIS_BLOCK_UTC_FROM_MIN && m < N_KIS_BLOCK_UTC_TO_MIN) { console.log(`  [대기] KST ${kstTime()} 호출 금지 시간대`); await sleep(60_000); } else return; } };
      const page = async (code: string, lo: string, anchor: string): Promise<Record<string, unknown>[] | null> => {
        for (let a = 0; a <= N_KIS_RETRY_WAITS_SEC.length; a++) {
          await waitIfBlocked();
          if (runCalls >= C.FR4_STOP_CALLS) { stopWhy = `호출 ${C.FR4_STOP_CALLS}건 도달`; return null; }
          runCalls++;
          try { const b = await kisGetForResearch(SH, "FHPST04830000", { FID_COND_MRKT_DIV_CODE: "J", FID_INPUT_ISCD: code, FID_INPUT_DATE_1: lo.replace(/-/g, ""), FID_INPUT_DATE_2: anchor }); return (b.output2 as Record<string, unknown>[] | undefined) ?? []; }
          catch (e) { console.log(`  [오류 KST ${kstTime()}] ${code} ${anchor}: ${e instanceof Error ? e.message.slice(0, 120) : String(e)} (시도 ${a + 1})`); if (a >= N_KIS_RETRY_WAITS_SEC.length) { stopWhy = "재시도 3회 모두 실패"; return null; } await sleep(N_KIS_RETRY_WAITS_SEC[a] * 1000); }
        }
        return null;
      };
      for (const r of ranges) {
        if (stopWhy) break;
        const lo = CAL[r.s], hi = CAL[r.e], st = h.byCode.get(r.code)!;
        let anchor = hi.replace(/-/g, "");
        for (;;) {
          const out = await page(r.code, lo, anchor);
          if (out === null) break;
          const mapped = out.filter((x) => x.stck_bsop_date).map((x) => ({ d: isoK(String(x.stck_bsop_date)), x }));
          for (const m of mapped) {
            if (m.d < lo || m.d > hi) continue;
            if (!st.idx.has(m.d)) { dropped++; continue; }
            const o = m.x;
            fill.set(`${r.code}|${m.d}`, { stock_code: r.code, trade_date: m.d, ssts_qty: numK(o.ssts_cntg_qty), ssts_vol_rlim: numK(o.ssts_vol_rlim), ssts_tr_pbmn: numK(o.ssts_tr_pbmn), ssts_tr_pbmn_rlim: numK(o.ssts_tr_pbmn_rlim), acml_vol: numK(o.acml_vol), acml_tr_pbmn: numK(o.acml_tr_pbmn) });
          }
          const oldest = mapped.length ? mapped[mapped.length - 1].d : null;
          if (!oldest || oldest <= lo || out.length < C.FR5_PAGE_ROWS) break;
          const prev = new Date(Date.parse(oldest) - 86_400_000).toISOString().slice(0, 10).replace(/-/g, "");
          if (prev === anchor) break;
          anchor = prev;
        }
        if (Date.now() - lastCk >= 10 * 60e3 || runCalls % 500 === 0) await checkpoint("주기 저장");
        await sleep(150);
      }
      await checkpoint("종료");
      const after = await storageUsage();
      console.log(`\n=== 수집 요약 ===\n| 항목 | 값 |\n|---|---|\n| KIS 호출 | ${runCalls} |\n| KRX 호출 | 0 |\n| 중단 사유 | ${stopWhy ?? "없음(남은 구간 없음)"} |\n| 새 행 | ${fill.size - startRows} (합계 ${fill.size}) |\n| 가격 없는 날이라 버린 행 | ${dropped} |\n| Storage 합계 전 → 후 | ${(before.total / MiB).toFixed(2)} → ${(after.total / MiB).toFixed(2)} MiB |\n| 소요 | ${((Date.now() - T0) / 60000).toFixed(1)}분 |`);
      return;
    }
    // scheck: 커버리지, 월별 공매도 비중·0 비율(금지 기간 확인), 월말 계산 가능 비율, 공개 값 대조용 값
    const miss = needSet();
    let missDays = 0; for (const l of miss.values()) missDays += l.length;
    console.log(`보유 공매도 행 ${fill.size}, 필요 구간(월말 K200P(PIT) × 직전 ${C.FR5_WINDOW}거래일, ${C.FR5_FROM} 이후) 중 빠진 종목-일 ${missDays}`);
    const byMonth = new Map<string, { n: number; nz: number; sv: number; tv: number }>();
    for (const r of fill.values()) { const m = String(r.trade_date).slice(0, 7), v = byMonth.get(m) ?? { n: 0, nz: 0, sv: 0, tv: 0 }; v.n++; if ((r.ssts_qty as number) > 0) v.nz++; v.sv += Number(r.ssts_tr_pbmn) || 0; v.tv += Number(r.acml_tr_pbmn) || 0; byMonth.set(m, v); }
    console.log(`\n=== 월별 종목-일 수·공매도 거래 있는 비율·거래대금 대비 공매도 비중(필요 구간 종목) ===\n| 월 | 종목-일 | 공매도>0 % | 비중 % |\n|---|---|---|---|`);
    for (const m of [...byMonth.keys()].sort()) { const v = byMonth.get(m)!; console.log(`| ${m} | ${v.n} | ${f2((v.nz / v.n) * 100)} | ${f2((v.sv / Math.max(v.tv, 1)) * 100)} |`); }
    let nm = 0, ok = 0;
    for (const sg of h.monthEnds) { if (sg < C.FR5_FROM) continue; const c = calIdx.get(sg); if (c === undefined) continue; for (const st of kAt(sg)) { let req = 0, got = 0; for (let k = Math.max(0, c - C.FR5_WINDOW + 1); k <= c; k++) { if (CAL[k] < C.FR5_FROM || st.idx.get(CAL[k]) === undefined) continue; req++; if (fill.has(`${st.code}|${CAL[k]}`)) got++; } nm++; if (req > 0 && got === req) ok++; } }
    console.log(`\n월말(2016-06 이후) K200P(PIT) 종목 ${nm}건 중 신호 창(${C.FR5_WINDOW}거래일, 2016-06 이후 가격 행이 있는 날) 공매도 행 100% 보유 ${ok}건(${f2((ok / Math.max(nm, 1)) * 100)}%)`);
    console.log(`\n=== 공개 값 대조 후보: 종목·날짜별 공매도 비중(거래량 대비 %, 거래대금 대비 %) ===\n| 종목 | 날짜 | 공매도 수량 | 거래량 | 거래량 비중% | 공매도 거래대금 | 거래대금 | 거래대금 비중% |\n|---|---|---|---|---|---|---|---|`);
    for (const [code, d] of C.FR5_SPOT_CANDIDATES) { const r = fill.get(`${code}|${d}`); console.log(r ? `| ${code} | ${d} | ${r.ssts_qty} | ${r.acml_vol} | ${r.ssts_vol_rlim} | ${r.ssts_tr_pbmn} | ${r.acml_tr_pbmn} | ${r.ssts_tr_pbmn_rlim} |` : `| ${code} | ${d} | (없음) |`); }
    console.log(`\n=== 시장 합계 대조용: 수집 종목(K200P 신호 창 종목)의 날짜별 공매도 거래대금 합(억원)·그날 거래대금 대비 % ===\n| 날짜 | 종목 수 | 공매도 거래대금 합(억원) | 거래대금 합(억원) | 비중 % |\n|---|---|---|---|---|`);
    for (const d of ["2018-10-30", "2019-08-05", "2026-09-30"]) { let n = 0, sv = 0, tv = 0; for (const r of fill.values()) if (r.trade_date === d) { n++; sv += Number(r.ssts_tr_pbmn) || 0; tv += Number(r.acml_tr_pbmn) || 0; } console.log(`| ${d} | ${n} | ${f2(sv / 1e8)} | ${f2(tv / 1e8)} | ${f2((sv / Math.max(tv, 1)) * 100)} |`); }
    console.log(`\n${storageLine()} | 외부 요청 0 | 쓰기 0`);
    return;
  }

  // ---- probe ----
  const key = process.env.KRX_API_KEY;
  if (!key) throw new Error("KRX_API_KEY 필요");
  let krx = 0;
  console.log(`\n=== 1. KRX Open API 후보 경로 (기준일 ${C.FR4_KRX_BASDD}, 최대 ${C.FR4_KRX_PROBE_CAP}건; 이전 프로브에서 404였던 4개는 제외, 첫 경로는 인증 대조용) ===\n| 경로 | HTTP | respCode | respMsg | 행 수 | 첫 행 필드 |\n|---|---|---|---|---|---|`);
  for (const p of C.FR4_KRX_PATHS) {
    if (krx >= C.FR4_KRX_PROBE_CAP) break;
    krx++; await sleep(C.FR4_KRX_GAP_MS);
    try {
      const r = await fetch(`${C.FR4_KRX_BASE}/${p}?basDd=${C.FR4_KRX_BASDD}`, { headers: { AUTH_KEY: key } });
      const t = await r.text(); let j: Record<string, unknown> | null = null; try { j = JSON.parse(t); } catch { j = null; }
      const ob = (j?.OutBlock_1 as Record<string, unknown>[] | undefined) ?? [];
      console.log(`| ${p} | ${r.status} | ${String(j?.respCode ?? "-")} | ${String(j?.respMsg ?? "-").slice(0, 50)} | ${ob.length} | ${ob[0] ? Object.keys(ob[0]).join(",").slice(0, 120) : "-"} |`);
    } catch (e) { console.log(`| ${p} | fetch 실패 | - | ${e instanceof Error ? e.message.slice(0, 60) : "-"} | 0 | - |`); }
  }

  console.log(`\n=== 2. KIS 종목별 투자자매매동향(일별) FHPTJ04160001 표본: 월 ${C.FR4_SAMPLE_MONTHS.join("·")} × 종목 ${C.FR4_SAMPLE_STOCKS}개, 월말 기준 호출 1회(30거래일) ===`);
  const rnd = mulberry32(C.FR4_SAMPLE_SEED);
  type Pick = { month: string; sig: string; codes: string[]; ended: Set<string> };
  const picks: Pick[] = [];
  for (const ym of C.FR4_SAMPLE_MONTHS) {
    const sig = [...h.monthEnds].filter((d) => d.slice(0, 7) === ym).pop(); if (!sig) { console.log(`${ym}: 월말 없음`); continue; }
    const mem = kAt(sig).map((s) => s.code);
    const endedC = mem.filter((c) => (h.byCode.get(c)?.last ?? "9999") < endedLimit).sort(() => rnd() - 0.5);
    const aliveC = mem.filter((c) => !endedC.includes(c)).sort(() => rnd() - 0.5);
    const e = endedC.slice(0, C.FR4_SAMPLE_ENDED_MIN);
    picks.push({ month: ym, sig, codes: [...e, ...aliveC.slice(0, C.FR4_SAMPLE_STOCKS - e.length)], ended: new Set(e) });
  }
  const all = new Set(picks.flatMap((p) => p.codes));
  const { held } = await loadHeld(all);
  const cnt = { calls: 0, err: 0, empty: 0 };
  let printedKeys = false;
  console.log(`| 월 | 종목 | 소멸 | 호출 | 오류 | 응답 없음(0행) | 가격 거래일 | 수급 응답일 | 가격일인데 수급 없음 | 가격 없는 날 수급 있음 | 응답 전부 0 | 보유값과 대조 | 일치 | 불일치 |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|`);
  const notes: string[] = [];
  for (const p of picks) {
    const first = `${p.month}-01`, last = p.sig;
    let calls_ = 0, err = 0, empty = 0, exp = 0, got = 0, miss = 0, extra = 0, zero = 0, cmp = 0, eq = 0, ne = 0;
    for (const code of p.codes) {
      const s = h.byCode.get(code)!;
      const expDays = s.dates.filter((d) => d >= first && d <= last);
      let out: Record<string, unknown>[] = [];
      calls_++; cnt.calls++;
      try {
        const body = await kisGetForResearch(STK, "FHPTJ04160001", { FID_COND_MRKT_DIV_CODE: "J", FID_INPUT_ISCD: code, FID_INPUT_DATE_1: last.replace(/-/g, ""), FID_ORG_ADJ_PRC: "", FID_ETC_CLS_CODE: "" });
        out = (body.output2 as Record<string, unknown>[] | undefined) ?? [];
        if (!printedKeys && out.length) { printedKeys = true; console.log(`\n[필드] ${Object.keys(out[0]).join(", ")}\n[첫 행] ${JSON.stringify(out[0]).slice(0, 400)}\n`); }
      } catch (e) { err++; cnt.err++; notes.push(`${p.month} ${code} 오류: ${e instanceof Error ? e.message.slice(0, 100) : String(e)}`); await sleep(2000); continue; }
      const rows = out.filter((x) => x.stck_bsop_date).map((x) => ({ d: isoK(String(x.stck_bsop_date)), f: numK(x.frgn_ntby_tr_pbmn), o: numK(x.orgn_ntby_tr_pbmn), q: numK(x.prsn_ntby_tr_pbmn) })).filter((r) => r.d >= first && r.d <= last);
      if (!rows.length) { empty++; cnt.empty++; }
      const gotD = new Set(rows.map((r) => r.d)), expS = new Set(expDays);
      exp += expDays.length; got += rows.length;
      miss += expDays.filter((d) => !gotD.has(d)).length;
      const ex = rows.filter((r) => !expS.has(r.d)); extra += ex.length;
      zero += rows.filter((r) => r.f === 0 && r.o === 0 && r.q === 0).length;
      const hm = held.get(code);
      for (const r of rows) { const v = hm?.get(r.d); if (!v) continue; cmp++; if (v[0] === r.f && v[1] === r.o && v[2] === r.q) eq++; else { ne++; if (ne <= 3) notes.push(`${p.month} ${code} ${r.d} 보유 ${v.join("/")} ≠ 새 ${r.f}/${r.o}/${r.q}`); } }
      if (ex.length) notes.push(`${p.month} ${code}${p.ended.has(code) ? "(소멸)" : ""} 가격 없는 날 수급 ${ex.length}행(${ex.slice(0, 3).map((r) => `${r.d}:${r.f}/${r.o}/${r.q}`).join(", ")})`);
      await sleep(250);
    }
    console.log(`| ${p.month} | ${p.codes.length} | ${p.ended.size} | ${calls_} | ${err} | ${empty} | ${exp} | ${got} | ${miss} | ${extra} | ${zero} | ${cmp} | ${eq} | ${ne} |`);
  }
  console.log(`\n=== 메모(이상 사례) ===\n${notes.slice(0, 40).join("\n") || "없음"}`);
  const stats = getKisCallStats();
  console.log(`\n외부 요청: KRX ${krx} + KIS 시도 ${stats.total}(재시도 ${stats.retried}) | 소요 ${((Date.now() - T0) / 1000).toFixed(1)}초 | ${storageLine()} | 쓰기 0 | 가격 성과 계산 없음`);
}

main().catch((e) => { console.error(e instanceof Error ? e.stack : e); process.exit(1); });
