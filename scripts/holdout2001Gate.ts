/**
 * [임시 연구 — 병합 금지, 시험 아님] 과거 구간(2001~2010) 검증용 상장주식수 재구성 — 이벤트 해석 점검(h01check)과 2010~2016 대조 관문(h01gate).
 * 기준·규칙: docs/research/holdout-2001-gate.md(대조 전 커밋 7623db9). 외부 요청 0(Storage research/h01 읽기만), 연구 DB 쓰기 0.
 */
import { downloadBuf } from "@/lib/nBookStore";
import {
  H01_STORE_PREFIX, H01_GATE_FROM, H01_GATE_TO, H01_GATE_ANCHOR, H01_GATE_ANCHOR_MIN_ROW, H01_DELIST_MATCH_DAYS,
  H01_GATE_OVERLAP_MEAN_MIN, H01_GATE_OVERLAP_WORST_MIN, H01_GATE_CORE_MATCH_MIN, H01_EVENT_MATCH_TOL, H01_EVENT_LOOKAHEAD_ROWS, H01_SHARE_ERR_TOL,
} from "@/lib/holdout2001Config";
import { f2, type Harness, type S, type loadK200P } from "./researchHarness";

type Row = Record<string, string>;
type K = Awaited<ReturnType<typeof loadK200P>>;
/** 효력일(신주 상장일)에 주식수에 더하거나(add) 곱하는(mul) 이벤트. v가 유효하지 않으면(곱 ≤ 0 등) 그 앞의 재구성 값은 없다. */
export interface Ev { code: string; date: string; op: "add" | "mul"; v: number; kind: string; raw: Row }

const DAY = 86_400_000;
const isoOf = (x: string | undefined): string => { const d = String(x ?? "").replace(/\D/g, ""); return d.length >= 8 ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}` : ""; };
const num = (x: string | undefined): number => Number(String(x ?? "").replace(/,/g, ""));
/** 보통주 표시: 문자 "보통"·코드 "01"·빈 값. 그 밖(우선 등)은 보통주 주식수에 반영하지 않는다. */
const isCommon = (k: string | undefined): boolean => { const x = String(k ?? "").trim(); return x === "" || x === "01" || x.includes("보통"); };

/** gate 문서 §3 규칙으로 예탁원 행을 이벤트로 바꾼다. skip은 사유별 개수. */
/** 해석 선택(gate §4·§6): mergerIssuer = 합병·주식교환 신주 발행 회사 열(sht_cd 또는 5자리 cust_cd + "0"), splitParentMul = 회사분할·분할합병 존속(분할) 회사 주식수 × merge_rate. */
export interface KsdOpt { mergerIssuer: "sht" | "cust"; splitParentMul: boolean }
export const KSD_OPT_PREREG: KsdOpt = { mergerIssuer: "sht", splitParentMul: false };
/** 관문 대조에 쓰는 해석(holdout-2001-gate.md §6에 기록). */
export const KSD_OPT_GATE: KsdOpt = KSD_OPT_PREREG;
export function ksdEvents(data: Record<string, Row[]>, opt: KsdOpt = KSD_OPT_PREREG): { ev: Ev[]; skip: Map<string, number>; kinds: Map<string, number> } {
  const ev: Ev[] = [], skip = new Map<string, number>(), kinds = new Map<string, number>();
  const sk = (k: string): void => { skip.set(k, (skip.get(k) ?? 0) + 1); };
  for (const r of data["paidin-capin"] ?? []) { kinds.set(`유상 ${r.stk_kind}`, (kinds.get(`유상 ${r.stk_kind}`) ?? 0) + 1); if (!isCommon(r.stk_kind)) { sk("유상: 보통주 아님"); continue; } const d = isoOf(r.list_date); if (!d) { sk("유상: 상장일 없음"); continue; } ev.push({ code: r.sht_cd, date: d, op: "add", v: num(r.issue_stk_qty), kind: "유상증자", raw: r }); }
  for (const r of data["bonus-issue"] ?? []) { kinds.set(`무상 ${r.stk_kind}`, (kinds.get(`무상 ${r.stk_kind}`) ?? 0) + 1); if (!isCommon(r.stk_kind)) { sk("무상: 보통주 아님"); continue; } const d = isoOf(r.list_date); if (!d) { sk("무상: 상장일 없음"); continue; } ev.push({ code: r.sht_cd, date: d, op: "add", v: num(r.issue_stk_qty), kind: "무상증자", raw: r }); }
  for (const r of data["merger-split"] ?? []) {
    const t = String(r.merge_type ?? ""), d = isoOf(r.list_dt); kinds.set(`합병분할 ${t}`, (kinds.get(`합병분할 ${t}`) ?? 0) + 1);
    if (/분할/.test(t)) { // 회사분할·분할합병: 분할 회사(sht_cd) 주식수 × merge_rate(해석 선택), 그 밖은 변화 없음
      if (!opt.splitParentMul) { sk(`합병분할: 주식수 변화 없음으로 둔 유형(${t})`); continue; }
      if (!d) { sk("분할: 상장일 없음"); continue; }
      const mr = num(r.merge_rate); ev.push({ code: r.sht_cd, date: d, op: "mul", v: mr > 0 ? mr : Number.NaN, kind: `분할(${t})`, raw: r }); continue;
    }
    if (!/합병|주식교환/.test(t)) { sk(`합병분할: 주식수 변화 없음으로 둔 유형(${t})`); continue; }
    if (!d) { sk("합병: 상장일 없음"); continue; }
    const issuer = opt.mergerIssuer === "sht" ? r.sht_cd : /^\d{5}$/.test(String(r.cust_cd ?? "")) ? `${r.cust_cd}0` : String(r.cust_cd ?? "");
    ev.push({ code: issuer, date: d, op: "add", v: num(r.issue_stk_qty), kind: `합병(${t})`, raw: r });
  }
  for (const r of data["cap-dcrs"] ?? []) { kinds.set(`감자 ${r.stk_kind} ${r.comp_way}`, (kinds.get(`감자 ${r.stk_kind} ${r.comp_way}`) ?? 0) + 1); if (!isCommon(r.stk_kind)) { sk("감자: 보통주 아님"); continue; } const d = isoOf(r.list_dt); if (!d) { sk("감자: 상장일 없음"); continue; } const rt = num(r.reduce_cap_rate); ev.push({ code: r.sht_cd, date: d, op: "mul", v: String(r.comp_way).includes("나누") ? (rt > 0 ? 1 / rt : Number.NaN) : rt, kind: "자본감소", raw: r }); }
  for (const r of data["rev-split"] ?? []) { const d = isoOf(r.list_dt); if (!d) { sk("액면: 상장일 없음"); continue; } const bf = num(r.inter_bf_face_amt), af = num(r.inter_af_face_amt); ev.push({ code: r.sht_cd, date: d, op: "mul", v: bf > 0 && af > 0 ? bf / af : Number.NaN, kind: "액면교체", raw: r }); }
  return { ev, skip, kinds };
}

/** 실제 상장주식수(행 i) = KRX 시가총액 ÷ 원 종가. */
const shTrue = (s: S, i: number): number => Math.round((s.mcapRow[i] * 1e8) / s.raw[i]);
const lastIdxBefore = (s: S, d: string): number => { let lo = 0, hi = s.dates.length - 1, k = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (s.dates[m] < d) { k = m; lo = m + 1; } else hi = m - 1; } return k; };
const lastIdxAtOrBefore = (s: S, d: string): number => { let lo = 0, hi = s.dates.length - 1, k = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (s.dates[m] <= d) { k = m; lo = m + 1; } else hi = m - 1; } return k; };
const fwd = (x: number, e: Ev): number => (e.op === "add" ? x + e.v : x * e.v);
const back = (x: number, e: Ev): number => (e.op === "add" ? x - e.v : x / e.v);

async function loadJson<T>(name: string): Promise<T> { const b = await downloadBuf(`${H01_STORE_PREFIX}/${name}`); if (!b) throw new Error(`${name} 없음 — 수집 먼저`); return JSON.parse(Buffer.from(b).toString("utf8")) as T; }

export async function h01Gate(mode: "h01check" | "h01gate", h: Harness, k: K): Promise<void> {
  const ksd = await loadJson<{ data: Record<string, Row[]> }>("ksd_20090701_20170331.json");
  const { ev, skip, kinds } = ksdEvents(ksd.data);
  console.log(`예탁원 이벤트 ${ev.length}개 | 건너뜀: ${[...skip.entries()].map(([a, n]) => `${a} ${n}`).join(" · ")}\n주식 종류·유형 분포: ${[...kinds.entries()].sort((a, b) => b[1] - a[1]).map(([a, n]) => `${a} ${n}`).join(" · ")}`);
  void ev;
  const nm = (code: string): string => k.nameOf.get(code) ?? code;

  const evOf = (opt: KsdOpt): Map<string, Ev[]> => { const m = new Map<string, Ev[]>(); for (const e of ksdEvents(ksd.data, opt).ev) (m.get(e.code) ?? m.set(e.code, []).get(e.code) as Ev[]).push(e); return m; };
  if (mode === "h01check") {
    for (const [lab, opt] of [["사전등록 해석", KSD_OPT_PREREG], ["후보 해석(합병 발행 회사 = cust_cd, 분할 회사 × merge_rate)", { mergerIssuer: "cust", splitParentMul: true } as KsdOpt]] as const) {
      const evs = ksdEvents(ksd.data, opt).ev;
      checkRun(lab, evs);
    }
    return;
  }
  function checkRun(lab: string, evList: Ev[]): void {
    // ---- 이벤트 해석 점검(gate §4): 효력일 전후 실제 주식수 변화 vs 규칙 ----
    console.log(`\n=== [H01-CHECK] 이벤트 해석 점검(2010-01-05~2017-01-31 효력, 가격 스냅샷 종목; 일치 = 규칙 예측 ÷ 실제 변화 후 − 1 이 ±${H01_EVENT_MATCH_TOL * 100}% 안) — 관문 수치 없음 ===`);
    console.log(`\n--- ${lab} ---`);
    const groups = new Map<string, Ev[]>(); for (const e of evList) if (e.date >= "2010-01-05" && e.date <= "2017-01-31") (groups.get(`${e.code}|${e.date}`) ?? groups.set(`${e.code}|${e.date}`, []).get(`${e.code}|${e.date}`) as Ev[]).push(e);
    type St = { n: number; ok: number; noRow: number; alt: Map<string, number>; bad: string[] };
    const stat = new Map<string, St>();
    for (const [key, g] of groups) {
      const [code, date] = key.split("|"), s = h.byCode.get(code), label = [...new Set(g.map((e) => e.kind.replace(/\(.*\)/, "")))].sort().join("+");
      const st: St = stat.get(label) ?? { n: 0, ok: 0, noRow: 0, alt: new Map<string, number>(), bad: [] }; stat.set(label, st);
      if (!s) { st.noRow++; continue; }
      const p = lastIdxBefore(s, date), q = p + 1;
      if (p < 0 || q >= s.dates.length) { st.noRow++; continue; }
      const before = shTrue(s, p); let actual = shTrue(s, q);
      for (let j = 0; j < H01_EVENT_LOOKAHEAD_ROWS && q + j < s.dates.length; j++) { const x = shTrue(s, q + j); if (Math.abs(x / before - 1) > 1e-4) { actual = x; break; } }
      const pred = g.reduce((x, e) => fwd(x, e), before), ok = Math.abs(pred / actual - 1) <= H01_EVENT_MATCH_TOL;
      st.n++; if (ok) st.ok++; else if (st.bad.length < 8) st.bad.push(`${nm(code)}(${code}) ${date} 전 ${before} 실제 후 ${actual}(×${(actual / before).toFixed(4)}) 예측 ${Math.round(pred)}(×${(pred / before).toFixed(4)}) ${g.map((e) => `${e.kind}:${e.op}${Number.isFinite(e.v) ? +e.v.toFixed(6) : "NaN"}`).join(",")}`);
      if (g.length === 1) {
        const e = g[0], r = e.raw, alts: [string, number][] = [];
        if (e.kind === "자본감소") alts.push(["감자 후 = 전 × (1 − 비율)", before * (1 - num(r.reduce_cap_rate))], ["감자 후 = 전 ÷ 비율", before / num(r.reduce_cap_rate)]);
        if (e.kind === "유상증자" || e.kind === "무상증자") alts.push(["후 = tot_issue_stk_qty", num(r.tot_issue_stk_qty)], ["후 = tot + issue", num(r.tot_issue_stk_qty) + num(r.issue_stk_qty)]);
        if (e.kind.startsWith("합병")) alts.push(["후 = tot_issue_stk_qty", num(r.tot_issue_stk_qty)], ["후 = 전 × merge_rate", before * num(r.merge_rate)]);
        if (e.kind === "액면교체") alts.push(["후 = 전 × 후액면 ÷ 전액면", before / e.v]);
        if (e.kind.startsWith("분할")) alts.push(["분할 후 = 전 × (1 − merge_rate)", before * (1 - num(r.merge_rate))], ["분할 후 = 전 (변화 없음)", before]);
        for (const [an, av] of alts) if (Math.abs(av / actual - 1) <= H01_EVENT_MATCH_TOL) st.alt.set(an, (st.alt.get(an) ?? 0) + 1);
      }
    }
    console.log("| 유형 | 대조 | 규칙 일치 | 일치율 | 스냅샷 행 없음 | 다른 해석이 맞은 건수(단일 이벤트) |\n|---|---|---|---|---|---|");
    for (const [l, st] of [...stat.entries()].sort((a, b) => b[1].n - a[1].n)) console.log(`| ${l} | ${st.n} | ${st.ok} | ${st.n ? f2((st.ok / st.n) * 100) : "-"}% | ${st.noRow} | ${[...st.alt.entries()].map(([a, n]) => `${a} ${n}`).join(" · ") || "-"} |`);
    for (const [l, st] of stat) if (st.bad.length) console.log(`  [${l}] 불일치 예: ${st.bad.join(" | ")}`);
    // 합병분할 유형별 실제 주식수 변화(주식수 변화 없음으로 둔 유형 확인)
    const msRows = ksd.data["merger-split"] ?? [], mt = new Map<string, { n: number; chg: number }>();
    for (const r of msRows) { const s = h.byCode.get(r.sht_cd), d = isoOf(r.list_dt); if (!s || !d || d < "2010-01-05" || d > "2017-01-31") continue; const p = lastIdxBefore(s, d); if (p < 0 || p + 1 >= s.dates.length) continue; const b = shTrue(s, p); let a = shTrue(s, p + 1); for (let j = 0; j < H01_EVENT_LOOKAHEAD_ROWS && p + 1 + j < s.dates.length; j++) { const x = shTrue(s, p + 1 + j); if (Math.abs(x / b - 1) > 1e-4) { a = x; break; } } const e = mt.get(r.merge_type) ?? { n: 0, chg: 0 }; e.n++; if (Math.abs(a / b - 1) > H01_EVENT_MATCH_TOL) e.chg++; mt.set(r.merge_type, e); }
    console.log(`합병분할 유형별 효력일 전후 실제 주식수 변화(±${H01_EVENT_MATCH_TOL * 100}% 넘음, sht_cd 기준): ${[...mt.entries()].map(([t, e]) => `${t} ${e.chg}/${e.n}`).join(" · ")}`);
  }
  if (mode !== "h01gate") return;

  // ---- 관문 대조(gate §1·§2·§5) — 이벤트 해석은 §6 점검 기록의 KSD_OPT_GATE ----
  const byCodeEv = evOf(KSD_OPT_GATE);
  const ct = await loadJson<{ kind: { code: string; name: string; date: string; reason: string }[]; ctpf: Record<string, Row> }>("ctpf_20100101_20161231.json");
  const kindBy = new Map<string, { date: string }[]>(); for (const x of ct.kind) (kindBy.get(x.code) ?? kindBy.set(x.code, []).get(x.code) as { date: string }[]).push(x);
  interface Anc { shares: number; date: string; src: "alive" | "delisted" }
  const anc = new Map<string, Anc>(), noAnc = new Map<string, string>();
  for (const s of h.stocks) {
    const a = lastIdxAtOrBefore(s, H01_GATE_ANCHOR);
    if (a < 0) continue;
    if (s.last >= H01_GATE_ANCHOR) { if (s.dates[a] >= H01_GATE_ANCHOR_MIN_ROW) anc.set(s.code, { shares: shTrue(s, a), date: s.dates[a], src: "alive" }); else noAnc.set(s.code, "살아 있으나 기준 행이 오래됨"); continue; }
    const info = ct.ctpf[s.code], kd = (kindBy.get(s.code) ?? []).find((x) => { const dd = (Date.parse(x.date) - Date.parse(s.last)) / DAY; return dd >= 0 && dd <= H01_DELIST_MATCH_DAYS; });
    const ab = isoOf(info?.scts_mket_lstg_abol_dt || info?.lstg_abol_dt);
    if (!kd) { noAnc.set(s.code, "KIND 유가증권 폐지 목록에 없음(코스닥·이전 등)"); continue; }
    if (!info || !ab || Math.abs(Date.parse(ab) - Date.parse(kd.date)) / DAY > H01_DELIST_MATCH_DAYS) { noAnc.set(s.code, "KIS 폐지일 불일치·없음(코드 재사용 등)"); continue; }
    const sh = num(info.lstg_stqt);
    if (!(sh > 0)) { noAnc.set(s.code, "KIS 상장주수 없음"); continue; }
    anc.set(s.code, { shares: sh, date: s.last, src: "delisted" });
  }
  // 종목별 효력일 내림차순 이벤트 → 구간별 주식수
  const bpOf = new Map<string, { e: string; before: number }[]>();
  const sharesAt = (code: string, d: string): number => {
    const a = anc.get(code); if (!a) return Number.NaN;
    let bp = bpOf.get(code);
    if (!bp) {
      bp = []; let cur = a.shares;
      const es = (byCodeEv.get(code) ?? []).filter((e) => e.date <= a.date).sort((x, y) => (x.date < y.date ? 1 : -1));
      for (const e of es) { cur = Number.isFinite(cur) && Number.isFinite(e.v) ? back(cur, e) : Number.NaN; if (!(cur > 0)) cur = Number.NaN; bp.push({ e: e.date, before: cur }); }
      bpOf.set(code, bp);
    }
    if (d > a.date) return Number.NaN;
    let v = a.shares;
    for (const x of bp) { if (x.e > d) v = x.before; else break; }
    return v;
  };
  const evBetween = (code: string, d: string): boolean => { const a = anc.get(code); return !!a && (byCodeEv.get(code) ?? []).some((e) => e.date > d && e.date <= a.date); };
  const mes = h.monthEnds.filter((d) => d >= H01_GATE_FROM && d <= H01_GATE_TO);
  const candsAt = (d: string): S[] => { const m = k.membAt(d); if (!m) return []; return h.stocks.filter((s) => s.idx.has(d) && m.get(s.code) === "KOSPI" && !k.excluded.has(s.code)); };
  const ever = new Set<string>(); for (const d of mes) for (const s of candsAt(d)) ever.add(s.code);
  const ancStat = { alive: 0, delisted: 0, none: 0 }, noWhy = new Map<string, number>();
  for (const c of ever) { const a = anc.get(c); if (a) ancStat[a.src]++; else { ancStat.none++; const w = noAnc.get(c) ?? "기준 행 없음"; noWhy.set(w, (noWhy.get(w) ?? 0) + 1); } }
  console.log(`\n=== [H01-GATE] 상장주식수 재구성 대조 관문(월말 ${mes.length}개 ${mes[0]}~${mes[mes.length - 1]}; 기준 ${H01_GATE_ANCHOR}; holdout-2001-gate.md 대조 전 고정) ===`);
  console.log(`대조 기간 월말 K200P 후보에 한 번이라도 든 코스피 종목 ${ever.size}개: 기준값 살아 있는 종목 ${ancStat.alive} · 폐지 종목(KIS 상장주수) ${ancStat.delisted} · 없음 ${ancStat.none}(${[...noWhy.entries()].map(([w, n]) => `${w} ${n}`).join(", ")})`);
  const ov: number[] = [], coreOk: boolean[] = [], coreBad: string[] = [];
  const cat = new Map<string, Map<string, { n: number; r: number[] }>>(); // 유형 → 종목 → 월 수·주식수 비
  const addCat = (c: string, code: string, r: number): void => { const m = cat.get(c) ?? new Map(); cat.set(c, m); const e = m.get(code) ?? { n: 0, r: [] }; e.n++; if (Number.isFinite(r)) e.r.push(r); m.set(code, e); };
  for (const d of mes) {
    const cs = candsAt(d);
    const tr = [...cs].sort((a, b) => b.mcapRow[a.idx.get(d) as number] - a.mcapRow[b.idx.get(d) as number] || (a.code < b.code ? -1 : 1));
    const rc = cs.map((s) => ({ s, v: s.raw[s.idx.get(d) as number] * sharesAt(s.code, d) })).filter((x) => Number.isFinite(x.v)).sort((a, b) => b.v - a.v || (a.s.code < b.s.code ? -1 : 1)).map((x) => x.s);
    const T = tr.slice(0, 200), R = rc.slice(0, 200), Rs = new Set(R.map((s) => s.code)), Ts = new Set(T.map((s) => s.code));
    ov.push(T.filter((s) => Rs.has(s.code)).length / Math.max(T.length, 1));
    const t2 = T.slice(0, 2).map((s) => s.code).sort().join(), r2 = R.slice(0, 2).map((s) => s.code).sort().join();
    coreOk.push(t2 === r2); if (t2 !== r2) coreBad.push(`${d} 실제 ${T.slice(0, 3).map((s) => nm(s.code)).join("·")} / 재구성 ${R.slice(0, 3).map((s) => nm(s.code)).join("·")}`);
    for (const s of [...T.filter((x) => !Rs.has(x.code)), ...R.filter((x) => !Ts.has(x.code))]) {
      const i = s.idx.get(d) as number, ratio = sharesAt(s.code, d) / shTrue(s, i);
      const c = !anc.has(s.code) ? "A 기준값 없음" : !Number.isFinite(ratio) ? "A 기준값 없음(풀기 중 0 이하)" : Math.abs(ratio - 1) > H01_SHARE_ERR_TOL ? (evBetween(s.code, d) ? "C 오차 > 5%, 이벤트 있음" : "B 오차 > 5%, 이벤트 없음(전환·소각 등 누락 추정)") : "D 오차 ≤ 5%(순위 경계)";
      addCat(c, s.code, ratio);
    }
  }
  // 날마다 상위 2(정보용)
  let dN = 0, dOk = 0;
  for (const d of h.CAL.filter((x) => x >= H01_GATE_FROM && x <= H01_GATE_TO)) {
    const cs = candsAt(d); let t1: S | null = null, t2: S | null = null, r1: { s: S; v: number } | null = null, r2: { s: S; v: number } | null = null;
    for (const s of cs) { const i = s.idx.get(d) as number, m = s.mcapRow[i], v = s.raw[i] * sharesAt(s.code, d);
      if (!t1 || m > t1.mcapRow[t1.idx.get(d) as number]) { t2 = t1; t1 = s; } else if (!t2 || m > t2.mcapRow[t2.idx.get(d) as number]) t2 = s;
      if (Number.isFinite(v)) { if (!r1 || v > r1.v) { r2 = r1; r1 = { s, v }; } else if (!r2 || v > r2.v) r2 = { s, v }; } }
    if (!t1 || !t2) continue; dN++;
    if (r1 && r2 && [t1.code, t2.code].sort().join() === [r1.s.code, r2.s.code].sort().join()) dOk++;
  }
  const mean = ov.reduce((a, b) => a + b, 0) / ov.length, worst = Math.min(...ov), core = coreOk.filter(Boolean).length / coreOk.length;
  const g1 = mean >= H01_GATE_OVERLAP_MEAN_MIN, g2 = worst >= H01_GATE_OVERLAP_WORST_MIN, g3 = core >= H01_GATE_CORE_MATCH_MIN;
  console.log(`| 관문 | 기준 | 결과 | 판정 |\n|---|---|---|---|\n| G1 K200P 겹침 평균 | ≥ ${H01_GATE_OVERLAP_MEAN_MIN * 100}% | ${f2(mean * 100)}% | ${g1 ? "통과" : "실패"} |\n| G2 K200P 겹침 최악 월 | ≥ ${H01_GATE_OVERLAP_WORST_MIN * 100}% | ${f2(worst * 100)}%(${mes[ov.indexOf(worst)]}) | ${g2 ? "통과" : "실패"} |\n| G3 코어 상위 2 일치 | ≥ ${H01_GATE_CORE_MATCH_MIN * 100}% | ${f2(core * 100)}%(${coreOk.filter(Boolean).length}/${coreOk.length}) | ${g3 ? "통과" : "실패"} |`);
  console.log(`**관문 ${g1 && g2 && g3 ? "통과" : "실패"}** | 정보용: 날마다 코어 상위 2 일치 ${f2((dOk / Math.max(dN, 1)) * 100)}%(${dOk}/${dN}) | 연도별 겹침 평균: ${[...new Set(mes.map((d) => d.slice(0, 4)))].map((y) => { const a = ov.filter((_, i) => mes[i].startsWith(y)); return `${y} ${f2((a.reduce((x, z) => x + z, 0) / a.length) * 100)}%`; }).join(" · ")}`);
  console.log(`코어 상위 2 불일치 월(${coreBad.length}개): ${coreBad.slice(0, 20).join(" | ")}`);
  console.log("\n어긋난 종목 유형(월말 K200P 실제·재구성 차집합의 종목·월)\n| 유형 | 종목·월 | 종목 수 | 대표 종목(월 수, 재구성 ÷ 실제 주식수 중앙값) |\n|---|---|---|---|");
  for (const [c, m] of [...cat.entries()].sort()) { const top = [...m.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 10); const med = (r: number[]): string => { if (!r.length) return "-"; const x = [...r].sort((a, b) => a - b); return x[Math.floor(x.length / 2)].toFixed(3); }; console.log(`| ${c} | ${[...m.values()].reduce((a, e) => a + e.n, 0)} | ${m.size} | ${top.map(([code, e]) => `${nm(code)}(${code}) ${e.n}개월 ${med(e.r)}`).join(", ")} |`); }
}
