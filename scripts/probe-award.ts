/**
 * [임시 연구 — 병합 금지] 나라장터 낙찰정보 API 표본 점검(시험 아님, docs/research/award-probe.md). 하루 상한 800건, 간격 2초, DB 쓰기 0.
 * IDS=fmt: 0단계, 응답 형식만 본다(항목 이름·값의 모양·날짜 범위·상태 구분 목록, 약 14건). 값은 글자 종류로 가려서 출력한다(9=숫자, 가=한글, a=영문).
 */
import { g2b, hasG2bKey, loadCalls, saveCalls, usedToday, type G2bRes } from "@/lib/g2bApi";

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

async function main(): Promise<void> {
  if (!hasG2bKey) throw new Error("DATA_GO_KR_KEY 없음");
  await loadCalls();
  const mode = (process.env.IDS ?? "fmt").trim();
  console.log(`오늘 이미 쓴 호출 ${usedToday(S)} · 모드 ${mode}`);
  try { if (mode === "fmt") await fmt(); else throw new Error(`모르는 모드 ${mode}`); }
  finally { await saveCalls(); console.log(`오늘 쓴 호출 ${usedToday(S)}`); }
}
main().catch((e: Error) => { console.error(e.message.slice(0, 200)); process.exit(1); });
