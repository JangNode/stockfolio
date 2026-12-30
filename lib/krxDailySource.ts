import "server-only";
import { writeFileSync } from "node:fs";
import { FSC_FIRST_DATE, FSC_MAX_ATTEMPTS } from "@/lib/fscConfig";
import { fetchFscAll, FscUnavailableError } from "@/lib/fscMarketData";
import { KRX_DAY_MEMO_DATES, KRX_DAY_MIN_ROWS, KRX_DAY_PATHS, KRX_OPEN_API_BASE_URL, KRX_RETRY_WAITS_MS, KRX_TIMEOUT_MS, type KrxDayKind } from "@/lib/krxDailySourceConfig";

/**
 * 국내 하루치 시세(서버 전용). 금융위원회 자료를 먼저 부르고, 자료가 없거나 오류면 KRX Open API(종료 전까지 예비)를 부른다.
 * 어느 쪽에서 받아도 KRX 항목 이름(ISU_CD, TDD_CLSPRC 등)으로 돌려주므로 부르는 쪽의 계산은 그대로다.
 * 금융위원회 서버에 연결하지 못하면(시간 초과·연결 끊김·서버 오류) 예약 작업은 KRX로 가지 않고 던진다. 새 실행기에서 다시 돌리고,
 * 마지막 회차에서도 안 될 때만 KRX를 쓴다(환경 변수 FSC_ATTEMPT가 없는 수동·주간 작업은 바로 KRX).
 * 휴장일이거나 아직 올라오지 않은 날은 빈 배열. 하루치가 덜 올라왔거나 두 경로가 모두 실패하면 던진다.
 */
export type KrxDayRow = Record<string, string>;

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const messageOf = (e: unknown): string => (e instanceof Error ? e.message : String(e));
const krxKey = (): string => (process.env.KRX_API_KEY ?? "").trim();
const fscKey = (): string => (process.env.DATA_GO_KR_KEY ?? "").trim();

/** 시세를 받을 키가 하나라도 있는지. */
export const hasKrxDaySource = (): boolean => fscKey() !== "" || krxKey() !== "";
export function assertKrxDaySource(): void {
  if (!hasKrxDaySource()) throw new Error("DATA_GO_KR_KEY와 KRX_API_KEY 환경 변수가 모두 없습니다.");
}

/** 빈 칸은 "-"로 바꾼다. 부르는 쪽이 빈 칸을 0으로 읽지 않게 하기 위해서다. */
const cell = (v: string | undefined | null): string => { const s = String(v ?? "").replaceAll(",", "").trim(); return s === "" ? "-" : s; };

const toStockLike = (r: Record<string, string>): KrxDayRow => ({
  BAS_DD: cell(r.basDt), ISU_CD: String(r.srtnCd ?? "").trim(), ISU_NM: String(r.itmsNm ?? "").trim(), MKT_NM: String(r.mrktCtg ?? "").trim(),
  TDD_CLSPRC: cell(r.clpr), TDD_OPNPRC: cell(r.mkp), TDD_HGPRC: cell(r.hipr), TDD_LWPRC: cell(r.lopr),
  ACC_TRDVOL: cell(r.trqu), ACC_TRDVAL: cell(r.trPrc), MKTCAP: cell(r.mrktTotAmt), LIST_SHRS: cell(r.lstgStCnt ?? r.stLstgCnt),
});

/** 최근에 받은 며칠 치 주식 시세(한 번 부르면 코스피·코스닥이 함께 온다). 실패한 요청은 기억하지 않는다. */
const stockMemo = new Map<string, Promise<KrxDayRow[]>>();
function fscStockDay(basDd: string): Promise<KrxDayRow[]> {
  let hit = stockMemo.get(basDd);
  if (!hit) {
    hit = fetchFscAll("stock", { basDt: basDd }).then((rows) => rows.map(toStockLike));
    hit.catch(() => stockMemo.delete(basDd));
    stockMemo.set(basDd, hit);
    if (stockMemo.size > KRX_DAY_MEMO_DATES) stockMemo.delete(stockMemo.keys().next().value as string);
  }
  return hit;
}

async function fromFsc(kind: KrxDayKind, basDd: string): Promise<KrxDayRow[]> {
  if (kind === "stk_bydd_trd" || kind === "ksq_bydd_trd") {
    const market = kind === "stk_bydd_trd" ? "KOSPI" : "KOSDAQ";
    return (await fscStockDay(basDd)).filter((r) => r.MKT_NM === market);
  }
  if (kind === "etf_bydd_trd") return (await fetchFscAll("etf", { basDt: basDd })).map(toStockLike);
  const name = kind === "kospi_dd_trd" ? "코스피" : "코스닥";
  return (await fetchFscAll("index", { basDt: basDd, idxNm: name })).filter((r) => r.idxNm === name).map((r) => ({ BAS_DD: basDd, IDX_NM: name, CLSPRC_IDX: cell(r.clpr) }));
}

async function fromKrx(kind: KrxDayKind, basDd: string): Promise<KrxDayRow[]> {
  let last: unknown;
  for (let attempt = 0; attempt <= KRX_RETRY_WAITS_MS.length; attempt++) {
    try {
      const res = await fetch(`${KRX_OPEN_API_BASE_URL}/${KRX_DAY_PATHS[kind]}?basDd=${basDd}`, { headers: { AUTH_KEY: krxKey() }, signal: AbortSignal.timeout(KRX_TIMEOUT_MS) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const rows = ((await res.json()) as { OutBlock_1?: KrxDayRow[] }).OutBlock_1;
      if (!Array.isArray(rows)) throw new Error("응답에 자료 항목(OutBlock_1)이 없음");
      return rows;
    } catch (e) {
      last = e;
      if (attempt < KRX_RETRY_WAITS_MS.length) await sleep(KRX_RETRY_WAITS_MS[attempt]);
    }
  }
  throw new Error(`KRX ${kind}(${basDd}) ${KRX_RETRY_WAITS_MS.length + 1}회 실패: ${messageOf(last)}`);
}

/**
 * 이 실행에서 금융위원회 서버에 연결하지 못한 적이 있는지. 연결이 안 되는 GitHub 실행기는 그 실행이 끝날 때까지 계속 안 됐다
 * (2026-12-27 점검: 36대 중 9대). 예비 경로가 있는 동안은 날짜마다 다시 기다리지 않고 바로 예비 경로를 쓴다.
 */
let fscUnreachable = false;

/** 새 실행기에서 다시 돌릴 회차가 남아 있는지. */
const hasNextAttempt = (): boolean => { const n = Number(process.env.FSC_ATTEMPT || NaN); return n >= 1 && n < FSC_MAX_ATTEMPTS; };
/** 부르는 쪽이 오류를 삼켜도 다시 돌릴 수 있게 표시 파일을 남기고 던진다. */
function requestNextAttempt(problem: string): never {
  const marker = process.env.FSC_RETRY_MARKER;
  if (marker) writeFileSync(marker, "1");
  throw new Error(`${problem} — 새 실행기에서 다시 돌린다(${process.env.FSC_ATTEMPT}/${FSC_MAX_ATTEMPTS}회차)`);
}

/** 하루치 자료(date는 YYYY-MM-DD 또는 YYYYMMDD). 동작은 파일 위 설명 참고. */
export async function fetchKrxDay(kind: KrxDayKind, date: string): Promise<KrxDayRow[]> {
  const basDd = date.replaceAll("-", ""), hasKrx = krxKey() !== "";
  const retryLater = hasNextAttempt();
  const canFsc = fscKey() !== "" && basDd >= FSC_FIRST_DATE.replaceAll("-", ""), useFsc = canFsc && !(fscUnreachable && (hasKrx || retryLater));
  let problem = "", partial = false;
  if (!canFsc) problem = "금융위원회 자료를 쓸 수 없는 날짜이거나 키가 없음";
  else if (!useFsc) {
    problem = "이 실행에서 금융위원회 서버에 연결하지 못함";
    if (retryLater) requestNextAttempt(problem);
  } else {
    try {
      const rows = await fromFsc(kind, basDd);
      if (rows.length >= KRX_DAY_MIN_ROWS[kind]) return rows;
      if (rows.length > 0) { partial = true; problem = `금융위원회 ${kind}(${basDd}) ${rows.length}행 < ${KRX_DAY_MIN_ROWS[kind]}행 — 아직 올라오는 중으로 봄`; }
    } catch (e) {
      problem = messageOf(e);
      if (e instanceof FscUnavailableError) {
        fscUnreachable = true;
        if (retryLater) requestNextAttempt(problem);
      }
    }
  }
  if (!hasKrx) {
    if (problem) throw new Error(`${problem} (예비 경로 KRX 키 없음)`);
    return [];
  }
  let rows: KrxDayRow[];
  try {
    rows = await fromKrx(kind, basDd);
  } catch (e) {
    if (problem) throw new Error(`${problem} / ${messageOf(e)}`);
    console.warn(`[시세 출처] ${kind} ${basDd}: 금융위원회 자료 없음, 예비 경로 실패(${messageOf(e)}) — 휴장일이거나 아직 올라오지 않은 날로 봄`);
    return [];
  }
  if (rows.length > 0) {
    if (canFsc) console.log(`[시세 출처] ${kind} ${basDd}: 예비 경로 KRX ${rows.length}행 사용(${problem || "금융위원회 자료 없음"})`);
    return rows;
  }
  // KRX가 정상 응답으로 0행을 주면 휴장일이거나 아직 올라오지 않은 날이다. 새 자료가 일부만 올라온 날은 거래일이므로 던진다.
  if (partial) throw new Error(`${problem} / KRX에도 자료 없음`);
  return [];
}
