/**
 * [임시 연구 — 병합 금지] BID1 개찰 1순위 수집(docs/research/award-prereg.md, PROTOCOL §9-16). 성과 계산 없음, 연구 DB 쓰기 0.
 * 개찰결과 목록(물품·공사·용역)을 입력일시 7일 창으로 받아 (1) K200P 이력 회사의 1순위 행 (2) DART 대조용 30억 원 이상 행(공고명·수요기관)을 분기별 gzip으로 비공개 Storage에 둔다.
 * IDS="try"      : 검색조건 판(PPSSrch)의 기간 제한과 2009~2013년 자료 유무만 본다(20건 안팎).
 * IDS="run A B…" : 분기(예 2025Q3)를 준 순서대로, 끝나면 최근 분기부터 거꾸로 이어서 받는다. 이미 받은 주는 건너뛴다. 하루 상한에 닿으면 자정까지 30분 안쪽일 때만 기다렸다가 잇는다.
 * 대표자 이름은 저장·출력하지 않는다. K200P가 아닌 회사의 사업자번호는 해시만 둔다. 키가 든 주소는 출력하지 않는다.
 */
import { createHash } from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";
import { downloadBuf, uploadBuf } from "@/lib/nBookStore";
import { G2B_DAY_CAP, g2b, hasG2bKey, loadCalls, saveCalls, usedToday, type G2bRes } from "@/lib/g2bApi";

const S = "ScsbidInfoService" as const, OPS = ["Thng", "Cnstwk", "Servc"] as const, NAMES = ["물품", "공사", "용역"], PAGE = 999, DAY = 86400e3;
/** 첫 창은 START 이후 첫 수요일(주 경계는 2014-01-01 기준으로 고정), 끝은 연구 자료 마지막 날. */
const ANCHOR = Date.parse("2014-01-01"), START = process.env.AWARD_START ?? "2014-01-01", END = "2026-10-26";
const BIG = 3e9, NAME_MAX = 80, RUN_MS = 285 * 60e3, NEAR_MS = 30 * 60e3, LATE_RESET = 6; // 30억 = K200P 공공기관 계약 공시의 최소 금액(36억)보다 낮은 값
interface Cell { total: number; pages: number; rows: number; use: number; noBiz: number; noAmt: number; unit: number; unitAmt: number; amt: number }
/** c 업무(0 물품 1 공사 2 용역) · k 공고|차수|분류|재입찰 · b 사업자번호(K200P 이력) 또는 해시 · a 1순위 투찰금액 · o 개찰일시 · i 입력일시 · n 공고명 · g 수요기관 */
export interface AwardRow { c: number; k: string; b: string; a: number; o: string; i: string; n: string; g: string }
export interface QFile { cells: Record<string, Cell>; mine: AwardRow[]; big: AwardRow[] }

const h40 = (v: string): string => createHash("sha1").update(v).digest("hex").slice(0, 10);
const ymd = (t: number): string => new Date(t).toISOString().slice(0, 10), q = (d: string): string => `${d.slice(0, 4)}Q${Math.ceil(Number(d.slice(5, 7)) / 3)}`;
const fileOf = (x: string): string => `research/g2b/open/${x}.json.gz`;
const isUnit = (n: string): boolean => /단가/.test(n);
const kst = (): Date => new Date(Date.now() + 9 * 3600e3);
const toMidnight = (): number => { const d = kst(); return DAY - ((d.getUTCHours() * 60 + d.getUTCMinutes()) * 60 + d.getUTCSeconds()) * 1000; };

async function call(op: string, p: Record<string, string | number>): Promise<G2bRes> {
  for (let a = 0; ; a++) {
    const r = await g2b(S, op, p); if (r.code === "00") return r;
    if (r.code !== "22" || a >= LATE_RESET) throw new Error(`${op} 코드 ${r.code} ${r.msg.slice(0, 80)}`);
    console.log(`  한도 응답(코드 22, 우리 집계 ${usedToday(S)}건) — 10분 뒤 다시`); await new Promise((x) => setTimeout(x, 600e3)); // 자정에 한꺼번에 풀리지 않을 수 있음
  }
}

/** K200P 이력 회사(2010-12~)의 사업자번호 */
async function members(): Promise<Set<string>> {
  const { loadHarness, loadK200P } = await import("./researchHarness"), h = await loadHarness(), { kAt } = await loadK200P(h), cb = await downloadBuf("research/g2b/corp.json"); if (!cb) throw new Error("사업자번호 표 없음");
  const corps = (JSON.parse(Buffer.from(cb).toString("utf-8")) as { corps: Record<string, { biz: string }> }).corps, out = new Set<string>(), miss = new Set<string>();
  for (const d of h.monthEnds) if (d >= "2010-12-01" && d >= START.slice(0, 7)) for (const { code } of kAt(d)) { const b = corps[code]?.biz ?? ""; if (/^\d{10}$/.test(b)) out.add(b); else miss.add(code); }
  console.log(`K200P 이력 사업자번호 ${out.size}개 · 번호 없는 종목 ${miss.size}`); return out;
}

function toRow(c: number, r: Record<string, unknown>): { row: AwardRow; first: boolean } | null {
  if (String(r.progrsDivCdNm ?? "") !== "개찰완료") return null;
  const m = /\^(\d*)\^[^^]*\^([\d.]*)\^/.exec(String(r.opengCorpInfo ?? "")), k = [r.bidNtceNo, r.bidNtceOrd, r.bidClsfcNo, r.rbidNo].map((v) => String(v ?? "")).join("|");
  return { first: !!m, row: { c, k, b: m?.[1] ?? "", a: Number(m?.[2] ?? 0), o: String(r.opengDt ?? ""), i: String(r.inptDt ?? ""), n: String(r.bidNtceNm ?? "").replace(/\s+/g, " ").trim().slice(0, NAME_MAX), g: String(r.dminsttNm ?? "").trim().slice(0, 30) } };
}

async function run(first: string[]): Promise<void> {
  const t0 = Date.now(), mem = await members(), weeks: string[] = []; for (let t = ANCHOR + Math.ceil((Date.parse(START) - ANCHOR) / (7 * DAY)) * 7 * DAY; t <= Date.parse(END); t += 7 * DAY) weeks.push(ymd(t));
  const qs = [...new Set(weeks.map(q))].sort().reverse(), order = [...first.filter((x) => qs.includes(x)), ...qs.filter((x) => !first.includes(x))];
  let doneAll = 0; const sum = { use: 0, mine: 0, big: 0 };
  for (const Q of order) {
    const ws = weeks.filter((w) => q(w) === Q), buf = await downloadBuf(fileOf(Q)), f: QFile = buf ? (JSON.parse(gunzipSync(Buffer.from(buf)).toString("utf-8")) as QFile) : { cells: {}, mine: [], big: [] }, before = Object.keys(f.cells).length;
    const save = async (): Promise<void> => { if (Object.keys(f.cells).length > before) await uploadBuf(fileOf(Q), gzipSync(Buffer.from(JSON.stringify(f)), { level: 9 })); await saveCalls(); };
    try {
      for (const w of ws.reverse()) {
        for (const [c, op] of OPS.entries()) {
          const key = `${w}|${c}`; if (f.cells[key]) continue;
          // 한 주·한 업무는 보통 1~4쪽. 상한에 걸리면 자정 가까울 때만 기다린다.
          if (usedToday(S) + 5 > G2B_DAY_CAP[S]) { const left = toMidnight(); if (left > NEAR_MS || Date.now() - t0 + left > RUN_MS) { console.log(`오늘 상한 가까움(${usedToday(S)}/${G2B_DAY_CAP[S]}) — 멈춤`); return; } await save(); console.log(`오늘 상한 가까움(${usedToday(S)}) — 자정까지 ${Math.round(left / 60e3)}분 기다림`); await new Promise((x) => setTimeout(x, left + 90e3)); }
          if (Date.now() - t0 > RUN_MS) { console.log("실행 시간 상한 — 멈춤"); return; }
          const a = w.replace(/-/g, ""), b = ymd(Math.min(Date.parse(w) + 6 * DAY, Date.parse(END))).replace(/-/g, ""), rows: Record<string, unknown>[] = []; let total = 0, pages = 0;
          do { const r = await call(`getOpengResultListInfo${op}`, { inqryDiv: 1, inqryBgnDt: `${a}0000`, inqryEndDt: `${b}2359`, pageNo: ++pages, numOfRows: PAGE }); total = r.total; rows.push(...r.items); if (!r.items.length) break; } while (rows.length < total);
          if (rows.length !== total) { console.log(`  ${key}: 전체 ${total}건 중 ${rows.length}행 — 이 칸은 다음에 다시 받음`); continue; }
          const L = rows.map((r) => toRow(c, r)).filter((x): x is { row: AwardRow; first: boolean } => x !== null), U = L.filter((x) => isUnit(x.row.n));
          f.cells[key] = { total, pages, rows: rows.length, use: L.length, noBiz: L.filter((x) => !/^\d{10}$/.test(x.row.b)).length, noAmt: L.filter((x) => !(x.row.a > 0)).length, unit: U.length, unitAmt: U.reduce((s, x) => s + x.row.a, 0), amt: L.reduce((s, x) => s + x.row.a, 0) };
          for (const { row } of L) { if (mem.has(row.b)) f.mine.push(row); if (row.a >= BIG) f.big.push(mem.has(row.b) ? row : { ...row, b: h40(row.b) }); }
        }
        await save();
      }
    } finally {
      await save(); const v = Object.values(f.cells), s = (g: (x: Cell) => number): number => v.reduce((x, y) => x + g(y), 0); sum.use += s((x) => x.use); sum.mine += f.mine.length; sum.big += f.big.length; doneAll += v.length;
      if (Object.keys(f.cells).length > before) console.log(`${Q}: 칸 ${v.length}/${ws.length * 3} · 전체 ${s((x) => x.total)} · 1순위 ${s((x) => x.use)} · 번호 없음 ${s((x) => x.noBiz)} · 금액 없음 ${s((x) => x.noAmt)} · 단가 ${s((x) => x.unit)}건(금액 ${((100 * s((x) => x.unitAmt)) / Math.max(1, s((x) => x.amt))).toFixed(1)}%) · K200P 행 ${f.mine.length} · 30억↑ ${f.big.length} · 오늘 ${usedToday(S)}건 · ${Math.round((Date.now() - t0) / 60e3)}분`);
    }
  }
  console.log(`전부 받음: 칸 ${doneAll}/${weeks.length * 3} · 1순위 ${sum.use} · K200P 행 ${sum.mine} · 30억↑ ${sum.big} (${NAMES.join("·")})`);
}

/** 기간 제한과 옛 자료 유무 확인. 자료는 저장하지 않는다. */
async function tryIt(): Promise<void> {
  const show = async (label: string, op: string, p: Record<string, string | number>): Promise<number> => { const r = await g2b(S, op, { pageNo: 1, numOfRows: 1, ...p }); console.log(`${label}: 코드 ${r.code} ${r.msg.slice(0, 40)} · 전체 ${r.total} · ${r.ms}ms`); return r.code === "00" ? r.total : -1; };
  const P = "getOpengResultListInfoCnstwkPPSSrch";
  await show("검색 판 7일 + 공고명 '도로'", P, { inqryDiv: 2, inqryBgnDt: "202011020000", inqryEndDt: "202011082359", bidNtceNm: "도로" });
  await show("검색 판 1년 + 공고명 '도로'", P, { inqryDiv: 2, inqryBgnDt: "202001010000", inqryEndDt: "202012312359", bidNtceNm: "도로" });
  await show("검색 판 1개월 + 공고명 '도로'", P, { inqryDiv: 2, inqryBgnDt: "202011010000", inqryEndDt: "202011302359", bidNtceNm: "도로" });
  await show("검색 판 7일 + 추정가격 100억 이상", P, { inqryDiv: 2, inqryBgnDt: "202011020000", inqryEndDt: "202011082359", presmptPrceBgn: 1e10 });
  for (let y = 2013; y >= 2009; y--) { const v: number[] = []; for (const op of OPS) v.push((await call(`getOpengResultListInfo${op}`, { inqryDiv: 1, inqryBgnDt: `${y}06100000`, inqryEndDt: `${y}06162359`, pageNo: 1, numOfRows: 1 })).total); console.log(`${y}년 6월 10~16일 건수 물품·공사·용역 ${v.join(" ")}`); if (v.every((x) => !x)) break; }
}

async function main(): Promise<void> {
  if (!hasG2bKey) throw new Error("DATA_GO_KR_KEY 없음");
  await loadCalls(); const ids = (process.env.IDS ?? "").trim().split(/\s+/); console.log(`오늘 이미 쓴 호출 ${usedToday(S)}/${G2B_DAY_CAP[S]} · ${ids.join(" ")}`);
  try { if (ids[0] === "try") await tryIt(); else if (ids[0] === "run") await run(ids.slice(1)); else throw new Error("IDS는 try 또는 run"); }
  finally { await saveCalls(); console.log(`오늘 쓴 호출 ${usedToday(S)}`); }
}
main().catch((e: Error) => { console.error(e.message.slice(0, 200)); process.exit(1); });
