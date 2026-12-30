/** [임시 점검 — 병합 금지] KIS 종목마스터에서 주식류(주권·투자회사·리츠·선박투자·인프라펀드·예탁증서·외국주권) 종목코드와 이름을 읽는다. */
import AdmZip from "adm-zip";
import iconv from "iconv-lite";

export type KisMarket = "kospi" | "kosdaq";
const STOCK = new Set(["ST", "MF", "RT", "SC", "IF", "DR", "FS"]), KNOWN = /^(ST|MF|RT|SC|IF|DR|EW|EF|SW|SR|BC|FE|EN|FS)$/;
const TAIL = { kospi: [228, 227, 229], kosdaq: [222, 221, 223] } as const;

export async function kisMaster(m: KisMarket): Promise<Map<string, string>> {
  const res = await fetch(`https://new.real.download.dws.co.kr/common/master/${m}_code.mst.zip`, { signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`종목마스터 HTTP ${res.status}`);
  const out = new Map<string, string>(), groups = new Map<string, number>();
  for (const raw of iconv.decode(new AdmZip(Buffer.from(await res.arrayBuffer())).getEntries()[0].getData(), "euc-kr").split("\n")) {
    const line = raw.replace(/\r$/, "");
    if (line.length < TAIL[m][2]) continue;
    const off = TAIL[m].find((o) => KNOWN.test(line.slice(-o, -o + 2))), g = off ? line.slice(-off, -off + 2) : "??";
    groups.set(g, (groups.get(g) ?? 0) + 1);
    if (off && STOCK.has(g)) out.set(line.slice(0, 9).trim(), line.slice(21, -off).trim());
  }
  console.log(`${m} 종목마스터 ${JSON.stringify([...groups])} → ${out.size}종목`);
  return out;
}
