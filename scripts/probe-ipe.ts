/**
 * [임시 연구 — 병합 금지] 시험 묶음 34(IPE1 같은 업종 다른 회사들의 이익 변화) 자료 점검. 기준: docs/research/ipe-probe.md §3(실행 전 고정).
 * 이미 받아 둔 재무(연구 R fin.parquet + 2011~2015 백필)·KRX 업종 지수·가격만 읽는다. 외부 자료 호출 0, 연구 DB 쓰기 0, 저장 0.
 * 전략 수익률은 계산하지 않는다(업종 배정과 기존 신호 순위상관에만 과거 가격을 쓰며, 신호일 이후 수익은 보지 않는다).
 */
import { buildRp4, doi1At, nig1At, oqm1At } from "@/lib/autoRound4Fin";
import { AX12_HYPS, R12_IDX_FILE, R12_IRM_SKIP, R12_US_FILE } from "@/lib/autoRound12Config";
import { buildR12, r12IdxRet, r12SectorAt } from "@/lib/autoRound12Sig";
import { R34_CRIT as K, R34_MIN_PEERS, R34_MIN_PEERS_FALLBACK, R34_P0, R34_SIGNAL_FROM, R34_SIGNAL_TO } from "@/lib/autoRound34Config";
import { r34Change, r34Order, r34Scores, type R34Row } from "@/lib/autoRound34Sig";
import { decodeTable, downloadBuf, kstDate, kstTime, type Row } from "@/lib/nBookStore";
import { VEQ_AR_DATA_FILE, VEQ_DATA_FILE } from "@/lib/valueEquityConfig";
import { loadHarness, loadK200P, SNAP_END, storageLine, verifySnapshotManifest, type S } from "./researchHarness";

const rowsAt = async (p: string): Promise<Row[]> => { const b = await downloadBuf(p); if (!b) throw new Error(`${p} 없음`); return decodeTable(b); };
const mean = (a: number[]): number => a.reduce((x, y) => x + y, 0) / a.length;
function spear(a: number[], b: number[]): number {
  const rk = (v: number[]): number[] => v.map((x) => v.filter((y) => y < x).length + (v.filter((y) => y === x).length - 1) / 2);
  const x = rk(a), y = rk(b), mx = mean(x), my = mean(y);
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < x.length; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; }
  return sxy / Math.sqrt(sxx * syy);
}

async function main(): Promise<void> {
  if (!SNAP_END || process.env.PARQUET_CACHE_FROZEN !== "1") throw new Error("고정 스냅샷 모드가 아니면 실행하지 않는다");
  console.log(`IPE1 자료 점검 ${kstDate()} ${kstTime()} KST | 외부 자료 호출 0, DB 쓰기 0, 전략 수익률 계산 없음`);
  console.log(await verifySnapshotManifest());
  const h = await loadHarness(), { kAt, nameOf } = await loadK200P(h);
  const { byCode } = buildRp4(await rowsAt("research/r_allcap/fin.parquet"), await rowsAt(VEQ_DATA_FILE), await rowsAt(VEQ_AR_DATA_FILE));
  const R = buildR12(h.CAL, await rowsAt(R12_IDX_FILE) as never, await rowsAt(R12_US_FILE) as never);
  const days = h.monthEnds.filter((d) => d >= R34_SIGNAL_FROM && d <= R34_SIGNAL_TO), lastEnd = days[days.length - 1];
  const alive = (s: S): boolean => s.last >= lastEnd;
  const px = (s: S, k: number): number => { const i = k < 0 ? undefined : s.idx.get(h.CAL[k]); return i === undefined ? NaN : s.close[i]; };
  const irm = AX12_HYPS.IRM1.P0.a;
  // 월말마다 K200P 종목의 업종·시가총액·이익 변화를 한 번만 계산한다
  const rowsOf = new Map<string, { row: R34Row; s: S; used: string | null }[]>();
  for (const d of days) {
    const c = h.calIdx.get(d) as number;
    rowsOf.set(d, kAt(d).map((s, i) => {
      const sec = r12SectorAt(R, (k) => { const a = px(s, k), b = px(s, k - 1); return a > 0 && b > 0 ? a / b - 1 : NaN; }, c)?.nm ?? null, ch = r34Change(byCode.get(s.code) ?? [], d, R34_P0.item);
      return { s, used: ch?.used ?? null, row: { code: s.code, sec, mcap: s.mcapRow[s.idx.get(d) as number], rank: i + 1, ch: ch?.x ?? null } };
    }));
  }
  /** 한 규칙으로 I1~I5를 모두 계산해 출력하고, I2·I3을 넘었는지 돌려준다. */
  const evaluate = (label: string, minPeers: number): boolean => {
    console.log(`\n=== ${label}(값이 있는 동료 ${minPeers}개 이상) ===`);
    const per: { d: string; n: number; k: number; dn: number; dk: number; secs: number }[] = [], corr: Record<string, number[]> = { OQM1: [], DOI1: [], NIG1: [], IRM1: [], "업종 지수 12개월": [] };
    const orders = new Map<string, string[]>(), yearN = new Map<string, number[]>();
    let pit = 0, noSec = 0, noPeer = 0, noOwn = 0, tot = 0;
    for (const d of days) {
      const z = rowsOf.get(d) as { row: R34Row; s: S; used: string | null }[], rows = z.map((x) => x.row), v = r34Scores(rows, minPeers), c = h.calIdx.get(d) as number;
      pit += z.filter((x) => x.used !== null && x.used >= d).length;
      for (const x of z) { tot++; if (x.row.sec === null) noSec++; else if (!v.has(x.row.code)) noPeer++; if (x.row.ch === null) noOwn++; }
      per.push({ d, n: v.size, k: rows.length, dn: z.filter((x) => !alive(x.s) && v.has(x.row.code)).length, dk: z.filter((x) => !alive(x.s)).length, secs: new Set(rows.filter((r) => v.has(r.code)).map((r) => r.sec)).size });
      const y = yearN.get(d.slice(0, 4)) ?? [0, 0, 0, 0]; y[0] += v.size; y[1] += rows.length; y[2] += rows.filter((r) => r.ch !== null).length; y[3]++; yearN.set(d.slice(0, 4), y);
      const old: [string, (x: { s: S; row: R34Row }) => number | null][] = [
        ["OQM1", (x) => oqm1At(byCode.get(x.s.code) ?? [], d, 400)], ["DOI1", (x) => doi1At(byCode.get(x.s.code) ?? [], d, 400)], ["NIG1", (x) => nig1At(byCode.get(x.s.code) ?? [], d, 400)],
        ["IRM1", (x) => { const a = px(x.s, c - R12_IRM_SKIP), b = px(x.s, c - irm), q = x.row.sec ? r12IdxRet(R, x.row.sec, c - irm, c - R12_IRM_SKIP) : NaN; return a > 0 && b > 0 && Number.isFinite(q) ? a / b - 1 - q : null; }],
        ["업종 지수 12개월", (x) => { const q = x.row.sec ? r12IdxRet(R, x.row.sec, c - irm, c) : NaN; return Number.isFinite(q) ? q : null; }],
      ];
      for (const [id, f] of old) { const a: number[] = [], b: number[] = []; for (const x of z) { const p = v.get(x.row.code), q = p === undefined ? null : f(x); if (p !== undefined && q !== null) { a.push(p); b.push(q); } } if (a.length >= 30) corr[id].push(spear(a, b)); }
      orders.set(d, r34Order(rows, v, R34_P0.cap));
    }
    let s = per.length;
    while (s > 0 && per[s - 1].n / per[s - 1].k >= K.coverage) s--;
    const start = per[s]?.d ?? "없음", tail = per.slice(s), minN = Math.min(...tail.map((p) => p.n)), dN = tail.reduce((a, p) => a + p.dn, 0), dK = tail.reduce((a, p) => a + p.dk, 0);
    console.log(`점수가 있는 비율(연도별, 괄호 안은 자기 회사 이익 변화가 있는 비율): ${[...yearN].map(([y, [a, b, o]]) => `${y} ${((a / b) * 100).toFixed(1)}(${((o / b) * 100).toFixed(1)})`).join(" · ")}`);
    console.log(`월말별: ${per.map((p) => `${p.d.slice(0, 7)} ${p.n}/${p.k}`).join(" · ")}`);
    console.log(`점수가 없는 종목-월: 업종을 못 정함 ${noSec} · 동료 부족 ${noPeer} · (참고) 자기 회사 이익 변화 없음 ${noOwn} / 전체 ${tot}`);
    console.log(`점수가 있는 업종 수: 그 뒤 최소 ${Math.min(...tail.map((p) => p.secs))} · 평균 ${mean(tail.map((p) => p.secs)).toFixed(1)}`);
    console.log(`I1 신호일 이후 접수된 보고서 사용 ${pit}건 → ${pit === 0 ? "통과" : "미달"}`);
    const i2 = start !== "없음" && start <= K.startBy && minN >= K.minStocks, i3 = dN / dK >= K.goneCoverage;
    console.log(`I2 60% 이상이 이어지는 첫 월말 ${start}(기준 ${K.startBy} 이전), 그 뒤 최소 종목 수 ${minN}(기준 ${K.minStocks}) → ${i2 ? "통과" : "미달"}`);
    console.log(`I3 그 뒤 나중에 사라진 종목의 점수 있음 비율 ${dN}/${dK} = ${((dN / dK) * 100).toFixed(1)}%(기준 ${K.goneCoverage * 100}%) → ${i3 ? "통과" : "미달"}`);
    const m = Object.entries(corr).map(([id, a]) => ({ id, n: a.length, v: mean(a), mx: Math.max(...a) }));
    console.log(`I4 월말 순위상관 평균: ${m.map((x) => `${x.id} ${x.v.toFixed(3)}(최대 ${x.mx.toFixed(2)}, ${x.n}개월)`).join(" · ")} → ${m.every((x) => Math.abs(x.v) < K.maxCorr) ? "통과" : "미달"}`);
    // 진입 수 어림: 첫 월말부터 순위만으로 6종목을 고르고 유지 순위 밖으로 밀리면 바꾼다(매수 가능 조건은 빼고 센다)
    let held: string[] = [], entries = 0;
    const entryBy = new Map<string, number>();
    for (const d of days.filter((x) => x >= start)) {
      const order = orders.get(d) as string[], next = held.filter((x) => { const k = order.indexOf(x); return k >= 0 && k < R34_P0.keepRank; });
      for (const x of order) { if (next.length >= R34_P0.n) break; if (!next.includes(x)) { next.push(x); entries++; entryBy.set(d.slice(0, 4), (entryBy.get(d.slice(0, 4)) ?? 0) + 1); } }
      held = next;
    }
    console.log(`I5 위성 진입 어림(순위만) ${entries}건(기준 ${K.minEntries}) → ${entries >= K.minEntries ? "통과" : "미달"} | 연도별 ${[...entryBy].map(([y, n]) => `${y} ${n}`).join(" · ")}`);
    const z = (rowsOf.get(lastEnd) as { row: R34Row }[]).map((x) => x.row), v = r34Scores(z, minPeers), by = new Map<string, number[]>();
    for (const r of z) if (r.sec && v.has(r.code)) by.set(r.sec, [...(by.get(r.sec) ?? []), v.get(r.code) as number]);
    console.log(`읽는 법 확인용 예(마지막 월말 ${lastEnd}, 업종별 종목 수와 점수 가운데 값 %): ${[...by].map(([k, a]) => ({ k, n: a.length, m: [...a].sort((p, q) => p - q)[Math.floor(a.length / 2)] })).sort((p, q) => q.m - p.m).map((x) => `${x.k} ${x.n} ${(x.m * 100).toFixed(2)}`).join(" · ")} | 순위 1~8: ${(orders.get(lastEnd) as string[]).slice(0, 8).map((x) => nameOf.get(x) ?? x).join(", ")}`);
    return i2 && i3;
  };
  if (!evaluate("기본 규칙", R34_MIN_PEERS)) evaluate("대신 규칙(기본이 I2·I3에 못 미쳐 한 번만)", R34_MIN_PEERS_FALLBACK);
  console.log(`\n${storageLine()} | 외부 자료 호출 0 | 연구 DB 쓰기 0 | 저장 0`);
}
main().then(() => process.exit(0), (e) => { console.error((e as Error).message); process.exit(1); });
