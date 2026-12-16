/**
 * FIP1C(코어 40% + FIP1 60%) 월말 신호 계산 — 순수 함수(DB·Storage·외부 호출 없음).
 *
 * 정의: 연구 브랜치 docs/research/fip1c-forward-freeze.md §1(동결 24b8947). 계산은 연구 포워드 도구의 코드
 * (lib/ds13Engine.ts의 rank200·fipScore·fipList·pickKeep·simCore, lib/rebalSim.ts)를 그대로 옮기되, FIP1C에 쓰지 않는
 * 선택 인자(코어 필터·대체 평가·상한 비중·시가 체결·보고용 집계)는 뺐다. 부동소수 연산 순서도 연구 코드와 같게 두었다.
 *
 * 왜 매번 2011년부터 다시 따라가나: FIP1은 "기존 보유 종목은 순위 60 이내면 유지", 코어는 "5거래일 연속 상위 2위 밖이면 교체"라
 * 이번 달 목표가 지난 보유에 달려 있다. 연구 포워드 도구도 첫 신호일(2011-01-31)부터 전 구간을 다시 따라가 상태를 만든다.
 * 같은 데이터·같은 순서로 따라가면 같은 결과가 나오므로, 운영도 상태를 따로 저장하지 않고 매번 다시 계산한다.
 *
 * 화면 표시는 "검증 중인 후보(포워드 관찰 중), 매매 권유 아님"이다.
 */
import {
  FIP1C_CORE_MCAP_LOOKBACK_DAYS,
  FIP1C_CORE_N,
  FIP1C_CORE_RANK_DEPTH,
  FIP1C_CORE_RUN_START,
  FIP1C_CORE_SWAP_CONFIRM_DAYS,
  FIP1C_ENDED_GRACE_DAYS,
  FIP1C_EXEC_LAG,
  FIP1C_FIP1_KEEP_RANK,
  FIP1C_FIP1_MIN_SAMPLES,
  FIP1C_FIP1_N,
  FIP1C_FIP1_WINDOW_DAYS,
  FIP1C_FIRST_SIGNAL_MIN_INDEX,
  FIP1C_SLIP_K200,
  FIP1C_SLIP_OTHER,
  FIP1C_UNIVERSE_N,
  FIP1C_VANISH_HALT_DAYS,
  FIP1C_VANISH_MIN_CLOSE,
  FIP1C_VANISH_WINDOW_DAYS,
} from "@/lib/fip1cConfig";

/** 종목 일별 시계열(날짜 오름차순). close = 수정 종가(분할·병합 조정 + 가격 보정), raw = 원 종가, mcapEok = 원 시총(억원). */
export interface Fip1cSeries {
  code: string;
  dates: string[];
  close: Float64Array;
  raw: Float64Array;
  mcapEok: Float64Array;
  vol: Float64Array;
}

export interface Fip1cData {
  /** 거래일 달력(오름차순): 시계열에 한 번이라도 나온 날짜 중 FIP1C_CALENDAR_FROM 이후. */
  cal: string[];
  stocks: Fip1cSeries[];
  /** 제외 규칙(우선주·ETF·스팩·리츠·명시 코드) 해당 종목. */
  excluded: ReadonlySet<string>;
  /** 월말 시장 구분 스냅샷(날짜 오름차순). 판단일 d에는 d 이하 가장 최근 스냅샷을 쓴다. */
  kospiSnapshots: { date: string; codes: ReadonlySet<string> }[];
  /** 매수 배수(computeEffectiveBuyPrice(1)), 매도 비용률(1 − computeEffectiveSellPrice(1, d, "KR")), 기본 슬리피지. */
  buyMult: number;
  sellRate: (d: string) => number;
  baseSlip: number;
}

interface St extends Fip1cSeries {
  idx: Map<string, number>;
}

export interface Fip1cPrepared {
  cal: string[];
  calIdx: Map<string, number>;
  stocks: St[];
  byCode: Map<string, St>;
  data: Fip1cData;
}

export interface Fip1cCandidate {
  rank: number;
  code: string;
  score: number;
  /** 신호일 K200P 시총 순위. */
  k200Rank: number;
}

export interface Fip1cWeight {
  code: string;
  /** 코어 하위 계좌 안 비중(합 1). */
  weightInCore: number;
}

export interface Fip1cCoreState {
  /** 판단일 종가 기준 보유(시가총액 비율로 산 뒤 가격 변동대로 움직인 비중, 하위 계좌 안 재조정 없음). */
  holdings: Fip1cWeight[];
  /** 판단일 종가에 정해져 다음 거래일 종가에 체결될 교체(없으면 null). 체결되면 남는 종목·새 종목 모두 시총 비율로 다시 맞춘다. */
  pending: { sells: string[]; buys: string[]; targets: Fip1cWeight[] } | null;
  /** 이번 신호의 코어 목표: 교체 예정이면 교체 후 시총 비율, 아니면 판단일 보유 비중. */
  targets: Fip1cWeight[];
  /** 보유 종목별 연속 상위 2위 밖 거래일 수. */
  outDays: Record<string, number>;
}

export interface Fip1cSignal {
  signalDate: string;
  firstSignalDate: string;
  k200Count: number;
  /** 신호값(표본 202 이상)이 계산된 K200P 종목 수. */
  validCount: number;
  /** 신호값 높은 순(같으면 K200P 시총 순위 순) 전체. */
  candidates: Fip1cCandidate[];
  /** 신호일 종가 시점 FIP1 보유(시뮬레이션 상태). */
  heldBefore: string[];
  /** FIP1 목표 30종목(유지 종목 순위순 → 신규 순위순). 각각 위성 안 1/30, 계좌 대비 0.6/30. */
  targets: string[];
  /** 목표 중 기존 보유에서 유지된 종목. */
  kept: string[];
  core: Fip1cCoreState;
  /** 직전 월말 신호(체결 전 목표). 첫 신호면 null. */
  prev: { signalDate: string; targets: string[]; coreTargets: Fip1cWeight[] } | null;
}

const MS_DAY = 86_400_000;

/**
 * 화면 매수 수량 규칙(연구 docs/research/fip1c-execution.md와 같은 규칙): 계좌 금액 × 계좌 대비 목표 비중 ÷ 신호일 원 종가를 1주 단위로 반올림.
 * 실제 체결은 다음 거래일 종가라 금액이 조금 달라진다. 금액·종가가 올바르지 않으면 0.
 */
export function fip1cShares(amountWon: number, weight: number, close: number | null): number {
  if (!(amountWon > 0) || !(weight > 0) || close === null || !(close > 0)) return 0;
  return Math.round((amountWon * weight) / close);
}

/**
 * 화면 수량 계산용 신호일 원 종가. 그날 행이 없으면(거래정지 등) 그날 이전의 마지막 원 종가를 쓰고 그 날짜를 함께 돌려준다.
 * dates는 오름차순. 종가가 0 이하·NaN인 행은 건너뛴다. 그날 이전에 쓸 수 있는 종가가 하나도 없으면 null.
 */
export function closeOnOrBefore(dates: readonly string[], raw: ArrayLike<number>, date: string): { close: number; date: string } | null {
  let lo = 0, hi = dates.length - 1, at = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (dates[mid] <= date) { at = mid; lo = mid + 1; } else hi = mid - 1;
  }
  for (let i = at; i >= 0; i--) if (raw[i] > 0) return { close: raw[i], date: dates[i] };
  return null;
}

/** 신호 행의 종가 칸: 신호일 종가면 close만, 직전 종가를 썼으면 그 날짜(close_date)도 남긴다(화면 "종가 없음(직전 종가 사용)" 표시). */
export function signalCloseField(found: { close: number; date: string } | null, signalDate: string): { close: number | null; close_date?: string } {
  if (!found) return { close: null };
  return found.date === signalDate ? { close: found.close } : { close: found.close, close_date: found.date };
}

export function prepareFip1c(data: Fip1cData): Fip1cPrepared {
  const stocks: St[] = data.stocks
    .map((s) => ({ ...s, idx: new Map(s.dates.map((d, i) => [d, i] as [string, number])) }))
    .sort((a, b) => (a.code < b.code ? -1 : 1));
  return { cal: data.cal, calIdx: new Map(data.cal.map((d, i) => [d, i] as [string, number])), stocks, byCode: new Map(stocks.map((s) => [s.code, s])), data };
}

/** 연구 pickKeep: 기존 보유 중 순위 keepRank 이내를 순위순으로 최대 n개 유지하고, 나머지를 순위순으로 채운다. */
export function pickKeep(sorted: string[], held: ReadonlySet<string>, n: number, keepRank: number): string[] {
  const rankOf = new Map(sorted.map((code, k) => [code, k + 1] as [string, number]));
  const keep = [...held]
    .filter((code) => (rankOf.get(code) ?? Number.POSITIVE_INFINITY) <= keepRank)
    .sort((a, b) => (rankOf.get(a) as number) - (rankOf.get(b) as number))
    .slice(0, n);
  const sel = new Set(keep);
  for (const code of sorted) {
    if (sel.size >= n) break;
    sel.add(code);
  }
  return [...sel];
}

/** 연구 fipScore: 창 안 유효 일간 수익률(그날과 전 거래일 모두 가격 행이 있을 때) 중 (상승일 − 하락일) ÷ 표본 수. 표본 부족이면 NaN. */
export function fipScore(cal: string[], s: { idx: Map<string, number>; close: Float64Array }, c: number): number {
  if (c - FIP1C_FIP1_WINDOW_DAYS < 0) return Number.NaN;
  let n = 0, pos = 0, neg = 0;
  for (let k = c - FIP1C_FIP1_WINDOW_DAYS + 1; k <= c; k++) {
    const i = s.idx.get(cal[k]), j = s.idx.get(cal[k - 1]);
    if (i === undefined || j === undefined || !(s.close[i] > 0) || !(s.close[j] > 0)) continue;
    const r = s.close[i] / s.close[j] - 1;
    n++;
    if (r > 0) pos++;
    else if (r < 0) neg++;
  }
  return n >= FIP1C_FIP1_MIN_SAMPLES ? (pos - neg) / n : Number.NaN;
}

/**
 * signalDate(달력에 있는 월말 거래일) 종가 기준 FIP1C 신호. 데이터는 signalDate까지만 쓴다(그 뒤 행은 없는 것으로 본다) —
 * 운영 배치가 신호일 다음 날 오전에 계산하는 상황과 같다.
 */
export function computeFip1cSignal(p: Fip1cPrepared, signalDate: string): Fip1cSignal {
  const run = makeRun(p, signalDate);
  const endIdx = run.endIdx;
  const monthEnds = run.monthEndIdx;
  // 연구 startOf: 인덱스 253 이상 월말 중 목표가 비지 않은 첫 날
  let cS = -1;
  for (const c of monthEnds) {
    if (c < FIP1C_FIRST_SIGNAL_MIN_INDEX) continue;
    if (run.targets(c, new Set()).size > 0) { cS = c; break; }
  }
  if (cS < 0) {
    if (endIdx >= FIP1C_FIRST_SIGNAL_MIN_INDEX && run.targets(endIdx, new Set()).size > 0) cS = endIdx;
    else throw new Error("FIP1: 유효한 신호일이 없다");
  }
  const sigTargets = new Map<number, string[]>();
  const held = run.fip1Sleeve(cS, (c, t) => sigTargets.set(c, [...t.keys()]));
  const tEnd = run.targets(endIdx, held);
  const ranked = run.fipList(endIdx);
  const rk = run.rank(endIdx);
  const capture = new Set<number>();
  const prevC = monthEnds.filter((c) => c >= cS && c < endIdx).pop();
  if (prevC !== undefined) capture.add(prevC);
  const core = run.core(capture);
  const targets = [...tEnd.keys()];
  return {
    signalDate,
    firstSignalDate: p.cal[cS],
    k200Count: Math.min(rk.list.length, FIP1C_UNIVERSE_N),
    validCount: ranked.length,
    candidates: ranked.map((x, k) => ({ rank: k + 1, code: x.code, score: x.x, k200Rank: x.r })),
    heldBefore: [...held],
    targets,
    kept: targets.filter((code) => held.has(code)),
    core: core.end,
    prev: prevC === undefined ? null : { signalDate: p.cal[prevC], targets: sigTargets.get(prevC) ?? [], coreTargets: core.at.get(prevC)?.targets ?? [] },
  };
}

/** 검증용: endDate 종가 직후 코어 보유 비중(연구 포워드 기록의 체결일 보유와 같은 시점). */
export function coreHoldingsAt(p: Fip1cPrepared, endDate: string): Fip1cWeight[] {
  return makeRun(p, endDate).core(new Set()).end.holdings;
}

function makeRun(p: Fip1cPrepared, endDate: string) {
  const { cal, calIdx, stocks, byCode, data } = p;
  const endIdx = calIdx.get(endDate);
  if (endIdx === undefined) throw new Error(`${endDate}이 거래일 달력에 없다`);
  const nCal = endIdx + 1;
  const endedBefore = new Date(Date.parse(endDate) - FIP1C_ENDED_GRACE_DAYS * MS_DAY).toISOString().slice(0, 10);
  const monthEndIdx: number[] = [];
  for (let k = 0; k + 1 < nCal; k++) if (cal[k].slice(0, 7) !== cal[k + 1].slice(0, 7)) monthEndIdx.push(k);

  // 끝 날짜 이하의 마지막 행(종목별). 그 뒤 행은 없는 것으로 본다.
  const lastIdxCache = new Map<string, number>();
  const lastIdx = (s: St): number => {
    let v = lastIdxCache.get(s.code);
    if (v === undefined) {
      let lo = 0, hi = s.dates.length - 1;
      v = -1;
      while (lo <= hi) { const m = (lo + hi) >> 1; if (s.dates[m] <= endDate) { v = m; lo = m + 1; } else hi = m - 1; }
      lastIdxCache.set(s.code, v);
    }
    return v;
  };
  const lastDate = (s: St): string => { const i = lastIdx(s); return i >= 0 ? s.dates[i] : ""; };

  const snaps = data.kospiSnapshots;
  const kospiAt = (d: string): ReadonlySet<string> | undefined => {
    let lo = 0, hi = snaps.length - 1, k = -1;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (snaps[m].date <= d) { k = m; lo = m + 1; } else hi = m - 1; }
    return k >= 0 ? snaps[k].codes : undefined;
  };

  // 연구 rank200·megaAt: 같은 정렬(시총 내림차순, 같으면 코드 오름차순)의 앞 200·앞 60
  const rankCache = new Map<number, { list: St[]; rank: Map<string, number> }>();
  const rank = (c: number): { list: St[]; rank: Map<string, number> } => {
    let v = rankCache.get(c);
    if (!v) {
      const d = cal[c], m = kospiAt(d), e: { s: St; mc: number }[] = [];
      if (m) for (const s of stocks) {
        const i = s.idx.get(d);
        if (i === undefined || data.excluded.has(s.code) || !m.has(s.code)) continue;
        e.push({ s, mc: s.mcapEok[i] });
      }
      e.sort((a, b) => b.mc - a.mc || (a.s.code < b.s.code ? -1 : 1));
      const list = e.slice(0, FIP1C_UNIVERSE_N).map((x) => x.s);
      v = { list, rank: new Map(list.map((s, k) => [s.code, k + 1] as [string, number])) };
      rankCache.set(c, v);
    }
    return v;
  };
  const megaTop = (c: number): St[] => rank(c).list.slice(0, FIP1C_CORE_RANK_DEPTH);

  const fipMemo = new Map<number, { code: string; x: number; r: number }[]>();
  const fipList = (c: number): { code: string; x: number; r: number }[] => {
    let v = fipMemo.get(c);
    if (!v) {
      const rk = rank(c), e: { code: string; x: number; r: number }[] = [];
      for (const s of rk.list) { const x = fipScore(cal, s, c); if (Number.isFinite(x)) e.push({ code: s.code, x, r: rk.rank.get(s.code) as number }); }
      e.sort((a, b) => b.x - a.x || a.r - b.r);
      v = e;
      fipMemo.set(c, v);
    }
    return v;
  };
  const targets = (c: number, held: ReadonlySet<string>): Map<string, number> =>
    new Map(pickKeep(fipList(c).map((x) => x.code), held, FIP1C_FIP1_N, FIP1C_FIP1_KEEP_RANK).map((code) => [code, 1 / FIP1C_FIP1_N] as [string, number]));

  const vanishMemo = new Map<string, boolean>();
  const vanishLoss = (code: string): boolean => {
    let v = vanishMemo.get(code);
    if (v === undefined) {
      const s = byCode.get(code) as St, li = calIdx.get(lastDate(s)) as number;
      let halt = 0;
      for (let k = Math.max(li - FIP1C_VANISH_WINDOW_DAYS + 1, 0); k <= li; k++) if (!s.idx.has(cal[k])) halt++;
      v = halt >= FIP1C_VANISH_HALT_DAYS || s.raw[lastIdx(s)] < FIP1C_VANISH_MIN_CLOSE;
      vanishMemo.set(code, v);
    }
    return v;
  };

  /**
   * FIP1 위성: 연구 rebalSim(lib/rebalSim.ts)의 종가 체결 경로를 그대로 옮긴 것(vanish "rule", lag 1, 시가 체결·대체 평가 없음).
   * 목표 금액은 체결일 종가의 계좌 평가액 × 비중, 매도(전량 청산은 거래정지면 다음 거래일로 순연) → 매수(거래정지면 건너뜀, 현금 한도).
   * 끝 날짜 종가 직후 보유 종목을 돌려준다.
   */
  const fip1Sleeve = (cS: number, onSignal: (c: number, t: Map<string, number>) => void): Set<string> => {
    interface Pos { code: string; s: St; shares: number; lastPx: number }
    const pos = new Map<string, Pos>();
    const pend = new Map<number, Map<string, number>>();
    const deferExit = new Map<number, Set<string>>();
    const sigSet = new Set(monthEndIdx.filter((c) => c >= cS));
    let cash = 1;
    const slipOf = (code: string, c: number): number => (rank(Math.max(c - FIP1C_EXEC_LAG, 0)).rank.has(code) ? FIP1C_SLIP_K200 : FIP1C_SLIP_OTHER);
    const buyMultOf = (slip: number): number => (data.buyMult * (1 + slip)) / (1 + data.baseSlip);
    const sellRateOf = (d: string, slip: number): number => 1 - ((1 - data.sellRate(d)) * (1 - slip)) / (1 - data.baseSlip);
    const val = (q: Pos): number => q.shares * q.lastPx;
    for (let c = cS; c < nCal; c++) {
      const d = cal[c];
      // 1. 평가·소멸 처리
      for (const q of [...pos.values()]) {
        const i = q.s.idx.get(d);
        if (i !== undefined) q.lastPx = q.s.close[i];
        else if (lastDate(q.s) < d && lastDate(q.s) < endedBefore) {
          const v = val(q);
          if (!vanishLoss(q.code)) { const sr = sellRateOf(d, slipOf(q.code, c)); cash += v * (1 - sr); }
          pos.delete(q.code);
        }
      }
      // 2. 체결
      const tgt = pend.get(c), dfr = deferExit.get(c);
      if (tgt || dfr) {
        pend.delete(c); deferExit.delete(c);
        let V = cash;
        for (const q of pos.values()) V += val(q);
        const live = (s: St): number | undefined => { const i = s.idx.get(d); return i !== undefined && s.vol[i] > 0 ? i : undefined; };
        const want = new Map<string, number>(tgt ?? []);
        for (const code of dfr ?? []) want.set(code, 0);
        for (const q of [...pos.values()]) {
          const w = want.get(q.code);
          if (w === undefined && tgt) want.set(q.code, 0);
          if (!want.has(q.code)) continue;
          if ((want.get(q.code) as number) < 0) continue;
          const targetV = (want.get(q.code) as number) * V, cur = val(q);
          if (!(cur > targetV + 1e-12)) continue;
          const full = targetV <= 1e-12;
          if (live(q.s) === undefined) {
            if (full) { const nx = deferExit.get(c + 1) ?? new Set<string>(); nx.add(q.code); deferExit.set(c + 1, nx); }
            continue;
          }
          const amt = full ? cur : cur - targetV, sr = sellRateOf(d, slipOf(q.code, c)), net = amt * (1 - sr);
          cash += net;
          q.shares = full ? 0 : q.shares * (1 - amt / cur);
          if (full) pos.delete(q.code);
        }
        for (const [code, w] of want) {
          if (!(w > 0)) continue;
          const s = byCode.get(code);
          if (!s) continue;
          const targetV = w * V, q0 = pos.get(code), cur = q0 ? val(q0) : 0;
          if (!(targetV > cur + 1e-12)) continue;
          const i = live(s);
          if (i === undefined) continue;
          const bm = buyMultOf(slipOf(code, c)), x = Math.min(targetV - cur, cash / bm);
          if (!(x > 1e-12)) continue;
          const outlay = x * bm, px = s.close[i];
          cash -= outlay;
          if (q0) { q0.shares += x / px; q0.lastPx = px; }
          else pos.set(code, { code, s, shares: x / px, lastPx: px });
        }
      }
      // 4. 신호(체결일이 데이터 안에 있을 때만 — 끝 날짜의 신호는 호출한 쪽이 따로 계산)
      if (c + FIP1C_EXEC_LAG < nCal && sigSet.has(c)) {
        const t = targets(c, new Set(pos.keys()));
        onSignal(c, t);
        pend.set(c + FIP1C_EXEC_LAG, t);
      }
    }
    return new Set(pos.keys());
  };

  /**
   * 코어: 연구 simCore(N = 2, lag 1, 필터·대체·상한 없음)를 그대로 옮긴 것. 매일 KOSPI 시총 상위 2를 보고, 보유 종목이 5거래일 연속 밖이면
   * 교체를 정해 다음 거래일 종가에 체결한다(관련 종목이 거래정지면 하루씩 미룸). 체결 때는 남는 종목·새 종목을 판단일 시총 비율로 다시 맞춘다.
   * capture에 든 인덱스와 끝 날짜의 상태(그날 판단 포함)를 돌려준다.
   */
  const core = (capture: ReadonlySet<number>): { end: Fip1cCoreState; at: Map<number, Fip1cCoreState> } => {
    const cPE = calIdx.get(FIP1C_CORE_RUN_START);
    if (cPE === undefined || cPE > endIdx) throw new Error(`${FIP1C_CORE_RUN_START}이 거래일 달력에 없다`);
    interface CPos { code: string; s: St; shares: number; lastPx: number; out: number }
    const pos = new Map<string, CPos>();
    let cash = 1;
    // decide()가 클로저 안에서 바꾸므로 null로 좁혀지지 않게 선언한다.
    let pend = null as { c: number; sells: string[]; buys: string[]; mc: Map<string, number> } | null;
    const buyMult = data.buyMult;
    const val = (q: CPos): number => q.shares * q.lastPx;
    const mcapNear = (s: St, c: number): number => {
      for (let k = c; k >= Math.max(c - FIP1C_CORE_MCAP_LOOKBACK_DAYS, 0); k--) { const i = s.idx.get(cal[k]); if (i !== undefined && s.mcapEok[i] > 0) return s.mcapEok[i]; }
      return Number.NaN;
    };
    const decide = (c: number): void => {
      const top = megaTop(c).slice(0, FIP1C_CORE_N), topSet = new Set(top.map((s) => s.code));
      for (const q of pos.values()) q.out = topSet.has(q.code) ? 0 : q.out + 1;
      if (!pend) {
        const sells = [...pos.values()].filter((q) => q.out >= FIP1C_CORE_SWAP_CONFIRM_DAYS).map((q) => q.code);
        const need = FIP1C_CORE_N - (pos.size - sells.length);
        if (sells.length > 0 || need > 0) {
          const buys = top.filter((s) => !pos.has(s.code)).slice(0, Math.max(need, 0)).map((s) => s.code);
          const mc = new Map<string, number>();
          for (const code of [...pos.keys()].filter((k) => !sells.includes(k)).concat(buys)) mc.set(code, mcapNear(byCode.get(code) as St, c));
          if ([...mc.values()].every((x) => Number.isFinite(x) && x > 0) && (sells.length > 0 || buys.length > 0)) pend = { c: c + FIP1C_EXEC_LAG, sells, buys, mc };
        }
      }
    };
    const snapshot = (): Fip1cCoreState => {
      let V = 0;
      for (const q of pos.values()) V += val(q);
      const holdings = [...pos.values()].map((q) => ({ code: q.code, weightInCore: V > 0 ? val(q) / V : 0 }));
      let pending: Fip1cCoreState["pending"] = null;
      if (pend) {
        const ev = pend;
        const final = [...[...pos.keys()].filter((k) => !ev.sells.includes(k)), ...ev.buys];
        const sumMc = final.reduce((a, code) => a + (ev.mc.get(code) as number), 0);
        pending = { sells: [...ev.sells], buys: [...ev.buys], targets: final.map((code) => ({ code, weightInCore: (ev.mc.get(code) as number) / sumMc })) };
      }
      const outDays: Record<string, number> = {};
      for (const q of pos.values()) outDays[q.code] = q.out;
      return { holdings, pending, targets: pending ? pending.targets : holdings, outDays };
    };
    const at = new Map<number, Fip1cCoreState>();
    for (let c = cPE; c < nCal; c++) {
      const d = cal[c], sr = data.sellRate(d);
      for (const q of [...pos.values()]) {
        const i = q.s.idx.get(d);
        if (i !== undefined) q.lastPx = q.s.close[i];
        else if (lastDate(q.s) < d && lastDate(q.s) < endedBefore) { const v = val(q); cash += v * (1 - sr); pos.delete(q.code); }
      }
      if (pend && pend.c === c) {
        const ev = pend;
        const final = [...[...pos.keys()].filter((k) => !ev.sells.includes(k)), ...ev.buys];
        const halted = [...new Set([...ev.sells, ...final])].some((code) => { const s = byCode.get(code); const i = s?.idx.get(d); return !s || i === undefined || s.vol[i] === 0; });
        if (halted) ev.c = c + 1;
        else {
          pend = null;
          for (const code of ev.sells) {
            const q = pos.get(code);
            if (!q) continue;
            const v = val(q);
            cash += v * (1 - sr);
            pos.delete(code);
          }
          const sumMc = final.reduce((a, code) => a + (ev.mc.get(code) as number), 0);
          let V0 = cash;
          for (const q of pos.values()) V0 += val(q);
          const target = (code: string): number => (V0 * (ev.mc.get(code) as number)) / sumMc;
          for (const q of pos.values()) {
            const cur = val(q), t = target(q.code);
            if (!(cur > t)) continue;
            const sold = cur - t;
            q.shares -= sold / q.lastPx;
            cash += sold * (1 - sr);
          }
          const needs: { code: string; need: number }[] = [];
          for (const code of final) { const q = pos.get(code); const cur = q ? val(q) : 0, t = target(code); if (t > cur) needs.push({ code, need: t - cur }); }
          const totalNeed = needs.reduce((a, x) => a + x.need, 0);
          const scale = totalNeed > 0 ? Math.min(1, cash / (buyMult * totalNeed)) : 0;
          for (const { code, need } of needs) {
            const x = need * scale, outlay = x * buyMult, q = pos.get(code);
            cash -= outlay;
            if (q) q.shares += x / q.lastPx;
            else { const s = byCode.get(code) as St, i = s.idx.get(d) as number, adj = s.close[i]; pos.set(code, { code, s, shares: x / adj, lastPx: adj, out: 0 }); }
          }
        }
      }
      // 연구 simCore는 체결일이 데이터 안에 있을 때만 판단한다. 끝 날짜의 판단은 그날까지의 데이터만 쓰므로 여기서도 해서 "교체 예정"을 보여준다(체결은 하지 않음).
      decide(c);
      if (capture.has(c)) at.set(c, snapshot());
    }
    return { end: snapshot(), at };
  };

  return { endIdx, monthEndIdx, rank, fipList, targets, fip1Sleeve, core };
}
