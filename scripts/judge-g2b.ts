/**
 * [임시 연구 — 병합 금지] 나라장터 계약정보 표본 판정(시험 아님): G3·G4·G6(b)(c)·G7·G8. 기준 docs/research/g2b-probe.md §1·§1-2(계약 행을 받기 전 고정).
 * 저장된 표본(research/g2b/sample)만 읽는다. DART 사업자번호 파일이 없으면 이름만으로 센 잠정치를 낸다. 외부 호출 0, DB 쓰기 0.
 */
import { createHash } from "node:crypto";
import { decodeTable, downloadBuf, encodeTable, MiB, uploadBuf, type ColDef, type Row } from "@/lib/nBookStore";
import { normStakeName } from "@/lib/stakeNames";
import { loadHarness, loadK200P } from "./researchHarness";

const DIR = "research/g2b", M = 8, FULL = 52, FROM = "2013-01-01", NEED = 60, YEARS = 12.83;
const LAG_LATE = 6; // 진행 파일 lagN의 마지막 칸 = 365일 초과
const h40 = (s: string): string => createHash("sha1").update(s).digest("hex").slice(0, 10);
const pct = (a: number, b: number): string => (b ? `${((100 * a) / b).toFixed(1)}%` : "-");
const eok = (v: number): string => (v / 1e8).toFixed(0);
interface Stat { total: number; got: number; uniq: number; dom: number; domBiz: number; noRg: number; lagN: number[]; lagAmt: number[]; chg: number; chgAmt: number; rev: number; revAmt: number; amt: number }
interface CorpFile { sample: string[]; corps: Record<string, { corp: string; names: string[]; biz: string; last: string }> }
const readJson = async <T>(p: string): Promise<T | null> => { const b = await downloadBuf(p); return b ? (JSON.parse(Buffer.from(b).toString("utf-8")) as T) : null; };
const choose = (n: number, k: number): number => { if (k < 0 || k > n) return 0; let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return r; };

async function main(): Promise<void> {
  const months = (process.env.IDS ?? "").split(",").map((s) => s.trim()).filter((s) => /^\d{4}-\d{2}$/.test(s));
  const trim = /\btrim\b/.test(process.env.IDS ?? ""); // §1-2: 번호로 연결한 뒤에는 K200P 종목 행만 남긴다
  const h = await loadHarness(), { kAt, nameOf } = await loadK200P(h);
  const corp = await readJson<CorpFile>(`${DIR}/corp.json`), prog = (await readJson<Record<string, Stat>>(`${DIR}/sample/progress.json`)) ?? {};
  const univ = new Set<string>(); for (const d of h.monthEnds) if (d >= FROM) for (const s of kAt(d)) univ.add(s.code);
  const byName = new Map<string, string>(), clash = new Set<string>(), byBiz = new Map<string, string[]>();
  for (const c of univ) {
    for (const n of new Set([nameOf.get(c) ?? "", ...(corp?.corps[c]?.names ?? [])])) { const k = normStakeName(n); if (!k) continue; const x = h40(k); if (byName.has(x) && byName.get(x) !== c) clash.add(x); byName.set(x, c); }
    const b = corp?.corps[c]?.biz ?? ""; if (/^\d{10}$/.test(b)) byBiz.set(b, [...(byBiz.get(b) ?? []), c]);
  }
  for (const x of clash) byName.delete(x);
  console.log(`K200P 이력 ${univ.size}종목 · 이름 해시 ${byName.size}(같은 이름 겹침 제외 ${clash.size}) · 사업자번호 ${byBiz.size}${corp ? "" : " → DART 번호가 아직 없어 이름만으로 센 잠정치"}`);
  const label = (c: string): string => nameOf.get(c) ?? c;
  const HEAD = new Set(["81", "86", "87", "88"]), BRANCH = "85"; // 사업자번호 가운데 두 자리: 영리법인 본점 / 지점(§1-4 가)
  let nameAmt = 0, nameHit = 0, headAmt = 0, branchAmt = 0; const other = new Map<string, number>(), vanish = { all: 0, has: 0 }, stay = { all: 0, has: 0 }; const kept: Row[] = [], keptPerWeek: number[] = [];
  let cols: ColDef[] = [];
  for (const m of months) {
    const buf = await downloadBuf(`${DIR}/sample/${m}.parquet`); if (!buf) { console.log(`${m}: 표본 없음`); continue; }
    const rows = await decodeTable(buf), me = [...h.monthEnds].filter((d) => d.slice(0, 7) <= m).pop() as string, members = kAt(me).map((s) => s.code), mem = new Set(members);
    if (rows[0]) cols = Object.keys(rows[0]).map((k) => ({ name: k, type: typeof rows[0][k] === "number" ? "DOUBLE" : "STRING" }));
    const st = Object.entries(prog).filter(([k]) => k.startsWith(`${m}|`)).map(([, v]) => v), sum = (f: (s: Stat) => number): number => st.reduce((a, s) => a + f(s), 0);
    const weeks = new Set(Object.keys(prog).filter((k) => k.startsWith(`${m}|`)).map((k) => k.split("|")[1])).size;
    console.log(`\n== ${m} (월말 ${me}, K200P ${members.length}종목, 표본 ${weeks}주) 전체 ${sum((s) => s.total)}건(주 평균 ${Math.round(sum((s) => s.total) / Math.max(1, weeks))}), 받음 ${sum((s) => s.got)}, 고유 통합계약번호 ${sum((s) => s.uniq)}, 저장(법인) ${rows.length}행`);
    console.log(`G3 국내업체 10자리 번호 ${pct(sum((s) => s.domBiz), sum((s) => s.dom))} | G4 등록일시 없음 ${pct(sum((s) => s.noRg), sum((s) => s.got))} · 1년 넘게 늦은 등록 ${pct(sum((s) => s.lagN[LAG_LATE] ?? 0), sum((s) => s.got))}(금액 ${pct(sum((s) => s.lagAmt[LAG_LATE] ?? 0), sum((s) => s.amt))}) · 등록 지연 구간별 건수(≤0·7·30·60·180·365일·초과) ${[0, 1, 2, 3, 4, 5, 6].map((i) => pct(sum((s) => s.lagN[i] ?? 0), sum((s) => s.got))).join(" ")}`);
    console.log(`G5 참고: 수정차수 행 ${pct(sum((s) => s.rev), sum((s) => s.got))}(금액 ${pct(sum((s) => s.revAmt), sum((s) => s.amt))}) · 같은 행이 등록 30일 뒤 바뀜 ${pct(sum((s) => s.chg), sum((s) => s.got))}(금액 ${pct(sum((s) => s.chgAmt), sum((s) => s.amt))})`);
    const kind = (sx: string): string => (!/^\d\d$/.test(sx) ? "번호 없음" : sx === "00" ? "00차" : Number(sx) <= 4 ? "01~04차" : "05차 이상"), sxN = new Map<string, [number, number]>();
    for (const r of rows) { const g = kind(String(r.sx ?? "")), v = sxN.get(g) ?? [0, 0]; v[0]++; v[1] += (Number(r.amt) * Number(r.sh)) / 100; sxN.set(g, v); }
    const allAmt = [...sxN.values()].reduce((s, v) => s + v[1], 0);
    console.log(`확정계약번호 차수 구성(법인 행): ${[...sxN].sort((a, b) => b[1][0] - a[1][0]).map(([g, v]) => `${g} ${pct(v[0], rows.length)}(금액 ${pct(v[1], allAmt)})`).join(" · ")}`);
    const seen: Record<"이름" | "번호", Map<string, Set<number>>> = { 이름: new Map(), 번호: new Map() }, amtOf = new Map<string, number>(), cntOf = new Map<string, number>();
    let k = 0;
    for (const r of rows) {
      const w = Number(r.w), a = (Number(r.amt) * Number(r.sh)) / 100, cn = byName.get(String(r.nh)), cb = byBiz.get(String(r.biz)) ?? [];
      if (cn) { nameAmt += a; if (cb.includes(cn)) nameHit += a; else if (corp) { const t = String(r.biz).slice(3, 5); if (HEAD.has(t)) headAmt += a; else if (t === BRANCH) branchAmt += a; const key = `${label(cn)} ${String(r.biz).slice(3, 5)}`; other.set(key, (other.get(key) ?? 0) + a); } }
      if (cn && mem.has(cn)) { if (!seen.이름.has(cn)) seen.이름.set(cn, new Set()); seen.이름.get(cn)!.add(w); }
      for (const c of cb) if (mem.has(c)) { if (!seen.번호.has(c)) seen.번호.set(c, new Set()); seen.번호.get(c)!.add(w); }
      const c = cb.find((x) => mem.has(x)) ?? (corp ? undefined : cn);
      if (c && mem.has(c)) { amtOf.set(c, (amtOf.get(c) ?? 0) + a); cntOf.set(c, (cntOf.get(c) ?? 0) + 1); }
      if (cb.length || (!corp && cn)) { kept.push(r); k++; }
    }
    if (weeks) keptPerWeek.push(k / weeks);
    if (byBiz.size) {
      const mine = rows.filter((r) => byBiz.has(String(r.biz))), tot = mine.reduce((v, r) => v + Number(r.amt), 0), part = (f: (r: Row) => boolean): string => { const v = mine.filter(f); return `${pct(v.length, mine.length)}(금액 ${pct(v.reduce((z, r) => z + Number(r.amt), 0), tot)})`; };
      console.log(`K200P 이력 종목 계약 ${mine.length}행: 등록일 뒤에 같은 행이 바뀜 ${part((r) => Number(r.ch) > 0)} · 30일 넘어 바뀜 ${part((r) => Number(r.ch) > 30)} · 00차 ${part((r) => r.sx === "00")} · 00차이면서 등록일 뒤에 안 바뀜 ${part((r) => r.sx === "00" && !(Number(r.ch) > 0))}`);
    }
    if (trim && byBiz.size) { const keep = rows.filter((r) => byBiz.has(String(r.biz))), out = encodeTable(cols, keep); await uploadBuf(`${DIR}/sample/${m}.parquet`, out); console.log(`표본 정리 ${m}: ${rows.length}행 ${(buf.byteLength / MiB).toFixed(2)} MiB → K200P ${keep.length}행 ${(out.byteLength / MiB).toFixed(3)} MiB`); }
    for (const mode of corp ? (["번호", "이름"] as const) : (["이름"] as const)) {
      const f = [...seen[mode].values()].map((s) => s.size), s = f.length, q1 = f.filter((v) => v === 1).length, q2 = f.filter((v) => v === 2).length;
      const q0 = ((M - 1) / M) * (q2 ? (q1 * q1) / (2 * q2) : (q1 * (q1 - 1)) / 2), s52 = s + (q0 ? q0 * (1 - (1 - q1 / (M * q0 + q1)) ** (FULL - M)) : 0);
      const curve = Array.from({ length: M }, (_, i) => (s - f.reduce((a, v) => a + choose(M - v, i + 1) / choose(M, i + 1), 0)).toFixed(0)).join(" ");
      const final = mode === "번호" && weeks === M;
      console.log(`G7 ${mode} 기준: 표본 ${weeks}주에서 계약 있는 종목 ${s}/${members.length} · 1~8주 누적 ${curve} · 한 주만 ${q1}, 두 주만 ${q2} · 52주 추정 ${s52.toFixed(0)} → ${final ? (s >= NEED ? "통과(표본만으로)" : s52 >= NEED ? "통과(추정)" : "미달") : `잠정(${s >= NEED ? "표본만으로 60 이상" : s52 >= NEED ? "추정 60 이상" : "추정 60 미만"})`}`);
    }
    if (corp) {
      const drop = [...seen.이름.keys()].filter((c) => !seen.번호.has(c)), add = [...seen.번호.keys()].filter((c) => !seen.이름.has(c));
      console.log(`이름 거르기: 이름만 같고 번호가 달라 뺀 종목 ${drop.length}(${drop.map(label).join(", ") || "없음"}) · 회사명이 달라도 번호로 잡힌 종목 ${add.length}(${add.map(label).join(", ") || "없음"}) · DART 번호가 없는 K200P 종목 ${members.filter((c) => !/^\d{10}$/.test(corp.corps[c]?.biz ?? "")).length}`);
    }
    const has = corp ? seen.번호 : seen.이름;
    if (me < h.monthEnds[h.monthEnds.length - 1]) for (const c of members) { const g = (h.byCode.get(c)?.last ?? "") < h.dataEnd ? vanish : stay; g.all++; if (has.has(c)) g.has++; }
    console.log(`금액 상위: ${[...amtOf].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([c, v]) => `${label(c)} ${eok(v)}억(${cntOf.get(c)}건)`).join(", ")}`);
  }
  if (corp) console.log(`\nG6(b) 이름이 같은 계약 금액 ${eok(nameAmt)}억 중 그 종목 번호로 잡힘 ${pct(nameHit, nameAmt)} · 다른 본점 번호(이름만 같은 회사로 봄) ${eok(headAmt)}억을 빼면 ${pct(nameHit, nameAmt - headAmt)} · 지점 번호 ${eok(branchAmt)}억 | 다른 번호(번호 가운데 두 자리) 상위: ${[...other].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([n, v]) => `${n} ${eok(v)}억`).join(", ") || "없음"}`);
  console.log(`G6(c) 계약 있음 비율: 나중에 사라진 종목 ${vanish.has}/${vanish.all}(${pct(vanish.has, vanish.all)}) · 남은 종목 ${stay.has}/${stay.all}(${pct(stay.has, stay.all)})${corp ? "" : " — 이름 기준 잠정"}`);
  if (kept.length) { const b = encodeTable(cols, kept).byteLength / kept.length, perW = keptPerWeek.reduce((a, v) => a + v, 0) / keptPerWeek.length; console.log(`G8 상장사 행 주 평균 ${perW.toFixed(0)}행 × 52주 × ${YEARS}년 × ${b.toFixed(1)}바이트 = ${((perW * 52 * YEARS * b) / MiB).toFixed(2)} MiB(상한 20)`); }
}
main().catch((e) => { console.error((e as Error).message); process.exit(1); });
