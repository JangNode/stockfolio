/**
 * [임시 연구 — 병합 금지, 읽기 전용] SM3(코어 2 + FIP 3종목 + LV1 3슬롯, 양 위성 −20% 손절) 포워드 관찰 기록. 정식 후보 아님(관문 I 미확인)·관찰용·매매 권유 아님.
 * 정의 동결: docs/research/sm3-forward-freeze.md (사용자 결정 2026-12-21). FIP1C 포워드 기록(fip1cForwardRecord.ts) 뒤에 ds13ForwardRecord.ts가 호출한다.
 * 주 기록 = 소액 시뮬레이터 2판(lib/smallAcctSim2.ts) 1,000만 원·1주 단위·매수 가능 조건 15%, **시작 신호일(2026-12-30)에 빈 계좌로 새로 시작**. 비교 열 = SM3 엔진 합성(정확 비중, 2011-01-31부터 연속) + FIP1C·RM1SC·DS13L·DS13M·DS6·069500.
 * 가격 데이터만 쓰고 DB·Storage 쓰기 0, 외부 요청 0, 공시 사용 없음. 상수는 lib/sm3ForwardConfig.ts·lib/autoRound21Config.ts.
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import type { makeDs13Engine } from "@/lib/ds13Engine";
import { simSmallAcct2, type Sa2Run } from "@/lib/smallAcctSim2";
import { SM_KEEP_MULT } from "@/lib/autoRound21Config";
import { B5_CORE_W } from "@/lib/batch5Config";
import { CS_MOVE_COST } from "@/lib/coreSatelliteConfig";
import type { FipP } from "@/lib/fip1cForwardConfig";
import { SM3F_HYP, SM3F_START_AFTER, SM3F_ACCOUNT, SM3F_HOLD_LIMIT, SM3F_CORE_MCAP, SM3F_CORE_SEATS, SM3F_FIP_CAND_DEPTH, SM3F_LV_CAND_DEPTH, SM3F_REC_ENGINE_FULL, SM3F_REC_ENGINE_W1, SM3F_REC_SIM_FULL, SM3F_REC_SIM_W1, SM3F_TEST_REF, SM3F_LOG_CSV, SM3F_SIGNALS_CSV, SM3F_HOLDINGS_CSV, SM3F_ORDERS_CSV, SM3F_STOPS_CSV, SM3F_LOG_HEADER, SM3F_SIGNALS_HEADER, SM3F_HOLDINGS_HEADER, SM3F_ORDERS_HEADER, SM3F_STOPS_HEADER } from "@/lib/sm3ForwardConfig";
import { f2, type Harness, type Win } from "./researchHarness";
import type { Windows } from "./researchGates";
import { mkSa2Ctx } from "./smallAcct2";
import { sm3CoreScan } from "./sm3CoreScan";

type Engine = ReturnType<typeof makeDs13Engine>;
type Run = { dates: string[]; ret: number[] };
export interface Sm3Args {
  h: Harness; E: Engine; W13: Windows; cS13: number; from: string; fixedDate: string; forward: boolean;
  dL: { base: { res: { run: Run } } }; dM: { base: { res: { run: Run } } }; ds6: Run;
  closes: Map<string, { px: number; src: string }>; nameOf: (code: string) => string; startAfter?: string; outDir?: string;
}
const readLines = async (file: string): Promise<string[]> => { try { return (await fs.readFile(file, "utf8")).split(/\r?\n/).filter((l) => l.trim() !== ""); } catch { return []; } };

/** SM3 엔진 합성(정확 비중, 하위 계좌 독립 + 월말 이동 비용): 시험 mkSM3(research-batch5.ts)와 같은 정의의 별도 구현. 2011-01-31 첫 신호일부터 연속. */
function sm3Engine(E: Engine, h: Harness, cN: number): { run: Run; stopsFip: number; stopsLv: number } {
  const hy = SM3F_HYP, CAL = h.CAL, from = CAL[cN + 1];
  const base: FipP = { n: hy.fip.n, keepRank: hy.fip.keepRank, a: hy.fip.a, minA: hy.fip.minA };
  type SmP = FipP & { keepMult: number; stop: number };
  const P0: SmP = { ...base, keepMult: SM_KEEP_MULT, stop: hy.fip.stop as number };
  const stopper = E.makeStopper();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const def = stopper.mk<SmP>("SM3F", E.FIP1 as any, (c, P) => E.fipList(c, P).map((x) => x.code), P0, [], { firstC: E.cFirstME });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const fip = E.runS(def as any, P0 as any, cN, null, { lag: 1, detail: true });
  const lvO = hy.lv as NonNullable<typeof hy.lv>;
  const lv = E.runLV1({ lag: 1, slots: lvO.slots, keepRank: lvO.keepRank, stop: lvO.stop });
  const cx = E.coreOf(2, undefined, 1, {});
  const sigSet = new Set(E.monthEndIdx.filter((c) => c > cN).map((c) => CAL[c]));
  const coreSl = E.sliceSl(cx.sl, from), lvSl = E.sliceSl(E.slice(lv), from), fipSl = E.slFromRun(fip);
  if (fipSl.dates[0] !== from || lvSl.dates[0] !== from || coreSl.dates[0] !== from) throw new Error(`SM3: 슬리브 시작일이 ${from}과 다르다`);
  const res = E.combineN([coreSl, fipSl, lvSl], [B5_CORE_W, hy.wFip, hy.wLv], CS_MOVE_COST, sigSet);
  return { run: res.run, stopsFip: stopper.log.filter((e) => CAL[e.c] >= from).length, stopsLv: lv.trades.filter((t) => t.reason === "손절" && CAL[t.exitC] >= from).length };
}

export async function sm3Phase(a: Sm3Args): Promise<void> {
  const { h, E, cS13, from, fixedDate, forward, dL, dM, ds6, nameOf, W13 } = a;
  const { CAL, nCal } = h;
  const hy = SM3F_HYP, START = a.startAfter ?? SM3F_START_AFTER;
  const P = (f: string): string => (a.outDir ? path.join(a.outDir, path.basename(f)) : f);
  const T = Date.now();
  if (E.startOf(E.FIP1, false) !== cS13) throw new Error("SM3: FIP1의 첫 신호일이 RM1·DS13의 첫 신호일과 다르다 — 중단");
  const eng = sm3Engine(E, h, cS13), engRun = eng.run;

  // ---- 검증: 고정 구간 재계산(포워드 데이터 표준 = 보정만). 기록값이 있으면 일치해야 하고 없으면(첫 측정) 값만 출력한다. 시뮬레이터는 2011-02-01 빈 계좌 시작 연속 실행(시험과 같은 방식) ----
  const wFull: Win = { from, to: fixedDate }, wW1: Win = { from, to: "2016-12-29" };
  const simAll = simSmallAcct2(mkSa2Ctx(h, E, cS13, hy), { account: SM3F_ACCOUNT, lot: true, buyable: true, holdLimit: SM3F_HOLD_LIMIT, coreMcap: SM3F_CORE_MCAP, coreSeats: SM3F_CORE_SEATS });
  const rows: string[] = [];
  let ok = true;
  const chk = (nm: string, run: Run, win: Win, rec: { cagr: string; mdd: string } | null): void => {
    const s = h.st(run, win), got = `${f2(s.cagr)} / ${f2(s.mdd)}`;
    const match = rec === null ? "기록값 없음(첫 측정)" : (f2(s.cagr) === rec.cagr && f2(s.mdd) === rec.mdd ? "일치" : "불일치");
    if (match === "불일치") ok = false;
    rows.push(`| ${nm} | ${win.from}~${win.to} | ${got} | ${rec === null ? "-" : `${rec.cagr} / ${rec.mdd}`} | ${match} |`);
  };
  chk("SM3 엔진 합성", engRun, wW1, SM3F_REC_ENGINE_W1); chk("SM3 엔진 합성", engRun, wFull, SM3F_REC_ENGINE_FULL);
  chk("SM3 시뮬레이터 1,000만 1주(2011-02-01 시작)", simAll, wW1, SM3F_REC_SIM_W1); chk("SM3 시뮬레이터 1,000만 1주(2011-02-01 시작)", simAll, wFull, SM3F_REC_SIM_FULL);
  console.log(`\n=== SM3 검증: 고정 구간 재계산 vs 기록값 (CAGR % / MDD %, 포워드 데이터 표준 = 보정만) ===\n| 계열 | 구간 | 이번 계산 | 기록값 | 판정 |\n|---|---|---|---|---|\n${rows.join("\n")}\n참고(회차 21 시험 표준 = 보정 + 의심 종목-일 0% 처리): 엔진 합성 ${SM3F_TEST_REF.engineFull}(구간 1 ${SM3F_TEST_REF.engineW1}), 시뮬레이터 1,000만 1주 ${SM3F_TEST_REF.simFull}(코어 비중 수정 전) — 표준이 달라 값이 다를 수 있다.\n손절 발동(엔진 합성, ${from}~): FIP ${eng.stopsFip}건 · LV ${eng.stopsLv}건 | 시뮬레이터(연속) FIP ${simAll.stopsFip}건 · LV ${simAll.stopsLv}건 | 주문 ${simAll.orders}건 | 최대 보유 ${simAll.maxHold}종목(상한 ${SM3F_HOLD_LIMIT}), 한도 초과일 ${simAll.overDays}`);
  if (!ok) throw new Error("SM3 고정 구간 재계산이 기록값과 다르다 — 관찰 단계로 넘어가지 않고 멈춘다. 보고한다");
  if (!forward) { console.log(`\nSM3 검증 단계 통과 | 소요 ${((Date.now() - T) / 1000).toFixed(0)}초`); return; }

  // 코어 자리 규칙 전수 검사(sm3-forward-freeze.md §7-3): 테스트 모드에서 ids=corescan일 때만. 기록 파일을 쓰지 않는다.
  if (a.outDir && process.env.SM3F_CORE_SCAN === "1") sm3CoreScan(h, E, hy, cS13);

  // ---- 관찰 단계: 시작 신호일에 빈 계좌로 새로 시작하는 시뮬레이터 ----
  const c0 = CAL.indexOf(START);
  const bMap = new Map(h.bhP.dates.map((d, i) => [d, h.bhP.ret[i]]));
  const idx = (r: Run): Map<string, number> => new Map(r.dates.map((d, i) => [d, i]));
  const fc = E.fip1cOf(cS13, W13).res.run, rm = E.rm1scOf(cS13, W13).res.run;
  const iG = idx(engRun), iF = idx(fc), iR = idx(rm), iL = idx(dL.base.res.run), iM = idx(dM.base.res.run), i6 = idx(ds6);
  let sim: Sa2Run | null = null;
  const snapDays = new Set<number>();
  if (c0 >= 0 && c0 + 1 < nCal) {
    for (let c = c0 + 1; c < nCal; c++) snapDays.add(c);
    sim = simSmallAcct2(mkSa2Ctx(h, E, c0, hy), { account: SM3F_ACCOUNT, lot: true, buyable: true, holdLimit: SM3F_HOLD_LIMIT, coreMcap: SM3F_CORE_MCAP, coreSeats: SM3F_CORE_SEATS, snapDays, log: true });
  }
  const obs: string[] = [];
  if (sim) for (const d of sim.dates) { if (!bMap.has(d) || !iG.has(d) || !iF.has(d) || !iR.has(d) || !iL.has(d) || !iM.has(d) || !i6.has(d)) break; obs.push(d); }
  const snapOf = new Map((sim?.snaps ?? []).map((s) => [s.c, s]));
  const cOf = (d: string): number => CAL.indexOf(d);
  type K = "S" | "G" | "F" | "R" | "L" | "M" | "D" | "B";
  const keys: K[] = ["S", "G", "F", "R", "L", "M", "D", "B"];
  const cum = { S: 1, G: 1, F: 1, R: 1, L: 1, M: 1, D: 1, B: 1 }, pk = { ...cum }, mdd = { S: 0, G: 0, F: 0, R: 0, L: 0, M: 0, D: 0, B: 0 };
  const logRows: string[][] = [], holdRows: string[] = [];
  let ordersCum = 0;
  const ordersBy = new Map<number, number>();
  for (const o of sim?.orderLog ?? []) ordersBy.set(o.c, (ordersBy.get(o.c) ?? 0) + 1);
  const stopsFipBy = new Map<number, number>(), stopsLvBy = new Map<number, number>();
  for (const s of sim?.stopLog ?? []) { const m = s.role === "fip" ? stopsFipBy : stopsLvBy; m.set(s.c, (m.get(s.c) ?? 0) + 1); }
  let sF = 0, sL = 0;
  for (const d of obs) {
    const c = cOf(d), sn = snapOf.get(c), k = (sim as Sa2Run).dates.indexOf(d), cl = a.closes.get(d);
    if (!cl) throw new Error(`${d} 069500 원주가 종가 기록이 없다`);
    if (!sn) throw new Error(`${d} 시뮬레이터 스냅샷이 없다`);
    const r: Record<K, number> = { S: (sim as Sa2Run).ret[k], G: engRun.ret[iG.get(d) as number], F: fc.ret[iF.get(d) as number], R: rm.ret[iR.get(d) as number], L: dL.base.res.run.ret[iL.get(d) as number], M: dM.base.res.run.ret[iM.get(d) as number], D: ds6.ret[i6.get(d) as number], B: bMap.get(d) as number };
    const cumS: string[] = [], ddS: string[] = [];
    for (const kk of keys) { cum[kk] *= 1 + r[kk] / 100; pk[kk] = Math.max(pk[kk], cum[kk]); const dd = (cum[kk] / pk[kk] - 1) * 100; mdd[kk] = Math.min(mdd[kk], dd); cumS.push(((cum[kk] - 1) * 100).toFixed(4)); ddS.push(dd.toFixed(4)); }
    ordersCum += ordersBy.get(c) ?? 0;
    // 손절 누적은 "신호일 c의 손절 발생"을 체결 전날 기준이 아니라 발생 다음 거래일(매도일)에 세지 않고 발생일 기준으로 센다.
    sF += stopsFipBy.get(c) ?? 0; sL += stopsLvBy.get(c) ?? 0;
    const cnt = (role: string): number => sn.hold.filter((x) => x.role === role).length;
    logRows.push([d, ...keys.map((kk) => r[kk].toFixed(4)), ...cumS, ...ddS, sn.equity.toFixed(0), sn.cash.toFixed(0), String(new Set(sn.hold.map((x) => x.code)).size), String(cnt("core")), String(cnt("fip")), String(cnt("lv")), String(ordersCum), String(sF), String(sL), String(cl.px), cl.src]);
    for (const x of [...sn.hold].sort((p, q) => (p.role < q.role ? -1 : p.role > q.role ? 1 : q.qty * q.rawPx - p.qty * p.rawPx))) {
      const v = x.qty * x.rawPx;
      holdRows.push([d, x.role, x.code, nameOf(x.code), x.qty.toFixed(0), String(x.rawPx), v.toFixed(0), (sn.equity > 0 ? (v / sn.equity) * 100 : 0).toFixed(3), x.peak.toFixed(2), sn.cash.toFixed(0), sn.equity.toFixed(0)].join(","));
    }
  }
  const obsSet = new Set(obs);
  const orderRows = (sim?.orderLog ?? []).filter((o) => obsSet.has(CAL[o.c])).map((o) => [CAL[o.c], o.role, o.side, o.code, nameOf(o.code), o.qty.toFixed(0), String(o.rawPx), String(o.adjPx), o.why].join(","));

  // 월말 신호(추가만): FIP 후보 상위 keepRank, 코어 보유, LV 앙상블 상위 5와 변동성 배율
  const fipP: FipP = { n: hy.fip.n, keepRank: hy.fip.keepRank, a: hy.fip.a, minA: hy.fip.minA };
  const sigNew = new Map<string, string[]>();
  if (sim) {
    const meSet = new Set(E.monthEndIdx);
    const lvMBy = new Map<number, { m: number; codes: string[] }>((sim.lvMLog).map((x) => [x.c, x]));
    for (let c = c0; c + 1 < nCal; c++) {
      if (!meSet.has(c) || !snapOf.has(c + 1) || !obsSet.has(CAL[c + 1])) continue;
      const key = `${CAL[c]}|${CAL[c + 1]}`, ex = snapOf.get(c + 1) as NonNullable<ReturnType<typeof snapOf.get>>, rowsS: string[] = [];
      const held = (role: string, code: string): boolean => ex.hold.some((x) => x.role === role && x.code === code);
      E.fipList(c, fipP).slice(0, SM3F_FIP_CAND_DEPTH).forEach((x, i) => rowsS.push([CAL[c], CAL[c + 1], "fip", String(i + 1), x.code, nameOf(x.code), x.x.toFixed(6), held("fip", x.code) ? "1" : "0", ""].join(",")));
      for (const x of ex.hold.filter((q) => q.role === "core")) rowsS.push([CAL[c], CAL[c + 1], "core", "", x.code, nameOf(x.code), "", "1", `체결일 종가 비중 ${((x.qty * x.rawPx) / ex.equity * 100).toFixed(2)}%`].join(","));
      E.lvKit.items(c).slice(0, SM3F_LV_CAND_DEPTH).forEach((x, i) => rowsS.push([CAL[c], CAL[c + 1], "lv", String(i + 1), x.code, nameOf(x.code), x.leg.toFixed(6), held("lv", x.code) ? "1" : "0", "점수 = 12-1개월 수익률"].join(",")));
      const lm = lvMBy.get(c);
      if (lm) rowsS.push([CAL[c], CAL[c + 1], "lv_mult", "", "", "", lm.m.toFixed(2), "", `대상 ${lm.codes.join(" ")}`].join(","));
      sigNew.set(key, rowsS);
    }
  }
  const stopNew: string[] = [];
  for (const s of sim?.stopLog ?? []) {
    if (CAL[s.c] <= START || !obsSet.has(CAL[s.c])) continue;
    const sell = (sim as Sa2Run).orderLog.find((o) => o.side === "sell" && o.role === s.role && o.code === s.code && o.c > s.c && o.why.startsWith("손절"));
    stopNew.push([CAL[s.c], sell ? CAL[sell.c] : "", s.role, s.code, nameOf(s.code)].join(","));
  }

  // ---- 쓰기 ----
  const prev = new Map<string, string>();
  { const ls = await readLines(P(SM3F_LOG_CSV)); if (ls.length) { if (ls[0] !== SM3F_LOG_HEADER) throw new Error(`${SM3F_LOG_CSV} 헤더가 기대와 다르다 — 덮어쓰지 않고 중단한다`); for (const l of ls.slice(1)) prev.set(l.split(",")[0], l.split(",").slice(1, 9).join()); } }
  let nChanged = 0;
  for (const r of logRows) { const p = prev.get(r[0]); if (p !== undefined && p !== r.slice(1, 9).join()) nChanged++; }
  await fs.mkdir(path.dirname(P(SM3F_LOG_CSV)), { recursive: true });
  await fs.writeFile(P(SM3F_LOG_CSV), [SM3F_LOG_HEADER, ...logRows.map((r) => r.join(","))].join("\n") + "\n");
  await fs.writeFile(P(SM3F_HOLDINGS_CSV), [SM3F_HOLDINGS_HEADER, ...holdRows].join("\n") + "\n");
  await fs.writeFile(P(SM3F_ORDERS_CSV), [SM3F_ORDERS_HEADER, ...orderRows].join("\n") + "\n");
  const appendOnly = async (file: string, header: string, fresh: Map<string, string[]>, keyOf: (cols: string[]) => string): Promise<{ olds: number; added: number; changed: number }> => {
    const old = await readLines(P(file));
    if (old.length && old[0] !== header) throw new Error(`${file} 헤더가 기대와 다르다 — 덮어쓰지 않고 중단한다`);
    const og = new Map<string, string[]>();
    for (const l of old.slice(1)) { const k = keyOf(l.split(",")); (og.get(k) ?? og.set(k, []).get(k) as string[]).push(l); }
    let added = 0, changed = 0;
    const final: string[] = [...og.values()].flat();
    for (const [k, g] of fresh) { const o = og.get(k); if (!o) { final.push(...g); added++; } else if ([...o].sort().join("\n") !== [...g].sort().join("\n")) changed++; }
    await fs.writeFile(P(file), [header, ...final].join("\n") + "\n");
    return { olds: og.size, added, changed };
  };
  const sg = await appendOnly(SM3F_SIGNALS_CSV, SM3F_SIGNALS_HEADER, sigNew, (c) => `${c[0]}|${c[1]}`);
  const stMap = new Map<string, string[]>();
  for (const l of stopNew) { const c = l.split(","); stMap.set(`${c[0]}|${c[2]}|${c[3]}`, [l]); }
  const st = await appendOnly(SM3F_STOPS_CSV, SM3F_STOPS_HEADER, stMap, (c) => `${c[0]}|${c[2]}|${c[3]}`);

  const last = logRows[logRows.length - 1];
  console.log(`\n=== SM3 포워드 관찰(${START} 종가 = 100, 다음 거래일부터; 시뮬레이터는 ${START} 신호에서 빈 계좌 ${SM3F_ACCOUNT / 10000}만 원으로 시작) 마지막 10일 ===\n| 날짜 | SM3 시뮬 일 % | SM3 엔진 일 % | FIP1C 일 % | RM1SC 일 % | DS13L 일 % | 069500 일 % | SM3 시뮬 누적 | SM3 엔진 누적 | FIP1C 누적 | 069500 누적 | 평가액 | 현금 | 보유 |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|`);
  for (const r of logRows.slice(-10)) console.log(`| ${r[0]} | ${r[1]} | ${r[2]} | ${r[3]} | ${r[4]} | ${r[5]} | ${r[8]} | ${r[9]} | ${r[10]} | ${r[11]} | ${r[16]} | ${r[25]} | ${r[26]} | ${r[27]} |`);
  const summary = last
    ? `SM3 포워드 ${logRows[0][0]}~${last[0]}(${logRows.length}거래일): 누적 % SM3 시뮬 ${last[9]} / SM3 엔진 ${last[10]} / FIP1C ${last[11]} / RM1SC ${last[12]} / DS13L ${last[13]} / DS13M ${last[14]} / DS6 ${last[15]} / 069500 ${last[16]} | 최저 낙폭 % SM3 시뮬 ${mdd.S.toFixed(2)} / SM3 엔진 ${mdd.G.toFixed(2)} / FIP1C ${mdd.F.toFixed(2)} / 069500 ${mdd.B.toFixed(2)} | 6개월 미만이면 판정 없음, 정식 후보 아님·관찰용(sm3-forward-freeze.md)`
    : `SM3 포워드: 기록 구간 0거래일(${START} 이후 모든 계열이 있는 거래일 없음 — 파일은 헤더만 쓴다)`;
  console.log(`${summary}\n월말 신호 기록: 기존 그룹 ${sg.olds}개 + 신규 ${sg.added}개, 달라진 그룹 ${sg.changed}개${sg.changed ? " — 경고: 소급 수정하지 않고 기존 기록을 유지했다" : ""} | 손절 기록: 기존 ${st.olds}개 + 신규 ${st.added}개, 달라진 ${st.changed}개 | 이전 로그와 일수익이 달라진 행 ${nChanged}개 | 로그 ${SM3F_LOG_CSV} ${logRows.length}행, 보유 ${holdRows.length}행, 주문 ${orderRows.length}건 | 소요 ${((Date.now() - T) / 1000).toFixed(0)}초`);
  // 테스트 모드: 앱 계산 대조용으로 파일을 전부 찍는다(행마다 접두어, 수익 열 제외 없음 — 연구 기록 파일이며 가격 데이터가 아니다).
  if (a.outDir) for (const [f, tag] of [[SM3F_LOG_CSV, "LOG"], [SM3F_SIGNALS_CSV, "SIG"], [SM3F_HOLDINGS_CSV, "HOLD"], [SM3F_ORDERS_CSV, "ORD"], [SM3F_STOPS_CSV, "STOP"]] as const) {
    const t = (await fs.readFile(P(f), "utf8")).split("\n").filter((l) => l.trim());
    console.log(`\n[테스트 모드 출력] ${path.basename(f)} (${t.length - 1}줄, 전부)\n${t.map((l) => `RS3_${tag},${l}`).join("\n")}`);
  }
  if (process.env.GITHUB_STEP_SUMMARY) await fs.appendFile(process.env.GITHUB_STEP_SUMMARY, `### SM3 포워드 관찰 (정식 후보 아님·관찰용)\n\n${summary}\n`);
}
