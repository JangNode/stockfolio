/**
 * [임시 점검 — 병합 금지] KIS 자료만으로 월말 코스피 목록·종가·상장주식수·시가총액을 만들 수 있는지. 기준 K1~K5는 연구 브랜치 krx-eol.md §3-4(자료를 보기 전에 고정).
 * DB·Storage 쓰기 0(KIS 토큰 행 갱신만). .fsc-cache에 월말 3일치만 남겨 뒤 단계(mkcache → 신호 대조)가 쓴다. 14:00~15:40에는 부르지 않는다.
 */
import { promises as fs } from "node:fs";
import AdmZip from "adm-zip";
import iconv from "iconv-lite";
import { gzipSync } from "node:zlib";
import { getRawDailyForCheck } from "@/lib/kis";
import { downloadYearPrices } from "@/lib/stockDailyPricesStorage";

const ENDS = ["2026-09-30", "2026-10-30", "2026-11-30"], TODAY = "2026-12-30", STOCK = new Set(["ST", "MF", "RT", "SC", "IF", "DR", "FS"]);
const FIELDS = ["code", "name", "market", "close", "open", "high", "low", "volume", "tradingValue", "marketCapWon", "listedShares"] as const;
const kst = () => new Date().toLocaleString("sv-SE", { timeZone: "Asia/Seoul" });
const c8 = (d: string) => d.replaceAll("-", "");
async function main() {
  const hm = kst().slice(11, 16); if (hm >= "14:00" && hm < "15:40") throw new Error("14:00~15:40에는 부르지 않는다");
  const res = await fetch("https://new.real.download.dws.co.kr/common/master/kospi_code.mst.zip"); if (!res.ok) throw new Error(`종목마스터 HTTP ${res.status}`);
  const text = iconv.decode(new AdmZip(Buffer.from(await res.arrayBuffer())).getEntries()[0].getData(), "euc-kr"), groups = new Map<string, number>(), names = new Map<string, string>();
  const KNOWN = /^(ST|MF|RT|SC|IF|DR|EW|EF|SW|SR|BC|FE|EN|FS)$/, odd: string[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.replace(/\r$/, ""); if (line.length < 230) continue;
    const code = line.slice(0, 9).trim(), off = [228, 227, 229].find((o) => KNOWN.test(line.slice(-o, -o + 2))), g = off ? line.slice(-off, -off + 2) : "??";
    groups.set(g, (groups.get(g) ?? 0) + 1); if (g === "??" && odd.length < 5) odd.push(`${code}[${line.slice(-230, -222)}]`);
    if (off && STOCK.has(g)) names.set(code, line.slice(21, -off).trim());
  }
  if (odd.length) console.log(`종류를 못 읽은 줄 예: ${odd.join(" ")}`);
  console.log(`종목마스터 ${JSON.stringify([...groups])} → 주식류 ${names.size}종목`);
  const krx = new Map<string, Map<string, Record<string, string>>>();
  for (const d of ENDS) {
    const r = await fetch(`https://data-dbg.krx.co.kr/svc/apis/sto/stk_bydd_trd?basDd=${c8(d)}`, { headers: { AUTH_KEY: process.env.KRX_API_KEY ?? "" } }); if (!r.ok) throw new Error(`KRX HTTP ${r.status}`);
    krx.set(d, new Map(((await r.json()) as { OutBlock_1: Record<string, string>[] }).OutBlock_1.map((x) => [x.ISU_CD, x])));
  }
  const codes = [...names.keys()], got = new Map<string, Awaited<ReturnType<typeof getRawDailyForCheck>>>(), fail: string[] = []; let i = 0;
  await Promise.all(Array.from({ length: 6 }, async () => { while (i < codes.length) { const c = codes[i++]; for (let k = 0; ; k++) try { got.set(c, await getRawDailyForCheck(c, "20260928", c8(TODAY))); break; } catch (e) { if (k >= 4) { fail.push(`${c} ${(e as Error).message.slice(0, 160)}`); break; } await new Promise((r) => setTimeout(r, 2000 * (k + 1))); } } }));
  console.log(`KIS ${got.size}종목 받음, 실패 ${fail.length} ${fail.slice(0, 5).join(" / ")} ${kst()}`);
  const row = (c: string, d: string) => { const g = got.get(c), r = g?.rows.find((x) => x.stck_bsop_date === c8(d)); return g && r ? { close: Number(r.stck_clpr), open: Number(r.stck_oprc), high: Number(r.stck_hgpr), low: Number(r.stck_lwpr), volume: Number(r.acml_vol), tradingValue: Number(r.acml_tr_pbmn), listedShares: g.shares, marketCapWon: Number(r.stck_clpr) * g.shares } : null; };
  await fs.mkdir(".fsc-cache", { recursive: true });
  const parquet = (await downloadYearPrices(2026)).filter((r) => ENDS.includes(r.tradeDate));
  for (const d of ENDS) {
    const k = krx.get(d)!, mine = codes.filter((c) => row(c, d)), set = new Set(mine);
    const onlyK = [...k.keys()].filter((c) => !set.has(c)), onlyM = mine.filter((c) => !k.has(c)), diff: Record<string, string[]> = { 종가: [], 상장주식수: [], 시가총액: [], 거래량: [] };
    for (const c of mine) { const a = k.get(c), b = row(c, d)!; if (!a) continue; for (const [n, x, y] of [["종가", a.TDD_CLSPRC, b.close], ["상장주식수", a.LIST_SHRS, b.listedShares], ["시가총액", a.MKTCAP, b.marketCapWon], ["거래량", a.ACC_TRDVOL, b.volume]] as const) if (Number(x) !== y) diff[n].push(`${c} ${a.ISU_NM} KRX ${x} KIS ${y}`); }
    console.log(`\n${d}: KRX ${k.size} · KIS ${mine.length} | KRX에만 ${onlyK.length} ${onlyK.slice(0, 20).map((c) => `${c} ${k.get(c)!.ISU_NM}(시총 ${Math.round(Number(k.get(c)!.MKTCAP) / 1e8)}억)`).join(", ")} | KIS에만 ${onlyM.length} ${onlyM.slice(0, 20).map((c) => `${c} ${names.get(c)}`).join(", ")}`);
    const rank = [...k.values()].sort((a, b) => Number(b.MKTCAP) - Number(a.MKTCAP)).map((x) => x.ISU_CD);
    for (const [n, v] of Object.entries(diff)) console.log(`  ${n} 다름 ${v.length}(시총 200위 안 ${v.filter((x) => rank.indexOf(x.slice(0, 6)) < 200).length}) ${v.filter((x) => rank.indexOf(x.slice(0, 6)) < 30).slice(0, 12).join(" · ")}`);
    const kospi = new Set(k.keys());
    const out = [...mine.map((c) => ({ code: c, name: "", market: "KOSPI", ...row(c, d)! })), ...parquet.filter((r) => r.tradeDate === d && !kospi.has(r.stockCode)).map((r) => ({ code: r.stockCode, name: "", market: "KOSDAQ", close: r.closePrice, open: r.openPrice, high: r.highPrice, low: r.lowPrice, volume: r.volume, tradingValue: r.tradingValue, marketCapWon: Math.round(r.marketCapEok * 1e8), listedShares: r.listedShares }))];
    await fs.writeFile(`.fsc-cache/${d}.json.gz`, gzipSync(JSON.stringify(out.map((r) => FIELDS.map((f) => (r as unknown as Record<string, unknown>)[f])))));
  }
  const now = codes.map((c) => [c, row(c, TODAY)] as const).filter(([, r]) => r);
  await fs.mkdir(".kis-monthend", { recursive: true });
  await fs.writeFile(`.kis-monthend/${TODAY}.json`, JSON.stringify(now.map(([c, r]) => [c, names.get(c), r!.close, r!.listedShares, r!.marketCapWon, r!.volume])));
  console.log(`\n${TODAY}: KIS ${now.length}종목 보관(KRX가 나온 뒤 비교). 삼성전자 ${JSON.stringify(row("005930", TODAY))}`);
}
main().then(() => console.log(`끝 ${kst()} · DB·Storage 쓰기 0`)).catch((e) => { console.error(`실패: ${e instanceof Error ? e.message.slice(0, 200) : "?"}`); process.exit(1); });
