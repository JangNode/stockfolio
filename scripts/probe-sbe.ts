/**
 * [임시 연구 — 병합 금지] 시험 묶음 35(SBE1 자회사 이익의 변화) 자료 점검. 기준: docs/research/sbe-probe.md §3(실행 전 고정).
 * 이미 받아 둔 재무(연구 R fin.parquet + 2011~2015 백필)와 시가총액만 읽는다. 외부 자료 호출 0, 연구 DB 쓰기 0, 저장 0. 수익률은 계산하지 않는다.
 */
import { buildRp4, doi1At, nig1At, oqm1At } from "@/lib/autoRound4Fin";
import { R35_CRIT as K, R35_EOK, R35_P0, R35_SIGNAL_FROM, R35_SIGNAL_TO, type R35Span } from "@/lib/autoRound35Config";
import { r35Change, r35Order, r35Score, type R35Row } from "@/lib/autoRound35Sig";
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
  console.log(`SBE1 자료 점검 ${kstDate()} ${kstTime()} KST | 외부 자료 호출 0, DB 쓰기 0, 수익률 계산 없음`);
  console.log(await verifySnapshotManifest());
  const h = await loadHarness(), { kAt, nameOf } = await loadK200P(h);
  const { byCode } = buildRp4(await rowsAt("research/r_allcap/fin.parquet"), await rowsAt(VEQ_DATA_FILE), await rowsAt(VEQ_AR_DATA_FILE));
  const days = h.monthEnds.filter((d) => d >= R35_SIGNAL_FROM && d <= R35_SIGNAL_TO), lastEnd = days[days.length - 1];
  const alive = (s: S): boolean => s.last >= lastEnd;
  const evaluate = (label: string, span: R35Span): boolean => {
    console.log(`\n=== ${label} ===`);
    const per: { d: string; n: number; k: number; dn: number; dk: number }[] = [], corr: Record<string, number[]> = { NIG1: [], DOI1: [], OQM1: [], "연결 이익 전체 변화": [] };
    const orders = new Map<string, string[]>(), yearN = new Map<string, [number, number]>(), rowsBy = new Map<string, R35Row[]>();
    let pit = 0;
    const same: { d: string; n: number }[] = [];
    for (const d of days) {
      const z = kAt(d).map((s, i) => ({ s, row: { code: s.code, mcap: s.mcapRow[s.idx.get(d) as number], rank: i + 1, ch: r35Change(byCode.get(s.code) ?? [], d, R35_P0.item, span) } as R35Row }));
      const got = z.filter((x) => r35Score(x.row, R35_P0.den) !== null);
      pit += got.filter((x) => (x.row.ch?.used ?? "") >= d).length;
      same.push({ d, n: got.filter((x) => x.row.ch?.same).length });
      per.push({ d, n: got.length, k: z.length, dn: got.filter((x) => !alive(x.s)).length, dk: z.filter((x) => !alive(x.s)).length });
      const y = yearN.get(d.slice(0, 4)) ?? [0, 0]; y[0] += got.length; y[1] += z.length; yearN.set(d.slice(0, 4), y);
      const old: [string, (x: { s: S; row: R35Row }) => number | null][] = [
        ["NIG1", (x) => nig1At(byCode.get(x.s.code) ?? [], d, 400)], ["DOI1", (x) => doi1At(byCode.get(x.s.code) ?? [], d, 400)], ["OQM1", (x) => oqm1At(byCode.get(x.s.code) ?? [], d, 400)],
        ["연결 이익 전체 변화", (x) => (x.row.ch ? x.row.ch.con / (x.row.mcap * R35_EOK) : null)],
      ];
      for (const [id, f] of old) { const a: number[] = [], b: number[] = []; for (const x of got) { const q = f(x); if (q !== null) { a.push(r35Score(x.row, R35_P0.den) as number); b.push(q); } } if (a.length >= 30) corr[id].push(spear(a, b)); }
      rowsBy.set(d, z.map((x) => x.row));
      orders.set(d, r35Order(z.map((x) => x.row), R35_P0.den));
    }
    let s = per.length;
    while (s > 0 && per[s - 1].n / per[s - 1].k >= K.coverage) s--;
    const start = per[s]?.d ?? "없음", tail = per.slice(s), minN = Math.min(...tail.map((p) => p.n)), dN = tail.reduce((a, p) => a + p.dn, 0), dK = tail.reduce((a, p) => a + p.dk, 0);
    console.log(`점수가 있는 비율(연도별): ${[...yearN].map(([y, [a, b]]) => `${y} ${((a / b) * 100).toFixed(1)}`).join(" · ")}`);
    console.log(`월말별: ${per.map((p) => `${p.d.slice(0, 7)} ${p.n}/${p.k}`).join(" · ")}`);
    console.log(`B1 신호일 이후 접수된 보고서 사용 ${pit}건 → ${pit === 0 ? "통과" : "미달"}`);
    const b2 = start !== "없음" && start <= K.startBy && minN >= K.minStocks, b3 = dN / dK >= K.goneCoverage;
    console.log(`B2 60% 이상이 이어지는 첫 월말 ${start}(기준 ${K.startBy} 이전), 그 뒤 최소 종목 수 ${minN}(기준 ${K.minStocks}) → ${b2 ? "통과" : "미달"}`);
    console.log(`B3 그 뒤 나중에 사라진 종목의 점수 있음 비율 ${dN}/${dK} = ${((dN / dK) * 100).toFixed(1)}%(기준 ${K.goneCoverage * 100}%) → ${b3 ? "통과" : "미달"}`);
    const m = Object.entries(corr).map(([id, a]) => ({ id, n: a.length, v: mean(a), mx: Math.max(...a) }));
    console.log(`B4 월말 순위상관 평균: ${m.map((x) => `${x.id} ${x.v.toFixed(3)}(최대 ${x.mx.toFixed(2)}, ${x.n}개월)`).join(" · ")} → ${m.every((x) => Math.abs(x.v) < K.maxCorr) ? "통과" : "미달"}`);
    let held: string[] = [], entries = 0;
    for (const d of days.filter((x) => x >= start)) {
      const order = orders.get(d) as string[], next = held.filter((x) => { const k = order.indexOf(x); return k >= 0 && k < R35_P0.keepRank; });
      for (const x of order) { if (next.length >= R35_P0.n) break; if (!next.includes(x)) { next.push(x); entries++; } }
      held = next;
    }
    console.log(`B5 위성 진입 어림(순위만) ${entries}건(기준 ${K.minEntries}) → ${entries >= K.minEntries ? "통과" : "미달"}`);
    const sameN = same.filter((x) => x.d >= start).reduce((a, x) => a + x.n, 0), gotN = tail.reduce((a, p) => a + p.n, 0);
    console.log(`B6 연결과 별도 순이익이 완전히 같은 종목-월 ${sameN}/${gotN} = ${((sameN / gotN) * 100).toFixed(2)}%(기준 ${K.maxSame * 100}% 이하) → ${sameN / gotN <= K.maxSame ? "통과" : "미달"}`);
    const last = rowsBy.get(lastEnd) as R35Row[], by = new Map(last.map((r) => [r.code, r]));
    console.log(`읽는 법 확인용 예(마지막 월말 ${lastEnd}) 순위 1~8: ${(orders.get(lastEnd) as string[]).slice(0, 8).map((x) => `${nameOf.get(x) ?? x} ${((r35Score(by.get(x) as R35Row, R35_P0.den) as number) * 100).toFixed(1)}%`).join(", ")}`);
    return b2 && b3;
  };
  if (!evaluate("기본 규칙(최근 4개 분기 합계의 1년 변화)", "ttm")) evaluate("대신 규칙(이번 누적 − 지난해 같은 기간, 기본이 B2·B3에 못 미쳐 한 번만)", "ytd");
  console.log(`\n${storageLine()} | 외부 자료 호출 0 | 연구 DB 쓰기 0 | 저장 0`);
}
main().then(() => process.exit(0), (e) => { console.error((e as Error).message); process.exit(1); });
