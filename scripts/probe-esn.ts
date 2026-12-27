/**
 * [임시 연구 — 병합 금지] 시험 묶음 33(ESN1 이익의 계절성) 자료 점검. 기준: docs/research/esn-probe.md §3(실행 전 고정).
 * 이미 받아 둔 재무(연구 R fin.parquet + 2011~2015 백필)와 가격만 읽는다. 외부 자료 호출 0, 연구 DB 쓰기 0, 저장 0. 전략 수익률은 계산하지 않는다
 * (SEA1 점수만 과거 같은 달 수익률이라 가격을 쓴다 — 순위상관용이며 이후 수익은 보지 않는다).
 */
import { buildRp4, doi1At, nig1At, oqm1At } from "@/lib/autoRound4Fin";
import { r33MinQ, R33_CRIT as K, R33_FALLBACK_SHARE, R33_P0, R33_SIGNAL_FROM, R33_SIGNAL_TO } from "@/lib/autoRound33Config";
import { r33Score, r33Target } from "@/lib/autoRound33Sig";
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
  console.log(`ESN1 자료 점검 ${kstDate()} ${kstTime()} KST | 외부 자료 호출 0, DB 쓰기 0, 전략 수익률 계산 없음`);
  console.log(await verifySnapshotManifest());
  const h = await loadHarness(), { kAt, nameOf } = await loadK200P(h);
  const { byCode, nonDec } = buildRp4(await rowsAt("research/r_allcap/fin.parquet"), await rowsAt(VEQ_DATA_FILE), await rowsAt(VEQ_AR_DATA_FILE));
  const days = h.monthEnds.filter((d) => d >= R33_SIGNAL_FROM && d <= R33_SIGNAL_TO), lastEnd = days[days.length - 1];
  const meOf = new Map(h.monthEnds.map((d) => [d.slice(0, 7), d]));
  const priceAt = (s: S, d: string | undefined): number => { const i = d === undefined ? undefined : s.idx.get(d); return i === undefined ? NaN : s.close[i]; };
  const ym = (y: number, m: number): string => `${m < 1 ? y - 1 : y}-${String(m < 1 ? m + 12 : m).padStart(2, "0")}`;
  /** SEA1(359~360)과 같은 정의: 다음 달과 같은 달의 과거 5년 수익률 평균, 3년 이상. */
  const sea1 = (s: S, d: string): number | null => {
    const y0 = Number(d.slice(0, 4)), m0 = Number(d.slice(5, 7)), tM = m0 === 12 ? 1 : m0 + 1, tY = m0 === 12 ? y0 + 1 : y0, v: number[] = [];
    for (let j = 1; j <= 5; j++) { const a = priceAt(s, meOf.get(ym(tY - j, tM))), b = priceAt(s, meOf.get(ym(tY - j, tM - 1))); if (a > 0 && b > 0) v.push(a / b - 1); }
    return v.length >= 3 ? mean(v) : null;
  };
  const alive = (s: S): boolean => s.last >= lastEnd;
  /** 한 규칙으로 E1~E5를 모두 계산해 출력하고, E2·E3를 넘었는지 돌려준다. */
  const evaluate = (label: string, minShare: number): boolean => {
  const minQ = r33MinQ(R33_P0.look, minShare);
  console.log(`\n=== ${label}(창 ${R33_P0.look}개 분기 가운데 ${minQ}개 이상) ===`);
  const per: { d: string; n: number; k: number; dn: number; dk: number }[] = [], corr: Record<string, number[]> = { SEA1: [], OQM1: [], NIG1: [], DOI1: [] };
  const why = new Map<string, number>(), orders = new Map<string, string[]>(), yearN = new Map<string, [number, number]>();
  let pit = 0;
  for (const d of days) {
    const list = kAt(d), v = new Map<string, number>();
    let dn = 0, dk = 0;
    for (const s of list) {
      const gone = !alive(s); if (gone) dk++;
      const r = r33Score(byCode.get(s.code) ?? [], d, R33_P0.look, minQ, R33_P0.item);
      if (r) { v.set(s.code, r.x); if (gone) dn++; if (r.used >= d) pit++; }
      else if (d >= "2016-01-01") { const l = byCode.get(s.code) ?? [], y = nonDec.has(s.code) ? "12월 결산이 아님" : !l.length ? "재무 자료 없음" : Math.min(...l.map((x) => x.y)) > Number(d.slice(0, 4)) - 6 ? "자료가 6년보다 짧음(새로 상장·분할 등)" : "중간 분기 값이 빔"; why.set(y, (why.get(y) ?? 0) + 1); }
    }
    per.push({ d, n: v.size, k: list.length, dn, dk });
    const yr = yearN.get(d.slice(0, 4)) ?? [0, 0]; yr[0] += v.size; yr[1] += list.length; yearN.set(d.slice(0, 4), yr);
    const old: [string, (s: S) => number | null][] = [["SEA1", (s) => sea1(s, d)], ["OQM1", (s) => oqm1At(byCode.get(s.code) ?? [], d, 400)], ["NIG1", (s) => nig1At(byCode.get(s.code) ?? [], d, 400)], ["DOI1", (s) => doi1At(byCode.get(s.code) ?? [], d, 400)]];
    for (const [id, f] of old) { const a: number[] = [], b: number[] = []; for (const s of list) { const x = v.get(s.code), y = x === undefined ? null : f(s); if (x !== undefined && y !== null) { a.push(x); b.push(y); } } if (a.length >= 30) corr[id].push(spear(a, b)); }
    orders.set(d, list.map((s, i) => ({ c: s.code, x: v.get(s.code), i })).filter((z): z is { c: string; x: number; i: number } => z.x !== undefined).sort((a, b) => b.x - a.x || a.i - b.i).map((z) => z.c));
  }
  let s = per.length;
  while (s > 0 && per[s - 1].n / per[s - 1].k >= K.coverage) s--;
  const start = per[s]?.d ?? "없음", tail = per.slice(s), minN = Math.min(...tail.map((p) => p.n)), dN = tail.reduce((a, p) => a + p.dn, 0), dK = tail.reduce((a, p) => a + p.dk, 0);
  console.log(`계산 가능 비율(연도별): ${[...yearN].map(([y, [a, b]]) => `${y} ${((a / b) * 100).toFixed(1)}`).join(" · ")}`);
  console.log(`월말별: ${per.map((p) => `${p.d.slice(0, 7)} ${p.n}/${p.k}`).join(" · ")}`);
  console.log(`값이 없는 이유(2016년부터 종목-월): ${[...why].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(" · ")}`);
  console.log(`E1 신호일 이후 접수된 보고서 사용 ${pit}건 → ${pit === 0 ? "통과" : "미달"}`);
  const e2 = start !== "없음" && start <= K.startBy && minN >= K.minStocks, e3 = dN / dK >= K.goneCoverage;
  console.log(`E2 60% 이상이 이어지는 첫 월말 ${start}(기준 ${K.startBy} 이전), 그 뒤 최소 종목 수 ${minN}(기준 ${K.minStocks}) → ${e2 ? "통과" : "미달"}`);
  console.log(`E3 그 뒤 나중에 사라진 종목의 계산 가능 비율 ${dN}/${dK} = ${((dN / dK) * 100).toFixed(1)}%(기준 ${K.goneCoverage * 100}%) → ${e3 ? "통과" : "미달"}`);
  const m = Object.entries(corr).map(([id, a]) => ({ id, n: a.length, v: mean(a), mx: Math.max(...a) }));
  console.log(`E4 월말 순위상관 평균: ${m.map((x) => `${x.id} ${x.v.toFixed(3)}(최대 ${x.mx.toFixed(2)}, ${x.n}개월)`).join(" · ")} → ${m.every((x) => Math.abs(x.v) < K.maxCorr) ? "통과" : "미달"}`);
  // 진입 수 어림: 첫 월말부터 순위만으로 6종목을 고르고 유지 순위 밖으로 밀리면 바꾼다(매수 가능 조건은 빼고 센다)
  let held: string[] = [], entries = 0;
  const entryBy = new Map<string, number>();
  for (const d of days.filter((x) => x >= start)) {
    const order = orders.get(d) as string[], next = held.filter((c) => { const k = order.indexOf(c); return k >= 0 && k < R33_P0.keepRank; });
    for (const c of order) { if (next.length >= R33_P0.n) break; if (!next.includes(c)) { next.push(c); entries++; entryBy.set(d.slice(0, 4), (entryBy.get(d.slice(0, 4)) ?? 0) + 1); } }
    held = next;
  }
  console.log(`E5 위성 진입 어림(순위만) ${entries}건(기준 ${K.minEntries}) → ${entries >= K.minEntries ? "통과" : "미달"} | 연도별 ${[...entryBy].map(([y, n]) => `${y} ${n}`).join(" · ")}`);
  const ex = (kAt(lastEnd)).map((z) => ({ n: nameOf.get(z.code) ?? z.code, r: r33Score(byCode.get(z.code) ?? [], lastEnd, R33_P0.look, minQ, R33_P0.item) })).filter((z) => z.r).sort((a, b) => (b.r as { x: number }).x - (a.r as { x: number }).x);
  console.log(`읽는 법 확인용 예(마지막 월말 ${lastEnd}, ${r33Target(lastEnd).q}분기 기준 점수 상위 6 / 하위 6): ${ex.slice(0, 6).map((z) => `${z.n} ${(z.r as { x: number }).x.toFixed(2)}`).join(", ")} / ${ex.slice(-6).map((z) => `${z.n} ${(z.r as { x: number }).x.toFixed(2)}`).join(", ")}`);
  return e2 && e3;
  };
  if (!evaluate("기본 규칙", R33_P0.minShare)) evaluate("대신 규칙(기본이 E2·E3에 못 미쳐 한 번만)", R33_FALLBACK_SHARE);
  console.log(`\n${storageLine()} | 외부 자료 호출 0 | 연구 DB 쓰기 0 | 저장 0`);
}
main().then(() => process.exit(0), (e) => { console.error((e as Error).message); process.exit(1); });
