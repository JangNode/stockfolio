/**
 * [임시 연구 — 병합 금지] 2001~2010 위성 신호 확인 검증 자료 수집(사전등록 docs/research/holdout-sig-prereg.md §1, 커밋 2fc6829 뒤).
 * HSIG_MODE=list: KRX 코스피 2010-01-04·2010-12-30 목록 ∪ KIND 유가증권 상장폐지 2000~2010 → 보통주 → KIS 주식기본조회 → research/hsig/list.json
 * HSIG_MODE=px:   목록 종목마다 KIS 일별 수정 시세 2000-01-01~(폐지일·2010-12-30) → 100종목씩 research/hsig/px_NN.json.gz(이미 있는 묶음은 건너뜀, 이어받기)
 * HSIG_MODE=idx:  KIS 코스피200(업종 2001) 2000-01-01~2010-12-30, 069500 원주가 2002-10-01~2010-12-30 → research/hsig/idx.json
 * 연구 DB 쓰기 0(KIS 토큰 행 갱신만), 키 값 출력 없음, KST 14:00~15:40·03:50~06:20 호출 금지(들어서면 끝난 묶음까지 저장하고 멈춤), Storage 700 MiB 전 멈춤.
 */
import { gzipSync } from "node:zlib";
import { kisGetForResearch } from "@/lib/kis";
import { uploadBuf, downloadBuf, storageUsage, nBucket, MiB } from "@/lib/nBookStore";
import { HSIG_PREFIX, HSIG_FROM, HSIG_TO, HSIG_KRX_LIST_DATES, HSIG_KIND_FROM, HSIG_KIND_TO, HSIG_CHUNK, HSIG_CONCURRENCY, HSIG_KIS_RUN_CAP, HSIG_RUN_MINUTES, HSIG_STORAGE_GUARD_MIB } from "@/lib/holdoutSigConfig";

type Row = Record<string, string>;
const T0 = Date.now(), calls = { kis: 0, krx: 0, kind: 0 };
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const trunc = (s: string, n: number): string => (s.length > n ? `${s.slice(0, n)}…` : s);
const kst = (): Date => new Date(Date.now() + 9 * 3600_000);
const blocked = (): boolean => { const k = kst(), hm = k.getUTCHours() * 60 + k.getUTCMinutes(); return (hm >= 14 * 60 && hm < 15 * 60 + 40) || (hm >= 3 * 60 + 50 && hm < 6 * 60 + 20); };
const stopWhy = (): string | null => (blocked() ? "호출 금지 시간" : calls.kis >= HSIG_KIS_RUN_CAP ? `실행 상한 KIS ${HSIG_KIS_RUN_CAP}` : Date.now() - T0 > HSIG_RUN_MINUTES * 60_000 ? `실행 시간 상한 ${HSIG_RUN_MINUTES}분` : null);
const isoDigits = (x: string | undefined): string => String(x ?? "").replace(/\D/g, "").slice(0, 8);
const prevDay = (d: string): string => { const t = new Date(Date.UTC(Number(d.slice(0, 4)), Number(d.slice(4, 6)) - 1, Number(d.slice(6, 8))) - 86_400_000); return t.toISOString().slice(0, 10).replace(/-/g, ""); };

async function upload(name: string, buf: Buffer): Promise<void> {
  const u = await storageUsage();
  if ((u.total + buf.byteLength) / MiB > HSIG_STORAGE_GUARD_MIB) throw new Error(`Storage 가드: ${(u.total / MiB).toFixed(2)} + ${(buf.byteLength / MiB).toFixed(2)} MiB > ${HSIG_STORAGE_GUARD_MIB} — 올리지 않고 멈춤`);
  await uploadBuf(`${HSIG_PREFIX}/${name}`, buf);
  console.log(`  저장 ${HSIG_PREFIX}/${name} ${(buf.byteLength / 1024).toFixed(1)} KiB | Storage ${(u.total / MiB).toFixed(2)} → ${((u.total + buf.byteLength) / MiB).toFixed(2)} MiB`);
}
async function kis(path: string, tr: string, params: Record<string, string>): Promise<Record<string, unknown>> {
  calls.kis++;
  for (let a = 0; ; a++) {
    try { return await kisGetForResearch(path, tr, params); }
    catch (e) { if (a >= 2) throw e; await sleep(3000 * (a + 1)); }
  }
}

interface Item { code: string; name: string; src: string[]; kindDate?: string; kindName?: string; kisName?: string; kisLstg?: string; kisAbol?: string; kosdaqLstg?: string; kosdaqAbol?: string }

async function list(): Promise<void> {
  const items = new Map<string, Item>();
  const add = (code: string, name: string, src: string): Item => { const it = items.get(code) ?? { code, name, src: [] }; if (!it.src.includes(src)) it.src.push(src); items.set(code, it); return it; };
  for (const d of HSIG_KRX_LIST_DATES) {
    calls.krx++;
    const r = await fetch(`https://data-dbg.krx.co.kr/svc/apis/sto/stk_bydd_trd?basDd=${d}`, { headers: { AUTH_KEY: process.env.KRX_API_KEY ?? "" } });
    const rows = ((await r.json()) as { OutBlock_1?: Row[] }).OutBlock_1 ?? [];
    for (const x of rows) if (x.ISU_CD?.length === 6 && x.ISU_CD.endsWith("0")) add(x.ISU_CD, x.ISU_NM, `krx${d}`);
    console.log(`KRX 코스피 ${d}: ${rows.length}행(보통주 ${rows.filter((x) => x.ISU_CD?.endsWith("0")).length})`);
    await sleep(500);
  }
  const dec = new TextDecoder("euc-kr");
  for (let page = 1; page <= 10; page++) {
    calls.kind++;
    const body = new URLSearchParams({ method: "searchDelCompanySub", currentPageSize: "100", pageIndex: String(page), orderMode: "1", orderStat: "D", searchMode: "", searchCodeType: "", searchCorpName: "", repIsuSrtCd: "", marketType: "1", fromDate: HSIG_KIND_FROM, toDate: HSIG_KIND_TO, forward: "delcompany_down", paxreq: "", outsideCode: "" });
    const r = await fetch("https://kind.krx.co.kr/investwarn/delcompany.do", { method: "POST", body, headers: { "User-Agent": "Mozilla/5.0 (research collect; stockfolio)", "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8", Referer: "https://kind.krx.co.kr/investwarn/delcompany.do?method=searchDelCompanyMain" } });
    const t = dec.decode(await r.arrayBuffer()); await sleep(1500);
    const rows = t.split(/<tr[ >]/i).slice(1).map((x) => x.replace(/<[^>]+>/g, "|").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").split("|").map((y) => y.trim()).filter(Boolean)).slice(1);
    let n = 0;
    for (const c of rows) { const code = c.find((x) => /^\d{6}$/.test(x)), date = c.find((x) => /^\d{4}-\d{2}-\d{2}$/.test(x)); if (code && date) { n++; if (code.endsWith("0")) { const it = add(code, c[1] ?? "", "kind"); if (!it.kindDate || date > it.kindDate) { it.kindDate = date; it.kindName = c[1]; } } } }
    console.log(`KIND 유가증권 상장폐지 페이지 ${page}: 행 ${rows.length}(코드·날짜 ${n})`);
    if (rows.length < 100) break;
  }
  const all = [...items.values()];
  console.log(`종목(보통주) ${all.length}개: KRX 목록 ${all.filter((x) => x.src.some((s) => s.startsWith("krx"))).length} · KIND 폐지 ${all.filter((x) => x.src.includes("kind")).length} · 둘 다 ${all.filter((x) => x.src.includes("kind") && x.src.some((s) => s.startsWith("krx"))).length}`);
  let miss = 0;
  for (const it of all) {
    const why = stopWhy(); if (why) throw new Error(`${why} — 목록 단계에서 멈춤(저장 안 함)`);
    try {
      const j = await kis("/uapi/domestic-stock/v1/quotations/search-stock-info", "CTPF1002R", { PRDT_TYPE_CD: "300", PDNO: it.code });
      const o = (j.output as Row | undefined) ?? {};
      if (!Object.keys(o).length) miss++;
      it.kisName = o.prdt_abrv_name; it.kisLstg = isoDigits(o.scts_mket_lstg_dt); it.kisAbol = isoDigits(o.scts_mket_lstg_abol_dt || o.lstg_abol_dt); it.kosdaqLstg = isoDigits(o.kosdaq_mket_lstg_dt); it.kosdaqAbol = isoDigits(o.kosdaq_mket_lstg_abol_dt);
    } catch (e) { miss++; console.log(`  ${it.code} 기본조회 오류 ${trunc((e as Error).message, 120)}`); }
    await sleep(150);
  }
  console.log(`KIS 기본조회: ${all.length - miss}/${all.length} 응답`);
  await upload("list.json", Buffer.from(JSON.stringify({ fetchedAt: new Date().toISOString(), items: all.sort((a, b) => (a.code < b.code ? -1 : 1)) })));
}

/** 한 종목: 끝 날짜부터 거꾸로 100행씩. 행 = [YYYYMMDD, 수정 종가, 수정 거래량, 거래대금, 락 구분]. */
async function pxOf(code: string, to: string): Promise<(string | number)[][]> {
  const out: (string | number)[][] = [], seen = new Set<string>();
  let end = to;
  for (let page = 0; page < 40; page++) {
    const j = await kis("/uapi/domestic-stock/v1/quotations/inquire-daily-itemchartprice", "FHKST03010100", { FID_COND_MRKT_DIV_CODE: "J", FID_INPUT_ISCD: code, FID_INPUT_DATE_1: HSIG_FROM, FID_INPUT_DATE_2: end, FID_PERIOD_DIV_CODE: "D", FID_ORG_ADJ_PRC: "0" });
    const rows = ((j.output2 as Row[] | undefined) ?? []).filter((r) => /^\d{8}$/.test(r.stck_bsop_date ?? ""));
    let fresh = 0, earliest = end;
    for (const r of rows) { if (seen.has(r.stck_bsop_date)) continue; seen.add(r.stck_bsop_date); fresh++; out.push([r.stck_bsop_date, Number(r.stck_clpr), Number(r.acml_vol), Number(r.acml_tr_pbmn), r.flng_cls_code ?? ""]); if (r.stck_bsop_date < earliest) earliest = r.stck_bsop_date; }
    if (rows.length < 100 || fresh === 0 || earliest <= HSIG_FROM) break;
    end = prevDay(earliest);
  }
  return out.sort((a, b) => (String(a[0]) < String(b[0]) ? -1 : 1));
}

async function px(): Promise<void> {
  const lb = await downloadBuf(`${HSIG_PREFIX}/list.json`);
  if (!lb) throw new Error("list.json 없음 — HSIG_MODE=list 먼저");
  const items = (JSON.parse(Buffer.from(lb).toString("utf8")) as { items: Item[] }).items;
  const { data: have } = await nBucket().list(HSIG_PREFIX, { limit: 1000 });
  const done = new Set((have ?? []).map((f) => f.name).filter((n) => /^px_\d+\.json\.gz$/.test(n)));
  const chunks: Item[][] = []; for (let i = 0; i < items.length; i += HSIG_CHUNK) chunks.push(items.slice(i, i + HSIG_CHUNK));
  console.log(`종목 ${items.length}개 → 묶음 ${chunks.length}개(묶음당 ${HSIG_CHUNK}), 이미 저장 ${done.size}개 | 동시 ${HSIG_CONCURRENCY} | 실행 상한 KIS ${HSIG_KIS_RUN_CAP}·${HSIG_RUN_MINUTES}분`);
  let stop: string | null = null;
  for (let k = 0; k < chunks.length && !stop; k++) {
    const name = `px_${String(k).padStart(2, "0")}.json.gz`;
    if (done.has(name)) continue;
    const res: Record<string, (string | number)[][]> = {}, q = [...chunks[k]];
    const worker = async (): Promise<void> => {
      for (;;) {
        if (stopWhy()) { stop = stopWhy(); return; }
        const it = q.shift(); if (!it) return;
        const endD = [HSIG_TO, it.kindDate ? it.kindDate.replace(/-/g, "") : "", it.kisAbol ?? ""].filter((x) => /^\d{8}$/.test(x)).sort()[0];
        // 코드 재사용(KRX 2010 목록에도 있고 KIND 폐지도 있음)은 2010-12-30까지 받는다.
        const to = it.src.some((s) => s.startsWith("krx")) ? HSIG_TO : endD;
        res[it.code] = await pxOf(it.code, to);
      }
    };
    await Promise.all(Array.from({ length: HSIG_CONCURRENCY }, () => worker()));
    if (stop) { console.log(`묶음 ${k} 미완료(${Object.keys(res).length}/${chunks[k].length}) — ${stop}, 저장하지 않고 멈춤(다음 실행이 이 묶음부터)`); break; }
    const nRows = Object.values(res).reduce((a, r) => a + r.length, 0), empty = Object.entries(res).filter(([, r]) => !r.length).map(([c]) => c);
    console.log(`묶음 ${k}: ${chunks[k].length}종목 ${nRows}행, 시세 없음 ${empty.length}(${empty.slice(0, 8).join(",")}) | 누적 KIS ${calls.kis} | KST ${kst().toISOString().slice(11, 16)}`);
    await upload(name, gzipSync(Buffer.from(JSON.stringify(res)), { level: 9 }));
  }
  console.log(stop ? `미완료 — ${stop}` : "전 묶음 완료");
}

async function idx(): Promise<void> {
  const k200: (string | number)[][] = [], seen = new Set<string>();
  let end = HSIG_TO;
  for (let page = 0; page < 80; page++) {
    const j = await kis("/uapi/domestic-stock/v1/quotations/inquire-daily-indexchartprice", "FHKUP03500100", { FID_COND_MRKT_DIV_CODE: "U", FID_INPUT_ISCD: "2001", FID_INPUT_DATE_1: HSIG_FROM, FID_INPUT_DATE_2: end, FID_PERIOD_DIV_CODE: "D" });
    const rows = ((j.output2 as Row[] | undefined) ?? []).filter((r) => /^\d{8}$/.test(r.stck_bsop_date ?? ""));
    let fresh = 0, earliest = end;
    for (const r of rows) { if (seen.has(r.stck_bsop_date)) continue; seen.add(r.stck_bsop_date); fresh++; k200.push([r.stck_bsop_date, Number(r.bstp_nmix_prpr)]); if (r.stck_bsop_date < earliest) earliest = r.stck_bsop_date; }
    if (fresh === 0 || earliest <= HSIG_FROM) break;
    end = prevDay(earliest);
    await sleep(200);
  }
  k200.sort((a, b) => (String(a[0]) < String(b[0]) ? -1 : 1));
  const etf: (string | number)[][] = []; const seenE = new Set<string>(); end = HSIG_TO;
  for (let page = 0; page < 40; page++) {
    const j = await kis("/uapi/domestic-stock/v1/quotations/inquire-daily-itemchartprice", "FHKST03010100", { FID_COND_MRKT_DIV_CODE: "J", FID_INPUT_ISCD: "069500", FID_INPUT_DATE_1: "20021001", FID_INPUT_DATE_2: end, FID_PERIOD_DIV_CODE: "D", FID_ORG_ADJ_PRC: "1" });
    const rows = ((j.output2 as Row[] | undefined) ?? []).filter((r) => /^\d{8}$/.test(r.stck_bsop_date ?? ""));
    let fresh = 0, earliest = end;
    for (const r of rows) { if (seenE.has(r.stck_bsop_date)) continue; seenE.add(r.stck_bsop_date); fresh++; etf.push([r.stck_bsop_date, Number(r.stck_clpr), Number(r.acml_vol)]); if (r.stck_bsop_date < earliest) earliest = r.stck_bsop_date; }
    if (rows.length < 100 || fresh === 0 || earliest <= "20021001") break;
    end = prevDay(earliest);
    await sleep(200);
  }
  etf.sort((a, b) => (String(a[0]) < String(b[0]) ? -1 : 1));
  console.log(`코스피200 ${k200.length}행 ${k200[0]?.[0]}~${k200[k200.length - 1]?.[0]} | 069500 ${etf.length}행 ${etf[0]?.[0]}~${etf[etf.length - 1]?.[0]}`);
  await upload("idx.json", Buffer.from(JSON.stringify({ fetchedAt: new Date().toISOString(), k200, etf })));
}

async function main(): Promise<void> {
  const mode = (process.env.HSIG_MODE ?? "").trim();
  console.log(`2001~2010 위성 신호 검증 수집 ${mode} | KST ${kst().toISOString().slice(0, 16)}`);
  const why = stopWhy(); if (why) throw new Error(`${why} — 시작하지 않음`);
  if (mode === "list") await list(); else if (mode === "px") await px(); else if (mode === "idx") await idx(); else throw new Error("HSIG_MODE=list|px|idx");
  console.log(`호출: KIS ${calls.kis} · KRX ${calls.krx} · KIND ${calls.kind} | 연구 DB 쓰기 0 | 키 비출력 | 소요 ${((Date.now() - T0) / 60000).toFixed(1)}분`);
}

main().catch((e) => { console.error(e instanceof Error ? e.stack : e); process.exit(1); });
