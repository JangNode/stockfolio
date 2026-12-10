/**
 * [임시 연구 — 병합 금지] 자동 회차 18 데이터 수집(사용자 승인 2026-12-10, PROTOCOL §9-3 한도). 문서: docs/research/r18-data-probe.md.
 * R18_MODE=credit: KIS 국내주식 신용잔고 일별추이(FHPST04760000, 결제일 기준 한 번에 30건). 2011-01~ 월말 K200P(PIT)에 든 종목, 편입 월 구간(공백 2개월 이하 병합)
 *   [첫 월말 − 45일, 마지막 월말 + 5일]을 결제일 역순으로 이어 받는다. 칸: 종목·매매일·결제일·융자 잔고 주수·잔고율·공여율.
 * R18_MODE=loan: KIS 종목별 일별 대차거래추이(HHPST074500C0, 한 번에 100건). 같은 구간(시작은 LOAN_FROM 이후), 칸: 종목·일자·대차 잔고 주수·잔고 금액.
 * R18_MODE=export: 한국은행 ECOS 수출금액지수(403Y001) 월간 상위 품목(코드 6자 이하) 2010-01~ + 관세청 수출금액 합계(901Y092/E100), KDI 경제정보센터 자료 목록에서
 *   한국은행 "무역지수" 보도자료의 공표일(대상 월 → 공표일) 표. ECOS 호출 약 50, 웹 약 8(robots 허용 확인됨). 저장 research/r18/export.parquet·export_release.parquet.
 * R18_MODE=check: 저장본 요약·생존 편향 점검(외부 호출 0).
 * 이어받기: research/r18/{credit,loan}.parquet + done.json(완료 구간·누적 호출). KIS 회차 5만·한 실행 3만 호출·270분 이내, KST 14:00~15:40 호출 금지(대기).
 * 연구 DB 쓰기 0(KIS 토큰 행 갱신만), 키 값 출력 없음, 필요한 칸만 저장.
 */
import { kisGetForResearch } from "@/lib/kis";
import { encodeTable, decodeTable, downloadBuf, uploadBuf, storageUsage, MiB, kstTime, type ColDef, type Row } from "@/lib/nBookStore";
import { loadHarness, loadK200P, SNAP_END, storageLine } from "./researchHarness";
import { R18_UNIV_FROM, R18_LOAN_FROM, R18_SEG_GAP_MONTHS, R18_SEG_PRE_DAYS, R18_SEG_POST_DAYS } from "@/lib/autoRound18Config";

const PREFIX = "research/r18";
const F_EX = `${PREFIX}/export.parquet`, F_EXR = `${PREFIX}/export_release.parquet`;
const F_CR = `${PREFIX}/credit.parquet`, F_LN = `${PREFIX}/loan.parquet`, F_DONE = `${PREFIX}/done.json`;
const QT = "/uapi/domestic-stock/v1/quotations";
/** 사전 승인 KIS 회차 5만 · 한 실행 3만 · 270분(PROTOCOL §9-3). */
const ROUND_CAP = 50_000, RUN_CAP = 30_000, RUN_MINUTES = 270;
const CR_COLS: ColDef[] = ["code", "deal", "stlm", "rmnd_stcn", "rmnd_rate", "gvrt"].map((name) => ({ name, type: "STRING" as const }));
const LN_COLS: ColDef[] = ["code", "dt", "rmnd_stcn", "rmnd_amt"].map((name) => ({ name, type: "STRING" as const }));
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const blockedNow = (): boolean => { const k = new Date(Date.now() + 9 * 3600_000), m = k.getUTCHours() * 60 + k.getUTCMinutes(); return m >= 14 * 60 && m < 15 * 60 + 40; };
const t8 = (s: string): number => Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8));
const d8 = (t: number): string => new Date(t).toISOString().slice(0, 10).replace(/-/g, "");
const iso8 = (d: string): string => d.replace(/-/g, "");
interface Done { segs: string[]; calls: number; runs: number; empty: number; fail: number }

/** 종목별 편입 구간: 월말 K200P 편입 월을 공백 R18_SEG_GAP_MONTHS개월 이하면 병합, [첫 월말 − PRE일, min(마지막 월말 + POST일, 가격 마지막 날)]. */
async function segments(): Promise<{ code: string; s: string; e: string }[]> {
  const h = await loadHarness(), { kAt } = await loadK200P(h);
  const mes = h.monthEnds.filter((d) => d >= R18_UNIV_FROM), byCode = new Map<string, number[]>();
  mes.forEach((d, k) => { for (const st of kAt(d)) { const a = byCode.get(st.code) ?? []; a.push(k); byCode.set(st.code, a); } });
  const out: { code: string; s: string; e: string }[] = [];
  for (const [code, ks] of [...byCode].sort()) {
    const last = h.byCode.get(code)?.last ?? mes[mes.length - 1];
    let a = ks[0], b = ks[0];
    const push = (): void => { const s = d8(t8(iso8(mes[a])) - R18_SEG_PRE_DAYS * 86_400_000), e0 = d8(t8(iso8(mes[b])) + R18_SEG_POST_DAYS * 86_400_000), e = e0 < iso8(last) ? e0 : iso8(last); out.push({ code, s, e }); };
    for (const k of ks.slice(1)) { if (k - b <= R18_SEG_GAP_MONTHS + 1) b = k; else { push(); a = k; b = k; } }
    push();
  }
  return out;
}

async function collect(kind: "credit" | "loan"): Promise<void> {
  const t0 = Date.now(), segs = (await segments()).map((x) => kind === "loan" ? { ...x, s: x.s < R18_LOAN_FROM ? R18_LOAN_FROM : x.s } : x).filter((x) => x.s <= x.e);
  const db = await downloadBuf(F_DONE), done: Done = db ? (JSON.parse(Buffer.from(db).toString("utf-8")) as Done) : { segs: [], calls: 0, runs: 0, empty: 0, fail: 0 };
  const doneSet = new Set(done.segs), F = kind === "credit" ? F_CR : F_LN, COLS = kind === "credit" ? CR_COLS : LN_COLS;
  const b = await downloadBuf(F), rows: Row[] = b ? await decodeTable(b) : [];
  const seen = new Set(rows.map((r) => `${r.code}|${kind === "credit" ? r.deal : r.dt}`));
  const before = await storageUsage();
  done.runs++;
  console.log(`${kind}: 구간 ${segs.length}개(종목 ${new Set(segs.map((x) => x.code)).size}), 완료 ${segs.filter((x) => doneSet.has(`${kind}|${x.code}|${x.s}|${x.e}`)).length}, 누적 호출 ${done.calls} | 회차 상한 ${ROUND_CAP}, 실행 상한 ${RUN_CAP}·${RUN_MINUTES}분 | Storage ${(before.total / MiB).toFixed(2)} MiB`);
  let n = 0, stop = "전체 처리 완료";
  const flush = async (): Promise<void> => { done.segs = [...doneSet]; await uploadBuf(F, encodeTable(COLS, rows)); await uploadBuf(F_DONE, Buffer.from(JSON.stringify(done))); console.log(`  저장: ${rows.length}행, 이번 호출 ${n}, 누적 ${done.calls}, 완료 구간 ${doneSet.size}, KST ${kstTime()}`); };
  outer: for (const sg of segs) {
    const key = `${kind}|${sg.code}|${sg.s}|${sg.e}`;
    if (doneSet.has(key)) continue;
    let cur = sg.e;
    for (;;) {
      if (n >= RUN_CAP) { stop = `실행 상한 ${RUN_CAP}호출`; break outer; }
      if (done.calls >= ROUND_CAP) { stop = `회차 상한 ${ROUND_CAP}호출`; break outer; }
      if ((Date.now() - t0) / 60_000 > RUN_MINUTES) { stop = `실행 시간 ${RUN_MINUTES}분`; break outer; }
      while (blockedNow()) { console.log(`  [대기] KST ${kstTime()} 호출 금지 시간대`); await sleep(60_000); }
      let out: Record<string, string>[] | null = null;
      for (let a = 0; a < 3 && out === null; a++) {
        try {
          const j = kind === "credit"
            ? await kisGetForResearch(`${QT}/daily-credit-balance`, "FHPST04760000", { FID_COND_MRKT_DIV_CODE: "J", FID_COND_SCR_DIV_CODE: "20476", FID_INPUT_ISCD: sg.code, FID_INPUT_DATE_1: cur })
            : await kisGetForResearch(`${QT}/daily-loan-trans`, "HHPST074500C0", { MRKT_DIV_CLS_CODE: "3", MKSC_SHRN_ISCD: sg.code, START_DATE: sg.s, END_DATE: cur, CTS: "" });
          out = ((kind === "credit" ? j.output : j.output1) as Record<string, string>[] | undefined) ?? [];
        } catch { await sleep(2000 * (a + 1)); }
        n++; done.calls++;
      }
      if (out === null) { done.fail++; if (done.fail >= 30) { stop = "실패 누적 30회"; break outer; } break; }
      if (!out.length) { done.empty++; break; }
      let minD = "99999999";
      for (const r of out) {
        if (kind === "credit") {
          const row = { code: sg.code, deal: r.deal_date ?? "", stlm: r.stlm_date ?? "", rmnd_stcn: r.whol_loan_rmnd_stcn ?? "", rmnd_rate: r.whol_loan_rmnd_rate ?? "", gvrt: r.whol_loan_gvrt ?? "" };
          if (!/^\d{8}$/.test(row.stlm)) continue;
          if (row.stlm < minD) minD = row.stlm;
          if (row.stlm < sg.s || seen.has(`${row.code}|${row.deal}`)) continue;
          seen.add(`${row.code}|${row.deal}`); rows.push(row);
        } else {
          const row = { code: sg.code, dt: r.bsop_date ?? "", rmnd_stcn: r.rmnd_stcn ?? "", rmnd_amt: r.rmnd_amt ?? "" };
          if (!/^\d{8}$/.test(row.dt)) continue;
          if (row.dt < minD) minD = row.dt;
          if (seen.has(`${row.code}|${row.dt}`)) continue;
          seen.add(`${row.code}|${row.dt}`); rows.push(row);
        }
      }
      const full = out.length >= (kind === "credit" ? 30 : 100);
      if (minD <= sg.s || minD >= cur || (kind === "loan" && !full)) break;
      cur = d8(t8(minD) - 86_400_000);
      if (cur < sg.s) break;
      if (n % 1000 === 0) await flush();
    }
    doneSet.add(key);
  }
  await flush();
  const after = await storageUsage();
  console.log(`\n=== ${kind} 수집 결과 ===\n| 항목 | 값 |\n|---|---|\n| 이번 실행 KIS 호출 | ${n} |\n| 누적 호출(회차) | ${done.calls} |\n| 빈 응답 누적 | ${done.empty} |\n| 실패 누적 | ${done.fail} |\n| 정지 사유 | ${stop} |\n| 완료 구간 | ${segs.filter((x) => doneSet.has(`${kind}|${x.code}|${x.s}|${x.e}`)).length} / ${segs.length} |\n| 행 | ${rows.length} |\n| Storage 전→후 | ${(before.total / MiB).toFixed(2)} → ${(after.total / MiB).toFixed(2)} MiB |\n${storageLine()} | 연구 DB 쓰기 0(KIS 토큰 행 갱신만) | 키 값 출력 없음`);
}

async function exportData(): Promise<void> {
  const ek = process.env.ECOS_API_KEY ?? "";
  if (!ek) throw new Error("ECOS_API_KEY 없음");
  const E = "https://ecos.bok.or.kr/api", mask = (x: string): string => x.split(ek).join("***");
  let ecos = 0, webN = 0;
  const get = async (u: string): Promise<Record<string, unknown>> => { ecos++; const r = await fetch(u); const t = await r.text(); await sleep(400); try { return JSON.parse(t) as Record<string, unknown>; } catch { throw new Error(`ECOS 비JSON: ${mask(t).slice(0, 200)}`); } };
  const il = await get(`${E}/StatisticItemList/${ek}/json/kr/1/1000/403Y001`);
  const items = (((il.StatisticItemList as Record<string, unknown> | undefined)?.row ?? []) as { ITEM_CODE: string; ITEM_NAME: string; CYCLE: string; P_ITEM_CODE: string | null }[]).filter((x) => x.CYCLE === "M" && x.ITEM_CODE.length <= 6);
  const rows: Row[] = [];
  for (const it of [...items.map((x) => ({ stat: "403Y001", item: x.ITEM_CODE, name: x.ITEM_NAME, parent: x.P_ITEM_CODE ?? "" })), { stat: "901Y092", item: "E100", name: "수출금액 합계(천달러)", parent: "" }]) {
    const j = await get(`${E}/StatisticSearch/${ek}/json/kr/1/1000/${it.stat}/M/201001/202611/${it.item}`);
    const rr = ((j.StatisticSearch as Record<string, unknown> | undefined)?.row ?? []) as { TIME: string; DATA_VALUE: string }[];
    for (const r of rr) rows.push({ stat: it.stat, item: it.item, name: it.name, parent: it.parent, ym: r.TIME, v: r.DATA_VALUE });
    console.log(`  ${it.stat}/${it.item} ${it.name}(상위 ${it.parent || "-"}): ${rr.length}행 ${rr[0]?.TIME ?? "-"}~${rr[rr.length - 1]?.TIME ?? "-"}`);
  }
  await uploadBuf(F_EX, encodeTable(["stat", "item", "name", "parent", "ym", "v"].map((name) => ({ name, type: "STRING" as const })), rows));
  // 공표일: KDI 경제정보센터 자료 목록(robots.txt "Allow: /")에서 한국은행 무역지수 보도자료 제목·게시일
  const rel = new Map<string, { d: string; title: string }>();
  for (let pg = 1; pg <= 9; pg++) {
    webN++;
    const r = await fetch(`https://eiec.kdi.re.kr/policy/materialList.do?pg=${pg}&pp=40&search_txt=%EB%AC%B4%EC%97%AD%EC%A7%80%EC%88%98`, { headers: { "User-Agent": "Mozilla/5.0 (research; stockfolio)" } });
    const t = (await r.text()).replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
    const re = /(\d{4})년\s*(\d{1,2})월\s*((?:수출입물가지수 및 )?무역지수(?: 및 교역조건)?(?:\s*\(잠정\))?)\s*한국은행\s*(\d{4})\.(\d{2})\.(\d{2})/g; // 2023-08 이전 제목은 "(잠정)" 없음(KDI 목록 점검 run 48472428635)
    let m: RegExpExecArray | null, k = 0;
    while ((m = re.exec(t))) { k++; const ym = `${m[1]}${m[2].padStart(2, "0")}`, d = `${m[4]}-${m[5]}-${m[6]}`; const prev = rel.get(ym); if (!prev || d < prev.d) rel.set(ym, { d, title: m[3] }); }
    console.log(`  KDI 목록 ${pg}쪽: HTTP ${r.status}, 무역지수 잠정 보도 ${k}건`);
    await sleep(1500);
    if (!k && pg > 1) break;
  }
  const rr2: Row[] = [...rel].sort().map(([ym, x]) => ({ ym, released: x.d, title: x.title }));
  await uploadBuf(F_EXR, encodeTable(["ym", "released", "title"].map((name) => ({ name, type: "STRING" as const })), rr2));
  const lag = rr2.map((x) => { const y = Number(String(x.ym).slice(0, 4)), mo = Number(String(x.ym).slice(4)); const me = Date.UTC(y, mo, 0); return Math.round((Date.parse(String(x.released)) - me) / 86_400_000); });
  console.log(`\n=== 수출 자료 저장 === ECOS 행 ${rows.length}(품목 ${items.length + 1}) | 공표일 표 ${rr2.length}개월 ${rr2[0]?.ym ?? "-"}~${rr2[rr2.length - 1]?.ym ?? "-"} | 월말→공표 일수 최소 ${Math.min(...lag)} · 중앙 ${[...lag].sort((a, b) => a - b)[lag.length >> 1]} · 최대 ${Math.max(...lag)}`);
  const missing: string[] = []; for (let y = 2010; y <= 2026; y++) for (let mo = 1; mo <= 12; mo++) { const ym = `${y}${String(mo).padStart(2, "0")}`; if (ym > "202609") break; if (!rel.has(ym)) missing.push(ym); }
  console.log(`공표일 없는 월(2010-01~2026-09): ${missing.length}개 ${missing.slice(0, 40).join(",")} | ECOS 호출 ${ecos} · 웹 ${webN} | ${storageLine()} | 키 비출력`);
}

async function check(): Promise<void> {
  const h = await loadHarness(), { kAt } = await loadK200P(h);
  for (const [kind, F, dk] of [["credit", F_CR, "stlm"], ["loan", F_LN, "dt"]] as const) {
    const b = await downloadBuf(F);
    if (!b) { console.log(`${kind}: 저장본 없음`); continue; }
    const rows = await decodeTable(b), byCode = new Map<string, string[]>();
    for (const r of rows) { const a = byCode.get(String(r.code)) ?? []; a.push(String(r[dk])); byCode.set(String(r.code), a); }
    for (const a of byCode.values()) a.sort();
    const ds = rows.map((r) => String(r[dk])).sort();
    console.log(`\n=== ${kind} 저장본: ${rows.length}행, 종목 ${byCode.size}, ${dk} ${ds[0]}~${ds[ds.length - 1]} ===`);
    const from = kind === "loan" ? `${R18_LOAN_FROM.slice(0, 4)}-${R18_LOAN_FROM.slice(4, 6)}-${R18_LOAN_FROM.slice(6)}` : R18_UNIV_FROM;
    const yr = new Map<string, [number, number, number, number]>();
    for (const d of h.monthEnds) {
      if (d < from) continue;
      const dd = iso8(d), lo = d8(t8(dd) - 20 * 86_400_000), e = yr.get(d.slice(0, 4)) ?? [0, 0, 0, 0];
      for (const st of kAt(d)) { const a = byCode.get(st.code) ?? [], ok = a.some((x) => x <= dd && x >= lo), gone = st.last < h.dataEnd; e[0]++; if (ok) e[1]++; if (gone) { e[2]++; if (ok) e[3]++; } }
      yr.set(d.slice(0, 4), e);
    }
    console.log(`월말 K200P 종목-월 중 직전 20일 안 행 있음 %(소멸 예정 종목만 %): ${[...yr].map(([y, e]) => `${y} ${((e[1] / e[0]) * 100).toFixed(1)}(${e[2] ? ((e[3] / e[2]) * 100).toFixed(1) : "-"})`).join(" · ")}`);
    const vals = rows.map((r) => Number(kind === "credit" ? r.rmnd_rate : r.rmnd_stcn)).filter(Number.isFinite).sort((a, b2) => a - b2);
    console.log(`${kind === "credit" ? "잔고율 %" : "대차 잔고 주수"} 분위(p1·p50·p99·최대): ${[0.01, 0.5, 0.99].map((p) => vals[Math.floor(p * (vals.length - 1))]).join(" · ")} · ${vals[vals.length - 1]}`);
  }
  console.log(`\n${storageLine()} | 외부 호출 0`);
}

async function main(): Promise<void> {
  if (!SNAP_END || process.env.PARQUET_CACHE_FROZEN !== "1") throw new Error("고정 스냅샷 모드가 아니면 실행하지 않는다");
  const MODE = (process.env.R18_MODE ?? "").trim();
  console.log(`회차 18 수집 ${MODE} 시작 ${new Date().toISOString()} | 저장 Storage ${PREFIX}, 키 비출력`);
  if (MODE === "credit" || MODE === "loan") await collect(MODE); else if (MODE === "export") await exportData(); else if (MODE === "check") await check(); else throw new Error("R18_MODE=credit|loan|export|check 필요");
}
main().catch((e) => { console.error(e); process.exit(1); });
