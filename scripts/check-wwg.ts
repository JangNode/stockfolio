// [임시 연구 — 병합 금지] 동반성장지수 보도자료 13건의 이용 조건 문구를 연도별로 확인한다(docs/research/wwg-probe.md). 첨부 요청 없음. 간격 4초, 접속 실패 시 재시도 없이 멈춤.
// 저장: 연도별 문구·날짜·첨부 주소만 Storage research/wwg/license.json(다시 요청하지 않기 위함). 2013년도 글은 이미 받은 사본을 쓴다.
import { downloadBuf, uploadBuf } from "@/lib/nBookStore";

const POSTS: Record<number, number> = { 2014: 156061611, 2015: 156139749, 2016: 156212050, 2017: 156277359, 2018: 156338426, 2019: 156409837, 2020: 156471204, 2021: 156526850, 2022: 156590753, 2023: 156653931, 2024: 156724419, 2025: 156788730 };
const GAP_MS = 4000;
const plain = (s: string): string => s.replace(/<(script|style)[\s\S]*?<\/\1>|<!--[\s\S]*?-->/gi, " ").replace(/<br\s*\/?>|<\/(p|div|tr|li|td|dd|dt|h\d)>/gi, "\n").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/[ \t\r]+/g, " ").replace(/\n\s*\n+/g, "\n");
const licOf = (t: string): string[] => { const L = t.split("\n").map((x) => x.trim()).filter(Boolean); const k = L.flatMap((l, i) => (/공공누리|협의한 후|저작권/.test(l) ? [i] : [])); return [...new Set(k.flatMap((i) => [i - 2, i - 1, i, i + 1]))].filter((i) => i >= 0 && i < L.length).sort((a, b) => a - b).map((i) => L[i].slice(0, 260)); };
const bodyOf = (t: string): string => t.slice(Math.max(t.lastIndexOf("콘텐츠 영역"), 0));

async function main(): Promise<void> {
  const out: Record<string, unknown> = {};
  const old = await downloadBuf("research/wwg/2013_page.txt");
  if (old) { const l = licOf(Buffer.from(old).toString("utf-8")); out[2013] = { lic: l }; console.log(`##### 2013(저장본)\n  ${l.join("\n  ")}`); }
  for (const [y, id] of Object.entries(POSTS)) {
    await new Promise((r) => setTimeout(r, GAP_MS));
    let h = "";
    try { const r = await fetch(`https://www.korea.kr/briefing/pressReleaseView.do?newsId=${id}`, { headers: { "User-Agent": "research-probe/0.1 (academic research)" }, signal: AbortSignal.timeout(60_000) }); if (!r.ok) throw new Error(`HTTP ${r.status}`); h = await r.text(); }
    catch (e) { console.log(`${y} 실패 — 멈춤: ${(e as Error).message.slice(0, 120)}`); break; }
    const t = bodyOf(plain(h)), lic = licOf(t), date = /20\d\d\.\d\d\.\d\d/.exec(t)?.[0] ?? "";
    const img = [...new Set([...h.matchAll(/<img[^>]*(?:공공누리|kogl|opentype)[^>]*>/gi)].map((m) => m[0].slice(0, 200)))];
    const links = [...new Set([...h.matchAll(/href="([^"]*\/common\/download\.do\?[^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, "&")))];
    out[y] = { id, date, lic, img, links };
    console.log(`##### ${y} ${id} ${date} 첨부 ${links.length}\n  ${lic.join("\n  ")}${img.length ? `\n  그림 ${img.join(" ")}` : ""}`);
  }
  await uploadBuf("research/wwg/license.json", Buffer.from(JSON.stringify(out)));
  console.log("Storage 저장 research/wwg/license.json");
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
