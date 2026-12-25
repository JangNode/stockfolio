/**
 * [임시 연구 — 병합 금지] 나라장터 계약정보(시험 아님): 접속 실패 원인 구분과 계약 금액 규칙 ①의 표본 100건 확인. 방법 docs/research/g2b-probe.md §1-4 나(이력을 보기 전 고정).
 * IDS=ping: 목록 1건 + 변경이력 1건을 함께 보내고 이력 형식만 본다. IDS=100: 표본 100건까지(진행분은 Storage에 남겨 이어서 한다).
 * 하루 상한 800건, 간격 2초. 업체·사람 이름과 전화, 키 값은 출력·저장하지 않는다. DB 쓰기 0.
 */
import { lookup } from "node:dns/promises";
import { connect } from "node:net";
import { g2b, hasG2bKey, loadCalls, saveCalls, usedToday, type G2bRes } from "@/lib/g2bApi";
import { downloadBuf, uploadBuf } from "@/lib/nBookStore";

const S = "CntrctInfoService" as const, HOST = "apis.data.go.kr", OUT = "research/g2b/chg100.json", LATE_DAYS = 30, MAX_REV = 4;
const OPS = [["물품", "Thng"], ["공사", "Cnstwk"], ["용역", "Servc"]] as const, WEEKS = [["20140605", "20140611"], ["20200505", "20200511"]] as const;
const QUOTA = [9, 9, 8, 8, 8, 8]; // 여섯 칸 합 50건씩(㉠ 수정차수 01~04, ㉡ 00차인데 나중에 바뀐 행)
type Item = Record<string, unknown>;
interface Pick { cell: number; op: string; kind: "㉠" | "㉡"; unty: string; no: string; amt: number }
interface Done { ok: boolean; rowsOnly: boolean; why: string[]; line: string; amt: number }
interface Prog { picks: Pick[]; prefix: boolean; done: Record<string, Done> }

const num = (v: unknown): number => Number(String(v ?? "").replace(/[^0-9.-]/g, "")) || 0;
const day = (v: unknown): string => String(v ?? "").slice(0, 10);
const gap = (r: Item): number => (r.chgDt && r.rgstDt ? (Date.parse(day(r.chgDt)) - Date.parse(day(r.rgstDt))) / 86400e3 : 0);
const sfx = (r: Item): string => String(r.dcsnCntrctNo ?? "").slice(-2);
const mil = (v: number): string => (v / 1e6).toFixed(1);
const pct = (a: number, b: number): string => (b ? `${((100 * a) / b).toFixed(1)}%` : "-");
const hist = (op: string, no: string): Promise<G2bRes> => g2b(S, `getCntrctInfoList${op}ChgHstry`, { inqryDiv: 2, untyCntrctNo: no, pageNo: 1, numOfRows: 100 });
const byNo = (op: string, no: string): Promise<G2bRes> => g2b(S, `getCntrctInfoList${op}PPSSrch`, { inqryDiv: 2, dcsnCntrctNo: no, pageNo: 1, numOfRows: 100 });
const snap = (x: Item): string => `[등록 ${day(x.rgstDt)} 변경 ${String(x.chgDt ?? "").slice(0, 16) || "-"} 차수 ${sfx(x)} 금액 ${mil(num(x.thtmCntrctAmt))}백만]`;

/** 접속이 안 되면 이름 풀이와 TCP 연결만 따로 본다(HTTP 요청 없음). */
async function network(): Promise<void> {
  const ip = await lookup(HOST).then((r) => r.address, (e: { code?: string }) => `실패 ${e.code}`);
  const tcp = await new Promise<string>((ok) => {
    const t0 = Date.now(), s = connect({ host: HOST, port: 443, timeout: 15_000 });
    s.once("connect", () => { ok(`연결됨 ${Date.now() - t0}ms`); s.destroy(); });
    s.once("timeout", () => { ok("15초 안에 연결 안 됨"); s.destroy(); });
    s.once("error", (e: { code?: string }) => ok(`오류 ${e.code}`));
  });
  console.log(`네트워크: 이름 풀이 ${ip} · TCP 443 ${tcp}`);
}

/** 잘 되던 목록 요청 1건과 변경이력 요청 1건을 함께 보낸다. 하나가 실패해도 다른 하나는 보낸다. */
async function ping(): Promise<{ ok: boolean; hist: Item[] }> {
  const run = (name: string, p: Promise<G2bRes>): Promise<G2bRes | null> => p.then((r) => { console.log(`${name}: 응답 코드 ${r.code} ${r.msg} · 전체 ${r.total}건 · 받음 ${r.items.length}행 · ${r.ms}ms`); return r; }, (e: Error) => { console.log(`${name}: 실패 — ${e.message}`); return null; });
  const a = await run("계약 목록 getCntrctInfoListThng(2020-11-03~09, 오늘 17:16에 된 요청)", g2b(S, "getCntrctInfoListThng", { inqryDiv: 1, inqryBgnDt: "202011030000", inqryEndDt: "202011092359", pageNo: 1, numOfRows: 999 }));
  const b = await run("변경이력 getCntrctInfoListThngChgHstry(통합계약번호 1건)", hist("Thng", "2019060232248"));
  const good = a?.code === "00" && b !== null && ["00", "03"].includes(b.code);
  console.log(`→ ${good ? "둘 다 됨" : a && !b ? "변경이력만 안 됨" : !a && b ? "목록만 안 됨" : !a && !b ? "둘 다 안 됨(전체 접속 문제)" : "응답 코드 확인 필요"}`);
  if (!a || !b) await network();
  return { ok: good, hist: b?.items ?? [] };
}

const spread = <T>(v: T[], n: number): T[] => (v.length <= n ? v : Array.from({ length: n }, (_, i) => v[Math.floor(((i + 0.5) * v.length) / n)]));
const choose = (v: Pick[], n: number): Pick[] => { const s = [...v].sort((a, b) => b.amt - a.amt), top = Math.ceil(n / 2); return [...s.slice(0, top), ...spread(s.slice(top), n - Math.min(top, s.length))]; };

async function makePicks(): Promise<Pick[]> {
  const cand: Pick[] = []; let cell = 0;
  for (const [a, b] of WEEKS) for (const [name, op] of OPS) {
    const r = await g2b(S, `getCntrctInfoList${op}`, { inqryDiv: 1, inqryBgnDt: `${a}0000`, inqryEndDt: `${b}2359`, pageNo: 1, numOfRows: 999 });
    const n = { blank: 0, a: 0, b: 0 };
    for (const x of r.items) {
      const s = sfx(x), base = { cell, op, unty: String(x.untyCntrctNo), no: String(x.dcsnCntrctNo ?? ""), amt: num(x.thtmCntrctAmt) };
      if (!/^\d\d$/.test(s)) { n.blank++; continue; }
      if (Number(s) >= 1 && Number(s) <= MAX_REV) { cand.push({ ...base, kind: "㉠" }); n.a++; } else if (s === "00" && gap(x) > LATE_DAYS) { cand.push({ ...base, kind: "㉡" }); n.b++; }
    }
    console.log(`칸 ${cell} ${a}~${b} ${name}: 전체 ${r.total}건 중 ${r.items.length}행 · 확정계약번호 없음 ${n.blank} · ㉠ 후보 ${n.a} · ㉡ 후보 ${n.b}`); cell++;
  }
  const out: Pick[] = [];
  for (const kind of ["㉠", "㉡"] as const) {
    const got = QUOTA.flatMap((q, c) => choose(cand.filter((p) => p.cell === c && p.kind === kind), q)), used = new Set(got.map((p) => p.unty));
    const more = spread(cand.filter((p) => p.kind === kind && !used.has(p.unty)), 50 - got.length); // 모자란 칸은 다른 칸에서 채운다
    out.push(...got, ...more);
  }
  return out;
}

/** 확정계약번호(끝 두 자리 제외)의 차수별 행. 같은 차수가 여러 번 등록됐으면 먼저 등록된 행을 쓴다. */
async function chain(p: Pick, prefix: boolean): Promise<Map<number, Item>> {
  const base = p.no.slice(0, -2), rows: Item[] = [];
  if (prefix) rows.push(...(await byNo(p.op, base)).items.filter((x) => String(x.dcsnCntrctNo).slice(0, -2) === base));
  else for (let k = 0; ; k++) { const r = (await byNo(p.op, base + String(k).padStart(2, "0"))).items; rows.push(...r); if (!r.length && k > Number(p.no.slice(-2))) break; }
  const m = new Map<number, Item>();
  for (const x of rows) { const k = Number(sfx(x)), y = m.get(k); if (!y || String(x.rgstDt) < String(y.rgstDt)) m.set(k, x); }
  return m;
}

async function check(p: Pick, prefix: boolean): Promise<Done> {
  const m = await chain(p, prefix), ks = [...m.keys()].sort((a, b) => a - b), last = ks[ks.length - 1] ?? -1, why: string[] = [], tl: string[] = [];
  let rowsOnly = true, timeline = NaN, prevRg = "";
  if (!ks.length || ks[0] !== 0 || ks.length !== last + 1) why.push("차수 빠짐");
  for (const k of ks) {
    const x = m.get(k) as Item, now = num(x.thtmCntrctAmt), rg = String(x.rgstDt);
    if (rg < prevRg) why.push("등록일 순서"); prevRg = rg;
    let first = now, end = now, note = "";
    if (day(x.chgDt) > day(x.rgstDt)) {
      const h = (await hist(p.op, String(x.untyCntrctNo))).items.sort((a, b) => String(a.chgDt ?? "").localeCompare(String(b.chgDt ?? "")));
      const orig = h.find((y) => !y.chgDt || day(y.chgDt) <= day(y.rgstDt)), amts = h.map((y) => num(y.thtmCntrctAmt));
      note = `(이력 ${h.length}: ${h.slice(0, 3).map((y) => `${day(y.chgDt) || "-"} ${mil(num(y.thtmCntrctAmt))}`).join(", ")}${h.length > 3 ? " …" : ""})`;
      if (!orig) { why.push(h.length ? "바뀌기 전 금액 없음" : "이력 없음"); rowsOnly = false; } else { first = num(orig.thtmCntrctAmt); end = amts[amts.length - 1]; if (amts.some((v) => v !== now)) rowsOnly = false; }
    }
    tl.push(`${String(k).padStart(2, "0")}차 ${day(x.rgstDt)} ${mil(first)}→${mil(now)}${note}`); timeline = end;
  }
  const cur = last >= 0 ? num((m.get(last) as Item).thtmCntrctAmt) : NaN;
  if (timeline !== cur) why.push("금액 불일치");
  if (why.includes("차수 빠짐") || why.includes("등록일 순서")) rowsOnly = false;
  return { ok: !why.length, rowsOnly: rowsOnly && !why.length, why: [...new Set(why)], line: tl.join(" | "), amt: p.amt };
}

async function main(): Promise<void> {
  if (!hasG2bKey) throw new Error("DATA_GO_KR_KEY 없음");
  await loadCalls();
  const mode = (process.env.IDS ?? "ping").trim();
  console.log(`오늘 이미 쓴 호출 ${usedToday(S)} · 모드 ${mode}`);
  const p = await ping();
  if (p.hist.length) console.log(`이력 형식(2019년 물품 1건): ${p.hist.length}건 ${p.hist.map(snap).join(" ")}`);
  if (!p.ok) { process.exitCode = 1; return; }
  const buf = await downloadBuf(OUT), prog: Prog = buf ? (JSON.parse(Buffer.from(buf).toString("utf-8")) as Prog) : { picks: [], prefix: false, done: {} };
  if (!prog.picks.length) {
    const no = String(p.hist[0]?.dcsnCntrctNo ?? ""), r = no ? await byNo("Thng", no.slice(0, -2)) : null;
    prog.prefix = (r?.items.length ?? 0) > 0;
    console.log(`확정계약번호에서 차수를 뺀 번호로 찾기: ${r ? `${r.total}건 ${r.items.map(snap).join(" ")}` : "확인 못 함"} → ${prog.prefix ? "한 번에 모든 차수를 찾을 수 있음" : "차수마다 따로 찾아야 함"}`);
  }
  if (mode !== "100") return;
  if (!prog.picks.length) prog.picks = await makePicks();
  const save = async (): Promise<void> => { await uploadBuf(OUT, Buffer.from(JSON.stringify(prog))); await saveCalls(); };
  try {
    for (const x of prog.picks) { if (prog.done[x.unty]) continue; prog.done[x.unty] = await check(x, prog.prefix); if (Object.keys(prog.done).length % 10 === 0) await save(); }
  } finally {
    await save();
    const done = prog.picks.filter((x) => prog.done[x.unty]), why = new Map<string, number>();
    for (const x of done) { const d = prog.done[x.unty]; for (const w of d.why) why.set(w, (why.get(w) ?? 0) + 1); console.log(`${x.kind} 칸${x.cell} ${d.ok ? "맞음" : `안 맞음(${d.why.join("·")})`}${d.ok && !d.rowsOnly ? "(이력 필요)" : ""} ${d.line}`); }
    for (const kind of ["㉠", "㉡", "전체"] as const) { const v = done.filter((x) => kind === "전체" || x.kind === kind), ok = v.filter((x) => prog.done[x.unty].ok), ro = v.filter((x) => prog.done[x.unty].rowsOnly), sum = (a: Pick[]): number => a.reduce((s, x) => s + x.amt, 0); console.log(`${kind}: 확인 ${v.length}건 · 맞음 ${ok.length}(${pct(ok.length, v.length)}, 금액 ${pct(sum(ok), sum(v))}) · 그중 차수별 행만으로 맞음 ${ro.length}`); }
    console.log(`안 맞은 이유 ${JSON.stringify([...why])} · 남은 건수 ${prog.picks.length - done.length} · 기준 95건 이상`);
  }
}
main().catch((e) => { console.error((e as Error).message); process.exitCode = 1; }).finally(async () => { try { await saveCalls(); console.log(`오늘 쓴 호출 ${usedToday(S)}`); } catch (e) { console.error((e as Error).message); } });
