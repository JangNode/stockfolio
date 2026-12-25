/**
 * [임시 연구 — 병합 금지] 나라장터 계약정보(시험 아님): 접속 실패 원인 구분과 계약 금액 규칙 ①의 표본 100건 확인. 방법 docs/research/g2b-probe.md §1-4 나(이력을 보기 전 고정).
 * IDS=ping: 목록 1건 + 변경이력 1건을 함께 보내고 이력 형식만 본다. IDS=100: 표본 100건(진행분은 Storage에 남겨 이어서 한다). 불합격이 확정된 계약은 추가 조회를 멈춘다.
 * ①이 95건에 못 미치는 것이 확정되면 ②의 조건(§1-4 다: 삭제된 계약 30건이 목록에 남아 있는지)을 같은 실행에서 본다.
 * 하루 상한 800건, 간격 2초. 업체·사람 이름과 전화, 키 값은 출력·저장하지 않는다. DB 쓰기 0.
 */
import { lookup } from "node:dns/promises";
import { connect } from "node:net";
import { g2b, hasG2bKey, loadCalls, saveCalls, usedToday, type G2bRes } from "@/lib/g2bApi";
import { downloadBuf, uploadBuf } from "@/lib/nBookStore";

const S = "CntrctInfoService" as const, HOST = "apis.data.go.kr", OUT = "research/g2b/chg100.json", LATE_DAYS = 30, MAX_REV = 4, NEED = 95;
const OPS = [["물품", "Thng"], ["공사", "Cnstwk"], ["용역", "Servc"]] as const, WEEKS = [["20140605", "20140611"], ["20200505", "20200511"]] as const;
const QUOTA = [9, 9, 8, 8, 8, 8]; // 여섯 칸 합 50건씩(㉠ 수정차수 01~04, ㉡ 00차인데 나중에 바뀐 행)
type Item = Record<string, unknown>;
interface Pick { cell: number; op: string; kind: "㉠" | "㉡"; unty: string; no: string; amt: number; rg: string; ch: string }
/** snaps = 변경이력 건수, moved = 이력에 지금과 다른 금액이 있음, first = 00차 행이 목록에 있음 */
interface Done { ok: boolean; why: string[]; line: string; snaps: number; moved: boolean; first: boolean }
interface Del { cell: number; op: string; unty: string; no: string; dlt: string; rg: string; found: number }
interface Prog { picks: Pick[]; done: Record<string, Done>; del: Del[] }

const num = (v: unknown): number => Number(String(v ?? "").replace(/[^0-9.-]/g, "")) || 0;
const day = (v: unknown): string => String(v ?? "").slice(0, 10);
const gap = (r: Item): number => (r.chgDt && r.rgstDt ? (Date.parse(day(r.chgDt)) - Date.parse(day(r.rgstDt))) / 86400e3 : 0);
const sfx = (r: Item): string => String(r.dcsnCntrctNo ?? "").slice(-2);
const mil = (v: number): string => (v / 1e6).toFixed(1);
const pct = (a: number, b: number): string => (b ? `${((100 * a) / b).toFixed(1)}%` : "-");
const hist = (op: string, no: string): Promise<G2bRes> => g2b(S, `getCntrctInfoList${op}ChgHstry`, { inqryDiv: 2, untyCntrctNo: no, pageNo: 1, numOfRows: 100 });
const byUnty = (op: string, no: string): Promise<G2bRes> => g2b(S, `getCntrctInfoList${op}`, { inqryDiv: 2, untyCntrctNo: no, pageNo: 1, numOfRows: 100 });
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
      const s = sfx(x), base = { cell, op, unty: String(x.untyCntrctNo), no: String(x.dcsnCntrctNo ?? ""), amt: num(x.thtmCntrctAmt), rg: String(x.rgstDt), ch: String(x.chgDt ?? "") };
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

/** 확정계약번호가 정확히 같은 행. 여러 번 등록됐으면 먼저 등록된 행을 쓴다. */
async function rowOf(op: string, no: string): Promise<Item | null> {
  const r = (await byNo(op, no)).items.filter((x) => String(x.dcsnCntrctNo) === no).sort((a, b) => String(a.rgstDt).localeCompare(String(b.rgstDt)));
  return r[0] ?? null;
}

/** §1-4 나의 "맞음" 조건 ⓐⓑⓒ. 불합격이 확정되면 더 조회하지 않는다. 00차 행이 있는지는 ② 때문에 항상 본다. */
async function check(p: Pick): Promise<Done> {
  const K = Number(p.no.slice(-2)), base = p.no.slice(0, -2), why: string[] = [], tl: string[] = [];
  let snaps = 0, moved = false, timeline = NaN, cur = NaN, prevRg = "";
  const own: Item = { untyCntrctNo: p.unty, dcsnCntrctNo: p.no, thtmCntrctAmt: p.amt, rgstDt: p.rg, chgDt: p.ch };
  const step = async (x: Item, k: number): Promise<void> => {
    const now = num(x.thtmCntrctAmt); let first = now, end = now, note = "";
    if (String(x.rgstDt) < prevRg) why.push("등록일 순서"); prevRg = String(x.rgstDt);
    if (day(x.chgDt) > day(x.rgstDt)) {
      const h = (await hist(p.op, String(x.untyCntrctNo))).items.sort((a, b) => String(a.chgDt ?? "").localeCompare(String(b.chgDt ?? "")));
      const orig = h.find((y) => !y.chgDt || day(y.chgDt) <= day(y.rgstDt)), amts = h.map((y) => num(y.thtmCntrctAmt));
      snaps = Math.max(snaps, h.length); if (amts.some((v) => v !== now)) moved = true;
      note = `(이력 ${h.length}: ${h.slice(0, 3).map((y) => `${day(y.chgDt) || "-"} ${mil(num(y.thtmCntrctAmt))}`).join(", ")}${h.length > 3 ? " …" : ""})`;
      if (!orig) why.push(h.length ? "바뀌기 전 금액 없음" : "이력 없음"); else { first = num(orig.thtmCntrctAmt); end = amts[amts.length - 1]; }
    }
    tl.push(`${String(k).padStart(2, "0")}차 ${day(x.rgstDt)} ${mil(first)}→${mil(now)}${note}`); timeline = end; cur = now;
  };
  const zero = K === 0 ? own : await rowOf(p.op, `${base}00`);
  if (!zero) why.push("00차 없음"); else await step(zero, 0);
  for (let k = 1; !why.length; k++) { // 지금 목록의 마지막 차수까지
    const x = k === K ? own : await rowOf(p.op, base + String(k).padStart(2, "0"));
    if (!x) { if (k < K) why.push("차수 빠짐"); break; }
    await step(x, k);
  }
  if (!why.length && timeline !== cur) why.push("금액 불일치");
  return { ok: !why.length, why: [...new Set(why)], line: tl.join(" | "), snaps, moved, first: zero !== null };
}

/** §1-4 다: 삭제이력 표본 30건이 목록(통합계약번호)에 남아 있는지. */
async function deleted(prog: Prog): Promise<void> {
  if (!prog.del.length) {
    let cell = 0;
    for (const y of ["2015", "2020"]) for (const [name, op] of OPS) {
      const r = await g2b(S, `getCntrctInfoList${op}DltHstry`, { inqryDiv: 1, inqryBgnDt: `${y}06160000`, inqryEndDt: `${y}06222359`, pageNo: 1, numOfRows: 999 }), n = new Map<string, number>();
      for (const x of r.items) { const k = /^\d\d$/.test(sfx(x)) ? (sfx(x) === "00" ? "00차" : "01차 이상") : "번호 없음"; n.set(k, (n.get(k) ?? 0) + 1); }
      console.log(`삭제이력 ${y}-06-16~22 ${name}: ${r.total}건 · 차수 ${JSON.stringify([...n])}`);
      for (const x of spread(r.items, 5)) prog.del.push({ cell, op, unty: String(x.untyCntrctNo), no: String(x.dcsnCntrctNo ?? ""), dlt: day(x.dltDt), rg: day(x.rgstDt), found: -1 });
      cell++;
    }
  }
  for (const d of prog.del) if (d.found < 0) d.found = (await byUnty(d.op, d.unty)).items.length;
}

/**
 * 판정 검산(IDS=ctrl, 최대 23건). 합격 기준과 무관한 확인이다. 응답 코드를 함께 남긴다(오류 응답을 "0건"으로 세지 않기 위해).
 * ① 대조: 있는 것이 확실한 계약(업무구분마다 1건)이 통합계약번호 조회로 나오는지. ② 지워진 계약 12건(칸마다 오래 있던 순서 2건)을 같은 조회로 다시.
 * ③ 가장 오래 있다 지워진 4건의 내용이 변경이력에 남아 있는지, 같은 확정계약번호로 다시 등록됐는지. ④ 저장된 100건의 00차 행이 수정 계약 금액으로 덮였는지(호출 없음).
 */
async function control(prog: Prog): Promise<void> {
  const life = (d: Del): number => Math.round((Date.parse(d.dlt) - Date.parse(d.rg)) / 86400e3), long = [...prog.del].sort((x, y) => life(y) - life(x));
  let both = 0, kept = 0;
  for (const p of prog.picks.filter((x) => x.kind === "㉠")) {
    const m = /^00차 (\S+) ([\d.]+)→([\d.]+)\(이력 1: (\S+)/.exec(prog.done[p.unty].line); if (!m || m[4] < day(p.rg)) continue;
    both++; if (m[3] !== mil(p.amt)) kept++;
  }
  console.log(`대조 ④ 수정 계약(㉠)이 등록된 날이나 그 뒤에 00차 행이 바뀐 계약 ${both}건: 00차 금액이 수정 계약 금액과 다름 ${kept}(덮어쓰지 않음) · 같음 ${both - kept}(금액이 안 바뀐 수정이거나 덮어씀)`);
  for (const [name, op] of OPS) { const p = prog.picks.find((x) => x.op === op) as Pick, r = await byUnty(op, p.unty); console.log(`대조 ① ${name}: 있는 계약 1건 → 코드 ${r.code}, ${r.items.length}행(같은 번호 ${r.items.filter((x) => String(x.untyCntrctNo) === p.unty).length})`); }
  const res = new Map<string, number>();
  for (let c = 0; c < 6; c++) for (const d of long.filter((x) => x.cell === c).slice(0, 2)) { const r = await byUnty(d.op, d.unty), k = `코드 ${r.code} ${r.items.length}행`; res.set(k, (res.get(k) ?? 0) + 1); }
  console.log(`대조 ② 지워진 계약 ${[...res.values()].reduce((x, v) => x + v, 0)}건 다시 조회: ${[...res].map(([k, n]) => `${k} × ${n}`).join(", ")}`);
  for (const d of long.slice(0, 4)) {
    const h = await hist(d.op, d.unty), n = /\d\d$/.test(d.no) ? await byNo(d.op, d.no) : null, again = n?.items.filter((x) => String(x.dcsnCntrctNo) === d.no) ?? [];
    console.log(`대조 ③ ${d.op} ${life(d)}일 만에 지워진 계약(등록 ${d.rg}): 변경이력 코드 ${h.code} ${h.items.length}건, 업체 번호 ${h.items.some((x) => /\d{10}\]/.test(String(x.corpList ?? ""))) ? "있음" : "없음"} · 같은 확정계약번호로 지금 ${n ? `코드 ${n.code} ${again.length}행${again.length ? `(등록 ${day(again[0].rgstDt)})` : ""}` : "확인 안 함(번호 없음)"}`);
  }
}

async function main(): Promise<void> {
  if (!hasG2bKey) throw new Error("DATA_GO_KR_KEY 없음");
  await loadCalls();
  const mode = (process.env.IDS ?? "ping").trim();
  console.log(`오늘 이미 쓴 호출 ${usedToday(S)} · 모드 ${mode}`);
  if (mode === "ping") {
    const p = await ping();
    if (p.hist.length) console.log(`이력 형식(2019년 물품 1건): ${p.hist.length}건 ${p.hist.map(snap).join(" ")}`);
    if (!p.ok) process.exitCode = 1;
    return;
  }
  const buf = await downloadBuf(OUT), prog: Prog = buf ? (JSON.parse(Buffer.from(buf).toString("utf-8")) as Prog) : { picks: [], done: {}, del: [] };
  const save = async (): Promise<void> => { await uploadBuf(OUT, Buffer.from(JSON.stringify(prog))); await saveCalls(); };
  if (mode === "ctrl") { await control(prog); return; }
  const fails = (): number => Object.values(prog.done).filter((d) => !d.ok).length, doomed = (): boolean => fails() > prog.picks.length - NEED;
  try {
    if (!prog.picks.length) { prog.picks = await makePicks(); await save(); }
    for (const kind of ["㉡", "㉠"] as const) {
      for (const x of prog.picks.filter((v) => v.kind === kind)) { if (prog.done[x.unty]) continue; prog.done[x.unty] = await check(x); if (Object.keys(prog.done).length % 10 === 0) await save(); }
      if (doomed()) await deleted(prog); // ①이 불가능해졌을 때만 ② 조건을 본다
    }
  } finally {
    await save();
    const done = prog.picks.filter((x) => prog.done[x.unty]), why = new Map<string, number>();
    for (const x of done) { const d = prog.done[x.unty]; for (const w of d.why) why.set(w, (why.get(w) ?? 0) + 1); console.log(`${x.kind} 칸${x.cell} ${d.ok ? "맞음" : `안 맞음(${d.why.join("·")})`} ${d.line}`); }
    for (const kind of ["㉠", "㉡", "전체"] as const) {
      const v = done.filter((x) => kind === "전체" || x.kind === kind).map((x) => ({ a: x.amt, d: prog.done[x.unty] })), ok = v.filter((x) => x.d.ok), sum = (z: { a: number }[]): number => z.reduce((s, x) => s + x.a, 0);
      const two = v.filter((x) => x.d.snaps >= 2);
      console.log(`${kind}: 확인 ${v.length}건 · 맞음 ${ok.length}(${pct(ok.length, v.length)}, 금액 ${pct(sum(ok), sum(v))}) · 00차 행 있음 ${v.filter((x) => x.d.first).length} · 이력 건수 0/1/2 이상 ${[0, 1].map((n) => v.filter((x) => x.d.snaps === n).length).join("/")}/${two.length} · 이력에 지금과 다른 금액이 있는 계약 ${v.filter((x) => x.d.moved).length}`);
    }
    console.log(`안 맞은 이유 ${JSON.stringify([...why])} · 남은 건수 ${prog.picks.length - done.length} · 기준 ${NEED}건 이상`);
    const del = prog.del.filter((d) => d.found >= 0);
    if (del.length) console.log(`② 삭제된 계약 ${del.length}건 중 목록에 남아 있음 ${del.filter((d) => d.found > 0).length}(${pct(del.filter((d) => d.found > 0).length, del.length)}, 기준 95%) · 삭제까지 일수 ${del.map((d) => Math.round((Date.parse(d.dlt) - Date.parse(d.rg)) / 86400e3)).join(",")}`);
  }
}
main().catch((e) => { console.error((e as Error).message); process.exitCode = 1; }).finally(async () => { try { await saveCalls(); console.log(`오늘 쓴 호출 ${usedToday(S)}`); } catch (e) { console.error((e as Error).message); } });
