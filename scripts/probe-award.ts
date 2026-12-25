/**
 * [임시 연구 — 병합 금지] 나라장터 낙찰정보 API 표본 점검(시험 아님, docs/research/award-probe.md). 하루 상한 800건, 간격 2초, DB 쓰기 0.
 * IDS=fmt: 0단계, 응답 형식만 본다(항목 이름·값의 모양·날짜 범위·상태 구분 목록, 약 17건). 값은 글자 종류로 가려서 출력한다(9=숫자, 가=한글, a=영문).
 * IDS=chk: 1단계, §1-2의 A1·A2·B1·B2·B3(최대 약 400건). 이어하기 파일 research/g2b/award-chk.json(사업자번호는 해시, 이름·주소·전화 없음).
 * IDS="cnt win|open 월 월…": 2단계, §1-3의 A3~A8과 K200P 재확인(win = 낙찰 목록, open = 개찰 1순위). K200P 이력 종목 행만 research/g2b/award-cnt-*.json에 남긴다.
 */
import { createHash } from "node:crypto";
import { g2b, hasG2bKey, loadCalls, saveCalls, usedToday, type G2bRes } from "@/lib/g2bApi";
import { downloadBuf, uploadBuf } from "@/lib/nBookStore";

const S = "ScsbidInfoService" as const, FROM = "202005050000", TO = "202005112359";
const OPS = [["물품", "Thng"], ["공사", "Cnstwk"], ["용역", "Servc"]] as const;
const mask = (v: unknown): string => String(v ?? "").slice(0, 60).replace(/[0-9]/g, "9").replace(/[가-힣]/g, "가").replace(/[A-Za-z]/g, "a");
const isDate = (v: unknown): boolean => /^\d{4}-\d{2}-\d{2}/.test(String(v ?? ""));

function shape(label: string, r: G2bRes): void {
  console.log(`\n== ${label}: 코드 ${r.code} ${r.msg.slice(0, 60)} | 전체 ${r.total}건 중 ${r.items.length}행 | ${r.ms}ms`);
  for (const k of Object.keys(r.items[0] ?? {})) {
    const v = r.items.map((x) => x[k]), full = v.filter((x) => String(x ?? "") !== ""), d = full.filter(isDate).map(String).sort();
    console.log(`  ${k}: 값 있음 ${full.length}/${v.length}${d.length ? ` · 날짜 ${d[0].slice(0, 10)}~${d[d.length - 1].slice(0, 10)}` : ` · 모양 ${mask(full[0]) || "-"}`}`);
  }
}

async function fmt(): Promise<void> {
  const get = (op: string, div: number, rows: number): Promise<G2bRes> => g2b(S, op, { inqryDiv: div, inqryBgnDt: FROM, inqryEndDt: TO, pageNo: 1, numOfRows: rows });
  const first = await get("getScsbidListSttusThng", 1, 20); shape("낙찰 목록 물품, 조회구분 1", first);
  if (first.code !== "00") { console.log("정상 응답이 아니라 멈춤"); process.exitCode = 1; return; }
  for (const div of [2, 3]) { const r = await get("getScsbidListSttusThng", div, 20); shape(`낙찰 목록 물품, 조회구분 ${div}`, r); }
  for (const [n, op] of OPS.slice(1)) shape(`낙찰 목록 ${n}, 조회구분 1`, await get(`getScsbidListSttus${op}`, 1, 20));
  let no = "";
  for (const [n, op] of OPS) {
    const r = await get(`getOpengResultListInfo${op}`, 1, 999); shape(`개찰결과 ${n}, 조회구분 1`, r);
    for (const k of Object.keys(r.items[0] ?? {}).filter((x) => /DivCdNm|DivNm|SttusNm|Yn$/.test(x))) { const m = new Map<string, number>(); for (const x of r.items) { const v = String(x[k] ?? "") || "(빈칸)"; m.set(v, (m.get(v) ?? 0) + 1); } console.log(`  구분 목록 ${k}: ${[...m].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([v, c]) => `${v} ${c}`).join(", ")}`); }
    if (!no) no = String(r.items.find((x) => Number(x.prtcptCnum) >= 3)?.bidNtceNo ?? "");
  }
  for (const div of [2, 3]) shape(`개찰결과 물품, 조회구분 ${div}`, await get("getOpengResultListInfoThng", div, 20));
  const keyNo = no || String(first.items[0]?.bidNtceNo ?? "");
  shape("개찰완료 목록(공고 1건)", await g2b(S, "getOpengResultListInfoOpengCompt", { bidNtceNo: keyNo, pageNo: 1, numOfRows: 100 }));
  shape("낙찰 목록 물품, 조회구분 4(공고번호)", await g2b(S, "getScsbidListSttusThng", { inqryDiv: 4, bidNtceNo: String(first.items[0]?.bidNtceNo ?? ""), pageNo: 1, numOfRows: 20 }));
}

// ── 1단계(§1-2) ──────────────────────────────────────────────
const WINS = [["2014-06-05~11", "201406050000", "201406112359"], ["2020-05-05~11", "202005050000", "202005112359"]] as const;
const OUT = "research/g2b/award-chk.json", PAGE = 999, NEED = 100, SWAP = 30, MAX_LISTS = 250, FEW = 10, PASS = 0.95;
const cancelled = (t: string): boolean => !/심사/.test(t) && /(낙찰|계약).{0,12}(취소|포기|철회|해제|해지)|(취소|포기|철회|해제|해지).{0,12}(낙찰|계약)/.test(t); // "심사 포기"는 낙찰 전이라 뺀다
interface Open { k: string; c: number; done: boolean; f: string; fa: number; od: string; ip: string; cancel: boolean }
interface Award { k: string; c: number; w: string; amt: number; od: string; rg: string }
interface Bids { n: number; one: string; oneBy: string; winAmt: number | null; firstAmt: number | null; cancel: string[] }
interface State { cells: Record<string, boolean>; open: Open[]; award: Award[]; bids: Record<string, Bids>; notes: Record<string, number>; extra: Record<string, Open | null> }
const h40 = (v: string): string => createHash("sha1").update(v).digest("hex").slice(0, 10);
const keyOf = (r: Record<string, unknown>): string => [r.bidNtceNo, r.bidNtceOrd, r.bidClsfcNo, r.rbidNo].map((v) => String(v ?? "")).join("|");
const pct = (a: number, b: number): string => (b ? `${((100 * a) / b).toFixed(1)}%` : "-");
const day = (v: string): number => Date.parse(v.slice(0, 10)) / 86400e3;
const byHash = <T extends { k: string }>(a: T[]): T[] => [...a].sort((x, y) => h40(x.k).localeCompare(h40(y.k)));

function toOpen(r: Record<string, unknown>, c: number): Open {
  const m = /\^(\d{10})\^[^^]*\^([\d.]*)\^/.exec(String(r.opengCorpInfo ?? "")); // 업체명^사업자번호^대표자^투찰금액^투찰률
  return { k: keyOf(r), c, done: String(r.progrsDivCdNm ?? "") === "개찰완료", f: m ? h40(m[1]) : "", fa: m ? Number(m[2]) : 0, od: String(r.opengDt ?? ""), ip: String(r.inptDt ?? ""), cancel: cancelled(String(r.opengRsltNtcCntnts ?? "")) };
}

/** 업체별 투찰 기록. 순위 1(비어 있으면 종합평가점수 최고)과 낙찰업체·개찰 1순위 업체의 투찰금액만 남긴다. */
async function bidsOf(k: string, win: string, first: string): Promise<Bids> {
  const no = k.split("|")[0], rows: Record<string, unknown>[] = [];
  for (let p = 1; p <= 5; p++) { const r = await g2b(S, "getOpengResultListInfoOpengCompt", { bidNtceNo: no, pageNo: p, numOfRows: PAGE }); if (r.code !== "00") throw new Error(`개찰완료 목록 코드 ${r.code} ${r.msg.slice(0, 60)}`); rows.push(...r.items); if (rows.length >= r.total || !r.items.length) break; }
  const L = rows.filter((r) => keyOf(r) === k).map((r) => ({ w: h40(String(r.prcbdrBizno ?? "").replace(/\D/g, "")), amt: Number(r.bidprcAmt ?? 0), rank: String(r.opengRank ?? "").trim(), ev: Number(r.totalEvlAmtVal ?? 0), note: String(r.rmrk ?? "") }));
  const ranked = L.filter((x) => x.rank === "1"), top = Math.max(0, ...L.map((x) => x.ev)), scored = top > 0 ? L.filter((x) => x.ev === top) : [];
  const one = ranked.length === 1 ? ranked[0].w : !ranked.length && scored.length === 1 ? scored[0].w : "", amtOf = (w: string): number | null => (w ? L.find((x) => x.w === w)?.amt ?? null : null);
  return { n: L.length, one, oneBy: ranked.length === 1 ? "순위" : one ? "점수" : "", winAmt: amtOf(win), firstAmt: amtOf(first), cancel: L.filter((x) => cancelled(x.note)).map((x) => x.w) };
}

async function chk(): Promise<void> {
  const buf = await downloadBuf(OUT), st: State = buf ? (JSON.parse(Buffer.from(buf).toString("utf-8")) as State) : { cells: {}, open: [], award: [], bids: {}, notes: {}, extra: {} };
  const save = async (): Promise<void> => { await uploadBuf(OUT, Buffer.from(JSON.stringify(st))); await saveCalls(); };
  const name = (c: number): string => `${WINS[Math.floor(c / 3)][0]} ${OPS[c % 3][0]}`;
  try {
    // 1. 두 목록을 칸마다 전부
    for (let c = 0; c < 6; c++) {
      const [, a, b] = WINS[Math.floor(c / 3)], op = OPS[c % 3][1];
      if (st.cells[c]) continue;
      const all = async (fn: string): Promise<Record<string, unknown>[]> => { const out: Record<string, unknown>[] = []; for (let p = 1; p <= 12; p++) { const r = await g2b(S, fn, { inqryDiv: 3, inqryBgnDt: a, inqryEndDt: b, pageNo: p, numOfRows: PAGE }); if (r.code !== "00") throw new Error(`${fn} 코드 ${r.code} ${r.msg.slice(0, 60)}`); out.push(...r.items); if (out.length >= r.total || !r.items.length) break; } return out; };
      const o = await all(`getOpengResultListInfo${op}`), w = await all(`getScsbidListSttus${op}`);
      for (const r of o) { const t = String(r.opengRsltNtcCntnts ?? "").replace(/[0-9]/g, "9").replace(/\s+/g, " ").trim().slice(0, 30); if (t) st.notes[t] = (st.notes[t] ?? 0) + 1; }
      st.open.push(...o.map((r) => toOpen(r, c)));
      st.award.push(...w.map((r) => ({ k: keyOf(r), c, w: h40(String(r.bidwinnrBizno ?? "").replace(/\D/g, "")), amt: Number(r.sucsfbidAmt ?? 0), od: String(r.rlOpengDt ?? ""), rg: String(r.rgstDt ?? "") })));
      st.cells[c] = true; await save();
      console.log(`${name(c)}: 개찰결과 ${o.length}행, 낙찰 ${w.length}행`);
    }
    const O = new Map(st.open.map((x) => [x.k, x])), W = new Map(st.award.map((x) => [x.k, x]));
    console.log(`\n개찰결과 ${st.open.length}행(열쇠 ${O.size}) · 낙찰 ${st.award.length}행(열쇠 ${W.size}, 겹친 열쇠 ${st.award.length - W.size})`);
    console.log(`공지내용(3번 이상): ${Object.entries(st.notes).filter(([, n]) => n >= 3).sort((x, y) => y[1] - x[1]).slice(0, 25).map(([t, n]) => `${t} ${n}`).join(" / ")}`);
    // 2. 표본 100건과 투찰 기록
    const pool = [0, 1, 2, 3, 4, 5].map((c) => [...W.values()].filter((x) => x.c === c && x.amt > 0)), picks: Award[] = [];
    pool.forEach((L, c) => { const n = c < 4 ? 17 : 16, top = [...L].sort((x, y) => y.amt - x.amt).slice(0, Math.ceil(n / 2)), rest = byHash(L.filter((x) => !top.includes(x))).slice(0, n - top.length); picks.push(...top, ...rest); });
    const opOf = (c: number): string => OPS[c % 3][1];
    const openOf = async (x: Award): Promise<Open | null> => {
      const got = O.get(x.k) ?? st.extra[x.k]; if (got !== undefined) return got;
      const r = await g2b(S, `getOpengResultListInfo${opOf(x.c)}`, { inqryDiv: 4, bidNtceNo: x.k.split("|")[0], pageNo: 1, numOfRows: 100 }), hit = r.items.find((y) => keyOf(y) === x.k);
      if (r.code !== "00") console.log(`  개찰결과 공고번호 조회 코드 ${r.code}`);
      st.extra[x.k] = hit ? toOpen(hit, x.c) : null; return st.extra[x.k];
    };
    // 대조: 있는 것이 확실한 공고가 두 목록 모두 공고번호 조회(조회구분 4)로 나오는지. 안 되면 아래 조회를 믿을 수 없으므로 멈춘다.
    for (const [label, fn, list] of [["개찰결과", "getOpengResultListInfo", st.open], ["낙찰", "getScsbidListSttus", st.award]] as const) {
      const x = list[0], r = await g2b(S, `${fn}${opOf(x.c)}`, { inqryDiv: 4, bidNtceNo: x.k.split("|")[0], pageNo: 1, numOfRows: 100 }), ok = r.code === "00" && r.items.some((y) => keyOf(y) === x.k);
      console.log(`대조 ${label} 목록 공고번호 조회: 코드 ${r.code}, ${r.items.length}행, 있는 공고를 찾음 ${ok ? "예" : "아니오"}`); if (!ok) throw new Error(`${label} 목록 공고번호 조회가 되지 않음`);
    }
    const look = async (x: Award): Promise<Bids> => { if (!st.bids[x.k]) { const o = await openOf(x); st.bids[x.k] = await bidsOf(x.k, x.w, o?.f ?? ""); if (Object.keys(st.bids).length % 25 === 0) await save(); } return st.bids[x.k]; };
    let a1 = 0, a1Low = 0, a1High = 0, a1None = 0, b1 = 0; const b1Why = new Map<string, number>(), perCell = [0, 0, 0, 0, 0, 0].map(() => [0, 0, 0]);
    for (const x of picks) {
      const b = await look(x), o = await openOf(x), ok = b.winAmt === x.amt; perCell[x.c][2]++;
      if (ok) { a1++; perCell[x.c][0]++; } else if (b.winAmt === null) a1None++; else if (x.amt < b.winAmt) a1Low++; else a1High++;
      const why = !o ? "개찰 목록에 없음" : !o.f ? "1순위 비어 있음" : b.firstAmt === null ? "투찰 기록에 업체 없음" : b.firstAmt !== o.fa ? "금액 다름" : b.one && b.one !== o.f ? "1순위가 다름" : "";
      if (!why) { b1++; perCell[x.c][1]++; } else b1Why.set(why, (b1Why.get(why) ?? 0) + 1);
    }
    await save();
    console.log(`\nA1 표본 ${picks.length}건: 낙찰금액 = 투찰금액 ${a1}(${pct(a1, picks.length)}) · 낙찰금액이 더 낮음 ${a1Low} · 더 높음 ${a1High} · 투찰 기록에 업체 없음 ${a1None} → ${a1 >= PASS * NEED ? "통과" : "불통과"}(기준 95)`);
    console.log(`B1 같은 표본: 개찰 1순위 업체·금액 = 투찰 기록 ${b1}(${pct(b1, picks.length)}) · 안 맞은 이유 ${JSON.stringify([...b1Why])} → ${b1 >= PASS * NEED ? "통과" : "불통과"}(기준 95)`);
    console.log(`  칸별(A1/B1/표본): ${perCell.map((v, c) => `${name(c)} ${v[0]}/${v[1]}/${v[2]}`).join(" · ")}`);
    // 3. A2: 취소·포기 표시
    const marks = new Set<string>([...st.open.filter((x) => x.cancel).map((x) => x.k), ...Object.entries(st.bids).filter(([, b]) => b.cancel.length).map(([k]) => k)]);
    console.log(`\nA2 취소·포기 표시가 있는 공고: 공지내용 ${st.open.filter((x) => x.cancel).length} · 투찰 기록 비고 ${Object.values(st.bids).filter((b) => b.cancel.length).length}`);
    let kept = 0, seen = 0;
    for (const { k } of byHash([...marks].map((v) => ({ k: v }))).slice(0, SWAP)) {
      const o = O.get(k), w = W.get(k), b = st.bids[k] ?? (st.bids[k] = await bidsOf(k, w?.w ?? "", o?.f ?? "")), firsts = b.cancel.length ? b.cancel : [b.one].filter(Boolean);
      if (!firsts.length) continue;
      seen++; if (w && firsts.includes(w.w)) kept++; // 비고가 붙은 업체(없으면 투찰 기록의 1순위)를 처음 낙찰업체로 본다
    }
    console.log(`  처음 낙찰업체가 낙찰 목록에 그대로 남아 있음 ${kept}/${seen} → ${seen >= FEW ? (kept >= PASS * seen ? "통과" : "불통과") : "찾은 건수 부족(통과 아님)"}`);
    // 4. B2: 투찰 기록의 1순위와 낙찰업체가 다른 공고
    const order = [...picks, ...byHash([...W.values()].filter((x) => x.amt > 0 && !picks.includes(x)))]; let sw = 0, orig = 0, over = 0, other = 0, lists = 0;
    for (const x of order) {
      if (sw >= SWAP || (lists >= MAX_LISTS)) break;
      const b = await look(x); lists++; if (!b.one || b.one === x.w) continue;
      const o = await openOf(x); sw++; if (o?.f === b.one) orig++; else if (o?.f === x.w) over++; else other++;
    }
    await save();
    console.log(`\nB2 투찰 기록 ${lists}건을 보고 1순위와 낙찰업체가 다른 공고 ${sw}건: 개찰 목록이 처음 1순위를 보여줌 ${orig}(${pct(orig, sw)}) · 최종 낙찰업체로 바뀌어 있음 ${over} · 그 밖 ${other} → ${sw >= FEW ? (orig >= PASS * sw ? "통과" : "불통과") : "찾은 건수 부족(통과 아님)"}`);
    // 5. B3: 재입찰 앞 번호가 남아 있는지
    const re = byHash([...O.values()].filter((x) => Number(x.k.split("|")[3]) >= 1)).slice(0, SWAP); let has = 0;
    for (const x of re) { const [no, ord, cls, rb] = x.k.split("|"), r = await g2b(S, `getOpengResultListInfo${opOf(x.c)}`, { inqryDiv: 4, bidNtceNo: no, pageNo: 1, numOfRows: 100 }), ks = new Set(r.items.map(keyOf)); if (r.code === "00" && Array.from({ length: Number(rb) }, (_, i) => [no, ord, cls, String(i).padStart(rb.length, "0")].join("|")).every((k) => ks.has(k))) has++; }
    console.log(`B3 재입찰 공고 ${re.length}건: 앞 번호 개찰 기록이 모두 남아 있음 ${has}(${pct(has, re.length)}) → ${re.length >= FEW ? (has >= PASS * re.length ? "통과" : "불통과") : "찾은 건수 부족(통과 아님)"}`);
    // 6. 참고: 개찰완료인데 낙찰 목록에 없는 공고, 전체 맞춤, 날짜 차이
    const done = [...O.values()].filter((x) => x.done && x.f), no = done.filter((x) => !W.has(x.k)); let real = 0; const chk30 = byHash(no).slice(0, SWAP);
    for (const x of chk30) { const r = await g2b(S, `getScsbidListSttus${opOf(x.c)}`, { inqryDiv: 4, bidNtceNo: x.k.split("|")[0], pageNo: 1, numOfRows: 100 }); if (r.code === "00" && !r.items.some((y) => keyOf(y) === x.k)) real++; }
    console.log(`\n참고 개찰완료·1순위 있는 공고 ${done.length}건 중 같은 창의 낙찰 목록에 없음 ${no.length}(${pct(no.length, done.length)}) · 그중 ${chk30.length}건을 공고번호로 찾아도 없음 ${real}`);
    const pair = [...W.values()].flatMap((x) => { const o = O.get(x.k); return o?.f ? [{ x, o }] : []; }), same = pair.filter((p) => p.x.w === p.o.f), eq = same.filter((p) => p.x.amt === p.o.fa), sum = (L: typeof pair): number => L.reduce((v, p) => v + p.x.amt, 0);
    console.log(`참고 두 목록에서 맞춰진 ${pair.length}건: 낙찰업체 = 개찰 1순위 ${same.length}(${pct(same.length, pair.length)}) · 그중 금액도 같음 ${eq.length}(${pct(eq.length, same.length)}, 금액으로 ${pct(sum(eq), sum(same))})`);
    const lag = (L: number[]): string => { const v = L.filter(Number.isFinite).sort((a, b) => a - b), at = (p: number): number => v[Math.min(v.length - 1, Math.floor(p * v.length))]; return v.length ? `${at(0.5)}/${at(0.9)}/${at(0.99)}일, 1년 넘음 ${pct(v.filter((d) => d > 365).length, v.length)}, 음수 ${pct(v.filter((d) => d < 0).length, v.length)}` : "-"; };
    console.log(`참고 개찰 → 입력(50/90/99%): ${lag(st.open.map((x) => day(x.ip) - day(x.od)))} · 개찰 → 낙찰 등록: ${lag(st.award.map((x) => day(x.rg) - day(x.od)))}`);
  } finally { await save(); }
}

// ── 2단계(§1-3) ──────────────────────────────────────────────
type Src = "win" | "open";
const WEEKS = Array.from({ length: 8 }, (_, i) => Math.floor((i + 0.5) * 6.5)), FULL = 52, NEED_STOCKS = 60, ALL_WEEKS = 669, KEEP = 50; // 669주 = 2014-01~2026-10
interface Rec { m: string; w: number; c: number; k: string; biz: string; amt: number; od: string; pub: string }
interface CellStat { total: number; pages: number; use: number; ok10: number; noDate: number; late: number }
interface CntState { cells: Record<string, CellStat>; recs: Rec[]; years: Record<string, number>; hit: Record<string, boolean> }
const ymd8 = (t: number): string => new Date(t).toISOString().slice(0, 10).replace(/-/g, "");

/** 응답 한 행 → 쓸 업체·금액·날짜. win은 낙찰업체(공개 시점 등록일시), open은 개찰완료 1순위(공개 시점은 개찰·입력 중 늦은 쪽). 쓸 행이 아니면 null. */
function pick(src: Src, r: Record<string, unknown>): Omit<Rec, "m" | "w" | "c"> | null {
  if (src === "win") return { k: keyOf(r), biz: String(r.bidwinnrBizno ?? "").replace(/\D/g, ""), amt: Number(r.sucsfbidAmt ?? 0), od: String(r.rlOpengDt ?? ""), pub: String(r.rgstDt ?? "") };
  if (String(r.progrsDivCdNm ?? "") !== "개찰완료") return null;
  const m = /\^(\d*)\^[^^]*\^([\d.]*)\^/.exec(String(r.opengCorpInfo ?? "")), od = String(r.opengDt ?? ""), ip = String(r.inptDt ?? "");
  return { k: keyOf(r), biz: m?.[1] ?? "", amt: Number(m?.[2] ?? 0), od, pub: !od || !ip ? "" : ip > od ? ip : od };
}

async function cnt(src: Src, months: string[]): Promise<void> {
  const out = `research/g2b/award-cnt-${src}.json`, fn = src === "win" ? "getScsbidListSttus" : "getOpengResultListInfo", buf = await downloadBuf(out);
  const st: CntState = buf ? (JSON.parse(Buffer.from(buf).toString("utf-8")) as CntState) : { cells: {}, recs: [], years: {}, hit: {} };
  const save = async (): Promise<void> => { await uploadBuf(out, Buffer.from(JSON.stringify(st))); await saveCalls(); };
  const get = async (op: string, a: string, b: string, pageNo: number, numOfRows: number): Promise<G2bRes> => { const r = await g2b(S, `${fn}${op}`, { inqryDiv: 1, inqryBgnDt: `${a}0000`, inqryEndDt: `${b}2359`, pageNo, numOfRows }); if (r.code !== "00") throw new Error(`${fn}${op} 코드 ${r.code} ${r.msg.slice(0, 60)}`); return r; };
  const { loadHarness, loadK200P } = await import("./researchHarness"), h = await loadHarness(), { kAt, nameOf } = await loadK200P(h);
  const cb = await downloadBuf("research/g2b/corp.json"); if (!cb) throw new Error("DART 번호 파일 없음");
  const corps = (JSON.parse(Buffer.from(cb).toString("utf-8")) as { corps: Record<string, { biz: string }> }).corps, byBiz = new Map<string, string[]>();
  for (const d of h.monthEnds) if (d >= "2013-01-01") for (const { code } of kAt(d)) { const b = corps[code]?.biz ?? "", L = byBiz.get(b) ?? []; if (/^\d{10}$/.test(b) && !L.includes(code)) byBiz.set(b, [...L, code]); }
  console.log(`K200P 이력 사업자번호 ${byBiz.size}개 · 자료 ${src === "win" ? "낙찰 목록" : "개찰 1순위"} · 월 ${months.join(", ")}`);
  // 1단계 보충(호출 0): 투찰 기록에서 1순위를 무엇으로 알았는지(순위 / 종합평가점수 / 모름)
  const pb = await downloadBuf(OUT);
  if (pb) { const by = new Map<string, number>(); for (const b of Object.values((JSON.parse(Buffer.from(pb).toString("utf-8")) as State).bids)) by.set(b.oneBy || "모름", (by.get(b.oneBy || "모름") ?? 0) + 1); console.log(`1단계 투찰 기록에서 1순위를 안 방법: ${[...by].map(([k, n]) => `${k} ${n}`).join(" · ")}`); }
  try {
    // A4: 해마다 같은 주(6월 10~16일)의 건수
    for (let y = 2014; y <= 2026; y++) for (const [name, op] of OPS) if (st.years[`${y}|${name}`] === undefined) st.years[`${y}|${name}`] = (await get(op, `${y}0610`, `${y}0616`, 1, 1)).total;
    await save();
    for (const [name] of OPS) { const v = Array.from({ length: 13 }, (_, i) => st.years[`${2014 + i}|${name}`]); console.log(`A4 ${name} 2014~2026 같은 주 건수 ${v.join(" ")} → ${v.every((x, i) => x > 0 && (!i || x >= v[i - 1] / 3)) ? "통과" : "불통과"}`); }
    for (const m of months) {
      const end = Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0);
      for (const w of WEEKS) for (const [c, [, op]] of OPS.entries()) {
        const key = `${m}|${w}|${op}`; if (st.cells[key]) continue;
        const a = ymd8(end - (364 - 7 * w - 1) * 86400e3), b = ymd8(end - (364 - 7 * w - 7) * 86400e3), rows: Record<string, unknown>[] = []; let total = 0, pages = 0;
        do { const r = await get(op, a, b, ++pages, PAGE); total = r.total; rows.push(...r.items); if (!r.items.length) break; } while (rows.length < total);
        const L = rows.map((r) => pick(src, r)).filter((x): x is Omit<Rec, "m" | "w" | "c"> => x !== null);
        st.cells[key] = { total, pages, use: L.length, ok10: L.filter((x) => /^\d{10}$/.test(x.biz)).length, noDate: L.filter((x) => !x.pub).length, late: L.filter((x) => x.pub && x.od && day(x.pub) - day(x.od) > 365).length };
        st.recs.push(...L.filter((x) => byBiz.has(x.biz)).map((x) => ({ m, w, c, ...x })));
        if (rows.length !== total) console.log(`  ${key}: 전체 ${total}건 중 ${rows.length}행만 받음`);
      }
      await save();
      const cs = Object.entries(st.cells).filter(([k]) => k.startsWith(`${m}|`)).map(([, v]) => v), sum = (f: (v: CellStat) => number): number => cs.reduce((a, v) => a + f(v), 0), use = sum((v) => v.use), mine = st.recs.filter((r) => r.m === m);
      const me = [...h.monthEnds].filter((d) => d.slice(0, 7) <= m).pop() as string, mem = new Set(kAt(me).map((x) => x.code)), seen = new Map<string, Set<number>>(), amt = new Map<string, number>();
      for (const r of mine) for (const code of byBiz.get(r.biz) ?? []) if (mem.has(code)) { seen.set(code, (seen.get(code) ?? new Set()).add(r.w)); amt.set(code, (amt.get(code) ?? 0) + r.amt); }
      console.log(`\n== ${m} (월말 ${me}, K200P ${mem.size}종목): 전체 ${sum((v) => v.total)}건, 쓸 행 ${use}, K200P 이력 종목 행 ${mine.length}`);
      console.log(`A3 공개일 없음 ${pct(sum((v) => v.noDate), use)}(기준 1% 미만) · 1년 넘게 늦음 ${pct(sum((v) => v.late), use)}(기준 5% 이하) | A5 10자리 번호 ${pct(sum((v) => v.ok10), use)}(기준 95% 이상)`);
      const f = [...seen.values()].map((v) => v.size), M = WEEKS.length, q1 = f.filter((v) => v === 1).length, q2 = f.filter((v) => v === 2).length, q0 = ((M - 1) / M) * (q2 ? (q1 * q1) / (2 * q2) : (q1 * (q1 - 1)) / 2), est = f.length + (q0 ? q0 * (1 - (1 - q1 / (M * q0 + q1)) ** (FULL - M)) : 0);
      console.log(`A6 표본 8주에 있는 종목 ${f.length}/${mem.size} · 한 주만 ${q1}, 두 주만 ${q2} · 52주 추정 ${est.toFixed(0)} → ${f.length >= NEED_STOCKS ? "통과(표본만으로)" : est >= NEED_STOCKS ? "통과(추정)" : "미달"}(기준 ${NEED_STOCKS})`);
      const g = { gone: [0, 0], stay: [0, 0] }; for (const code of mem) { const v = (h.byCode.get(code)?.last ?? "") < h.dataEnd ? g.gone : g.stay; v[1]++; if (seen.has(code)) v[0]++; }
      console.log(`A7 있음 비율: 나중에 사라진 종목 ${g.gone[0]}/${g.gone[1]}(${pct(g.gone[0], g.gone[1])}) · 남은 종목 ${g.stay[0]}/${g.stay[1]}(${pct(g.stay[0], g.stay[1])})`);
      console.log(`금액 상위: ${[...amt].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([code, v]) => `${nameOf.get(code) ?? code} ${(v / 1e8).toFixed(0)}억`).join(", ")}`);
      const weekPages = sum((v) => v.pages) / M; console.log(`A8 추정: 한 주 ${weekPages.toFixed(1)}건 호출 × ${ALL_WEEKS}주 = ${Math.round(weekPages * ALL_WEEKS)}건(${Math.ceil((weekPages * ALL_WEEKS) / 800)}일) · K200P 행 한 주 ${(mine.length / M).toFixed(0)} × ${ALL_WEEKS}주 × 60바이트 = ${((mine.length / M) * ALL_WEEKS * 60 / 1048576).toFixed(1)} MiB`);
      // K200P 재확인: 절반은 금액 큰 순서, 절반은 해시 순서
      const pool = [...new Map(mine.filter((r) => r.amt > 0).map((r) => [r.k, r])).values()], top = [...pool].sort((x, y) => y.amt - x.amt).slice(0, KEEP / 2), take = [...top, ...byHash(pool.filter((x) => !top.includes(x))).slice(0, KEEP - top.length)]; let ok = 0;
      for (const x of take) {
        const id = `${m}|${x.k}`;
        if (st.hit[id] === undefined) { const w = h40(x.biz), b = await bidsOf(x.k, w, w); st.hit[id] = b.winAmt === x.amt && (src === "win" || !b.one || b.one === w); }
        if (st.hit[id]) ok++;
      }
      await save();
      console.log(`K200P 재확인 ${take.length}건: 투찰 기록과 같음 ${ok}(${pct(ok, take.length)}) → ${ok >= PASS * take.length ? "통과" : "불통과"}(기준 95%)`);
    }
  } finally { await save(); }
}

async function main(): Promise<void> {
  if (!hasG2bKey) throw new Error("DATA_GO_KR_KEY 없음");
  await loadCalls();
  const mode = (process.env.IDS ?? "fmt").trim();
  console.log(`오늘 이미 쓴 호출 ${usedToday(S)} · 모드 ${mode}`);
  try { if (mode === "fmt") await fmt(); else if (mode === "chk") await chk(); else if (/^cnt (win|open)( \d{4}-\d{2})+$/.test(mode)) await cnt(mode.split(" ")[1] as Src, mode.split(" ").slice(2)); else throw new Error(`모르는 모드 ${mode}`); }
  finally { await saveCalls(); console.log(`오늘 쓴 호출 ${usedToday(S)}`); }
}
main().catch((e: Error) => { console.error(e.message.slice(0, 200)); process.exit(1); });
