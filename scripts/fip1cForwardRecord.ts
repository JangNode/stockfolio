/**
 * [임시 연구 — 병합 금지, 읽기 전용] FIP1C(코어 40% + FIP1 60%) 포워드 기록. DS13 포워드 기록(ds13ForwardRecord.ts)이 RM1SC 기록 뒤에 호출한다. 정의 동결: docs/research/fip1c-forward-freeze.md.
 * 계산 코드는 lib/ds13Engine.ts(FIP1·fip1cOf; 시험 코드 research-batch5.ts 의 FIP1과 같은 정의의 별도 구현, 일치는 axpre 점검). 가격 데이터만 쓰고 DB·Storage 쓰기 0, 외부 요청 0, 공시 사용 없음.
 * 검증 단계: 고정 스냅샷에서 FIP1C 기록값(포워드 데이터 표준 13.49 / 38.00, 구간 1 5.18 / 25.86)을 재현하지 못하면 중단한다. 관찰 단계: 일별 가상 수익(RM1SC·DS13L·DS13M·DS6·069500과 한 표, 누적·낙폭은 FIP1C 시작일부터),
 * 월말 후보·목표 비중(추가만), 체결일 종가 직후 보유(추가만)를 쓴다. 정의·시작일·판정 기준은 동결 문서를 따른다.
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import type { makeDs13Engine } from "@/lib/ds13Engine";
import { FIP1_P0, FIP1CF_START_AFTER, FIP1CF_REC_FULL, FIP1CF_REC_W1, FIP1CF_LOG_CSV, FIP1CF_SIGNALS_CSV, FIP1CF_HOLDINGS_CSV, FIP1CF_LOG_HEADER, FIP1CF_SIGNALS_HEADER, FIP1CF_HOLDINGS_HEADER, FIP1CF_CAND_DEPTH } from "@/lib/fip1cForwardConfig";
import { B5_CORE_W } from "@/lib/batch5Config";
import { f2, type Harness, type Win } from "./researchHarness";
import type { Windows } from "./researchGates";

type Engine = ReturnType<typeof makeDs13Engine>;
type Run = { dates: string[]; ret: number[] };
export interface Fip1cArgs {
  h: Harness; E: Engine; W13: Windows; cS13: number; from: string; fixedDate: string; forward: boolean;
  dL: { base: { res: { run: Run } } }; dM: { base: { res: { run: Run } } }; ds6: Run;
  closes: Map<string, { px: number; src: string }>; nameOf: (code: string) => string; startAfter?: string; outDir?: string;
}
const readLines = async (file: string): Promise<string[]> => { try { return (await fs.readFile(file, "utf8")).split(/\r?\n/).filter((l) => l.trim() !== ""); } catch { return []; } };

export async function fip1cPhase(a: Fip1cArgs): Promise<void> {
  const { h, E, W13, cS13, from, fixedDate, forward, dL, dM, ds6, nameOf } = a;
  const { CAL, nCal } = h;
  const START = a.startAfter ?? FIP1CF_START_AFTER;
  const P = (f: string): string => (a.outDir ? path.join(a.outDir, path.basename(f)) : f);
  const T = Date.now();
  if (E.startOf(E.FIP1, false) !== cS13) throw new Error("FIP1C: FIP1의 첫 신호일이 RM1·DS13의 첫 신호일과 다르다 — 중단");
  const fc = E.fip1cOf(cS13, W13);
  const run = fc.res.run;

  // ---- 검증: 기록값 재현(포워드 데이터 표준, 고정 스냅샷) ----
  const wFull: Win = { from, to: fixedDate }, wW1: Win = { from, to: "2016-12-29" };
  const sF = h.st(run, wFull), sA = h.st(run, wW1);
  const okF = f2(sF.cagr) === FIP1CF_REC_FULL.cagr && f2(sF.mdd) === FIP1CF_REC_FULL.mdd, okA = f2(sA.cagr) === FIP1CF_REC_W1.cagr && f2(sA.mdd) === FIP1CF_REC_W1.mdd;
  console.log(`\n=== FIP1C 검증: 고정 구간 재계산 vs 기록값 (CAGR % / MDD %, 포워드 데이터 표준 = 보정만) ===\n| 구간 | 이번 계산 | 기록값 | 판정 |\n|---|---|---|---|\n| ${from}~2016-12-29 | ${f2(sA.cagr)} / ${f2(sA.mdd)} | ${FIP1CF_REC_W1.cagr} / ${FIP1CF_REC_W1.mdd} | ${okA ? "일치" : "불일치"} |\n| ${from}~${fixedDate} | ${f2(sF.cagr)} / ${f2(sF.mdd)} | ${FIP1CF_REC_FULL.cagr} / ${FIP1CF_REC_FULL.mdd} | ${okF ? "일치" : "불일치"} |`);
  if (!okF || !okA) throw new Error("FIP1C 고정 구간 재계산이 기록값과 다르다 — 관찰 단계로 넘어가지 않고 멈춘다. 보고한다");
  if (!forward) { console.log(`\nFIP1C 검증 단계 통과 | 소요 ${((Date.now() - T) / 1000).toFixed(0)}초`); return; }

  // ---- 관찰 단계 ----
  const rm = E.rm1scOf(cS13, W13).res.run; // RM1SC: 같은 날 같은 방식으로 한 표에(상태 훅 없이 다시 계산, 결정적이라 rm1scPhase와 같은 값)
  const bMap = new Map(h.bhP.dates.map((d, i) => [d, h.bhP.ret[i]]));
  const idx = (r: Run): Map<string, number> => new Map(r.dates.map((d, i) => [d, i]));
  const iF = idx(run), iR = idx(rm), iL = idx(dL.base.res.run), iM = idx(dM.base.res.run), i6 = idx(ds6);
  const obs: string[] = [];
  for (const d of run.dates) { if (d <= START) continue; if (!bMap.has(d) || !iR.has(d) || !iL.has(d) || !iM.has(d) || !i6.has(d)) break; obs.push(d); }
  type K = "F" | "R" | "L" | "M" | "D" | "B";
  const keys: K[] = ["F", "R", "L", "M", "D", "B"];
  const cum = { F: 1, R: 1, L: 1, M: 1, D: 1, B: 1 }, pk = { F: 1, R: 1, L: 1, M: 1, D: 1, B: 1 }, mdd = { F: 0, R: 0, L: 0, M: 0, D: 0, B: 0 };
  const logRows: string[][] = [];
  for (const d of obs) {
    const ix = iF.get(d) as number;
    const cl = a.closes.get(d);
    if (!cl) throw new Error(`${d} 069500 원주가 종가 기록이 없다`);
    const r: Record<K, number> = { F: run.ret[ix], R: rm.ret[iR.get(d) as number], L: dL.base.res.run.ret[iL.get(d) as number], M: dM.base.res.run.ret[iM.get(d) as number], D: ds6.ret[i6.get(d) as number], B: bMap.get(d) as number };
    const cumS: string[] = [], ddS: string[] = [];
    for (const k of keys) { cum[k] *= 1 + r[k] / 100; pk[k] = Math.max(pk[k], cum[k]); const dd = (cum[k] / pk[k] - 1) * 100; mdd[k] = Math.min(mdd[k], dd); cumS.push(((cum[k] - 1) * 100).toFixed(4)); ddS.push(dd.toFixed(4)); }
    const w = fc.res.wEnd[ix];
    logRows.push([d, ...keys.map((k) => r[k].toFixed(4)), ...cumS, ...ddS, fc.sls[0].ret[ix].toFixed(4), w[0].toFixed(5), fc.sls[1].ret[ix].toFixed(4), w[1].toFixed(5), ((1 - fc.sls[1].inv[ix]) * 100).toFixed(3), String(fc.sls[1].nPos[ix]), String(cl.px), cl.src]);
  }
  // 일별 가상 수익 로그: 실행마다 시뮬레이션에서 다시 쓰고 이전 기록과 달라진 행 수를 센다(DS13·RM1SC 로그와 같은 방식)
  const prev = new Map<string, string>();
  { const ls = await readLines(P(FIP1CF_LOG_CSV)); if (ls.length) { if (ls[0] !== FIP1CF_LOG_HEADER) throw new Error(`${FIP1CF_LOG_CSV} 헤더가 기대와 다르다 — 덮어쓰지 않고 중단한다`); for (const l of ls.slice(1)) prev.set(l.split(",")[0], l.split(",").slice(1, 7).join()); } }
  let nChanged = 0;
  for (const r of logRows) { const p = prev.get(r[0]); if (p !== undefined && p !== r.slice(1, 7).join()) nChanged++; }
  await fs.mkdir(path.dirname(P(FIP1CF_LOG_CSV)), { recursive: true });
  await fs.writeFile(P(FIP1CF_LOG_CSV), [FIP1CF_LOG_HEADER, ...logRows.map((r) => r.join(","))].join("\n") + "\n");

  // ---- 월말 후보·목표 비중·체결일 보유(추가만): 실제 시뮬레이션이 쓴 목표표를 그대로 기록 ----
  const tg = new Map<number, Map<string, number>>();
  const wrapped = { ...E.FIP1, targets: (c: number, held: ReadonlySet<string>, P0: typeof FIP1_P0, mult: number, swap: boolean) => { const t = E.FIP1.targets(c, held, P0, mult, swap); tg.set(c, new Map(t)); return t; } };
  const rec = E.runS(wrapped, FIP1_P0, cS13, null, { lag: 1, detail: true });
  if (rec.dates.length !== fc.sat.dates.length || !rec.ret.every((v, i) => v === fc.sat.ret[i])) throw new Error("FIP1C 기록용 재실행이 기준 계산과 다르다 — 중단");
  const coreAt = new Map<number, [string, number][]>();
  const sigC = [...tg.keys()].filter((c) => CAL[c] >= START && c + 1 < nCal);
  E.simCore(2, { lag: 1, onDay: (c, V, held) => { if (sigC.includes(c - 1)) coreAt.set(c, held.map(([code, v]) => [code, v / V] as [string, number])); } });
  const sigNew = new Map<string, string[]>(), holdNew = new Map<string, string[]>();
  for (const c of sigC) {
    const t = tg.get(c) as Map<string, number>, key = `${CAL[c]}|${CAL[c + 1]}`, rows: string[] = [], hrows: string[] = [];
    const ranked = E.fipList(c, FIP1_P0);
    ranked.slice(0, FIP1CF_CAND_DEPTH).forEach((x, k) => { const picked = t.has(x.code), wt = t.get(x.code) ?? 0; rows.push(`${CAL[c]},${CAL[c + 1]},${k + 1},${x.code},${nameOf(x.code)},${x.x.toFixed(6)},${picked ? 1 : 0},${picked ? (wt * 100).toFixed(3) : ""},${picked ? (wt * (1 - B5_CORE_W) * 100).toFixed(3) : ""},`); });
    for (const [code, wt] of t) if (!ranked.slice(0, FIP1CF_CAND_DEPTH).some((x) => x.code === code)) rows.push(`${CAL[c]},${CAL[c + 1]},,${code},${nameOf(code)},,1,${(wt * 100).toFixed(3)},${(wt * (1 - B5_CORE_W) * 100).toFixed(3)},선정(후보 상위 ${FIP1CF_CAND_DEPTH}위 밖 — 유지)`);
    for (const [code, wt] of [...t].sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1))) hrows.push(`${CAL[c]},${CAL[c + 1]},fip1,${code},${nameOf(code)},${(wt * 100).toFixed(3)},${(wt * (1 - B5_CORE_W) * 100).toFixed(3)}`);
    for (const [code, wt] of [...(coreAt.get(c + 1) ?? [])].sort((x, y) => y[1] - x[1])) hrows.push(`${CAL[c]},${CAL[c + 1]},core,${code},${nameOf(code)},${(wt * 100).toFixed(3)},${(wt * B5_CORE_W * 100).toFixed(3)}`);
    sigNew.set(key, rows); holdNew.set(key, hrows);
  }
  const appendOnly = async (file: string, header: string, fresh: Map<string, string[]>, sortFn: (x: string, y: string) => number): Promise<{ olds: number; added: number; changed: number }> => {
    const old = await readLines(P(file));
    if (old.length && old[0] !== header) throw new Error(`${file} 헤더가 기대와 다르다 — 덮어쓰지 않고 중단한다`);
    const oldGroups = new Map<string, string[]>();
    for (const l of old.slice(1)) { const c = l.split(","), k = `${c[0]}|${c[1]}`; (oldGroups.get(k) ?? oldGroups.set(k, []).get(k) as string[]).push(l); }
    let added = 0, changed = 0;
    const final: string[] = [...oldGroups.values()].flat();
    for (const [k, g] of fresh) { const o = oldGroups.get(k); if (!o) { final.push(...g); added++; } else if ([...o].sort().join("\n") !== [...g].sort().join("\n")) changed++; } // 이미 기록된 그룹은 소급 수정하지 않는다
    final.sort(sortFn);
    await fs.writeFile(P(file), [header, ...final].join("\n") + "\n");
    return { olds: oldGroups.size, added, changed };
  };
  const rankSort = (x: string, y: string): number => { const a1 = x.split(","), b1 = y.split(","); return a1[0] < b1[0] ? -1 : a1[0] > b1[0] ? 1 : (Number(a1[2]) || 999) - (Number(b1[2]) || 999) || (a1[3] < b1[3] ? -1 : 1); };
  const holdSort = (x: string, y: string): number => { const a1 = x.split(","), b1 = y.split(","); return a1[0] < b1[0] ? -1 : a1[0] > b1[0] ? 1 : a1[2] < b1[2] ? 1 : a1[2] > b1[2] ? -1 : Number(b1[5]) - Number(a1[5]) || (a1[3] < b1[3] ? -1 : 1); };
  const sg = await appendOnly(FIP1CF_SIGNALS_CSV, FIP1CF_SIGNALS_HEADER, sigNew, rankSort);
  const hd = await appendOnly(FIP1CF_HOLDINGS_CSV, FIP1CF_HOLDINGS_HEADER, holdNew, holdSort);

  const last = logRows[logRows.length - 1];
  console.log(`\n=== FIP1C 포워드 관찰(${START} 종가 = 100, 다음 거래일부터) 마지막 10일 ===\n| 날짜 | FIP1C 일 % | RM1SC 일 % | DS13L 일 % | DS13M 일 % | DS6 일 % | 069500 일 % | FIP1C 누적 | RM1SC 누적 | DS13L 누적 | DS13M 누적 | DS6 누적 | 069500 누적 | 코어 일 % | 위성 일 % | 위성 현금 % |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|`);
  for (const r of logRows.slice(-10)) console.log(`| ${r[0]} | ${r[1]} | ${r[2]} | ${r[3]} | ${r[4]} | ${r[5]} | ${r[6]} | ${r[7]} | ${r[8]} | ${r[9]} | ${r[10]} | ${r[11]} | ${r[12]} | ${r[19]} | ${r[21]} | ${r[23]} |`);
  const summary = last
    ? `FIP1C 포워드 ${logRows[0][0]}~${last[0]}(${logRows.length}거래일): 누적 % FIP1C ${last[7]} / RM1SC ${last[8]} / DS13L ${last[9]} / DS13M ${last[10]} / DS6 ${last[11]} / 069500 ${last[12]} | 최저 낙폭 % FIP1C ${mdd.F.toFixed(2)} / RM1SC ${mdd.R.toFixed(2)} / DS13L ${mdd.L.toFixed(2)} / DS13M ${mdd.M.toFixed(2)} / DS6 ${mdd.D.toFixed(2)} / 069500 ${mdd.B.toFixed(2)} | 6개월 미만이면 판정 없음(fip1c-forward-freeze.md §3)`
    : `FIP1C 포워드: 기록 구간 0거래일(${START} 이후 모든 계열이 있는 거래일 없음)`;
  console.log(`${summary}\n월말 후보 기록: 기존 그룹 ${sg.olds}개 + 신규 ${sg.added}개, 달라진 그룹 ${sg.changed}개${sg.changed ? " — 경고: 소급 수정하지 않고 기존 기록을 유지했다" : ""} | 체결일 보유 기록: 기존 ${hd.olds}개 + 신규 ${hd.added}개, 달라진 그룹 ${hd.changed}개${hd.changed ? " — 경고: 소급 수정하지 않고 기존 기록을 유지했다" : ""} | 이전 로그와 일수익이 달라진 행 ${nChanged}개 | 로그 ${FIP1CF_LOG_CSV} ${logRows.length}행 | 소요 ${((Date.now() - T) / 1000).toFixed(0)}초`);
  // 테스트 모드: 일별 로그는 앞뒤만, 월말 후보·체결일 보유는 운영 FIP1C 배치 대조용으로 전부 찍는다(행마다 접두어, 수익·가격 없음).
  if (a.outDir) for (const f of [FIP1CF_LOG_CSV, FIP1CF_SIGNALS_CSV, FIP1CF_HOLDINGS_CSV]) {
    const t = (await fs.readFile(P(f), "utf8")).split("\n");
    if (f === FIP1CF_LOG_CSV) console.log(`\n[테스트 모드 출력] ${path.basename(f)} (${t.length - 1}줄, 앞 8줄 + 마지막 3줄)\n${[...t.slice(0, 8), ...(t.length > 12 ? ["..."] : []), ...t.slice(Math.max(8, t.length - 4))].join("\n")}`);
    else console.log(`\n[테스트 모드 출력] ${path.basename(f)} (${t.length - 1}줄, 전부)\n${t.filter((l) => l.trim()).map((l) => `RS_${f === FIP1CF_SIGNALS_CSV ? "SIG" : "HOLD"},${l}`).join("\n")}`);
  }
  if (process.env.GITHUB_STEP_SUMMARY) await fs.appendFile(process.env.GITHUB_STEP_SUMMARY, `### FIP1C 포워드 관찰\n\n${summary}\n`);
}
