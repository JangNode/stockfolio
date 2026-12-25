/**
 * [임시 연구 — 병합 금지] 나라장터 계약정보 API 표본 점검 1단계(시험 아님): 접속·한 쪽 최대 행수·연도별 건수·필드·변경/삭제 처리(docs/research/g2b-probe.md §1, 기준은 실행 전 고정).
 * 호출 200건 안팎(하루 상한 800). 이름·전화번호는 저장·출력하지 않는다. 키 값 출력 없음. DB 쓰기 0.
 */
import { g2b, hasG2bKey, loadCalls, parseCorps, saveCalls, usedToday, type G2bRes } from "@/lib/g2bApi";
import { uploadBuf } from "@/lib/nBookStore";

const S = "CntrctInfoService" as const;
const OPS = [["물품", "Thng"], ["공사", "Cnstwk"], ["용역", "Servc"], ["외자", "Frgcpt"]] as const;
const WEEKS: [string, string][] = [["0616", "0622"], ["1116", "1122"]];
const list = (op: string, a: string, b: string, rows: number, page = 1): Promise<G2bRes> => g2b(S, `getCntrctInfoList${op}`, { inqryDiv: 1, inqryBgnDt: `${a}0000`, inqryEndDt: `${b}2359`, pageNo: page, numOfRows: rows });
const days = (a: string, b: string): number => (Date.parse(a.slice(0, 10)) - Date.parse(b.slice(0, 10))) / 86400e3;
const pct = (a: number, b: number): string => (b ? `${((100 * a) / b).toFixed(1)}%` : "-");
const q = (v: number[], p: number): number => { const s = [...v].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : Number.NaN; };

async function main(): Promise<void> {
  console.log(`키 등록: ${hasG2bKey ? "있음" : "없음"}`);
  if (!hasG2bKey) return;
  await loadCalls();
  console.log(`오늘 이미 쓴 호출 ${usedToday(S)}`);
  // 1. 접속과 한 쪽 최대 행수
  const one = await list("Thng", "20250616", "20250622", 1);
  console.log(`접속 확인: 코드 ${one.code} ${one.msg} | 2025-06-16~22 물품 ${one.total}건 | ${one.ms}ms`);
  if (one.code !== "00") { console.log("정상 응답이 아니라 멈춤"); return; }
  console.log(`필드 ${Object.keys(one.items[0] ?? {}).join(",")}`);
  let page: G2bRes = one;
  for (const n of [999, 3000, 9999]) {
    const r = await list("Thng", "20250616", "20250622", n);
    console.log(`한 쪽 ${n}행 요청 → 코드 ${r.code} ${r.msg.slice(0, 60)} | 받은 행 ${r.items.length} | ${(r.bytes / 1048576).toFixed(2)}MB | ${r.ms}ms`);
    if (r.items.length > page.items.length) page = r;
    if (r.items.length < Math.min(n, one.total)) break;
  }
  // 2. 필드 점검(받은 쪽 하나)
  const it = page.items, st = { biz: 0, dom: 0, multi: 0, noRg: 0, late365: 0, chg: 0 }, lag: number[] = [], suffix = new Map<string, number>();
  for (const r of it) {
    const cs = parseCorps(r.corpList); if (cs.length > 1) st.multi++;
    st.dom++; if (cs.length && cs.every((c) => /^\d{10}$/.test(c.biz))) st.biz++;
    const rg = String(r.rgstDt ?? ""), cd = String(r.cntrctCnclsDate ?? "");
    if (!rg) st.noRg++; else if (cd) { const d = days(rg, cd); lag.push(d); if (d > 365) st.late365++; }
    if (String(r.chgDt ?? "") && rg && days(String(r.chgDt), rg) > 30) st.chg++;
    const sfx = String(r.dcsnCntrctNo ?? "").slice(-2); suffix.set(sfx, (suffix.get(sfx) ?? 0) + 1);
  }
  console.log(`\n필드 점검(${it.length}행): 모든 업체에 10자리 번호 ${pct(st.biz, st.dom)} · 업체 둘 이상 ${pct(st.multi, it.length)} · 등록일시 없음 ${st.noRg} · 등록일-계약일 일수 5/50/95/99% ${[0.05, 0.5, 0.95, 0.99].map((p) => q(lag, p)).join("/")} · 1년 넘게 늦은 등록 ${pct(st.late365, lag.length)} · 등록 30일 뒤 변경 ${pct(st.chg, it.length)}`);
  console.log(`확정계약번호 끝 두 자리(수정차수) ${[...suffix].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${k}:${v}`).join(" ")}`);
  // 3. 연도별 건수(같은 주 둘 × 업무구분 4)
  const table: Record<string, Record<string, number[]>> = {};
  console.log(`\n| 연도 | ${OPS.map(([n]) => `${n}(6월/11월)`).join(" | ")} | 주 평균 합 |\n|---|${OPS.map(() => "---").join("|")}|---|`);
  for (let y = 2010; y <= 2026; y++) {
    const row: Record<string, number[]> = {};
    for (const [n, op] of OPS) { row[n] = []; for (const [a, b] of WEEKS) row[n].push((await list(op, `${y}${a}`, `${y}${b}`, 1)).total); }
    table[y] = row;
    console.log(`| ${y} | ${OPS.map(([n]) => row[n].join("/")).join(" | ")} | ${Math.round(Object.values(row).flat().reduce((s, v) => s + v, 0) / 2)} |`);
    await saveCalls();
  }
  // 4. 변경·삭제 처리
  const cand = it.filter((r) => String(r.chgDt ?? "") && days(String(r.chgDt), String(r.rgstDt)) > 30).sort((a, b) => String(a.untyCntrctNo).localeCompare(String(b.untyCntrctNo)));
  console.log(`\n변경이력 확인(등록 30일 뒤 변경된 계약 ${cand.length}건에서 같은 간격 8건)`);
  for (let i = 0; i < Math.min(8, cand.length); i++) {
    const r = cand[Math.floor(((i + 0.5) * cand.length) / Math.min(8, cand.length))], no = String(r.untyCntrctNo);
    const h = await g2b(S, "getCntrctInfoListThngChgHstry", { inqryDiv: 2, untyCntrctNo: no, pageNo: 1, numOfRows: 50 });
    console.log(`  ${no}: 지금 금액 ${r.thtmCntrctAmt} 번호끝 ${String(r.dcsnCntrctNo).slice(-2)} 등록 ${String(r.rgstDt).slice(0, 10)} 변경 ${String(r.chgDt).slice(0, 10)} | 이력 ${h.code} ${h.total}건: ${h.items.map((x) => `${String(x.chgDt).slice(0, 10)} 금액 ${x.thtmCntrctAmt} 끝 ${String(x.dcsnCntrctNo).slice(-2)}`).join(" / ")}`);
  }
  const rev = it.filter((r) => /0[1-9]$/.test(String(r.dcsnCntrctNo ?? ""))).sort((a, b) => String(a.untyCntrctNo).localeCompare(String(b.untyCntrctNo)));
  console.log(`수정차수 01~09 계약 ${rev.length}건에서 같은 간격 4건: 앞 차수가 따로 남아 있는지`);
  for (let i = 0; i < Math.min(4, rev.length); i++) {
    const r = rev[Math.floor(((i + 0.5) * rev.length) / Math.min(4, rev.length))], base = String(r.dcsnCntrctNo).slice(0, -2);
    const out: string[] = [];
    for (const s of ["00", String(r.dcsnCntrctNo).slice(-2)]) { const x = await g2b(S, "getCntrctInfoListThngPPSSrch", { inqryDiv: 2, dcsnCntrctNo: base + s, pageNo: 1, numOfRows: 10 }); out.push(`끝 ${s}: ${x.total}건 ${x.items.map((v) => `금액 ${v.thtmCntrctAmt} 등록 ${String(v.rgstDt).slice(0, 10)} 통합번호 ${v.untyCntrctNo}`).join(" / ")}`); }
    console.log(`  ${out.join(" | ")}`);
  }
  for (const y of [2015, 2020, 2025]) {
    const out: string[] = [];
    for (const [n, op] of OPS.slice(0, 3)) { const d = await g2b(S, `getCntrctInfoList${op}DltHstry`, { inqryDiv: 1, inqryBgnDt: `${y}06160000`, inqryEndDt: `${y}06222359`, pageNo: 1, numOfRows: 1 }); out.push(`${n} ${d.total}(등록 대비 ${pct(d.total, table[y][n][0])})`); }
    console.log(`삭제 ${y}-06-16~22: ${out.join(" · ")}`);
  }
  // 5. 개방표준서비스에 이 키가 쓰이는지(1건)
  try { const p = await g2b("PubDataOpnStdService", "getDataSetOpnStdCntrctInfo", { cntrctCnclsBgnDate: "20250618", cntrctCnclsEndDate: "20250618", pageNo: 1, numOfRows: 1 }); console.log(`\n개방표준서비스: 코드 ${p.code} ${p.msg.slice(0, 80)} | 2025-06-18 계약 ${p.total}건`); } catch (e) { console.log(`\n개방표준서비스: ${(e as Error).message.slice(0, 160)}`); }
  await uploadBuf("research/g2b/counts.json", Buffer.from(JSON.stringify(table)));
}
main().catch((e) => { console.error((e as Error).message); process.exitCode = 1; }).finally(async () => { try { await saveCalls(); console.log(`오늘 쓴 호출 계약정보 ${usedToday(S)} · 개방표준 ${usedToday("PubDataOpnStdService")}`); } catch (e) { console.error((e as Error).message); } });
