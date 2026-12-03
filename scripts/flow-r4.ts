/**
 * [연구 회차 4 — 임시, 병합 금지] 종목별 투자자 수급 수집 가능성 점검(MODE=probe)과 필요 구간 추정(MODE=need).
 * need: 외부 요청 0. probe: KRX ≤ FR4_KRX_PROBE_CAP건 + KIS 표본(20종목 × 4개월 × 호출 1회). DB·Storage 쓰기 0. 가격 성과·게이트 계산 없음.
 */
import { decodeTable } from "@/lib/nBookStore";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { kisGetForResearch, getKisCallStats } from "@/lib/kis";
import { INVESTOR_FLOW_STOCK_STORE_BUCKET, INVESTOR_FLOW_STOCK_CLEAN_PREFIX } from "@/lib/investorFlowConfig";
import * as C from "@/lib/flowR4Config";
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

  if (MODE === "need") {
    const { held, rows } = await loadHeld();
    console.log(`보유 수급: ${rows}행, 종목 ${held.size}개`);
    // 월말 신호일 s에 K200P였던 종목 × 신호일 포함 직전 FR4_LOOKBACK_DAYS 거래일(그 종목 가격 행이 있는 날만)
    const need = new Map<string, Set<number>>(), miss = new Map<string, number[]>();
    const nonKospiAll = new Set<string>();
    let sig = 0, reqDays = 0, haveDays = 0;
    const perYear = new Map<string, { req: number; have: number }>();
    for (const s of h.monthEnds) {
      if (s < C.FR4_NEED_FROM) continue;
      const c = calIdx.get(s); if (c === undefined) continue;
      sig++;
      for (const st of kAt(s)) {
        nonKospiAll.add(st.code);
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
    console.log(`\n월말 신호일 ${sig}개(${C.FR4_NEED_FROM} 이후), K200P에 한 번이라도 든 종목 ${nonKospiAll.size}개, 신호 창(${C.FR4_LOOKBACK_DAYS}거래일)에 필요한 종목-일 ${reqDays}, 보유 ${haveDays} (${f2((haveDays / Math.max(reqDays, 1)) * 100)}%)`);
    console.log(`| 연도 | 필요 종목-일 | 보유 | % |\n|---|---|---|---|`);
    for (const y of [...perYear.keys()].sort()) { const v = perYear.get(y)!; console.log(`| ${y} | ${v.req} | ${v.have} | ${f2((v.have / Math.max(v.req, 1)) * 100)} |`); }
    const g = calls(miss);
    const ended = [...need.keys()].filter((c) => (h.byCode.get(c)?.last ?? "9999") < endedLimit).length;
    console.log(`\n빠진 종목-일을 채우는 호출(추정): 종목 ${g.stocks}개, 빠진 종목-일 ${g.days}, 구간 ${g.ranges}개, 호출 약 ${g.calls}건 (사용자 중단 기준 ${C.FR4_STOP_CALLS}건)`);
    console.log(`이 중 소멸 종목(마지막 가격일 ${endedLimit} 이전) ${ended}개 포함 | 새 행 추정 저장 ${(g.days * C.FR4_BYTES_PER_ROW / 1048576).toFixed(2)} MiB (중단 기준 ${C.FR4_STOP_NEW_FILES_MIB} MiB) | 추정 시간 ${(g.calls * 0.4 / 60).toFixed(1)}분(호출당 0.4초)`);
    console.log(`\n${storageLine()} | 외부 요청 0 | 쓰기 0 | 가격 성과 계산 없음`);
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
