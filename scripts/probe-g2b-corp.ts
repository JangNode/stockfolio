/**
 * [임시 연구 — 병합 금지] 나라장터 점검용 K200P 이력 종목의 사업자등록번호(DART 기업개황 bizr_no). 기준 docs/research/g2b-probe.md G6(a).
 * 고유번호는 우리 DB dart_corp_codes에서 읽는다(시간 초과가 난 corpCode.xml은 다시 받지 않음). company.json 종목 수만큼, 간격 2초(§9-9), DART_API_KEY_3.
 * 끊기면 받은 만큼 저장하고 다음 실행에서 건너뛴다. 대표자 이름·전화는 저장하지 않는다. DB 쓰기 0.
 */
import { downloadBuf, uploadBuf } from "@/lib/nBookStore";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { loadHarness, loadK200P } from "./researchHarness";

const DART = "https://opendart.fss.or.kr/api", FROM = "2013-01-01", OUT = "research/g2b/corp.json", GAP_MS = 2000, CHUNK = 200;
interface Corp { corp: string; names: string[]; biz: string; jurir: string; last: string }
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

async function main(): Promise<void> {
  if (!process.env.DART_API_KEY_3) throw new Error("DART_API_KEY_3 없음");
  const h = await loadHarness(), { kAt, nameOf } = await loadK200P(h);
  const univ = new Set<string>(); for (const d of h.monthEnds) if (d >= FROM) for (const s of kAt(d)) univ.add(s.code);
  const codes = [...univ].sort(), gone = codes.filter((c) => (h.byCode.get(c)?.last ?? "") < h.dataEnd);
  const corpOf = new Map<string, string[]>();
  for (let i = 0; i < codes.length; i += CHUNK) {
    const { data, error } = await supabaseAdmin.from("dart_corp_codes").select("corp_code, stock_code").in("stock_code", codes.slice(i, i + CHUNK)).order("corp_code");
    if (error) throw new Error(`dart_corp_codes 조회 실패: ${error.message}`);
    for (const r of data as { corp_code: string; stock_code: string }[]) corpOf.set(r.stock_code, [...(corpOf.get(r.stock_code) ?? []), r.corp_code]);
  }
  const multi = [...corpOf].filter(([, v]) => v.length > 1);
  console.log(`K200P(${FROM}~) ${codes.length}종목(지금 없는 종목 ${gone.length}) | 고유번호 없음 ${codes.filter((c) => !corpOf.has(c)).join(",") || "0"} | 고유번호 둘 이상 ${multi.map(([c]) => c).join(",") || "0"}`);
  const prev = await downloadBuf(OUT), out: Record<string, Corp> = prev ? (JSON.parse(Buffer.from(prev).toString("utf-8")) as { corps: Record<string, Corp> }).corps : {};
  const ok = (c: string): boolean => /^\d{10}$/.test(out[c]?.biz ?? "");
  const pick = Array.from({ length: 20 }, (_, i) => gone[Math.floor(((i + 0.5) * gone.length) / 20)]);
  const st = new Map<string, number>(); let calls = 0;
  try {
    for (const c of codes) {
      if (out[c]) continue;
      for (const corp of corpOf.get(c) ?? []) {
        for (let a = 1; a <= 3; a++) {
          await sleep(a === 1 ? GAP_MS : 5000 * a); calls++;
          try {
            const r = await fetch(`${DART}/company.json?crtfc_key=${process.env.DART_API_KEY_3}&corp_code=${corp}`, { signal: AbortSignal.timeout(30_000) });
            const j = (await r.json()) as Record<string, string>;
            st.set(j.status, (st.get(j.status) ?? 0) + 1);
            if (j.status === "020") throw new Error("한도");
            const biz = (j.bizr_no ?? "").replace(/\D/g, "");
            if (!out[c] || (!out[c].biz && biz)) out[c] = { corp, names: [...new Set([j.corp_name, j.stock_name, nameOf.get(c)].filter(Boolean) as string[])], biz, jurir: (j.jurir_no ?? "").replace(/\D/g, ""), last: h.byCode.get(c)?.last ?? "" };
            break;
          } catch (e) { if ((e as Error).message === "한도") throw new Error("DART 호출 한도(020)"); if (a === 3) throw new Error(`DART 요청 3회 실패: ${(e as Error).name}`); }
        }
      }
    }
  } finally {
    if (Object.keys(out).length) await uploadBuf(OUT, Buffer.from(JSON.stringify({ sample: pick, corps: out })));
    console.log(`DART ${calls}건 상태 ${JSON.stringify([...st])} | 저장 ${Object.keys(out).length}종목 ${OUT}`);
  }
  const dup = new Map<string, string[]>(); for (const c of codes) if (ok(c)) dup.set(out[c].biz, [...(dup.get(out[c].biz) ?? []), c]);
  console.log(`사업자번호 있음 전체 ${codes.filter(ok).length}/${codes.length} · 지금 없는 종목 ${gone.filter(ok).length}/${gone.length} · 번호 하나에 종목 둘 이상 ${JSON.stringify([...dup].filter(([, v]) => v.length > 1).map(([, v]) => v))}`);
  console.log(`G6(a) 상장폐지 표본 20: 번호 있음 ${pick.filter(ok).length}/20 | ${pick.map((c) => `${c} ${out[c]?.names[0] ?? "-"}(${out[c]?.last ?? "-"})${ok(c) ? "" : " 없음"}`).join(", ")}`);
}
main().catch((e) => { console.error((e as Error).message); process.exit(1); });
