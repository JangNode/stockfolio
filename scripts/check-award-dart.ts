/**
 * [임시 연구 — 병합 금지] BID1 외부 대조 ②(시험 아님, docs/research/award-prereg.md §3-2): DART "단일판매·공급계약체결" 첫 공시 ↔ 나라장터 개찰 기록.
 * IDS=pick: 저장된 K200P 공시(research/n_book/dart_supply.parquet)에서 공공기관 계약의 연도별 건수만 본다(외부 호출 0). DB 쓰기 0.
 */
import { decodeTable, downloadBuf } from "@/lib/nBookStore";

const SUPPLY = "research/n_book/dart_supply.parquet";
/** 해외 발주처는 뺀다(로마자 또는 나라 이름). */
const FOREIGN = /[A-Za-z]{3}|사우디|쿠웨이트|카타르|이라크|이란|알제리|리비아|베트남|싱가포르|인도|말레이|태국|필리핀|미국|중국|일본|러시아|터키|튀르|이집트|오만|바레인|아랍|아부다비|두바이|UAE|방글라|스리랑|카자흐|우즈벡|투르크|칠레|페루|콜롬비아|브라질|멕시코|호주|영국|독일|프랑스|폴란드|노르웨이|홍콩|대만|몽골|미얀마|캄보디아|라오스|케냐|나이지리아|앙골라|모로코|에티오피아|파키스탄|네팔/;
const PUBLIC = /조달청|교육청|(시|도|군|구)청|특별시|광역시|자치시|자치도|^(경기|강원|충청|전라|경상|제주)[가-힣]*도$|^[가-힣]{1,4}(시|군)$|국방부|국토|해양수산|환경부|방위사업|철도시설|철도공단|철도공사|도로공사|수자원|토지주택|주택공사|전력공사|가스공사|석유공사|공항공사|항만공사|항만청|농어촌|환경공단|교통공사|도시철도|지하철|도시공사|개발공사|도시개발|한국수력|남동발전|중부발전|서부발전|남부발전|동서발전|발전공사|지역난방|시설공단|관리공단|안전공단|연금공단|건강보험|우정사업|경찰|소방|해군|공군|육군|군수|대학교|병무|기상청|관세청|국세청|산림청|문화재|특허청|통계청|농촌진흥|대한민국|정부|연구원|진흥원|공단$|공사$/;

async function main(): Promise<void> {
  const buf = await downloadBuf(SUPPLY); if (!buf) throw new Error("저장된 공시 자료 없음");
  const rows = await decodeTable(buf), first = rows.filter((r) => r.correction === "N" && Number(r.amount) > 0 && String(r.counterparty ?? "") !== "");
  const cp = (r: (typeof rows)[number]): string => String(r.counterparty).replace(/\s+/g, " ").trim(), pub = first.filter((r) => PUBLIC.test(cp(r).replace(/\s/g, "")) && !FOREIGN.test(cp(r)));
  console.log(`공시 ${rows.length}행 · 상태 ${JSON.stringify(Object.fromEntries([...rows.reduce((m, r) => m.set(String(r.status), (m.get(String(r.status)) ?? 0) + 1), new Map<string, number>())]))} · 첫 공시·금액 있음 ${first.length} · 공공기관 계약 ${pub.length}(종목 ${new Set(pub.map((r) => r.stock_code)).size})`);
  const by = (f: (r: (typeof rows)[number]) => string): [string, number][] => [...pub.reduce((m, r) => m.set(f(r), (m.get(f(r)) ?? 0) + 1), new Map<string, number>())];
  console.log(`연도별: ${by((r) => String(r.rcept_dt).slice(0, 4)).sort().map(([y, n]) => `${y} ${n}`).join(" · ")}`);
  console.log(`분기별: ${by((r) => { const d = String(r.rcept_dt).replace(/\D/g, ""); return `${d.slice(0, 4)}Q${Math.ceil(Number(d.slice(4, 6)) / 3)}`; }).sort().map(([y, n]) => `${y} ${n}`).join(" · ")}`);
  console.log(`계약상대(2건 이상): ${by(cp).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 90).map(([c, n]) => `${c} ${n}`).join(" · ")}`);
  const amt = pub.map((r) => Number(r.amount)).sort((a, b) => a - b), at = (p: number): string => (amt[Math.floor(p * (amt.length - 1))] / 1e8).toFixed(0);
  console.log(`계약금액(억) 최소 ${at(0)} · 10% ${at(0.1)} · 50% ${at(0.5)} · 90% ${at(0.9)}`);
}
main().catch((e: Error) => { console.error(e.message.slice(0, 200)); process.exit(1); });
