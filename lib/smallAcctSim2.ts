/**
 * [임시 연구 — 병합 금지] 실전 소액 계좌 시뮬레이터 2판(회차 21 관문 J, 사전등록 docs/research/queue-small.md §3).
 * 회차 20 판(lib/smallAcctSim.ts)을 슬리브(코어·FIP 월 신호 슬리브·LV 일 신호 슬롯 슬리브)와 손절·코어 소수 주 체결로 일반화했다. 한 계좌(현금 공유)를 일별로 돌린다.
 * 신호(순위표·시총 순서·앙상블 순위·변동성 배율)는 호출자가 엔진에서 가져오고 이 모듈은 체결 단위(1주/정확 금액)만 다르게 한다. 체결 규칙·비용은 lib/rebalSim.ts·lib/slotSim.ts와 같은 공식이다.
 * LV 슬리브 슬롯 크기는 "슬리브 몫 × 그 시점 계좌 평가액" 기준이고 월말 재조정은 하지 않는다(엔진의 하위 계좌 이동과 다른 점, queue-small.md §3-4). 이 모듈은 I/O 없음.
 */
import type { SimEnv } from "@/lib/slotSim";
import type { S } from "@/scripts/researchHarness";
import { SA_BUYABLE_FRAC, SA_EPS_SHARES } from "@/lib/smallAcctConfig";
import { SM_FRAC_MIN_ORDER_WON, SM_FRAC_MIN_PRICE_WON } from "@/lib/autoRound21Config";

export interface Sa2Fip { w: number; n: number; keepRank: number; stop?: number; /** 신호일 c의 FIP 순위표. ok(매수 가능·손절 대기 제외)를 주면 선택 규칙(업종 분산·탐욕 순서·상관 필터)을 걸기 전에 먼저 적용할 수 있다(회차 22). 기본 구현은 ok를 무시한다. */ ranked: (c: number, ok?: (code: string) => boolean) => string[]; slipOf: (code: string, c: number) => number }
export interface Sa2Lv {
  w: number; slots: number; keepRank: number; keepCap: number; cooldown: number; band: number; stop?: number; slip: number;
  items: (c: number) => { code: string; leg: number }[];
  rankOf: (code: string, c: number, i: number) => number | null;
  capRank: (code: string, c: number) => number;
  mult: (c: number, codes: string[]) => number;
}
export interface Sa2Ctx {
  CAL: string[]; nCal: number; cS: number; env: SimEnv;
  stockOf: (code: string) => S | undefined;
  isMonthEnd: (c: number) => boolean;
  megaTop: (c: number) => S[];
  mcapNear: (s: S, c: number) => number;
  pickKeep: (sorted: string[], held: ReadonlySet<string>, n: number, keepRank: number) => string[];
  slipOf: (code: string, c: number) => number;
  vanishLoss: (code: string) => boolean;
  /** 직전 월말(신호일 c보다 앞선 가장 가까운 월말) 종목 원 종가. 없으면 NaN. 코어 소수 주 조건(전월 말 종가 ≥ 1만 원)용. */
  prevMonthEndRaw: (s: S, c: number) => number;
  /** 코어 몫(0이면 코어 없음), 코어 종목 수, 교체 확인 거래일 수. */
  coreW: number; nCore: number; confirmDays: number;
  fip?: Sa2Fip; lv?: Sa2Lv;
  /** 수정 시가가 이 값(전일 종가 대비 괴리)을 넘으면 종가로 대신한다(OPN_MAX_GAP). */
  openMaxGap: number;
}
export interface Sa2Opts {
  account: number; lot: boolean; buyable: boolean;
  /** 코어만 소수 주(정확 금액), 체결일 시가 체결(queue-small.md §3-7). 위성은 lot·buyable 그대로. */
  fracCore?: boolean;
  /** 정보용 변형: 코어 소수 주 체결을 시가가 아닌 종가로(시가 체결 효과만 따로 보기 위함). */
  fracClose?: boolean;
  /** 기준 실행용: 코어에 매수 가능 조건을 적용하지 않는다(소수 주 가정의 "정확 비중" 기준). */
  coreFree?: boolean;
  snapDays?: ReadonlySet<number>; holdLimit?: number;
  /** 월 신호 체결 때 코어 안 비중의 기준(sim-engine-gap.md §3 4a·§4). "signal"(기본, 2026-12-24 사용자 결정부터) = 그 달 신호일 시총(문서 정의). "event" = 마지막 코어 교체 신호일 시총(회차 21~28 시험이 쓴 기존 동작, 과거 시험 재현에만 명시해서 쓴다). "drift" = 현재 평가액 비율(차이 분해용, 시험·판정에 쓰지 않는다). */
  coreMcap?: "event" | "signal" | "drift";
  /** 정보용(2026-12-24, 시험·판정·포워드에 쓰지 않는다): 코어 구성원을 무엇으로 볼지. "held"(기본, 기존 동작) = 지금 1주라도 보유한 코어 종목. 목표가 0주로 반올림된 종목은 날마다 "빈 자리"로 다시 편입돼 코어 이벤트가 반복된다. "set" = 편입이 정해진 종목(0주여도 구성원). */
  coreMembers?: "held" | "set";
  /** 코어 자리 규칙(sm3-forward-freeze.md §7). "fixed"(기본, 2026-12-24 사용자 결정부터) = 0주여도 자리를 차지하고, 매수 가능 여부는 월 신호일에 정해 다음 월 신호일까지 고정하며, 정식 교체일·월 체결일이 아니면 코어 주문이 없다. "held" = 회차 21~28 시험이 쓴 기존 동작(과거 시험 재현에만 명시해서 쓴다). "fixed"에서는 coreMembers를 쓰지 않는다. */
  coreSeats?: "held" | "fixed";
  /** 포워드 기록·앱 대조용(회차 21 이후 추가, 시뮬레이션에는 영향 없음): true면 주문 로그·손절 로그·LV 변동성 배율 로그를 남긴다. */
  log?: boolean;
}
export interface Sa2Run {
  dates: string[]; ret: number[]; equity: number[];
  errSum: number; errN: number; zeroSum: number; zeroExecs: number;
  coreAtMonth: Map<number, string>;
  holdDaySum: number; holdDays: number; costSum: number; tradedSum: number;
  snaps: { c: number; cash: number; hold: { role: string; code: string; units: number; /** 그날 원 종가 기준 주수·원 종가·진입 후 최고 수정 종가(로그용) */ qty: number; rawPx: number; peak: number }[]; equity: number }[];
  buyLog: { sigC: number; code: string; role: string; rawSig: number; vSig: number }[];
  coreEvents: number; haltDefer: number; minCash: number; overDays: number; maxHold: number;
  /** 체결(매수·매도 주문) 건수, 손절 발동 건수(FIP·LV), 소수 주 코어 체결 로그(독립 재계산용: 체결일 c·종목·사용한 체결가(수정)). */
  orders: number; stopsFip: number; stopsLv: number; lvEntries: number; lvResizes: number;
  fracFills: { c: number; code: string; adjPx: number; kind: "open" | "close" }[];
  /** 로그(opts.log일 때만 채운다): 주문(체결일 c, 수량 = 원 종가 기준 주수, 사유), 손절 발생(신호일 c; 매도는 다음 거래일), LV 변동성 배율(신호일 c, 배율 m, 대상 종목). */
  orderLog: { c: number; role: string; code: string; side: "buy" | "sell"; qty: number; rawPx: number; adjPx: number; why: string }[];
  stopLog: { c: number; role: string; code: string }[];
  lvMLog: { c: number; m: number; codes: string[] }[];
}

type Role = "core" | "fip" | "lv";
interface Pos { role: Role; code: string; s: S; units: number; lastAdj: number; peak: number; sched: boolean }

export function simSmallAcct2(x: Sa2Ctx, o: Sa2Opts): Sa2Run {
  const coreMcap = o.coreMcap ?? "signal", fixedSeats = (o.coreSeats ?? "fixed") === "fixed";
  const { CAL, nCal, cS, env } = x;
  const pos = new Map<string, Pos>(); // 키 = 역할|종목
  const kOf = (role: Role, code: string): string => `${role}|${code}`;
  let cash = o.account, prevV = o.account;
  const out: Sa2Run = { dates: [], ret: [], equity: [], errSum: 0, errN: 0, zeroSum: 0, zeroExecs: 0, coreAtMonth: new Map(), holdDaySum: 0, holdDays: 0, costSum: 0, tradedSum: 0, snaps: [], buyLog: [], coreEvents: 0, haltDefer: 0, minCash: o.account, overDays: 0, maxHold: 0, orders: 0, stopsFip: 0, stopsLv: 0, lvEntries: 0, lvResizes: 0, fracFills: [], orderLog: [], stopLog: [], lvMLog: [] };
  const buyMultOf = (slip: number): number => (env.stockBuyMult * (1 + slip)) / (1 + env.baseSlip);
  const sellRateOf = (d: string, slip: number): number => 1 - ((1 - env.sellRate(d)) * (1 - slip)) / (1 - env.baseSlip);
  const val = (p: Pos): number => p.units * p.lastAdj;
  const live = (s: S, d: string): number | undefined => { const i = s.idx.get(d); return i !== undefined && s.vol[i] > 0 ? i : undefined; };
  const slipFor = (role: Role, code: string, c: number): number => (role === "lv" ? (x.lv as Sa2Lv).slip : role === "fip" ? (x.fip as Sa2Fip).slipOf(code, c) : x.slipOf(code, c));
  /** 체결가(수정·원). 코어 소수 주 모드의 코어는 시가(없거나 괴리 초과면 종가), 그 밖은 종가. */
  const fillPx = (s: S, i: number, openMode: boolean): { adj: number; raw: number; kind: "open" | "close" } => {
    if (openMode) {
      const op = (s as S & { open?: Float64Array }).open?.[i];
      const pc = i > 0 ? s.close[i - 1] : Number.NaN;
      if (op !== undefined && op > 0 && !(pc > 0 && Math.abs(op / pc - 1) > x.openMaxGap)) return { adj: op, raw: s.raw[i], kind: "open" };
    }
    return { adj: s.close[i], raw: s.raw[i], kind: "close" };
  };
  const fracOkAt = (s: S, c: number): boolean => { const v = x.prevMonthEndRaw(s, c); return Number.isFinite(v) && v >= SM_FRAC_MIN_PRICE_WON; };
  let pendCore: { c: number; sells: string[]; buys: string[]; mc: Map<string, number>; sigC: number } | null = null;
  const pendM = new Map<number, { codes: string[]; sigC: number }>();
  const pendFipStop = new Map<number, Set<string>>();
  const fipStopped = new Set<string>(); // 손절 신호가 났고 아직 팔리지 않은 FIP 종목
  const pendLvExit = new Map<number, Map<string, string>>();
  const pendLvEnt = new Map<number, { codes: string[]; free: number; m: number; sigC: number; vSig: number }[]>();
  const pendLvResize = new Map<number, number>();
  const lvLastExit = new Map<string, number>();
  let lvReserved = 0;
  const deferred = new Set<string>();
  const outCnt = new Map<string, number>();
  let coreSet: string[] = [], coreMc = new Map<string, number>();
  /** 코어 매수 가능 여부를 정한 월 신호일과 그날 평가액(coreSeats "fixed"). */
  let coreRef: { c: number; V: number } | null = null;
  const okCoreAt = (s: S, c: number, V: number): boolean => {
    if (o.coreFree === true || !o.buyable || (o.fracCore === true && fracOkAt(s, c))) return true;
    const i = s.idx.get(CAL[c]);
    return i !== undefined && s.raw[i] > 0 && s.raw[i] <= SA_BUYABLE_FRAC * V;
  };
  const sigRef = new Map<string, number>();
  const equityAt: number[] = [];
  let why = ""; // 주문 로그용 사유(시뮬레이션에 영향 없음)

  /** 한 키를 목표 금액(0이면 전량)으로 줄인다(체결 직전 평가 기준). 반환: 거래 대금. frac = 코어 소수 주(정확 금액). */
  const sellTo = (k: string, wantAmt: number, d: string, c: number, openMode: boolean): { traded: number; cost: number } => {
    const p = pos.get(k);
    if (!p) return { traded: 0, cost: 0 };
    const i = live(p.s, d);
    const full = wantAmt <= 1e-9, cur = val(p);
    if (i === undefined) { if (full) deferred.add(k); return { traded: 0, cost: 0 }; }
    const frac = p.role === "core" && o.fracCore === true && fracOkAt(p.s, c), f = fillPx(p.s, i, openMode && frac && !o.fracClose);
    let amt = 0;
    if (full) amt = cur;
    else if (o.lot && !frac) { const tn = Math.round(wantAmt / f.raw), cn = (p.units * f.adj) / f.raw; if (cn > tn + SA_EPS_SHARES) amt = (cn - tn) * f.raw; }
    else if (cur > wantAmt + 1e-9) amt = cur - wantAmt;
    if (!(amt > 1e-9)) { if (full) { pos.delete(k); deferred.delete(k); } return { traded: 0, cost: 0 }; }
    if (!full && frac && amt < SM_FRAC_MIN_ORDER_WON) return { traded: 0, cost: 0 };
    const sr = sellRateOf(d, slipFor(p.role, p.code, c)), net = amt * (1 - sr);
    cash += net; out.orders++;
    if (o.log) out.orderLog.push({ c, role: p.role, code: p.code, side: "sell", qty: amt / f.raw, rawPx: f.raw, adjPx: f.adj, why });
    p.units = full ? 0 : p.units - amt / f.adj;
    if (frac) out.fracFills.push({ c, code: p.code, adjPx: f.adj, kind: f.kind });
    if (full || p.units * f.adj < 1e-6) { pos.delete(k); deferred.delete(k); if (p.role === "core" && !(fixedSeats && coreSet.includes(p.code))) outCnt.delete(p.code); if (p.role === "lv") lvLastExit.set(p.code, c); }
    return { traded: amt, cost: amt * sr };
  };
  /** 한 키를 목표 금액까지 늘린다(현금 한도 내). 반환: 거래 대금·비용·0주(1주 단위에서 목표가 0주이거나 못 산 신규) 여부. */
  const buyTo = (role: Role, code: string, wantAmt: number, d: string, c: number, openMode: boolean, sigC?: number, vSig?: number): { traded: number; cost: number; zero: boolean } => {
    const k = kOf(role, code), s = x.stockOf(code);
    if (!s) return { traded: 0, cost: 0, zero: false };
    const i = live(s, d);
    if (i === undefined) return { traded: 0, cost: 0, zero: false };
    const frac = role === "core" && o.fracCore === true && fracOkAt(s, c), f = fillPx(s, i, openMode && frac && !o.fracClose), p0 = pos.get(k), cur = p0 ? val(p0) : 0, bm = buyMultOf(slipFor(role, code, c));
    let buyUnits = 0, outlay = 0, zero = false;
    if (o.lot && !frac) {
      const tn = Math.round(wantAmt / f.raw), cn = p0 ? (p0.units * f.adj) / f.raw : 0, wantN = Math.floor(tn - cn + SA_EPS_SHARES), affordable = Math.floor(cash / (f.raw * bm) + SA_EPS_SHARES), n = Math.min(wantN, affordable);
      if (tn < 1) zero = true;
      if (n >= 1) { outlay = n * f.raw * bm; buyUnits = (n * f.raw) / f.adj; }
    } else if (wantAmt > cur + 1e-9) {
      const xv = Math.min(wantAmt - cur, cash / bm);
      if (xv > 1e-9 && !(frac && xv < SM_FRAC_MIN_ORDER_WON)) { outlay = xv * bm; buyUnits = xv / f.adj; }
    }
    if (!(buyUnits > 0)) return { traded: 0, cost: 0, zero };
    cash -= outlay; out.orders++;
    if (o.log) out.orderLog.push({ c, role, code, side: "buy", qty: (buyUnits * f.adj) / f.raw, rawPx: f.raw, adjPx: f.adj, why });
    if (frac) out.fracFills.push({ c, code, adjPx: f.adj, kind: f.kind });
    if (p0) p0.units += buyUnits;
    else {
      pos.set(k, { role, code, s, units: buyUnits, lastAdj: f.adj, peak: f.adj, sched: false });
      if (sigC !== undefined && o.buyable) { const si = s.idx.get(CAL[sigC]); out.buyLog.push({ sigC, code, role, rawSig: si === undefined ? Number.NaN : s.raw[si], vSig: vSig ?? equityAt[sigC] ?? Number.NaN }); }
    }
    return { traded: outlay, cost: outlay - buyUnits * f.adj, zero };
  };
  const stockValue = (): number => { let V = cash; for (const p of pos.values()) V += val(p); return V; };

  for (let c = cS; c < nCal; c++) {
    const d = CAL[c];
    let costF = 0, traded = 0;
    // 1. 평가·상장폐지 처리
    for (const p of [...pos.values()]) {
      const i = p.s.idx.get(d);
      if (i !== undefined) p.lastAdj = p.s.close[i];
      else if (p.s.last < d && p.s.last < env.endedBefore) {
        const v = val(p), k = kOf(p.role, p.code);
        if (!x.vanishLoss(p.code)) { const sr = sellRateOf(d, slipFor(p.role, p.code, c)); cash += v * (1 - sr); costF += (v * sr) / prevV; traded += v; out.orders++; if (o.log) out.orderLog.push({ c, role: p.role, code: p.code, side: "sell", qty: p.units * p.lastAdj / (p.s.raw[p.s.raw.length - 1] || 1), rawPx: p.s.raw[p.s.raw.length - 1], adjPx: p.lastAdj, why: "폐지" }); }
        pos.delete(k); deferred.delete(k);
        if (p.role === "core") { coreSet = coreSet.filter((q) => q !== p.code); outCnt.delete(p.code); }
        if (p.role === "lv") lvLastExit.set(p.code, c);
        if (p.role === "fip") fipStopped.delete(p.code);
      }
    }
    // 0주로 자리만 차지한 코어 종목의 상장폐지: 자리를 비운다(§7-2의 1)
    if (fixedSeats) for (const code of coreSet.filter((q) => !pos.has(kOf("core", q)))) { const s = x.stockOf(code); if (!s || (s.last < d && s.last < env.endedBefore)) { coreSet = coreSet.filter((q) => q !== code); outCnt.delete(code); } }
    // 2-a. 손절·LV 매도 체결(전량, 종가)
    const fs = pendFipStop.get(c);
    if (fs) {
      pendFipStop.delete(c);
      why = "손절(FIP)";
      for (const code of fs) {
        const k = kOf("fip", code);
        if (!pos.has(k)) { fipStopped.delete(code); continue; }
        const r = sellTo(k, 0, d, c, false);
        if (r.traded > 0) { traded += r.traded; costF += r.cost / prevV; }
        if (!pos.has(k)) fipStopped.delete(code); else { const nx = pendFipStop.get(c + 1) ?? new Set<string>(); nx.add(code); pendFipStop.set(c + 1, nx); }
      }
    }
    const lx = pendLvExit.get(c);
    if (lx) {
      pendLvExit.delete(c);
      for (const [code, lxWhy] of lx) {
        why = lxWhy === "손절" ? "손절(LV)" : `LV 청산(${lxWhy})`;
        const k = kOf("lv", code);
        if (!pos.has(k)) continue;
        const r = sellTo(k, 0, d, c, false);
        if (r.traded > 0) { traded += r.traded; costF += r.cost / prevV; }
        else if (pos.has(k)) { const nx = pendLvExit.get(c + 1) ?? new Map<string, string>(); nx.set(code, "순연"); pendLvExit.set(c + 1, nx); }
      }
    }
    // 2-b. 코어 이벤트·월 신호 체결
    const ce = pendCore && pendCore.c === c ? pendCore : null, mx = pendM.get(c);
    const tgtAmt = new Map<string, number>();
    let coreEv = false;
    if (ce || mx || deferred.size) {
      const openMode = o.fracCore === true && !o.fracClose && !!(ce || mx);
      if (openMode) for (const p of pos.values()) if (p.role === "core") { const i = live(p.s, d); if (i !== undefined && fracOkAt(p.s, c)) p.lastAdj = fillPx(p.s, i, true).adj; }
      const V = stockValue();
      const want = new Map<string, number>();
      if (ce) {
        const final = [...coreSet.filter((q) => !ce.sells.includes(q)), ...ce.buys];
        const involved = [...new Set([...ce.sells, ...final])];
        // 비우는 종목이 모두 0주면(또는 빈 자리를 채우면) 자리만 바꾸고 주문이 없다 — 미룰 것도 없다(§7-2의 5·6·9)
        const seatOnly = fixedSeats && !ce.sells.some((q) => pos.has(kOf("core", q)));
        const halted = !seatOnly && involved.some((code) => { const s = x.stockOf(code); return !s || live(s, d) === undefined; });
        if (halted) { out.haltDefer++; ce.c = c + 1; } else {
          pendCore = null; coreEv = true; out.coreEvents++;
          let B = 0; for (const p of pos.values()) if (p.role === "core") B += val(p);
          coreSet = final; coreMc = ce.mc;
          for (const q of ce.sells) outCnt.delete(q);
          const sumMc = final.reduce((a, code) => a + (ce.mc.get(code) as number), 0);
          if (!mx && !seatOnly) { for (const code of final) want.set(kOf("core", code), (B * (ce.mc.get(code) as number)) / sumMc); for (const code of ce.sells) want.set(kOf("core", code), 0); }
          for (const code of ce.buys) sigRef.set(kOf("core", code), fixedSeats && coreRef ? coreRef.c : ce.sigC);
        }
      }
      if (mx) {
        pendM.delete(c);
        if (x.coreW > 0) {
          let mcM = coreMc;
          if (coreMcap === "signal" || (coreMcap === "drift" && !coreEv)) {
            const alt = new Map(coreSet.map((code) => { const p = pos.get(kOf("core", code)); return [code, coreMcap === "signal" ? x.mcapNear(x.stockOf(code) as S, mx.sigC) : p ? val(p) : Number.NaN] as [string, number]; }));
            if ([...alt.values()].every((v) => Number.isFinite(v) && v > 0)) mcM = alt;
          }
          const sumMc = coreSet.reduce((a, code) => a + (mcM.get(code) ?? 0), 0);
          for (const code of coreSet) want.set(kOf("core", code), (x.coreW * V * (mcM.get(code) ?? 0)) / sumMc);
          if (fixedSeats) for (const code of coreSet) if (!pos.has(kOf("core", code))) sigRef.set(kOf("core", code), mx.sigC);
        }
        if (x.fip) for (const code of mx.codes) { want.set(kOf("fip", code), (x.fip.w * V) / x.fip.n); if (!pos.has(kOf("fip", code))) sigRef.set(kOf("fip", code), mx.sigC); }
        for (const [k, p] of pos) if (p.role !== "lv" && !want.has(k)) want.set(k, 0);
        out.coreAtMonth.set(c, [...coreSet].sort().join(","));
      }
      for (const k of deferred) want.set(k, 0);
      why = mx ? "월 리밸런스" : ce ? "코어 교체" : "순연 매도";
      for (const [k, amt] of want) if (amt > 1e-9) tgtAmt.set(k, amt);
      // 매도 → 매수(코어 먼저, FIP는 순위 순; want 삽입 순서 = 코어 → FIP)
      for (const [k, wantAmt] of want) { const r = sellTo(k, wantAmt, d, c, openMode); traded += r.traded; costF += r.cost / prevV; }
      let zero = 0;
      for (const [k, wantAmt] of want) {
        if (!(wantAmt > 1e-9)) continue;
        const role = (k.startsWith("core|") ? "core" : "fip") as Role, code = k.slice(role.length + 1);
        // 보유가 없는 코어 종목을 새로 살 때는 월 신호일에 정한 매수 가능 집합에 있어야 한다(§7-2의 8)
        if (fixedSeats && role === "core" && !pos.has(k) && coreRef && !okCoreAt(x.stockOf(code) as S, coreRef.c, coreRef.V)) { if (mx) zero++; continue; }
        const r = buyTo(role, code, wantAmt, d, c, openMode && role === "core", sigRef.get(k));
        traded += r.traded; costF += r.cost / prevV;
        if (mx && r.zero) zero++;
      }
      if (mx) { out.zeroSum += zero; out.zeroExecs++; }
    }
    // 2-c. LV 비중 조정(밴드 이탈) → 신규 편입
    const lv = x.lv;
    const lvTgt = new Map<string, number>();
    if (lv) {
      const rs = pendLvResize.get(c);
      if (rs !== undefined) {
        pendLvResize.delete(c);
        const V0 = stockValue(), target = (1 / lv.slots) * rs * lv.w * V0;
        why = "LV 배율 조정";
        const lps = [...pos.values()].filter((p) => p.role === "lv" && !p.sched && live(p.s, d) !== undefined);
        let did = false;
        for (const p of lps) { const k = kOf("lv", p.code), before = out.orders; const r = sellTo(k, target, d, c, false); traded += r.traded; costF += r.cost / prevV; if (out.orders > before) did = true; }
        for (const p of lps) { if (!pos.has(kOf("lv", p.code))) continue; const before = out.orders; const r = buyTo("lv", p.code, target, d, c, false); traded += r.traded; costF += r.cost / prevV; if (out.orders > before) did = true; lvTgt.set(kOf("lv", p.code), target); }
        if (did) out.lvResizes++;
      }
      const en = pendLvEnt.get(c);
      if (en) {
        pendLvEnt.delete(c);
        const V0 = stockValue();
        why = "LV 편입";
        for (const { codes, free, m, sigC, vSig } of en) {
          lvReserved -= free;
          let filled = 0;
          for (const code of codes) {
            if (filled >= free) break;
            if (pos.has(kOf("lv", code))) continue;
            const s = x.stockOf(code);
            if (!s || live(s, d) === undefined) continue;
            const amt = Math.min((1 / lv.slots) * m * lv.w * V0, cash);
            if (!(amt > 0)) continue;
            const r = buyTo("lv", code, amt, d, c, false, sigC, vSig);
            traded += r.traded; costF += r.cost / prevV;
            lvTgt.set(kOf("lv", code), (1 / lv.slots) * m * lv.w * V0);
            if (r.zero) out.zeroSum++;
            if (pos.has(kOf("lv", code))) { filled++; out.lvEntries++; }
          }
        }
      }
    }
    // 2-d. 오차 기록(체결 직후; 목표 종목 전체)
    if (tgtAmt.size || lvTgt.size) {
      const V2 = stockValue();
      for (const [k, amt] of [...tgtAmt, ...lvTgt]) {
        const p = pos.get(k), a = p ? val(p) / V2 : 0;
        out.errSum += Math.abs(a - amt / V2) * 100; out.errN++;
      }
    }
    // 3. 기록(모든 보유를 종가로 다시 평가: 코어 시가 체결 뒤 종가 평가 포함)
    for (const p of pos.values()) { const i = p.s.idx.get(d); if (i !== undefined) { p.lastAdj = p.s.close[i]; p.peak = Math.max(p.peak, p.lastAdj); } }
    const V = stockValue();
    equityAt[c] = V;
    if (c > cS) { out.dates.push(d); out.ret.push((V / prevV - 1) * 100); out.equity.push(V); }
    out.costSum += costF; out.tradedSum += prevV > 0 ? traded / 2 / prevV : 0;
    const nHold = new Set([...pos.values()].map((p) => p.code)).size;
    out.holdDaySum += nHold; out.holdDays++; out.maxHold = Math.max(out.maxHold, nHold); out.minCash = Math.min(out.minCash, cash);
    if (o.holdLimit !== undefined && nHold > o.holdLimit + deferred.size) out.overDays++;
    if (o.snapDays?.has(c)) out.snaps.push({ c, cash, hold: [...pos.values()].map((p) => { const i = p.s.idx.get(d), rp = i === undefined ? Number.NaN : p.s.raw[i]; return { role: p.role, code: p.code, units: p.units, qty: (p.units * p.lastAdj) / rp, rawPx: rp, peak: p.peak }; }), equity: V });
    // 4. 신호
    if (c + 1 < nCal) {
      const okBuy = (s: S): boolean => { if (!o.buyable) return true; const i = s.idx.get(d); return i !== undefined && s.raw[i] > 0 && s.raw[i] <= SA_BUYABLE_FRAC * V; };
      const okCore = (s: S): boolean => o.coreFree === true || (o.fracCore === true && fracOkAt(s, c)) || okBuy(s);
      if (x.coreW > 0) {
        if (fixedSeats && (coreRef === null || x.isMonthEnd(c))) coreRef = { c, V };
        const top = x.megaTop(c).filter(fixedSeats && coreRef ? (s) => okCoreAt(s, (coreRef as { c: number }).c, (coreRef as { V: number }).V) : okCore).slice(0, x.nCore), topSet = new Set(top.map((s) => s.code));
        const heldCore = fixedSeats ? [...coreSet] : o.coreMembers === "set" ? [...new Set(coreSet)] : [...pos.values()].filter((p) => p.role === "core").map((p) => p.code);
        for (const code of heldCore) outCnt.set(code, topSet.has(code) ? 0 : (outCnt.get(code) ?? 0) + 1);
        if (!pendCore) {
          const sells = heldCore.filter((code) => (outCnt.get(code) ?? 0) >= x.confirmDays), need = x.nCore - (heldCore.length - sells.length);
          if (sells.length > 0 || need > 0) {
            const buys = top.filter((s) => !heldCore.includes(s.code)).slice(0, Math.max(need, 0)).map((s) => s.code), mc = new Map<string, number>();
            for (const code of heldCore.filter((q) => !sells.includes(q)).concat(buys)) mc.set(code, x.mcapNear(x.stockOf(code) as S, c));
            if ([...mc.values()].every((v) => Number.isFinite(v) && v > 0) && (sells.length > 0 || buys.length > 0)) pendCore = { c: c + 1, sells, buys, mc, sigC: c };
          }
        }
      }
      if (x.fip) {
        const fp = x.fip;
        if (fp.stop !== undefined) {
          for (const p of pos.values()) {
            if (p.role !== "fip" || fipStopped.has(p.code)) continue;
            const i = p.s.idx.get(d);
            if (i === undefined) continue;
            if (p.s.close[i] <= p.peak * (1 - fp.stop)) { fipStopped.add(p.code); out.stopsFip++; if (o.log) out.stopLog.push({ c, role: "fip", code: p.code }); const nx = pendFipStop.get(c + 1) ?? new Set<string>(); nx.add(p.code); pendFipStop.set(c + 1, nx); }
          }
        }
        if (x.isMonthEnd(c)) {
          const okFn = (code: string): boolean => { const s = x.stockOf(code); return !!s && okBuy(s) && !fipStopped.has(code); };
          const ranked = fp.ranked(c, okFn).filter(okFn);
          const heldFip = new Set([...pos.values()].filter((p) => p.role === "fip" && !fipStopped.has(p.code)).map((p) => p.code));
          pendM.set(c + 1, { codes: x.pickKeep(ranked, heldFip, fp.n, fp.keepRank), sigC: c });
        }
      }
      if (lv) {
        const items = lv.items(c);
        // 보유 종목 매도 판정(엔진 simSlots 순서: 판정 → 빈 슬롯 → 배율)
        const lvHeld = [...pos.values()].filter((p) => p.role === "lv");
        for (const p of lvHeld) {
          if (p.sched) continue;
          const i = p.s.idx.get(d);
          if (i === undefined) continue;
          let reason: string | null = null;
          if (lv.stop !== undefined && p.s.close[i] <= p.peak * (1 - lv.stop)) reason = "손절";
          else if (lv.capRank(p.code, c) > lv.keepCap) reason = "시총 순위 밖";
          else if (o.buyable && !okBuy(p.s)) reason = "매수 불가";
          else {
            const r = lv.rankOf(p.code, c, i);
            if (r !== null) {
              let ahead = 0;
              if (o.buyable) for (let q = 0; q < items.length && q + 1 < r; q++) { const sq = x.stockOf(items[q].code); if (!sq || !okBuy(sq)) ahead++; }
              if (r - ahead > lv.keepRank) reason = "앙상블 순위 밖";
            }
          }
          if (reason) {
            p.sched = true;
            if (reason === "손절") { out.stopsLv++; if (o.log) out.stopLog.push({ c, role: "lv", code: p.code }); }
            const m1 = pendLvExit.get(c + 1) ?? new Map<string, string>();
            m1.set(p.code, reason); pendLvExit.set(c + 1, m1);
          }
        }
        const free = lv.slots - [...pos.values()].filter((p) => p.role === "lv").length - lvReserved;
        let list: string[] = [];
        if (free > 0) {
          let eff = 0;
          const top: string[] = [];
          for (const it of items) {
            const sI = x.stockOf(it.code);
            if (!sI) continue;
            if (o.buyable && !okBuy(sI)) continue;
            eff++;
            if (eff > lv.slots) break;
            if (it.leg > 0) top.push(it.code);
          }
          list = top.filter((code) => !pos.has(kOf("lv", code)) && !(lvLastExit.get(code) !== undefined && c - (lvLastExit.get(code) as number) < lv.cooldown));
        }
        let m = 1;
        const kept = [...pos.values()].filter((p) => p.role === "lv" && !p.sched);
        const setCodes = [...kept.map((p) => p.code), ...list.slice(0, Math.max(free, 0)).map((code) => code)];
        if (setCodes.length) {
          m = lv.mult(c, setCodes);
          if (o.log) out.lvMLog.push({ c, m, codes: setCodes });
          if (kept.length && V > 0) {
            let w = 0; for (const p of kept) w += val(p);
            const a = w / (lv.w * V) / (kept.length * (1 / lv.slots));
            if (Math.abs(m - a) >= lv.band - 1e-12) pendLvResize.set(c + 1, m);
          }
        }
        if (list.length) { const arr = pendLvEnt.get(c + 1) ?? []; arr.push({ codes: list, free, m, sigC: c, vSig: V }); pendLvEnt.set(c + 1, arr); lvReserved += free; }
      }
    }
    prevV = V;
  }
  return out;
}
