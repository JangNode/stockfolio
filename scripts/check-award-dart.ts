/**
 * [임시 연구 — 병합 금지] BID1 외부 대조(시험 아님, docs/research/award-prereg.md §3). 성과 계산 없음.
 * IDS=corr: ① 조달청 개찰결과정정공지 파일 ↔ 이미 받은 표본(외부 호출 0). 공고번호만 같아도 정정된 것으로 센다(넉넉히 세는 쪽).
 * ② DART "단일판매·공급계약체결" 첫 공시 ↔ 나라장터 개찰 기록:
 * IDS=pick: 저장된 K200P 공시(research/n_book/dart_supply.parquet)에서 공공기관 계약의 연도별 건수만 본다(외부 호출 0).
 * IDS=docs: 고른 100건의 본문에서 계약명·계약일·지분율·부가세 문구만 뽑아 비공개 Storage에 둔다(DART 100건 이내, 간격 2초). DB 쓰기 0.
 */
import { createHash } from "node:crypto";
import AdmZip from "adm-zip";
import { decodeTable, downloadBuf, uploadBuf } from "@/lib/nBookStore";

const SUPPLY = "research/n_book/dart_supply.parquet";
/** 해외 발주처는 뺀다(로마자 또는 나라 이름). */
const FOREIGN = /[A-Za-z]{3}|사우디|쿠웨이트|카타르|이라크|이란|알제리|리비아|베트남|싱가포르|인도|말레이|태국|필리핀|미국|중국|일본|러시아|터키|튀르|이집트|오만|바레인|아랍|아부다비|두바이|UAE|방글라|스리랑|카자흐|우즈벡|투르크|칠레|페루|콜롬비아|브라질|멕시코|호주|영국|독일|프랑스|폴란드|노르웨이|홍콩|대만|몽골|미얀마|캄보디아|라오스|케냐|나이지리아|앙골라|모로코|에티오피아|파키스탄|네팔/;
const PUBLIC = /조달청|교육청|(시|도|군|구)청|특별시|광역시|자치시|자치도|^(경기|강원|충청|전라|경상|제주)[가-힣]*도$|^[가-힣]{1,4}(시|군)$|국방부|국토|해양수산|환경부|방위사업|철도시설|철도공단|철도공사|도로공사|수자원|토지주택|주택공사|전력공사|가스공사|석유공사|공항공사|항만공사|항만청|농어촌|환경공단|교통공사|도시철도|지하철|도시공사|개발공사|도시개발|한국수력|남동발전|중부발전|서부발전|남부발전|동서발전|발전공사|지역난방|시설공단|관리공단|안전공단|연금공단|건강보험|우정사업|경찰|소방|해군|공군|육군|군수|대학교|병무|기상청|관세청|국세청|산림청|문화재|특허청|통계청|농촌진흥|대한민국|정부|연구원|진흥원|공단$|공사$/;

/** 자체 입찰 시스템을 쓰는 기관(㉯). 나머지 공공기관은 ㉮. */
const OWN = /방위사업|국방|해군|공군|육군|군수|한국전력|한전|수력원자력|한수원|(남동|중부|서부|남부|동서)발전|토지주택공사\(LH\)|한국토지주택|LH|철도공단|철도시설|철도공사|도로공사|수자원|가스공사|공항공사|지역난방/;
const PRIVATE = /조합|재건축|재개발|신탁|도시개발(?!공사)|농협/;
const OUT = "research/g2b/dart-docs.json", MAX_DOCS = 100, WANT_A = 70, GAP_MS = 2000, MAX_CORR = 0.05;
type Row = Awaited<ReturnType<typeof decodeTable>>[number];
export interface DartDoc { rcept: string; dt: string; code: string; cp: string; group: "가" | "나"; amount: number; name: string; signed: string; start: string; share: number[]; joint: boolean; vat: string; note: string; status: string }
const h40 = (v: string): string => createHash("sha1").update(v).digest("hex").slice(0, 10);
const cpOf = (r: Row): string => String(r.counterparty).replace(/\s+/g, " ").trim();

async function load(): Promise<{ rows: Row[]; first: Row[]; pub: Row[] }> {
  const buf = await downloadBuf(SUPPLY); if (!buf) throw new Error("저장된 공시 자료 없음");
  const rows = await decodeTable(buf), first = rows.filter((r) => r.correction === "N" && Number(r.amount) > 0 && String(r.counterparty ?? "") !== "");
  return { rows, first, pub: first.filter((r) => PUBLIC.test(cpOf(r).replace(/\s/g, "")) && !FOREIGN.test(cpOf(r))) };
}

async function pick(): Promise<void> {
  const { rows, first, pub } = await load();
  console.log(`공시 ${rows.length}행 · 첫 공시·금액 있음 ${first.length} · 공공기관 계약 ${pub.length}(종목 ${new Set(pub.map((r) => r.stock_code)).size})`);
  const by = (f: (r: Row) => string): [string, number][] => [...pub.reduce((m, r) => m.set(f(r), (m.get(f(r)) ?? 0) + 1), new Map<string, number>())];
  console.log(`분기별: ${by((r) => { const d = String(r.rcept_dt).replace(/\D/g, ""); return `${d.slice(0, 4)}Q${Math.ceil(Number(d.slice(4, 6)) / 3)}`; }).sort().map(([y, n]) => `${y} ${n}`).join(" · ")}`);
}

/** 본문 → 태그를 뺀 글. 키가 든 주소는 출력하지 않는다. */
async function docText(rcept: string): Promise<string> {
  const res = await fetch(`https://opendart.fss.or.kr/api/document.xml?crtfc_key=${process.env.DART_API_KEY_3}&rcept_no=${rcept}`, { signal: AbortSignal.timeout(60_000) });
  const buf = Buffer.from(await res.arrayBuffer());
  let zip: AdmZip;
  try { zip = new AdmZip(buf); } catch { throw new Error(`본문 아님 HTTP ${res.status} 상태 ${/<status>(\d+)</.exec(buf.toString("utf8", 0, 300))?.[1] ?? "?"}`); }
  const ent = zip.getEntries()[0]; if (!ent) throw new Error("빈 압축");
  let t = new TextDecoder("utf-8").decode(ent.getData());
  if ((t.match(/\uFFFD/g) ?? []).length > 20) t = new TextDecoder("euc-kr").decode(ent.getData());
  return t.replace(/<(style|script)[^>]*>[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&[a-z]+;/g, " ").replace(/\s+/g, " ");
}

function parse(t: string): Pick<DartDoc, "name" | "signed" | "share" | "joint" | "vat" | "note"> {
  const name = (/체결\s*계약명\s*:?\s*(.{2,200}?)\s+2\s*\.\s*계약/.exec(t) ?? /1\s*\.\s*판매\s*[ㆍ·․.\-]?\s*공급\s*계약\s*(?:구분|내용)?\s*:?\s*(.{2,220}?)\s+2\s*\.\s*계약/.exec(t))?.[1] ?? "";
  const d = /계약\s*\(\s*수주\s*\)\s*일자?\s*:?\s*(\d{4})\s*[-.년]\s*(\d{1,2})\s*[-.월]\s*(\d{1,2})/.exec(t);
  const i = t.search(/기타\s*투자판단/), note = i >= 0 ? t.slice(i, i + 900) : "";
  const share = [...note.matchAll(/(?:지분|당사|참여)[^%]{0,40}?(\d{1,3}(?:\.\d+)?)\s*%/g)].map((m) => Number(m[1])).filter((v) => v > 0 && v < 100).slice(0, 4);
  return { name: name.replace(/^(공사수주|기타 판매[ㆍ·]?공급계약|상품공급|제품공급|용역제공)\s*-?\s*/, "").replace(/^(세부내용|체결계약명|물건)\s*/, "").trim(), signed: d ? `${d[1]}-${d[2].padStart(2, "0")}-${d[3].padStart(2, "0")}` : "", share, joint: /공동\s*(도급|수급|이행|계약|참여)|컨소시엄|지분/.test(note + name), vat: /(부가(?:가치)?세|VAT)\s*(포함|별도|제외|미포함|불포함)/i.exec(note)?.[2] ?? "", note };
}

async function docs(): Promise<void> {
  if (!process.env.DART_API_KEY_3) throw new Error("DART_API_KEY_3 없음");
  const { pub } = await load(), ord = pub.filter((r) => !PRIVATE.test(cpOf(r))).sort((a, b) => h40(String(a.rcept_no)).localeCompare(h40(String(b.rcept_no))));
  const A = ord.filter((r) => !OWN.test(cpOf(r))), B = ord.filter((r) => OWN.test(cpOf(r))), a = A.slice(0, WANT_A), want = [...a.map((r) => [r, "가"] as const), ...B.slice(0, MAX_DOCS - a.length).map((r) => [r, "나"] as const)];
  console.log(`공공기관 계약 ${ord.length}건(민간 발주 ${pub.length - ord.length}건 뺌) · ㉮ ${A.length} · ㉯ ${B.length} → 고른 공시 ㉮ ${a.length} · ㉯ ${want.length - a.length}`);
  const old = await downloadBuf(OUT), done = new Map<string, DartDoc>((old ? (JSON.parse(Buffer.from(old).toString("utf-8")) as DartDoc[]) : []).map((d) => [d.rcept, d]));
  let calls = 0, fail = 0;
  for (const [r, group] of want) {
    const rcept = String(r.rcept_no); if (done.has(rcept)) continue;
    if (done.size + fail >= MAX_DOCS || fail >= 3) break;
    await new Promise((x) => setTimeout(x, GAP_MS)); calls++;
    try { const t = await docText(rcept); done.set(rcept, { rcept, dt: String(r.rcept_dt).slice(0, 10), code: String(r.stock_code), cp: cpOf(r), group, amount: Number(r.amount), start: String(r.start ?? ""), status: "ok", ...parse(t) }); }
    catch (e) { fail++; console.log(`  본문 실패: ${(e as Error).message.replace(/crtfc_key=[^&\s]*/g, "[키]").slice(0, 120)}`); }
  }
  const all = [...done.values()];
  await uploadBuf(OUT, Buffer.from(JSON.stringify(all)));
  const cnt = (f: (d: DartDoc) => boolean): number => all.filter(f).length;
  console.log(`DART 본문 ${calls}건 받음(실패 ${fail}) · 저장 ${all.length} · 계약명 있음 ${cnt((d) => d.name !== "")} · 계약일 있음 ${cnt((d) => d.signed !== "")} · 공동수급 문구 ${cnt((d) => d.joint)} · 지분율 ${cnt((d) => d.share.length > 0)} · 부가세 ${JSON.stringify(Object.fromEntries([...all.reduce((m, d) => m.set(d.vat || "언급 없음", (m.get(d.vat || "언급 없음") ?? 0) + 1), new Map<string, number>())]))}`);
  console.log(`㉮ 계약일 분기별: ${[...all.filter((d) => d.group === "가").reduce((m, d) => { const s = d.signed || d.dt; return m.set(`${s.slice(0, 4)}Q${Math.ceil(Number(s.slice(5, 7)) / 3)}`, (m.get(`${s.slice(0, 4)}Q${Math.ceil(Number(s.slice(5, 7)) / 3)}`) ?? 0) + 1); }, new Map<string, number>())].sort().map(([q, n]) => `${q} ${n}`).join(" · ")}`);
  for (const d of all.filter((x) => x.name === "" || x.signed === "").slice(0, 6)) console.log(`  [파싱 확인] ${d.rcept} 이름 "${d.name.slice(0, 60)}" 계약일 ${d.signed || "없음"}`);
  for (const d of all.slice(0, 6)) console.log(`  [예] ${d.group} ${d.dt} ${d.cp.slice(0, 20)} · ${d.name.slice(0, 50)} · 계약일 ${d.signed} · 지분 ${d.share.join("/") || "-"} · 부가세 ${d.vat || "-"}`);
}

/** 따옴표 안의 쉼표·줄바꿈을 지키는 CSV 읽기 */
function csv(t: string): string[][] {
  const out: string[][] = []; let row: string[] = [], cell = "", inQ = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (inQ) { if (ch === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else inQ = false; } else cell += ch; }
    else if (ch === '"') inQ = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n") { row.push(cell.replace(/\r$/, "")); out.push(row); row = []; cell = ""; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); out.push(row); }
  return out;
}
/** 공고번호 → 연도. 옛 형식 2020110xxxx, 새 형식 R25BK… , 그 밖은 "기타" */
const yearOf = (no: string): string => (/^20\d{2}(0[1-9]|1[0-2])\d{5}$/.test(no) ? no.slice(0, 4) : /^R\d{2}[A-Z]{2}/.test(no) ? `20${no.slice(1, 3)}` : "기타");

async function corr(): Promise<void> {
  const fb = await downloadBuf("research/g2b/spec/file_15174268.bin"); if (!fb) throw new Error("정정공지 파일 없음");
  const raw = Buffer.from(fb), u = raw.toString("utf-8"), t = (u.match(/\uFFFD/g) ?? []).length > 20 ? new TextDecoder("euc-kr").decode(raw) : u.replace(/^\uFEFF/, ""), [head, ...rows] = csv(t), col = (n: string): number => head.findIndex((x) => x.replace(/\s/g, "") === n);
  const iNo = col("입찰공고번호"), iOrd = col("입찰공고차수"), iWhy = col("개찰정정사유"); if (iNo < 0 || iOrd < 0) throw new Error(`머리글이 예상과 다름: ${head.join(",").slice(0, 200)}`);
  const L = rows.filter((r) => (r[iNo] ?? "").trim() !== "").map((r) => ({ no: r[iNo].trim(), ord: Number(r[iOrd]), why: (r[iWhy] ?? "").replace(/[0-9]/g, "9").replace(/\s+/g, " ").trim() })), nos = new Set(L.map((x) => x.no)), strict = new Set(L.map((x) => `${x.no}|${x.ord}`));
  const years = (xs: Iterable<string>): string => [...[...xs].reduce((m, no) => m.set(yearOf(no), (m.get(yearOf(no)) ?? 0) + 1), new Map<string, number>())].sort().map(([y, n]) => `${y} ${n}`).join(" · ");
  console.log(`정정공지 ${L.length}행 · 공고 ${nos.size}개 · 머리글 ${head.join(",").slice(0, 200)}\n공고번호 연도별(공고 수): ${years(nos)}`);
  console.log(`정정 사유 앞 20자(20건 이상): ${[...L.reduce((m, x) => m.set(x.why.slice(0, 20), (m.get(x.why.slice(0, 20)) ?? 0) + 1), new Map<string, number>())].filter(([, n]) => n >= 20).sort((a, b) => b[1] - a[1]).slice(0, 20).map(([w, n]) => `${w || "빈칸"} ${n}`).join(" / ")}`);
  const get = async (f: string): Promise<Record<string, unknown>> => { const b = await downloadBuf(f); if (!b) throw new Error(`${f} 없음`); return JSON.parse(Buffer.from(b).toString("utf-8")) as Record<string, unknown>; };
  const chk = (await get("research/g2b/award-chk.json")) as { open: { k: string; done: boolean; f: string; fa: number; od: string }[] }, cnt = (await get("research/g2b/award-cnt-open.json")) as { recs: { k: string; amt: number; od: string }[] };
  const all = [...new Map(chk.open.filter((x) => x.done && x.f).map((x) => [x.k, { k: x.k, amt: x.fa, od: x.od }])).values()], mine = [...new Map(cnt.recs.map((x) => [x.k, x])).values()]; let ok = true, seen = 0;
  for (const [name, S] of [["1단계 여섯 칸 1순위 공고", all], ["K200P 1순위 행(표본 주)", mine]] as const) for (const [era, lo, hi] of [["2013~2014", "2013", "2015"], ["2019~2020", "2019", "2021"], ["그 밖", "2021", "2099"]] as const) {
    const X = S.filter((x) => x.od >= lo && x.od < hi); if (!X.length) continue;
    const covered = L.some((x) => yearOf(x.no) >= lo && yearOf(x.no) < hi), hit = X.filter((x) => nos.has(x.k.split("|")[0])), tight = X.filter((x) => strict.has(`${x.k.split("|")[0]}|${Number(x.k.split("|")[1])}`)), amt = (v: typeof X): number => v.reduce((a, x) => a + x.amt, 0), rn = hit.length / X.length, ra = amt(hit) / Math.max(1, amt(X));
    if (covered) { seen++; if (rn > MAX_CORR || ra > MAX_CORR) ok = false; }
    console.log(`${name} ${era}: ${X.length}건 중 정정공지에 있음 ${hit.length}(${(100 * rn).toFixed(2)}%, 금액 ${(100 * ra).toFixed(2)}%) · 차수까지 같음 ${tight.length} · ${covered ? (rn <= MAX_CORR && ra <= MAX_CORR ? "기준 안" : "기준 밖") : "정정공지가 이 기간을 다루지 않음(판정에서 뺌)"}`);
  }
  console.log(`→ 정정 목록 대조 ${!seen ? "할 수 없음(통과 아님)" : ok ? "통과" : "불통과"}(기준: 건수·금액 모두 ${100 * MAX_CORR}% 이하)`);
}

const mode = process.env.IDS ?? "pick";
(mode === "docs" ? docs() : mode === "corr" ? corr() : pick()).catch((e: Error) => { console.error(e.message.slice(0, 200)); process.exit(1); });
