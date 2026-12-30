/**
 * [임시 점검 — 병합 금지] 다음 거래일에 KIS로 전 거래일(KN_DATE) 코스피·코스닥 전 종목을 받아 KRX와 비교한다. 기준 N1~N4는 연구 브랜치 krx-eol.md §3-4(자료를 보기 전에 고정).
 * DB·Storage 쓰기 0(KIS 토큰 행 갱신만). 14:00~15:40에는 부르지 않는다. KN_NEXT(다음 거래일)를 주면 달라진 종목이 그날 실제로 바뀌었는지도 본다.
 */
import AdmZip from "adm-zip";
import iconv from "iconv-lite";
import { getRawDailyForCheck } from "@/lib/kis";

const D = process.env.KN_DATE || "2026-12-29", NEXT = /^\d{4}-\d{2}-\d{2}$/.test(process.env.KN_NEXT ?? "") ? process.env.KN_NEXT! : "", STOCK = new Set(["ST", "MF", "RT", "SC", "IF", "DR", "FS"]);
const KNOWN = /^(ST|MF|RT|SC|IF|DR|EW|EF|SW|SR|BC|FE|EN|FS)$/, TAIL = { kospi: [228, 227, 229], kosdaq: [222, 221, 223] } as const, EP = { kospi: "sto/stk_bydd_trd", kosdaq: "sto/ksq_bydd_trd" } as const;
const kst = () => new Date().toLocaleString("sv-SE", { timeZone: "Asia/Seoul" }), c8 = (d: string) => d.replaceAll("-", "");
type R = Record<string, string>;
async function krx(m: keyof typeof EP, d: string): Promise<Map<string, R>> {
  const r = await fetch(`https://data-dbg.krx.co.kr/svc/apis/${EP[m]}?basDd=${c8(d)}`, { headers: { AUTH_KEY: process.env.KRX_API_KEY ?? "" } }); if (!r.ok) throw new Error(`KRX HTTP ${r.status}`);
  return new Map(((await r.json()) as { OutBlock_1: R[] }).OutBlock_1.map((x) => [x.ISU_CD, x]));
}
async function master(m: keyof typeof EP): Promise<Map<string, string>> {
  const res = await fetch(`https://new.real.download.dws.co.kr/common/master/${m}_code.mst.zip`); if (!res.ok) throw new Error(`종목마스터 HTTP ${res.status}`);
  const out = new Map<string, string>(), groups = new Map<string, number>();
  for (const raw of iconv.decode(new AdmZip(Buffer.from(await res.arrayBuffer())).getEntries()[0].getData(), "euc-kr").split("\n")) {
    const line = raw.replace(/\r$/, ""); if (line.length < TAIL[m][2]) continue;
    const off = TAIL[m].find((o) => KNOWN.test(line.slice(-o, -o + 2))), g = off ? line.slice(-off, -off + 2) : "??"; groups.set(g, (groups.get(g) ?? 0) + 1);
    if (off && STOCK.has(g)) out.set(line.slice(0, 9).trim(), line.slice(21, -off).trim());
  }
  console.log(`${m} 종목마스터 ${JSON.stringify([...groups])} → ${out.size}종목`);
  return out;
}
async function main() {
  const hm = kst().slice(11, 16); if (hm >= "14:00" && hm < "15:40") throw new Error("14:00~15:40에는 부르지 않는다");
  for (const m of ["kospi", "kosdaq"] as const) {
    const t0 = Date.now(), list = await master(m), codes = [...list.keys()], got = new Map<string, { s: number; r?: R }>(), fail: string[] = []; let i = 0, retry = 0;
    await Promise.all(Array.from({ length: 6 }, async () => { while (i < codes.length) { const c = codes[i++]; for (let k = 0; ; k++) try { const x = await getRawDailyForCheck(c, c8(D), c8(D)); got.set(c, { s: x.shares, r: x.rows.find((y) => y.stck_bsop_date === c8(D)) }); break; } catch (e) { if (k >= 4) { fail.push(`${c} ${(e as Error).message.slice(0, 120)}`); break; } retry++; await new Promise((r) => setTimeout(r, 2000 * (k + 1))); } } }));
    const k = await krx(m, D), nx = NEXT ? await krx(m, NEXT) : null, mine = codes.filter((c) => got.get(c)?.r), set = new Set(mine);
    const nm = (c: string) => `${c} ${k.get(c)?.ISU_NM ?? list.get(c)}`, onlyK = [...k.keys()].filter((c) => !set.has(c)), onlyM = mine.filter((c) => !k.has(c));
    console.log(`\n[${m}] ${D}: KRX ${k.size} · KIS ${mine.length}(${Math.round((Date.now() - t0) / 1000)}초, 다시 부름 ${retry}) | N1 받지 못함 ${fail.length} ${fail.slice(0, 5).join(" / ")}`);
    console.log(`  N3 KRX에만 ${onlyK.length}: ${onlyK.slice(0, 30).map((c) => `${nm(c)}(거래량 ${k.get(c)!.ACC_TRDVOL}${list.has(c) ? ", 목록에는 있음" : ""})`).join(", ")} | KIS에만 ${onlyM.length}: ${onlyM.slice(0, 30).map((c) => `${nm(c)}(거래량 ${got.get(c)!.r!.acml_vol})`).join(", ")}`);
    const diff: Record<string, string[]> = {}, zero: string[] = [], shares: string[] = [];
    for (const c of mine) {
      const a = k.get(c), g = got.get(c)!, b = g.r!; if (!a) continue;
      const bad = ([["시가", a.TDD_OPNPRC, b.stck_oprc], ["고가", a.TDD_HGPRC, b.stck_hgpr], ["저가", a.TDD_LWPRC, b.stck_lwpr], ["종가", a.TDD_CLSPRC, b.stck_clpr], ["거래량", a.ACC_TRDVOL, b.acml_vol], ["거래대금", a.ACC_TRDVAL, b.acml_tr_pbmn]] as const).filter(([, x, y]) => Number(x) !== Number(y));
      if (Number(a.ACC_TRDVOL) > 0) for (const [f, x, y] of bad) (diff[f] ??= []).push(`${nm(c)} KRX ${x} KIS ${y}`); else if (bad.length) zero.push(`${nm(c)} ${bad.map((z) => z[0]).join("·")}`);
      if (Number(a.LIST_SHRS) !== g.s) shares.push(`${nm(c)} KRX ${a.LIST_SHRS} KIS ${g.s}${nx ? (Number(nx.get(c)?.LIST_SHRS) === g.s ? " =다음 거래일 KRX와 같음" : ` ★다음 거래일 KRX ${nx.get(c)?.LIST_SHRS}`) : ""}`);
      if (Number(a.LIST_SHRS) === g.s && Number(a.MKTCAP) !== Number(b.stck_clpr) * g.s) (diff["시총 계산"] ??= []).push(nm(c));
    }
    console.log(`  N2 거래된 종목에서 다른 값: ${Object.entries(diff).map(([f, v]) => `${f} ${v.length}(${v.slice(0, 5).join(" · ")})`).join(" | ") || "없음"} | (참고) 거래량 0 종목에서 다름 ${zero.length} ${zero.slice(0, 5).join(" · ")}`);
    console.log(`  N4 상장주식수 다름 ${shares.length}: ${shares.slice(0, 60).join(" · ")}`);
    const rank = (cap: (c: string) => number) => [...k.keys()].filter((c) => set.has(c)).sort((a, b) => cap(b) - cap(a) || a.localeCompare(b)).slice(0, 200).join();
    if (m === "kospi") console.log(`  N4 시총 상위 200 순위 ${rank((c) => Number(k.get(c)!.MKTCAP)) === rank((c) => Number(got.get(c)!.r!.stck_clpr) * got.get(c)!.s) ? "같음" : "★다름"}`);
  }
}
main().then(() => console.log(`끝 ${kst()} · DB·Storage 쓰기 0`)).catch((e) => { console.error(`실패: ${e instanceof Error ? e.message.slice(0, 200) : "?"}`); process.exit(1); });
