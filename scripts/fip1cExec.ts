/**
 * [임시 연구 — 병합 금지, 정보용, 시험 번호 없음] FIP1C 실전 준비 점검(2026-12-16 사용자 지시, docs/research/fip1c-execution.md).
 * research-batch5.ts only=fexec(FIP1C 포워드 데이터 표준: correct=k200p17, zero 없음)에서 부른다. 외부 API 0, DB·Storage 쓰기 0.
 *
 * 계좌 모형(운영 화면 카드와 같은 규칙): 월말 신호일 종가에 목표 비중 w(FIP1 30종목 × 60% 동일 비중 + 코어 × 40%, 코어 안 비중은 신호일 종가 평가액 비율)를 정하고
 * 수량 = Math.round(계좌 금액 × w ÷ 신호일 원주가 종가)(운영 lib/fip1cEngine.ts fip1cShares와 같은 식), 체결은 다음 거래일 종가. 다음 체결일까지 보유(드리프트).
 * 매달 계좌 금액을 같은 값(1천만·3천만·1억 원)으로 다시 잡아 금액 규모별 반올림 효과만 본다(복리로 계좌가 커지는 효과는 섞지 않음).
 * 비교 기준 = 같은 목표 비중을 소수 주로 정확히 맞춘 계좌(같은 체결일·같은 보유 기간). 비용은 넣지 않는다(두 계좌 모두 가격 수익만) — 비용은 따로 계산.
 * 코어의 달 중간 교체(16년간 14회)는 이 모형에 없다(다음 신호일 비중에 반영) — 반올림 비교에는 두 계좌 모두 같은 가정이라 영향 없음.
 */
import { FIP1_P0, FIP1CF_REC_FULL } from "@/lib/fip1cForwardConfig";
import { B5_CORE_W } from "@/lib/batch5Config";
import { FEE_PCT_PER_SIDE, SLIPPAGE_PCT_PER_SIDE, SECURITIES_TAX_RATE_SCHEDULE } from "@/lib/transactionCostConfig";
import type { makeDs13Engine, Strat } from "@/lib/ds13Engine";
import { f2, avg, median, type Harness, type S } from "./researchHarness";

type Engine = ReturnType<typeof makeDs13Engine>;
type FipP = typeof FIP1_P0;
type Windows = Parameters<Engine["fip1cOf"]>[1];

/** 정보용 분석 상수(이 문서 전용). */
const X = {
  sizes: [10_000_000, 30_000_000, 100_000_000],
  /** 작은 조정 주문 기준: |수량 변화 × 가격| < 계좌의 이 비율 */
  smallOrderFrac: 0.0025,
  /** 거래대금 평균 기간(거래일) — 거래대금 0 행(2015~2022)은 원주가×거래량으로 대체(lib/pitUniverse.ts tradingValueWon과 같은 규칙) */
  tvDays: 60,
  /** 종가 동시호가 가능성 표의 계좌 금액 */
  liqSize: 100_000_000,
  /** 결과 구간: 전체와 최근 3년 */
  recentFrom: "2023-11-30",
};

/** 운영 lib/fip1cEngine.ts fip1cShares와 같은 식. */
const shares = (amountWon: number, weight: number, close: number | null): number => {
  if (!(amountWon > 0) || !(weight > 0) || close === null || !(close > 0)) return 0;
  return Math.round((amountWon * weight) / close);
};

export interface ExecCtx { h: Harness; E: Engine; cS: number; W: Windows; nameOf: Map<string, string> }

const rowLe = (h: Harness, s: S, c: number): number | undefined => { for (let k = c; k >= Math.max(c - 10, 0); k--) { const i = s.idx.get(h.CAL[k]); if (i !== undefined) return i; } return undefined; };
const tvAvg = (h: Harness, s: S, c: number): number => {
  let n = 0, sum = 0;
  for (let k = Math.max(c - X.tvDays + 1, 0); k <= c; k++) { const t = s.idx.get(h.CAL[k]); n++; if (t !== undefined) sum += s.tv[t] > 0 ? s.tv[t] : s.raw[t] * s.vol[t]; }
  return sum / Math.max(n, 1);
};
const sdv = (a: number[]): number => { const m = avg(a); return Math.sqrt(a.reduce((x, z) => x + (z - m) ** 2, 0) / Math.max(a.length - 1, 1)); };
const pctl = (a: number[], q: number): number => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.floor(q * (b.length - 1) + 0.5))] : Number.NaN; };
const won = (x: number): string => `${Math.round(x).toLocaleString("en-US")}원`;
const manwon = (x: number): string => `${(x / 10_000).toLocaleString("en-US", { maximumFractionDigits: 0 })}만원`;

export function fip1cExecRun(x: ExecCtx): void {
  const { h, E, cS, W, nameOf } = x;
  const { CAL, nCal } = h;
  const nm = (code: string): string => nameOf.get(code) ?? code;

  // ---- 1. 실제 시뮬레이션이 쓴 FIP1 목표표 + 코어 신호일 비중 ----
  const fc = E.fip1cOf(cS, W);
  const tg = new Map<number, Map<string, number>>();
  const wrapped: Strat<FipP> = { ...E.FIP1, targets: (c, held, P, m, sw) => { const t = E.FIP1.targets(c, held, P, m, sw); tg.set(c, new Map(t)); return t; } };
  const rec = E.runS(wrapped, FIP1_P0, cS, null, { lag: 1, detail: true });
  if (rec.dates.length !== fc.sat.dates.length || !rec.ret.every((v, i) => v === fc.sat.ret[i])) throw new Error("FEXEC: 기록용 재실행이 FIP1C 계산과 다르다 — 중단");
  const chk = h.st(fc.res.run, { from: W.FULL.from, to: "2026-10-26" });
  if (f2(chk.cagr) !== FIP1CF_REC_FULL.cagr || f2(chk.mdd) !== FIP1CF_REC_FULL.mdd) throw new Error(`FEXEC: FIP1C 기록값(${FIP1CF_REC_FULL.cagr}/${FIP1CF_REC_FULL.mdd})과 다르다(${f2(chk.cagr)}/${f2(chk.mdd)}) — 데이터 표준 확인 필요, 중단`);
  console.log(`FIP1C 기록값 재현 ${W.FULL.from}~2026-10-26: ${f2(chk.cagr)} / ${f2(chk.mdd)} (기록 ${FIP1CF_REC_FULL.cagr} / ${FIP1CF_REC_FULL.mdd}) 일치`);
  const sigC = [...tg.keys()].filter((c) => c + 1 < nCal).sort((a, b) => a - b);
  const sigSet = new Set(sigC);
  const coreAt = new Map<number, [string, number][]>();
  E.simCore(2, { lag: 1, onDay: (c, V, held) => { if (sigSet.has(c)) coreAt.set(c, held.map(([code, v]) => [code, v / V] as [string, number])); } });
  const tgtOf = (c: number): Map<string, number> => {
    const w = new Map<string, number>();
    for (const [code, v] of tg.get(c) as Map<string, number>) w.set(code, (w.get(code) ?? 0) + v * (1 - B5_CORE_W));
    for (const [code, v] of coreAt.get(c) ?? []) w.set(code, (w.get(code) ?? 0) + v * B5_CORE_W);
    return w;
  };
  /** 화면 카드와 같은 줄 단위(코어 줄·FIP1 줄): 같은 종목이 두 슬리브에 있으면 줄마다 따로 반올림한 뒤 더한다(Fip1cCandidates.tsx와 같음). */
  const rowsOf = (c: number): { sleeve: "core" | "fip1"; code: string; w: number }[] => [
    ...[...(coreAt.get(c) ?? [])].sort((a, b) => b[1] - a[1]).map(([code, v]) => ({ sleeve: "core" as const, code, w: v * B5_CORE_W })),
    ...[...(tg.get(c) as Map<string, number>)].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([code, v]) => ({ sleeve: "fip1" as const, code, w: v * (1 - B5_CORE_W) })),
  ];
  const sharesOf = (S: number, c: number): Map<string, number> => { const sh = new Map<string, number>(); for (const r of rowsOf(c)) sh.set(r.code, (sh.get(r.code) ?? 0) + shares(S, r.w, rawAt(r.code, c).px)); return sh; };
  const rawAt = (code: string, c: number): { px: number | null; stale: boolean } => { const s = h.byCode.get(code); if (!s) return { px: null, stale: true }; const i = rowLe(h, s, c); return i === undefined ? { px: null, stale: true } : { px: s.raw[i], stale: s.dates[i] !== CAL[c] }; };
  const adjAt = (code: string, c: number): number | null => { const s = h.byCode.get(code); if (!s) return null; const i = rowLe(h, s, c); return i === undefined ? null : s.close[i]; };
  const sumW = (w: Map<string, number>): number => [...w.values()].reduce((a, b) => a + b, 0);
  let coreMiss = 0;
  for (const c of sigC) if (!coreAt.has(c) && CAL[c] >= "2011-01-31") coreMiss++;
  console.log(`\n=== [FEXEC] FIP1C 실전 준비 점검(정보용, 판정 없음) | 첫 신호일 ${CAL[sigC[0]]}, 마지막 신호일 ${CAL[sigC[sigC.length - 1]]}(체결 ${CAL[sigC[sigC.length - 1] + 1]}), 신호 ${sigC.length}개 | 코어 비중 없는 신호일 ${coreMiss}개 | 목표 비중 합 범위 ${f2(Math.min(...sigC.map((c) => sumW(tgtOf(c)))) * 100)}~${f2(Math.max(...sigC.map((c) => sumW(tgtOf(c)))) * 100)}% ===`);
  console.log("수량 규칙 = Math.round(계좌 금액 × 계좌 대비 비중 ÷ 신호일 원주가 종가)를 화면처럼 코어 줄·FIP1 줄마다 따로 계산해 종목별로 더함(운영 화면과 같음), 체결 = 다음 거래일 종가, 매달 같은 금액으로 다시 맞춤. 비교 = 같은 비중을 소수 주로 정확히 맞춘 계좌.");

  // ---- 2. 금액 규모별 반올림: 비중 오차·현금·0주·초과 지출·성과 차이 ----
  type MonthRec = { c: number; l1: number; maxErr: number; cash: number; cashSig: number; zero: number; over: boolean; rInt: number | null; rIdeal: number | null; orders: number; buys: number; sells: number; small: number; sh: Map<string, number> };
  const bySize = new Map<number, MonthRec[]>();
  let staleSig = 0, staleExec = 0;
  for (const S of X.sizes) {
    const recs: MonthRec[] = [];
    let prevSh = new Map<string, number>();
    for (let k = 0; k < sigC.length; k++) {
      const c = sigC[k], e = c + 1, e2 = k + 1 < sigC.length ? sigC[k + 1] + 1 : null;
      const w = tgtOf(c);
      const sh = sharesOf(S, c);
      let invested = 0, invSig = 0, l1 = 0, maxErr = 0, zero = 0, gInt = 0, gIdeal = 0, okRet = e2 !== null;
      for (const [code, wt] of w) {
        const ps = rawAt(code, c), pe = rawAt(code, e);
        if (S === X.sizes[0]) { if (ps.stale) staleSig++; if (pe.stale) staleExec++; }
        const q = sh.get(code) ?? 0;
        if (q === 0) zero++;
        const cost = q * (pe.px ?? 0);
        invested += cost; invSig += q * (ps.px ?? 0);
        const err = Math.abs(cost / S - wt);
        l1 += err; maxErr = Math.max(maxErr, err);
        if (e2 !== null) {
          const a0 = adjAt(code, e), a1 = adjAt(code, e2);
          if (a0 === null || a1 === null || !(a0 > 0)) { okRet = false; continue; }
          gInt += cost * (a1 / a0); gIdeal += wt * (a1 / a0);
        }
      }
      const cash = S - invested;
      l1 += Math.abs(cash / S - (1 - sumW(w)));
      let orders = 0, buys = 0, sells = 0, small = 0;
      if (k > 0) {
        for (const code of new Set([...prevSh.keys(), ...sh.keys()])) {
          const d = (sh.get(code) ?? 0) - (prevSh.get(code) ?? 0);
          if (d === 0) continue;
          orders++; if (d > 0) buys++; else sells++;
          const px = rawAt(code, c).px ?? 0;
          if (Math.abs(d) * px < X.smallOrderFrac * S) small++;
        }
      }
      recs.push({ c, l1: l1 / 2, maxErr, cash: cash / S, cashSig: (S - invSig) / S, zero, over: cash < 0, rInt: okRet ? (gInt + cash) / S - 1 : null, rIdeal: okRet ? gIdeal + (1 - sumW(w)) - 1 : null, orders, buys, sells, small, sh });
      prevSh = sh;
    }
    bySize.set(S, recs);
  }
  console.log(`가격 행 확인(1천만 원 기준 1회 집계): 신호일에 행이 없어 직전 행을 쓴 종목-월 ${staleSig}건, 체결일에 행이 없어(거래정지 등) 직전 행을 쓴 종목-월 ${staleExec}건`);

  const winOf = (recs: MonthRec[], from: string): MonthRec[] => recs.filter((r) => CAL[r.c] >= from);
  const sizeTable = (title: string, from: string): void => {
    console.log(`\n${title}\n| 계좌 | 월 수 | 비중 오차(½·Σ|실제−목표|) 평균 / 95% / 최대 %p | 종목당 최대 오차 평균 %p | 현금 평균 % (최소~최대, 체결일 종가) | 현금 평균 % (최소~최대, 신호일 종가 = 반올림만) | 0주 종목 월평균(최대) | 초과 지출 달(체결일 / 신호일 종가) | 월 수익 차이 평균 × 12 %p | 추적 오차(연) %p | 소수 주 CAGR % | 정수 주 CAGR % |\n|---|---|---|---|---|---|---|---|---|---|---|---|`);
    for (const S of X.sizes) {
      const rs = winOf(bySize.get(S) as MonthRec[], from), rr = rs.filter((r) => r.rInt !== null && r.rIdeal !== null);
      const diff = rr.map((r) => (r.rInt as number) - (r.rIdeal as number));
      const yrs = rr.length / 12;
      const cg = (k: "rInt" | "rIdeal"): number => (Math.pow(rr.reduce((a, r) => a * (1 + (r[k] as number)), 1), 1 / yrs) - 1) * 100;
      const cs = rs.map((r) => r.cash * 100), cg2 = rs.map((r) => r.cashSig * 100), lo = rs.reduce((a, b) => (b.cash < a.cash ? b : a));
      console.log(`| ${manwon(S)} | ${rs.length} | ${f2(avg(rs.map((r) => r.l1 * 100)))} / ${f2(pctl(rs.map((r) => r.l1 * 100), 0.95))} / ${f2(Math.max(...rs.map((r) => r.l1 * 100)))} | ${f2(avg(rs.map((r) => r.maxErr * 100)))} | ${f2(avg(cs))} (${f2(Math.min(...cs))}[${CAL[lo.c + 1]}]~${f2(Math.max(...cs))}) | ${f2(avg(cg2))} (${f2(Math.min(...cg2))}~${f2(Math.max(...cg2))}) | ${f2(avg(rs.map((r) => r.zero)))} (${Math.max(...rs.map((r) => r.zero))}) | ${rs.filter((r) => r.over).length} / ${rs.filter((r) => r.cashSig < 0).length} | ${f2(avg(diff) * 12 * 100)} | ${f2(sdv(diff) * Math.sqrt(12) * 100)} | ${f2(cg("rIdeal"))} | ${f2(cg("rInt"))} |`);
    }
  };
  sizeTable(`[반올림 효과 — 전체 ${CAL[sigC[0]]}~${CAL[sigC[sigC.length - 1]]}] (성과 열은 다음 신호의 체결일까지 보유한 달만, 비용 제외 가격 수익)`, "0000");
  sizeTable(`[반올림 효과 — 최근 3년 ${X.recentFrom}~]`, X.recentFrom);

  // ---- 3. 주문 수(매달 카드 수량과 직전 달 수량의 차이) ----
  console.log(`\n[주문 수 — 매달 같은 금액 기준, 직전 달 목표 수량과 이번 달 목표 수량이 다른 종목 수] 작은 조정 = |수량 변화 × 가격| < 계좌의 ${f2(X.smallOrderFrac * 100)}%\n| 계좌 | 구간 | 월평균 주문 수(매도/매수) | 중앙값 | 최대 | 그중 작은 조정 월평균 | 신규 편입·전량 매도 월평균 |\n|---|---|---|---|---|---|---|`);
  for (const S of X.sizes) for (const [lab, from] of [["전체", "0000"], ["최근 3년", X.recentFrom]] as [string, string][]) {
    const all = bySize.get(S) as MonthRec[];
    const rs = winOf(all, from).filter((r) => r.c !== all[0].c);
    const entEx = rs.map((r) => { const i = all.findIndex((z) => z.c === r.c), p = all[i - 1].sh; let n = 0; for (const code of new Set([...p.keys(), ...r.sh.keys()])) { const a = p.get(code) ?? 0, b = r.sh.get(code) ?? 0; if ((a === 0) !== (b === 0)) n++; } return n; });
    console.log(`| ${manwon(S)} | ${lab} | ${f2(avg(rs.map((r) => r.orders)))} (${f2(avg(rs.map((r) => r.sells)))}/${f2(avg(rs.map((r) => r.buys)))}) | ${median(rs.map((r) => r.orders))} | ${Math.max(...rs.map((r) => r.orders))} | ${f2(avg(rs.map((r) => r.small)))} | ${f2(avg(entEx))} |`);
  }

  // ---- 4. 최소 금액: 모든 목표 종목이 1주 이상(Math.round ≥ 1 ⇔ 금액 × w ÷ 가격 ≥ 0.5)이 되는 계좌 금액 ----
  const minAcct = (c: number): { need: number; code: string; px: number; w: number } => {
    let best = { need: 0, code: "", px: 0, w: 0 };
    for (const [code, wt] of tgtOf(c)) { const px = rawAt(code, c).px; if (px === null || !(wt > 0)) continue; const need = (0.5 * px) / wt; if (need > best.need) best = { need, code, px, w: wt }; }
    return best;
  };
  const mins = sigC.map((c) => ({ c, ...minAcct(c) }));
  const last = sigC[sigC.length - 1];
  console.log(`\n[최소 계좌 금액 — 모든 목표 종목이 1주 이상 되는 금액(= 최대 over 종목 0.5 × 1주 가격 ÷ 계좌 대비 비중)]\n| 구간 | 중앙값 | 최대(신호일·종목) | 마지막 신호일 |\n|---|---|---|---|`);
  for (const [lab, from] of [["전체", "0000"], ["최근 3년", X.recentFrom]] as [string, string][]) {
    const ms = mins.filter((m) => CAL[m.c] >= from), mx = ms.reduce((a, b) => (b.need > a.need ? b : a));
    const lm = mins[mins.length - 1];
    console.log(`| ${lab} | ${won(median(ms.map((m) => m.need)))} | ${won(mx.need)} (${CAL[mx.c]} ${nm(mx.code)} 1주 ${won(mx.px)}, 비중 ${f2(mx.w * 100)}%) | ${won(lm.need)} (${CAL[lm.c]} ${nm(lm.code)} 1주 ${won(lm.px)}, 비중 ${f2(lm.w * 100)}%) |`);
  }

  // ---- 5. 마지막 신호일 종목표: 1주 가격, 금액별 수량·실제 비중, 거래대금 대비 주문 비율 ----
  const lr = rowsOf(last);
  console.log(`\n[마지막 신호일 ${CAL[last]}(체결 ${CAL[last + 1]}) 목표표 — 화면 카드와 같은 줄(코어·FIP1), 수량 = Math.round(금액 × 비중 ÷ 신호일 종가), 실제 비중 = 수량 × 신호일 종가 ÷ 금액, 주문/거래대금 = 1억 원 계좌의 그 줄 목표 금액 ÷ 60일 평균 거래대금]\n| 구분 | 종목 | 계좌 대비 비중 % | 신호일 종가 | ${X.sizes.map((S) => `${manwon(S)} 수량(실제 %)`).join(" | ")} | 60일 평균 거래대금(억원) | 주문/거래대금 % |\n|---|---|---|---|${X.sizes.map(() => "---").join("|")}|---|---|`);
  for (const r of lr) {
    const px = rawAt(r.code, last).px as number, s = h.byCode.get(r.code) as S, tv = tvAvg(h, s, last);
    console.log(`| ${r.sleeve === "core" ? "코어" : "FIP1"} | ${nm(r.code)}(${r.code}) | ${f2(r.w * 100)} | ${won(px)} | ${X.sizes.map((S) => { const q = shares(S, r.w, px); return `${q}(${f2(((q * px) / S) * 100)})`; }).join(" | ")} | ${f2(tv / 1e8)} | ${(((r.w * X.liqSize) / tv) * 100).toFixed(4)} |`);
  }
  for (const S of X.sizes) { let inv = 0; for (const [code, q] of sharesOf(S, last)) inv += q * (rawAt(code, last).px as number); console.log(`${manwon(S)}: 매수 합계 ${won(inv)}(신호일 종가 기준), 남는 현금 ${won(S - inv)}(${f2(((S - inv) / S) * 100)}%)`); }

  // ---- 6. 종가 동시호가 가능성: 목표 금액(1억 원 계좌) ÷ 60일 평균 거래대금, 매달 가장 큰 종목 ----
  const liq = sigC.map((c) => { let mx = 0, code = ""; for (const [cd, wt] of tgtOf(c)) { const s = h.byCode.get(cd); if (!s) continue; const tv = tvAvg(h, s, c); if (!(tv > 0)) continue; const r = (wt * X.liqSize) / tv; if (r > mx) { mx = r; code = cd; } } return { c, mx, code }; });
  console.log(`\n[종가 동시호가 가능성 — 매달 '1억 원 계좌의 종목 목표 금액 ÷ 그 종목 60일 평균 거래대금'이 가장 큰 종목 기준(전량 새로 사는 보수적 가정)]\n| 구간 | 월 수 | 중앙값 % | 95% % | 최대 %(신호일·종목) | 1% 넘는 달 |\n|---|---|---|---|---|---|`);
  for (const [lab, from] of [["전체", "0000"], ["최근 3년", X.recentFrom]] as [string, string][]) {
    const ls = liq.filter((l) => CAL[l.c] >= from), mx = ls.reduce((a, b) => (b.mx > a.mx ? b : a));
    console.log(`| ${lab} | ${ls.length} | ${(median(ls.map((l) => l.mx)) * 100).toFixed(4)} | ${(pctl(ls.map((l) => l.mx), 0.95) * 100).toFixed(4)} | ${(mx.mx * 100).toFixed(4)} (${CAL[mx.c]} ${nm(mx.code)}) | ${ls.filter((l) => l.mx > 0.01).length} |`);
  }

  // ---- 7. 현재 요율 기준 연간 비용: 소수 주 계좌의 매달 재조정 거래량 × 현재 요율 + 시뮬레이션 실제 비용(당시 요율) 대조 ----
  const tax = SECURITIES_TAX_RATE_SCHEDULE[SECURITIES_TAX_RATE_SCHEDULE.length - 1];
  const yr = new Map<string, { buy: number; sell: number; n: number }>();
  let prevW: Map<string, number> | null = null, prevC = -1;
  for (const c of sigC) {
    const w = tgtOf(c), e = c + 1;
    let buy = 0, sell = 0;
    if (prevW) {
      // 직전 목표를 직전 체결일 → 이번 체결일까지 드리프트시킨 보유 비중
      const pe = prevC + 1, drift = new Map<string, number>();
      let tot = 0;
      for (const [code, wt] of prevW) { const a0 = adjAt(code, pe), a1 = adjAt(code, e); const g = a0 !== null && a1 !== null && a0 > 0 ? a1 / a0 : 1; drift.set(code, wt * g); tot += wt * g; }
      const cashW = 1 - sumW(prevW); tot += cashW;
      for (const code of new Set([...drift.keys(), ...w.keys()])) { const hW = (drift.get(code) ?? 0) / tot, tW = w.get(code) ?? 0; if (tW > hW) buy += tW - hW; else sell += hW - tW; }
    }
    const y = CAL[e].slice(0, 4), cur = yr.get(y) ?? { buy: 0, sell: 0, n: 0 };
    cur.buy += buy; cur.sell += sell; cur.n++; yr.set(y, cur);
    prevW = w; prevC = c;
  }
  const full = [...yr].filter(([y, v]) => v.n === 12 && y >= "2012");
  const aBuy = avg(full.map(([, v]) => v.buy)), aSell = avg(full.map(([, v]) => v.sell));
  const feeC = (aBuy + aSell) * FEE_PCT_PER_SIDE, taxC = aSell * tax.ratePct, slipC = (aBuy + aSell) * SLIPPAGE_PCT_PER_SIDE;
  // 시뮬레이션이 실제로 낸 비용(당시 요율·달 중간 코어 교체 포함): 일별 costFrac 합
  const run = fc.res.run, simY = new Map<string, number>();
  run.dates.forEach((d, i) => simY.set(d.slice(0, 4), (simY.get(d.slice(0, 4)) ?? 0) + (run.costFrac[i] ?? 0)));
  const simFull = full.map(([y]) => simY.get(y) ?? 0);
  console.log(`\n[현재 요율 기준 연간 비용 — 소수 주 계좌, 매달 목표 비중으로 재조정(유지 종목 동일 비중 복원 포함), 완전한 해 ${full[0][0]}~${full[full.length - 1][0]} ${full.length}년 평균]\n요율: 수수료 편도 ${(FEE_PCT_PER_SIDE * 100).toFixed(3)}%, 증권거래세(매도) ${(tax.ratePct * 100).toFixed(2)}%(${tax.effectiveFrom}~), 슬리피지 편도 ${(SLIPPAGE_PCT_PER_SIDE * 100).toFixed(2)}%(추정치)\n| 항목 | 계좌 대비 연 % |\n|---|---|\n| 연간 매수 거래량 | ${f2(aBuy * 100)} |\n| 연간 매도 거래량 | ${f2(aSell * 100)} |\n| 수수료 | ${(feeC * 100).toFixed(3)} |\n| 증권거래세 | ${(taxC * 100).toFixed(3)} |\n| 슬리피지(추정) | ${(slipC * 100).toFixed(3)} |\n| 합계 | ${(((feeC + taxC + slipC)) * 100).toFixed(3)} |\n| 합계(슬리피지 제외 = 실제로 빠져나가는 수수료+세금) | ${((feeC + taxC) * 100).toFixed(3)} |\n| 대조: 시뮬레이션이 실제로 낸 비용(당시 세율, 달 중간 코어 교체 포함) 연평균 | ${f2(avg(simFull) * 100)} |`);
  console.log(`연도별 매도 거래량 %: ${full.map(([y, v]) => `${y} ${f2(v.sell * 100)}`).join(" · ")}`);
  for (const S of X.sizes) console.log(`${manwon(S)} 계좌 연간 비용(현재 요율, 슬리피지 포함) 약 ${won(S * (feeC + taxC + slipC))} · 슬리피지 제외 약 ${won(S * (feeC + taxC))}`);
}
