/**
 * [임시 연구 — 병합 금지] 나라장터 점검용 K200P 이력 종목의 사업자등록번호(DART 기업개황 bizr_no). 기준 docs/research/g2b-probe.md G6(a).
 * DART corpCode.xml 1건 + company.json 종목 수만큼(간격 0.3초, DART_API_KEY_3). 대표자 이름·전화는 저장하지 않는다. DB 쓰기 0.
 */
import AdmZip from "adm-zip";
import { uploadBuf } from "@/lib/nBookStore";
import { loadHarness, loadK200P } from "./researchHarness";

const DART = "https://opendart.fss.or.kr/api", FROM = "2013-01-01", OUT = "research/g2b/corp.json";
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

async function main(): Promise<void> {
  if (!process.env.DART_API_KEY_3) throw new Error("DART_API_KEY_3 없음");
  const h = await loadHarness(), { kAt, nameOf } = await loadK200P(h);
  const univ = new Set<string>(); for (const d of h.monthEnds) if (d >= FROM) for (const s of kAt(d)) univ.add(s.code);
  const codes = [...univ].sort(), gone = codes.filter((c) => (h.byCode.get(c)?.last ?? "") < h.dataEnd);
  const zr = await fetch(`${DART}/corpCode.xml?crtfc_key=${process.env.DART_API_KEY_3}`, { signal: AbortSignal.timeout(120_000) });
  let xml = ""; for (const e of new AdmZip(Buffer.from(await zr.arrayBuffer())).getEntries()) xml += e.getData().toString("utf-8");
  const corpOf = new Map<string, string>();
  for (const m of xml.matchAll(/<corp_code>(\d+)<\/corp_code>\s*<corp_name>[^<]*<\/corp_name>\s*(?:<corp_eng_name>[^<]*<\/corp_eng_name>\s*)?<stock_code>([^<]*)<\/stock_code>/g)) if (m[2].trim()) corpOf.set(m[2].trim(), m[1]);
  console.log(`K200P(${FROM}~) ${codes.length}종목(지금 없는 종목 ${gone.length}) | 고유번호 없음 ${codes.filter((c) => !corpOf.has(c)).join(",") || "0"}`);
  const out: Record<string, { corp: string; names: string[]; biz: string; jurir: string; last: string }> = {}, st = new Map<string, number>();
  let calls = 1;
  for (const c of codes) {
    const corp = corpOf.get(c); if (!corp) continue;
    for (let a = 1; a <= 3; a++) {
      calls++;
      try {
        const r = await fetch(`${DART}/company.json?crtfc_key=${process.env.DART_API_KEY_3}&corp_code=${corp}`, { signal: AbortSignal.timeout(30_000) });
        const j = (await r.json()) as Record<string, string>;
        st.set(j.status, (st.get(j.status) ?? 0) + 1);
        if (j.status === "020") throw new Error("한도");
        out[c] = { corp, names: [...new Set([j.corp_name, j.stock_name, nameOf.get(c)].filter(Boolean) as string[])], biz: (j.bizr_no ?? "").replace(/\D/g, ""), jurir: (j.jurir_no ?? "").replace(/\D/g, ""), last: h.byCode.get(c)?.last ?? "" };
        await sleep(300); break;
      } catch (e) { if ((e as Error).message === "한도") throw new Error("DART 호출 한도(020)"); if (a === 3) throw new Error(`DART 요청 3회 실패: ${(e as Error).name}`); await sleep(3000 * a); }
    }
  }
  const ok = (c: string): boolean => /^\d{10}$/.test(out[c]?.biz ?? "");
  const dup = new Map<string, string[]>(); for (const c of codes) if (ok(c)) dup.set(out[c].biz, [...(dup.get(out[c].biz) ?? []), c]);
  const pick = Array.from({ length: 20 }, (_, i) => gone[Math.floor(((i + 0.5) * gone.length) / 20)]);
  console.log(`DART ${calls}건 상태 ${JSON.stringify([...st])} | 사업자번호 있음 전체 ${codes.filter(ok).length}/${codes.length} · 지금 없는 종목 ${gone.filter(ok).length}/${gone.length} · 번호 하나에 종목 둘 이상 ${JSON.stringify([...dup].filter(([, v]) => v.length > 1).map(([, v]) => v))}`);
  console.log(`G6(a) 상장폐지 표본 20: 번호 있음 ${pick.filter(ok).length}/20 | ${pick.map((c) => `${c} ${out[c]?.names[0] ?? "-"}(${out[c]?.last ?? "-"})${ok(c) ? "" : " 없음"}`).join(", ")}`);
  await uploadBuf(OUT, Buffer.from(JSON.stringify({ sample: pick, corps: out })));
  console.log(`Storage 저장 ${OUT}`);
}
main().catch((e) => { console.error((e as Error).message); process.exit(1); });
