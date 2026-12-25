/**
 * [임시 연구 — 병합 금지] BID1 외부 대조 ②(시험 아님, docs/research/award-prereg.md §3-2): DART "단일판매·공급계약체결" 첫 공시 ↔ 나라장터 개찰 기록.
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
const OUT = "research/g2b/dart-docs.json", MAX_DOCS = 100, WANT_A = 70, GAP_MS = 2000;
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

const mode = process.env.IDS ?? "pick";
(mode === "docs" ? docs() : pick()).catch((e: Error) => { console.error(e.message.slice(0, 200)); process.exit(1); });
