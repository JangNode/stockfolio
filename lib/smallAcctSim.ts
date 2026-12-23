/**
 * [임시 연구 — 병합 금지] 실전 소액 계좌 시뮬레이터(관문 J, 사전등록 docs/research/small-fip1c-prereg.md §3~§4).
 * 코어(시총 상위 N, 5거래일 확인 교체)와 위성(월말 신호 상위 n, 순위 유지)을 한 계좌(현금 공유)에서 1주 단위 또는 소수 주(정확 비중)로 일별 시뮬레이션한다.
 * 신호(순위표·시총 순서)는 호출자가 엔진에서 가져온다. 체결 규칙·비용 공식은 lib/rebalSim.ts와 같다(신호일 종가 판단 → 다음 거래일 종가 체결, 매수 배수·매도 비용률·슬리피지, 거래정지·상장폐지 처리).
 * 코어와 위성은 종목이 겹쳐도 역할(sleeve)별로 따로 주수를 센다(각 역할마다 반올림). 이 모듈은 I/O 없음.
 */
import type { SimEnv } from "@/lib/slotSim";
import type { S } from "@/scripts/researchHarness";
import { SA1_REPRO_MODES, SA_BUYABLE_FRAC, SA_EPS_SHARES } from "@/lib/smallAcctConfig";

export interface SaCtx {
  CAL: string[]; nCal: number;
  /** 첫 신호일 인덱스(월말, 2011-01-31). 일별 루프는 여기서 시작한다. */
  cS: number; env: SimEnv;
  stockOf: (code: string) => S | undefined;
  /** 월말 신호일인가(c ≥ cS). */
  isMonthEnd: (c: number) => boolean;
  /** 신호일 c의 위성 순위표(높은 순, K200P·신호 계산 가능 종목). */
  satRanked: (c: number) => string[];
  /** 신호일 c의 코어 후보(시총 큰 순, 매수 가능 필터 전). */
  megaTop: (c: number) => S[];
  mcapNear: (s: S, c: number) => number;
  pickKeep: (sorted: string[], held: ReadonlySet<string>, n: number, keepRank: number) => string[];
  /** 체결일 c에서 종목의 편도 슬리피지(소수). */
  slipOf: (code: string, c: number) => number;
  vanishLoss: (code: string) => boolean;
  /** 코어 몫(0이면 코어 없음 = 위성 단독). */
  coreW: number; nCore: number; nSat: number; keepRank: number; confirmDays: number;
}
export interface SaOpts {
  /** 실행 모드. SA1_REPRO_MODES(회차 20 재현)가 아니면 오류로 멈춘다 — 새 시험은 lib/smallAcctSim2.ts를 쓴다(PROTOCOL §9-12). */
  reproMode: string;
  account: number;
  /** true = 1주 단위(Math.round), false = 정확 비중(소수 주 허용). */
  lot: boolean;
  /** true = 매수 가능 조건(1주 원 종가 ≤ 15% × 신호일 평가액) 적용. */
  buyable: boolean;
  /** 보유 스냅샷을 남길 날짜 인덱스(사전 점검 독립 재계산용). */
  snapDays?: ReadonlySet<number>;
  /** 보유 종목 수 한도(점검용, 보통 8). */
  holdLimit?: number;
}
export interface SaSnap { c: number; cash: number; hold: { role: string; code: string; units: number }[]; equity: number }
export interface SaRun {
  dates: string[]; ret: number[]; equity: number[];
  /** 체결 직후 목표 비중 오차(%p) 합·개수(체결일·목표 종목 전체). */
  errSum: number; errN: number;
  /** 월 신호 체결일의 0주 목표 종목 수 합·월 체결일 수. */
  zeroSum: number; zeroExecs: number;
  /** 월 신호 체결일별 코어 구성(정렬·결합 문자열), 체결일 인덱스 → 구성. */
  coreAtMonth: Map<number, string>;
  /** 월 신호 체결일별 위성 구성. */
  satAtMonth: Map<number, string>;
  holdDaySum: number; holdDays: number; costSum: number; tradedSum: number;
  snaps: SaSnap[];
  /** 신규 매수 기록(매수 가능 조건 점검용): 신호일 인덱스·종목·신호일 원 종가·신호일 평가액. */
  buyLog: { sigC: number; code: string; role: string; rawSig: number; vSig: number }[];
  coreEvents: number; haltDefer: number;
  /** 점검용: 일별 현금 최솟값(원), 보유 종목 수(서로 다른 코드)가 limit + 순연 청산 수를 넘은 날 수, 종목 수 최댓값. */
  minCash: number; overDays: number; maxHold: number;
}

interface Pos { role: "core" | "sat"; code: string; s: S; units: number; lastAdj: number }

export function simSmallAcct(x: SaCtx, o: SaOpts): SaRun {
  if (!SA1_REPRO_MODES.includes(o.reproMode)) throw new Error(`lib/smallAcctSim.ts(1판)는 회차 20 재현 모드(${SA1_REPRO_MODES.join(", ")})에서만 쓴다 — 지금 모드 "${o.reproMode}". 새 시험은 simSmallAcct2를 쓴다(PROTOCOL §9-12)`);
  const { CAL, nCal, cS, env } = x;
  const pos = new Map<string, Pos>(); // 키 = 역할|종목
  const kOf = (role: string, code: string): string => `${role}|${code}`;
  let cash = o.account, prevV = o.account;
  const out: SaRun = { dates: [], ret: [], equity: [], errSum: 0, errN: 0, zeroSum: 0, zeroExecs: 0, coreAtMonth: new Map(), satAtMonth: new Map(), holdDaySum: 0, holdDays: 0, costSum: 0, tradedSum: 0, snaps: [], buyLog: [], coreEvents: 0, haltDefer: 0, minCash: o.account, overDays: 0, maxHold: 0 };
  const buyMultOf = (slip: number): number => (env.stockBuyMult * (1 + slip)) / (1 + env.baseSlip);
  const sellRateOf = (d: string, slip: number): number => 1 - ((1 - env.sellRate(d)) * (1 - slip)) / (1 - env.baseSlip);
  const val = (p: Pos): number => p.units * p.lastAdj;
  let pendCore: { c: number; sells: string[]; buys: string[]; mc: Map<string, number>; sigC: number } | null = null;
  const pendM = new Map<number, { codes: string[]; sigC: number }>();
  const deferred = new Set<string>(); // 거래정지로 전량 청산이 순연된 키
  const outCnt = new Map<string, number>(); // 코어 종목별 상위 밖 연속일
  let coreSet: string[] = [], coreMc = new Map<string, number>();
  const sigRef = new Map<string, number>(); // 키 → 가장 최근 신규 매수 신호일(buyLog용)
  const equityAt: number[] = [];
  const live = (s: S, d: string): number | undefined => { const i = s.idx.get(d); return i !== undefined && s.vol[i] > 0 ? i : undefined; };

  for (let c = cS; c < nCal; c++) {
    const d = CAL[c];
    let costF = 0, traded = 0;
    // 1. 평가·상장폐지 처리
    for (const p of [...pos.values()]) {
      const i = p.s.idx.get(d);
      if (i !== undefined) p.lastAdj = p.s.close[i];
      else if (p.s.last < d && p.s.last < env.endedBefore) {
        const v = val(p);
        if (!x.vanishLoss(p.code)) { const sr = sellRateOf(d, x.slipOf(p.code, c)); cash += v * (1 - sr); costF += (v * sr) / prevV; traded += v; }
        pos.delete(kOf(p.role, p.code)); deferred.delete(kOf(p.role, p.code));
        if (p.role === "core") { coreSet = coreSet.filter((q) => q !== p.code); outCnt.delete(p.code); }
      }
    }
    // 2. 체결
    const ce = pendCore && pendCore.c === c ? pendCore : null, mx = pendM.get(c);
    if (ce || mx || deferred.size) {
      let V = cash;
      for (const p of pos.values()) V += val(p);
      const want = new Map<string, number>();
      let coreEv = false;
      if (ce) {
        const final = [...coreSet.filter((q) => !ce.sells.includes(q)), ...ce.buys];
        const involved = [...new Set([...ce.sells, ...final])];
        const halted = involved.some((code) => { const s = x.stockOf(code); return !s || live(s, d) === undefined; });
        if (halted) { out.haltDefer++; ce.c = c + 1; } else {
          pendCore = null; coreEv = true; out.coreEvents++;
          let B = 0; for (const p of pos.values()) if (p.role === "core") B += val(p);
          coreSet = final; coreMc = ce.mc;
          for (const q of ce.sells) outCnt.delete(q);
          const sumMc = final.reduce((a, code) => a + (ce.mc.get(code) as number), 0);
          if (!mx) { for (const code of final) want.set(kOf("core", code), (B * (ce.mc.get(code) as number)) / sumMc); for (const code of ce.sells) want.set(kOf("core", code), 0); }
          for (const code of ce.buys) sigRef.set(kOf("core", code), ce.sigC);
        }
      }
      if (mx) {
        pendM.delete(c);
        const sumMc = coreSet.reduce((a, code) => a + (coreMc.get(code) ?? 0), 0);
        if (x.coreW > 0) for (const code of coreSet) want.set(kOf("core", code), (x.coreW * V * (coreMc.get(code) ?? 0)) / sumMc);
        for (const code of mx.codes) { want.set(kOf("sat", code), ((1 - x.coreW) * V) / x.nSat); if (!pos.has(kOf("sat", code))) sigRef.set(kOf("sat", code), mx.sigC); }
        for (const k of pos.keys()) if (!want.has(k)) want.set(k, 0);
        out.coreAtMonth.set(c, [...coreSet].sort().join(","));
        out.satAtMonth.set(c, [...mx.codes].sort().join(","));
      }
      for (const k of deferred) want.set(k, 0);
      const tgtFrac = new Map<string, number>();
      for (const [k, amt] of want) if (amt > 1e-9) tgtFrac.set(k, amt / V);
      // 매도
      for (const [k, wantAmt] of want) {
        const p = pos.get(k);
        if (!p) continue;
        const i = live(p.s, d);
        const cur = val(p), full = wantAmt <= 1e-9;
        if (i === undefined) { if (full) deferred.add(k); continue; }
        const raw = p.s.raw[i], adj = p.s.close[i];
        let amt = 0;
        if (full) amt = cur;
        else if (o.lot) { const tn = Math.round(wantAmt / raw), cn = (p.units * adj) / raw; if (cn > tn + SA_EPS_SHARES) amt = (cn - tn) * raw; }
        else if (cur > wantAmt + 1e-9) amt = cur - wantAmt;
        if (!(amt > 1e-9)) { if (full) { pos.delete(k); deferred.delete(k); } continue; }
        const sr = sellRateOf(d, x.slipOf(p.code, c)), net = amt * (1 - sr);
        cash += net; traded += amt; costF += (amt * sr) / prevV;
        p.units = full ? 0 : p.units - amt / adj;
        if (full || p.units * adj < 1e-6) { pos.delete(k); deferred.delete(k); if (p.role === "core") outCnt.delete(p.code); }
      }
      // 매수(코어 먼저, 위성은 순위 순; want 삽입 순서 = 코어 → 위성)
      for (const [k, wantAmt] of want) {
        if (!(wantAmt > 1e-9)) continue;
        const role = k.startsWith("core|") ? "core" : "sat", code = k.slice(role.length + 1), s = x.stockOf(code);
        if (!s) continue;
        const i = live(s, d);
        if (i === undefined) continue;
        const raw = s.raw[i], adj = s.close[i], p0 = pos.get(k), cur = p0 ? val(p0) : 0;
        const bm = buyMultOf(x.slipOf(code, c));
        let buyUnits = 0, outlay = 0;
        if (o.lot) {
          const tn = Math.round(wantAmt / raw), cn = p0 ? (p0.units * adj) / raw : 0, wantN = Math.floor(tn - cn + SA_EPS_SHARES), affordable = Math.floor(cash / (raw * bm) + SA_EPS_SHARES), n = Math.min(wantN, affordable);
          if (n >= 1) { outlay = n * raw * bm; buyUnits = (n * raw) / adj; }
        } else if (wantAmt > cur + 1e-9) {
          const xv = Math.min(wantAmt - cur, cash / bm);
          if (xv > 1e-9) { outlay = xv * bm; buyUnits = xv / adj; }
        }
        if (!(buyUnits > 0)) continue;
        cash -= outlay; traded += outlay; costF += (outlay - (buyUnits * adj)) / prevV;
        if (p0) p0.units += buyUnits;
        else {
          pos.set(k, { role, code, s, units: buyUnits, lastAdj: adj });
          const sigC = sigRef.get(k);
          if (sigC !== undefined && o.buyable) { const si = s.idx.get(CAL[sigC]); out.buyLog.push({ sigC, code, role, rawSig: si === undefined ? Number.NaN : s.raw[si], vSig: equityAt[sigC] ?? Number.NaN }); }
        }
      }
      // 오차·0주 기록(체결 직후)
      let V2 = cash;
      for (const p of pos.values()) V2 += val(p);
      if (mx || coreEv) {
        let zero = 0;
        for (const [k, w] of tgtFrac) {
          const p = pos.get(k), a = p ? val(p) / V2 : 0;
          out.errSum += Math.abs(a - w) * 100; out.errN++;
          if (mx && o.lot && (!p || p.units * p.lastAdj / (p.s.raw[p.s.idx.get(d) ?? 0] || 1) < 0.5)) zero++;
        }
        if (mx) { out.zeroSum += zero; out.zeroExecs++; }
      }
    }
    // 3. 기록
    let V = cash;
    for (const p of pos.values()) V += val(p);
    equityAt[c] = V;
    if (c > cS) { out.dates.push(d); out.ret.push((V / prevV - 1) * 100); out.equity.push(V); }
    out.costSum += costF; out.tradedSum += prevV > 0 ? traded / 2 / prevV : 0;
    const nHold = new Set([...pos.values()].map((p) => p.code)).size;
    out.holdDaySum += nHold; out.holdDays++; out.maxHold = Math.max(out.maxHold, nHold); out.minCash = Math.min(out.minCash, cash);
    if (o.holdLimit !== undefined && nHold > o.holdLimit + deferred.size) out.overDays++;
    if (o.snapDays?.has(c)) out.snaps.push({ c, cash, hold: [...pos.values()].map((p) => ({ role: p.role, code: p.code, units: p.units })), equity: V });
    // 4. 신호
    if (c + 1 < nCal) {
      const okBuy = (s: S): boolean => { if (!o.buyable) return true; const i = s.idx.get(d); return i !== undefined && s.raw[i] > 0 && s.raw[i] <= SA_BUYABLE_FRAC * V; };
      if (x.coreW > 0) {
        const top = x.megaTop(c).filter(okBuy).slice(0, x.nCore), topSet = new Set(top.map((s) => s.code));
        const heldCore = [...pos.values()].filter((p) => p.role === "core").map((p) => p.code);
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
      if (x.isMonthEnd(c)) {
        const ranked = x.satRanked(c).filter((code) => { const s = x.stockOf(code); return !!s && okBuy(s); });
        const heldSat = new Set([...pos.values()].filter((p) => p.role === "sat").map((p) => p.code));
        pendM.set(c + 1, { codes: x.pickKeep(ranked, heldSat, x.nSat, x.keepRank), sigC: c });
      }
    }
    prevV = V;
  }
  return out;
}
