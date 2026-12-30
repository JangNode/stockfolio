/**
 * [임시 점검 — 병합 금지] 월말(KF_DATE) KRX 자료와 KIS의 두 값(그날 밤에 저장한 목록·주식 수 / 다음 거래일에 받은 목록·주식 수)을 비교하고, 셋으로 각각 가격 파일을 만든다(신호 대조용).
 * 종가는 두 경우 모두 다음 거래일에 KIS로 받은 확정값이다. DB·Storage 쓰기 0(KIS 토큰 행 갱신만). 14:00~15:40에는 부르지 않는다.
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { parquetWriteBuffer } from "hyparquet-writer";
import { getRawDailyForCheck } from "@/lib/kis";
import { kisMaster } from "@/lib/kisMasterForCheck";
import { buildFingerprint } from "@/lib/parquetDiskCache";
import { downloadYearPrices, type StockDailyPriceRow } from "@/lib/stockDailyPricesStorage";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const D = process.env.KF_DATE || "2026-12-30", SNAP = "2026-12-30", BUCKET = "stock-daily-prices", KRX_DIR = ".parquet-cache", MK = ["kospi", "kosdaq"] as const;
const EP = { kospi: "sto/stk_bydd_trd", kosdaq: "sto/ksq_bydd_trd" } as const;
type M = (typeof MK)[number]; type R = Record<string, string>; type Src = { list: Map<string, string>; shares: Map<string, number> };
const kst = () => new Date().toLocaleString("sv-SE", { timeZone: "Asia/Seoul" }), c8 = (d: string) => d.replaceAll("-", "");
async function krx(m: M, d: string): Promise<Map<string, R>> {
  const r = await fetch(`https://data-dbg.krx.co.kr/svc/apis/${EP[m]}?basDd=${c8(d)}`, { headers: { AUTH_KEY: process.env.KRX_API_KEY ?? "" }, signal: AbortSignal.timeout(60_000) });
  if (!r.ok) throw new Error(`KRX HTTP ${r.status}`);
  return new Map((((await r.json()) as { OutBlock_1?: R[] }).OutBlock_1 ?? []).map((x) => [x.ISU_CD, x]));
}
async function snapshot(): Promise<{ at: string; by: Record<M, Src> }> {
  const dir = `research/kis-month-end/${SNAP}`, ls = await supabaseAdmin.storage.from(BUCKET).list(dir);
  const f = (ls.data ?? []).map((x) => x.name).filter((x) => /^\d{4}\.json\.gz$/.test(x)).sort().at(-1); if (!f) throw new Error("밤에 저장한 파일이 없다");
  const dl = await supabaseAdmin.storage.from(BUCKET).download(`${dir}/${f}`); if (dl.error) throw new Error("저장 파일 읽기 실패");
  const j = JSON.parse(gunzipSync(Buffer.from(await dl.data.arrayBuffer())).toString()) as { startedAt: string; finishedAt: string; markets: Record<M, { rows: [string, string, number, string][] }> };
  const src = (m: M): Src => ({ list: new Map(j.markets[m].rows.map((r) => [r[0], r[1]])), shares: new Map(j.markets[m].rows.map((r) => [r[0], r[2]])) });
  return { at: `${f} (${j.startedAt} ~ ${j.finishedAt})`, by: { kospi: src("kospi"), kosdaq: src("kosdaq") } };
}
async function main() {
  const hm = kst().slice(11, 16); if (hm >= "14:00" && hm < "15:40") throw new Error("14:00~15:40에는 부르지 않는다");
  const K = { kospi: await krx("kospi", D), kosdaq: await krx("kosdaq", D) }; if (K.kospi.size < 800 || K.kosdaq.size < 1200) throw new Error(`KRX ${D} 미반영 ${K.kospi.size}·${K.kosdaq.size}`);
  const night = await snapshot(), next: Record<M, Src> = { kospi: { list: await kisMaster("kospi"), shares: new Map() }, kosdaq: { list: await kisMaster("kosdaq"), shares: new Map() } };
  const mk = new Map<string, M>(); for (const m of MK) for (const c of [...night.by[m].list.keys(), ...next[m].list.keys()]) mk.set(c, m);
  const px = new Map<string, R | null>(), codes = [...mk.keys()], t0 = kst(), why = new Map<string, string>();
  for (let round = 0; round < 6 && px.size < codes.length; round++) {
    if (round) await new Promise((r) => setTimeout(r, 10_000 * round));
    const todo = codes.filter((c) => !px.has(c)); let i = 0;
    await Promise.all(Array.from({ length: 6 }, async () => { while (i < todo.length) { const c = todo[i++]; try { const x = await getRawDailyForCheck(c, c8(D), c8(D)); px.set(c, x.rows.find((y) => y.stck_bsop_date === c8(D)) ?? null); next[mk.get(c)!].shares.set(c, x.shares); } catch (e) { why.set(c, (e as Error).message.slice(0, 100)); } } }));
  }
  const miss = codes.filter((c) => !px.has(c)); if (miss.length) throw new Error(`KIS 받지 못한 종목 ${miss.length}: ${miss.slice(0, 5).map((c) => `${c} ${why.get(c)}`).join(" / ")}`);
  console.log(`기준일 ${D} | 밤 저장 ${night.at} | 다음 거래일 값 ${t0} ~ ${kst()} | ${codes.length}종목`);
  const rowOf = (s: Src, c: string): StockDailyPriceRow | null => { const r = px.get(c), n = s.shares.get(c); return r && n ? { stockCode: c, tradeDate: D, closePrice: Number(r.stck_clpr), marketCapEok: (Number(r.stck_clpr) * n) / 1e8, listedShares: n, openPrice: Number(r.stck_oprc), volume: Number(r.acml_vol), highPrice: Number(r.stck_hgpr), lowPrice: Number(r.stck_lwpr), tradingValue: Number(r.acml_tr_pbmn) } : null; };
  const rank = (cap: Map<string, number>) => [...cap].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 200).map(([c]) => c);
  for (const m of MK) {
    const k = K[m], order = new Map([...k].sort((a, b) => Number(b[1].MKTCAP) - Number(a[1].MKTCAP)).map(([c], i) => [c, i + 1])), detail = new Set<string>();
    for (const [label, s] of [["밤 저장", night.by[m]], ["다음 거래일", next[m]]] as const) {
      const mine = [...s.list.keys()].filter((c) => rowOf(s, c)), set = new Set(mine), gone = [...k.keys()].filter((c) => !set.has(c)), extra = mine.filter((c) => !k.has(c)), both = mine.filter((c) => k.has(c));
      const bad = (f: string, g: (r: StockDailyPriceRow) => number) => both.filter((c) => Number(k.get(c)![f]) !== g(rowOf(s, c)!)), sh = bad("LIST_SHRS", (r) => r.listedShares), cl = bad("TDD_CLSPRC", (r) => r.closePrice), cap = bad("MKTCAP", (r) => r.closePrice * r.listedShares);
      const a = rank(new Map([...k].map(([c, x]) => [c, Number(x.MKTCAP)]))), b = rank(new Map(mine.map((c) => [c, rowOf(s, c)!.closePrice * rowOf(s, c)!.listedShares])));
      console.log(`TABLE,${m},${label},KRX ${k.size},KIS ${mine.length},누락 ${gone.length},KRX에 없음 ${extra.length},상장주식수 ${sh.length},종가 ${cl.length},시가총액 ${cap.length},시총 200위 ${a.join() === b.join() ? "순위까지 같음" : `구성 다름 ${a.filter((c) => !b.includes(c)).length}·순위 다름`}`);
      for (const c of [...gone, ...extra, ...sh, ...cl, ...cap]) detail.add(c);
    }
    const prev = detail.size ? await krx(m, process.env.KF_PREV || "2026-12-29") : null;
    for (const c of [...detail].sort((a, b) => (order.get(a) ?? 9e9) - (order.get(b) ?? 9e9)).slice(0, 150)) { const x = k.get(c); console.log(`DETAIL,${m},${c},${x?.ISU_NM ?? night.by[m].list.get(c) ?? next[m].list.get(c)},KRX 순위 ${order.get(c) ?? "-"},주식 수 전날 KRX ${prev?.get(c)?.LIST_SHRS ?? "-"} KRX ${x?.LIST_SHRS ?? "-"} 밤 ${night.by[m].shares.get(c) ?? "-"} 다음 거래일 ${next[m].list.has(c) ? next[m].shares.get(c) : "목록에 없음"},종가 KRX ${x?.TDD_CLSPRC ?? "-"} KIS ${px.get(c)?.stck_clpr ?? "-"},거래량 ${x?.ACC_TRDVOL ?? "-"}`); }
  }
  // 세 자료로 가격 파일과 코스피 목록을 만든다. 기준일 뒤의 행은 뺀다(기준일 당시 계산).
  const y = Number(D.slice(0, 4)), before = (await downloadYearPrices(y)).filter((r) => r.tradeDate < D), ent = await supabaseAdmin.storage.from(BUCKET).list("", { limit: 1000 }), fp = buildFingerprint((ent.data ?? []).find((e) => e.name === `${y}.parquet`)!); if (!fp) throw new Error("판별값 없음");
  const fromKrx = (x: R): StockDailyPriceRow => ({ stockCode: x.ISU_CD, tradeDate: D, closePrice: Number(x.TDD_CLSPRC), marketCapEok: Number(x.MKTCAP) / 1e8, listedShares: Number(x.LIST_SHRS), openPrice: Number(x.TDD_OPNPRC), volume: Number(x.ACC_TRDVOL), highPrice: Number(x.TDD_HGPRC), lowPrice: Number(x.TDD_LWPRC), tradingValue: Number(x.ACC_TRDVAL) });
  const kis = (s: Record<M, Src>) => MK.flatMap((m) => [...s[m].list.keys()].map((c) => rowOf(s[m], c)).filter((r): r is StockDailyPriceRow => r !== null));
  const sets: [string, StockDailyPriceRow[], string[]][] = [["krx", MK.flatMap((m) => [...K[m].values()].map(fromKrx)), [...K.kospi.keys()]], ["night", kis(night.by), [...night.by.kospi.list.keys()].filter((c) => px.get(c))], ["next", kis(next), [...next.kospi.list.keys()].filter((c) => px.get(c))]];
  for (const [name, day, list] of sets) {
    const dir = `.parquet-cache-${name}`; await fs.mkdir(dir, { recursive: true });
    for (const f of await fs.readdir(KRX_DIR)) if (/^\d{4}\.parquet(\.meta\.json)?$/.test(f) && Number(f.slice(0, 4)) < y) await fs.copyFile(path.join(KRX_DIR, f), path.join(dir, f));
    const rows = [...before, ...day.filter((r) => r.volume > 0)];
    const buf = Buffer.from(parquetWriteBuffer({ columnData: ([["stock_code", "stockCode", "STRING"], ["trade_date", "tradeDate", "STRING"], ["close_price", "closePrice", "DOUBLE"], ["market_cap_eok", "marketCapEok", "DOUBLE"], ["listed_shares", "listedShares", "DOUBLE"], ["open_price", "openPrice", "DOUBLE"], ["volume", "volume", "DOUBLE"], ["high_price", "highPrice", "DOUBLE"], ["low_price", "lowPrice", "DOUBLE"], ["trading_value", "tradingValue", "DOUBLE"]] as const).map(([n, key, type]) => ({ name: n, data: rows.map((r) => r[key]), type })) }));
    await fs.writeFile(path.join(dir, `${y}.parquet`), buf); await fs.writeFile(path.join(dir, `${y}.parquet.meta.json`), JSON.stringify({ fingerprint: fp.fingerprint, size: buf.byteLength }));
    await fs.writeFile(`${dir}/kospi.json`, JSON.stringify({ date: D, codes: list.sort() }));
    console.log(`${name}: ${rows.length - before.length}행 추가, 코스피 목록 ${list.length}`);
  }
}
main().then(() => { console.log(`끝 ${kst()} · DB·Storage 쓰기 0`); process.exit(0); }).catch((e) => { console.error(`실패: ${e instanceof Error ? e.message.slice(0, 600) : "?"}`); process.exit(1); });
