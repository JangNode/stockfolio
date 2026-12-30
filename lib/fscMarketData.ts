import "server-only";
import { FSC_BASE_URL, FSC_CALL_GAP_MS, FSC_MAX_ROWS, FSC_OPS, FSC_RETRY_WAITS_MS, FSC_SERVER_ERROR_CODES, FSC_TIMEOUT_MS, type FscOp } from "@/lib/fscConfig";

/**
 * 공공데이터포털 금융위원회 시세 API 클라이언트(서버 전용). 기준값과 출처는 lib/fscConfig.ts.
 * 인증키(DATA_GO_KR_KEY)는 요청 주소에 들어가므로 주소와 원본 오류를 그대로 출력하지 않는다(scrubFscKey를 거친다).
 */

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

function encodedKey(): string {
  const raw = (process.env.DATA_GO_KR_KEY ?? "").trim();
  if (!raw) throw new Error("DATA_GO_KR_KEY 환경 변수가 없습니다.");
  return raw.includes("%") ? raw : encodeURIComponent(raw);
}

/** 문자열에서 인증키(원본·인코딩 형태)와 serviceKey 값을 가린다. */
export function scrubFscKey(text: string): string {
  const raw = (process.env.DATA_GO_KR_KEY ?? "").trim();
  let out = text;
  if (raw) for (const k of new Set([raw, encodeURIComponent(raw), raw.includes("%") ? decodeURIComponent(raw) : raw])) out = out.split(k).join("[키]");
  return out.replace(/serviceKey=[^&\s"'<]+/gi, "serviceKey=[키]");
}

/** 응답이 왔지만 쓸 수 없는 경우(활용신청 안 됨, 한도 초과, 접근 거부, 파라미터 오류, 행 수 불일치 등). 다시 부르지 않고 바로 예비 경로로 간다. */
export class FscApiError extends Error {
  constructor(readonly op: FscOp, readonly code: string, detail: string) {
    super(`금융위원회 ${op} 응답 오류 ${code}: ${detail}`);
  }
}

/** 시간 초과·연결 끊김·서버 오류로 끝까지 받지 못한 경우. 다른 실행기에서 다시 시도할 만한 실패는 이것뿐이다. */
export class FscUnavailableError extends Error {}

interface Envelope {
  header?: { resultCode?: string; resultMsg?: string };
  body?: { totalCount?: number | string; items?: { item?: unknown } | unknown[] | string };
}

let nextSlotAt = 0;
let calls = 0;
export const fscCallCount = (): number => calls;
/** 요청 시작 사이를 FSC_CALL_GAP_MS 이상 띄운다(여러 요청이 동시에 와도 차례로 자리를 잡는다). */
async function waitForSlot(): Promise<void> {
  const at = Math.max(Date.now(), nextSlotAt);
  nextSlotAt = at + FSC_CALL_GAP_MS;
  await sleep(at - Date.now());
}

export interface FscPage {
  total: number;
  rows: Record<string, string>[];
}

function parsePage(op: FscOp, status: number, text: string): FscPage {
  let env: Envelope | null = null;
  try {
    const j = JSON.parse(text) as { response?: Envelope } & Envelope;
    env = j.response ?? j;
  } catch {
    env = null; // 인증 오류 등은 XML이나 평문으로 온다
  }
  const code = env?.header?.resultCode;
  if (code === undefined) {
    const reason = /<returnReasonCode>(\d+)</.exec(text)?.[1] ?? `HTTP${status}`;
    const msg = /<returnAuthMsg>([^<]+)</.exec(text)?.[1] ?? text.replace(/\s+/g, " ").slice(0, 160);
    throw new FscApiError(op, reason, scrubFscKey(msg));
  }
  if (FSC_SERVER_ERROR_CODES.includes(code)) throw new FscUnavailableError(`응답 코드 ${code}`);
  if (code !== "00") throw new FscApiError(op, code, scrubFscKey(env?.header?.resultMsg ?? ""));
  const items = env?.body?.items;
  const list = Array.isArray(items) ? items : typeof items === "object" && items !== null ? items.item : undefined;
  const rows = (Array.isArray(list) ? list : list ? [list] : []) as Record<string, string>[];
  return { total: Number(env?.body?.totalCount ?? rows.length), rows };
}

/** 한 페이지 요청. 시간 초과·연결 끊김·서버 오류만 FSC_RETRY_WAITS_MS 간격으로 다시 부르고, 끝내 안 되면 FscUnavailableError. */
export async function fetchFscPage(op: FscOp, params: Record<string, string>, pageNo = 1, numOfRows = FSC_MAX_ROWS): Promise<FscPage> {
  const query = new URLSearchParams({ ...params, resultType: "json", pageNo: String(pageNo), numOfRows: String(numOfRows) });
  const url = `${FSC_BASE_URL}/${FSC_OPS[op]}?serviceKey=${encodedKey()}&${query.toString()}`;
  let last = "";
  for (let attempt = 0; attempt <= FSC_RETRY_WAITS_MS.length; attempt++) {
    await waitForSlot();
    calls++;
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(FSC_TIMEOUT_MS) });
      const text = await res.text();
      if (res.status < 500) return parsePage(op, res.status, text);
      last = `HTTP ${res.status}`;
    } catch (error) {
      if (error instanceof FscApiError) throw error;
      const cause = error instanceof Error ? (error.cause as { code?: string } | undefined)?.code : undefined; // 접속 실패의 종류(시간 초과·연결 끊김 등)
      last = scrubFscKey(error instanceof Error ? `${error.name} ${error.message}${cause ? ` (${cause})` : ""}` : String(error));
    }
    if (attempt < FSC_RETRY_WAITS_MS.length) await sleep(FSC_RETRY_WAITS_MS[attempt]);
  }
  throw new FscUnavailableError(`금융위원회 ${op} 요청 ${FSC_RETRY_WAITS_MS.length + 1}회 실패: ${last}`);
}

/** 조건에 맞는 모든 행(페이지를 끝까지 넘긴다). 받은 행 수가 전체 수와 다르면 던진다. */
export async function fetchFscAll(op: FscOp, params: Record<string, string>): Promise<Record<string, string>[]> {
  const first = await fetchFscPage(op, params);
  const rows = [...first.rows];
  for (let page = 2; rows.length < first.total; page++) {
    const next = await fetchFscPage(op, params, page);
    if (next.rows.length === 0) break;
    rows.push(...next.rows);
  }
  if (rows.length !== first.total) throw new FscApiError(op, "행 수", `전체 ${first.total}행인데 ${rows.length}행만 받음`);
  return rows;
}

export type FscMarket = "KOSPI" | "KOSDAQ" | "KONEX";

/** 하루치 종목 시세(거래량 0 종목 포함, 원 단위). */
export interface FscStockRow {
  date: string;
  code: string;
  name: string;
  market: FscMarket;
  close: number;
  open: number;
  high: number;
  low: number;
  volume: number;
  tradingValue: number;
  marketCapWon: number;
  listedShares: number;
}

const compact = (dateIso: string): string => dateIso.replaceAll("-", "");
const iso = (basDt: string): string => `${basDt.slice(0, 4)}-${basDt.slice(4, 6)}-${basDt.slice(6, 8)}`;
/** 빈 칸은 0이 아니라 NaN으로 둔다(빠진 값을 0원·0주로 읽지 않기 위해). */
const num = (v: string | undefined): number => (v === undefined || v === null || String(v).trim() === "" ? Number.NaN : Number(String(v).replaceAll(",", "")));

export function toStockRow(r: Record<string, string>): FscStockRow {
  return {
    date: iso(r.basDt),
    code: String(r.srtnCd ?? "").trim(),
    name: String(r.itmsNm ?? "").trim(),
    market: r.mrktCtg as FscMarket,
    close: num(r.clpr),
    open: num(r.mkp),
    high: num(r.hipr),
    low: num(r.lopr),
    volume: num(r.trqu),
    tradingValue: num(r.trPrc),
    marketCapWon: num(r.mrktTotAmt),
    listedShares: num(r.lstgStCnt),
  };
}

/** 그날 코스피·코스닥·코넥스 전 종목. 휴장일이거나 아직 올라오지 않았으면 빈 배열. */
export async function fetchFscStockDay(dateIso: string): Promise<FscStockRow[]> {
  return (await fetchFscAll("stock", { basDt: compact(dateIso) })).map(toStockRow);
}

/** 지수 종가(이름이 정확히 같은 지수만), 날짜 오름차순. */
export async function fetchFscIndexCloses(idxNm: string, fromIso: string): Promise<{ date: string; close: number }[]> {
  const rows = await fetchFscAll("index", { idxNm, beginBasDt: compact(fromIso) });
  return rows.filter((r) => r.idxNm === idxNm).map((r) => ({ date: iso(r.basDt), close: num(r.clpr) })).sort((a, b) => (a.date < b.date ? -1 : 1));
}

/** ETF 한 종목의 원 종가, 날짜 오름차순. */
export async function fetchFscEtfCloses(code: string, fromIso: string): Promise<{ date: string; close: number }[]> {
  const rows = await fetchFscAll("etf", { srtnCd: code, beginBasDt: compact(fromIso) });
  return rows.filter((r) => String(r.srtnCd).trim() === code).map((r) => ({ date: iso(r.basDt), close: num(r.clpr) })).sort((a, b) => (a.date < b.date ? -1 : 1));
}
