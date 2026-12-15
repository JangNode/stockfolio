/**
 * [임시 연구 — 병합 금지] 과거 구간(2001~2010) 검증용 상장주식수 재구성 자료 수집(사용자 결정 2026-12-15, docs/research/holdout-2001-gate.md).
 * H01_MODE=ksd: KIS 예탁원 정보(유상증자·무상증자·합병분할·자본감소·액면교체)를 H01_RANGE(YYYYMMDD:YYYYMMDD) 기간 전 종목으로 받는다.
 *   한 응답이 잘렸을 수 있으면(행 수 ≥ H01_KSD_SPLIT_ROWS) 기간을 반으로 나눠 다시 받는다. → Storage research/h01/ksd_<범위>.json
 * H01_MODE=ctpf: KIND(로그인 없는 공개 페이지) 유가증권 상장폐지 현황(기간 H01_RANGE) → 종목마다 KIS 주식기본조회(CTPF1002R) 상장일·폐지일·상장주수.
 *   → Storage research/h01/ctpf_<범위>.json
 * 연구 DB 쓰기 0(KIS 토큰 행 갱신만), 키 값 출력 없음, KST 14:00~15:40·03:50~06:20에는 호출하지 않는다. Storage 합계 + 파일이 700 MiB를 넘으면 올리지 않는다.
 */
import { kisGetForResearch } from "@/lib/kis";
import { uploadBuf, storageUsage, MiB } from "@/lib/nBookStore";
import { H01_STORE_PREFIX, H01_KSD_TYPES, H01_KSD_SPLIT_ROWS, H01_KIS_RUN_CAP, H01_STORAGE_GUARD_MIB } from "@/lib/holdout2001Config";

type Row = Record<string, string>;
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const calls = { kis: 0, web: 0 };
const trunc = (s: string, n: number): string => (s.length > n ? `${s.slice(0, n)}…` : s);
const kst = (): Date => new Date(Date.now() + 9 * 3600_000);
function guard(): void {
  const k = kst(), hm = k.getUTCHours() * 60 + k.getUTCMinutes();
  if ((hm >= 14 * 60 && hm < 15 * 60 + 40) || (hm >= 3 * 60 + 50 && hm < 6 * 60 + 20)) throw new Error(`KST ${k.toISOString().slice(11, 16)} 호출 금지 시간 — 중단`);
  if (calls.kis >= H01_KIS_RUN_CAP) throw new Error(`실행 상한 KIS ${H01_KIS_RUN_CAP}건 — 중단`);
}
const ymd = (d: Date): string => d.toISOString().slice(0, 10).replace(/-/g, "");
const parse = (s: string): Date => new Date(Date.UTC(Number(s.slice(0, 4)), Number(s.slice(4, 6)) - 1, Number(s.slice(6, 8))));

async function upload(name: string, obj: unknown): Promise<void> {
  const buf = Buffer.from(JSON.stringify(obj));
  const before = await storageUsage();
  if ((before.total + buf.byteLength) / MiB > H01_STORAGE_GUARD_MIB) throw new Error(`Storage 가드: ${(before.total / MiB).toFixed(2)} + ${(buf.byteLength / MiB).toFixed(2)} MiB > ${H01_STORAGE_GUARD_MIB} — 올리지 않음`);
  await uploadBuf(`${H01_STORE_PREFIX}/${name}`, buf);
  console.log(`저장 ${H01_STORE_PREFIX}/${name} (${(buf.byteLength / 1024).toFixed(1)} KiB) | Storage ${(before.total / MiB).toFixed(2)} → ${((before.total + buf.byteLength) / MiB).toFixed(2)} MiB(가드 ${H01_STORAGE_GUARD_MIB})`);
}

async function ksdCall(path: string, tr: string, f: string, t: string): Promise<Row[]> {
  guard(); calls.kis++;
  const params: Record<string, string> = { CTS: "", GB1: "1", F_DT: f, T_DT: t, SHT_CD: "" };
  if (path === "rev-split") params.MARKET_GB = "0";
  try {
    const j = await kisGetForResearch(`/uapi/domestic-stock/v1/ksdinfo/${path}`, tr, params);
    await sleep(700);
    const o = (j.output1 as Row[] | undefined) ?? (j.output as Row[] | undefined) ?? [];
    return Array.isArray(o) ? o : [];
  } catch (e) { await sleep(700); throw new Error(`${path} ${f}~${t}: ${trunc((e as Error).message, 200)}`); }
}
async function ksdRange(path: string, tr: string, f: Date, t: Date, log: string[]): Promise<Row[]> {
  const rows = await ksdCall(path, tr, ymd(f), ymd(t));
  if (rows.length < H01_KSD_SPLIT_ROWS) return rows;
  if (t.getTime() - f.getTime() < 86_400_000) { log.push(`${path} ${ymd(f)} 하루 ${rows.length}행(더 나눌 수 없음 — 잘렸을 수 있음)`); return rows; }
  const mid = new Date(f.getTime() + Math.floor((t.getTime() - f.getTime()) / 86_400_000 / 2) * 86_400_000);
  return [...(await ksdRange(path, tr, f, mid, log)), ...(await ksdRange(path, tr, new Date(mid.getTime() + 86_400_000), t, log))];
}

async function ksd(from: string, to: string): Promise<void> {
  const out: Record<string, Row[]> = {}, log: string[] = [];
  for (const [path, tr, label] of H01_KSD_TYPES) {
    const all: Row[] = [];
    // 분기 단위로 시작
    for (let q = parse(from); q <= parse(to); ) {
      const qEnd = new Date(Date.UTC(q.getUTCFullYear(), q.getUTCMonth() + 3, 0)), e = qEnd > parse(to) ? parse(to) : qEnd;
      all.push(...(await ksdRange(path, tr, q, e, log)));
      q = new Date(e.getTime() + 86_400_000);
    }
    const uniq = [...new Map(all.map((r) => [JSON.stringify(r), r])).values()];
    out[path] = uniq;
    const byY = new Map<string, number>(); for (const r of uniq) { const d = String(r.list_date ?? r.list_dt ?? r.record_date ?? "").replace(/\D/g, "").slice(0, 4); byY.set(d, (byY.get(d) ?? 0) + 1); }
    console.log(`${label}(${path}): ${uniq.length}행(중복 제거 전 ${all.length}) | 필드 ${uniq[0] ? Object.keys(uniq[0]).join(",") : "-"} | 연도별(상장일 기준) ${[...byY.entries()].sort().map(([y, n]) => `${y} ${n}`).join(" · ")}${uniq[0] ? `\n  예 ${trunc(JSON.stringify(uniq[0]), 300)}` : ""}`);
  }
  if (log.length) console.log(`잘림 경고: ${log.join(" | ")}`);
  await upload(`ksd_${from}_${to}.json`, { from, to, fetchedAt: new Date().toISOString(), data: out });
}

async function ctpf(from: string, to: string): Promise<void> {
  const UA = "Mozilla/5.0 (research collect; stockfolio)", dec = new TextDecoder("euc-kr");
  const del: { code: string; name: string; date: string; reason: string }[] = [];
  for (let page = 1; page <= 20; page++) {
    guard(); calls.web++;
    const body = new URLSearchParams({ method: "searchDelCompanySub", currentPageSize: "100", pageIndex: String(page), orderMode: "1", orderStat: "D", searchMode: "", searchCodeType: "", searchCorpName: "", repIsuSrtCd: "", marketType: "1", fromDate: `${from.slice(0, 4)}-${from.slice(4, 6)}-${from.slice(6)}`, toDate: `${to.slice(0, 4)}-${to.slice(4, 6)}-${to.slice(6)}`, forward: "delcompany_down", paxreq: "", outsideCode: "" });
    const r = await fetch("https://kind.krx.co.kr/investwarn/delcompany.do", { method: "POST", body, headers: { "User-Agent": UA, "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8", Referer: "https://kind.krx.co.kr/investwarn/delcompany.do?method=searchDelCompanyMain" } });
    const t = dec.decode(await r.arrayBuffer()); await sleep(1500);
    const rows = t.split(/<tr[ >]/i).slice(1).map((x) => x.replace(/<[^>]+>/g, "|").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").split("|").map((y) => y.trim()).filter(Boolean)).slice(1);
    for (const c of rows) { const code = c.find((x) => /^\d{6}$/.test(x)), date = c.find((x) => /^\d{4}-\d{2}-\d{2}$/.test(x)); if (code && date) del.push({ code, name: c[1] ?? "", date, reason: c[4] ?? "" }); }
    console.log(`KIND 상장폐지 페이지 ${page}: HTTP ${r.status}, 행 ${rows.length}`);
    if (rows.length < 100) break;
  }
  const codes = [...new Set(del.map((x) => x.code))];
  console.log(`KIND 유가증권 상장폐지 ${from}~${to}: ${del.length}행, 종목코드 ${codes.length}개`);
  const keep = ["pdno", "prdt_abrv_name", "prdt_name", "scts_mket_lstg_dt", "scts_mket_lstg_abol_dt", "kosdaq_mket_lstg_dt", "kosdaq_mket_lstg_abol_dt", "lstg_abol_dt", "lstg_stqt", "papr", "mket_id_cd", "stck_kind_cd"];
  const info: Record<string, Row> = {};
  let miss = 0;
  for (const code of codes) {
    guard(); calls.kis++;
    try {
      const j = await kisGetForResearch("/uapi/domestic-stock/v1/quotations/search-stock-info", "CTPF1002R", { PRDT_TYPE_CD: "300", PDNO: code });
      const o = (j.output as Row | undefined) ?? {};
      if (Object.keys(o).length) info[code] = Object.fromEntries(keep.filter((k) => k in o).map((k) => [k, String(o[k])])); else miss++;
    } catch (e) { miss++; console.log(`  ${code} 오류 ${trunc((e as Error).message, 120)}`); }
    await sleep(700);
  }
  const mism = del.filter((x) => { const o = info[x.code]; if (!o) return true; const ab = (o.scts_mket_lstg_abol_dt || o.lstg_abol_dt || "").replace(/\D/g, ""); if (!/^\d{8}$/.test(ab)) return true; return Math.abs(parse(ab).getTime() - Date.parse(x.date)) / 86_400_000 > 31; });
  console.log(`KIS 기본조회: 응답 ${Object.keys(info).length}개 · 없음 ${miss}개 · KIND 폐지일과 KIS 폐지일이 ±31일 밖이거나 없음 ${mism.length}개(예: ${mism.slice(0, 8).map((x) => `${x.code} ${x.date}`).join(", ")})`);
  await upload(`ctpf_${from}_${to}.json`, { from, to, fetchedAt: new Date().toISOString(), kind: del, ctpf: info });
}

async function main(): Promise<void> {
  const mode = (process.env.H01_MODE ?? "").trim(), [from, to] = (process.env.H01_RANGE ?? "").split(":").map((x) => x.trim());
  if (!/^\d{8}$/.test(from ?? "") || !/^\d{8}$/.test(to ?? "")) throw new Error("H01_RANGE=YYYYMMDD:YYYYMMDD 필요");
  console.log(`과거 구간 검증 자료 수집 ${mode} ${from}~${to} | KST ${kst().toISOString().slice(0, 16)}`);
  if (mode === "ksd") await ksd(from, to);
  else if (mode === "ctpf") await ctpf(from, to);
  else throw new Error("H01_MODE=ksd|ctpf");
  console.log(`호출: KIS ${calls.kis} · KIND ${calls.web} | 연구 DB 쓰기 0 | 키 비출력`);
}

main().catch((e) => { console.error(e instanceof Error ? e.stack : e); process.exit(1); });
