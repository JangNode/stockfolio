/**
 * [임시 연구 — 병합 금지] 다중 검정 보정 연구(정보용, 2026-12-14 사용자 지시). 시험 번호 없음, 판정·포워드 변경 없음, 외부 API 호출 0, 연구 DB 쓰기 0.
 * 입력: 계열 저장 모드(pilot=mt)로 다시 만든 시험별 일간 수익 계열(Storage research/mt/v1/*.jsonl.gz, 읽기만).
 * 출력(로그): [MT-1] 자료 점검·재현 대조, [MT-2] 시험별 샤프, [MT-3] 군집(독립 시험 수), [MT-4] DSR, [MT-5] PBO(CSCV).
 */
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { nBucket, downloadBuf, MiB } from "@/lib/nBookStore";
import { srStat, psr, expectedMaxSr, variance, oncClusters, hierClusters, cscvPbo, type SrStat } from "@/lib/multipleTesting";
import { MT_STORE_PREFIX, MT_TOTAL_TRIALS, MT_CANDIDATES, MT_DSR_SIGNIFICANT, MT_EULER_GAMMA, MT_DAYS_PER_YEAR, MT_ONC_MAX_K, MT_ONC_INITS, MT_ONC_MAX_ITER, MT_ONC_SEED, MT_HIER_RHO, MT_CSCV_S, MT_CSCV_STD_FROM } from "@/lib/multipleTestingConfig";

interface Line { id: string; trial: number; from: string; cagr?: number; mdd?: number; sharpe?: number; dates: string[]; ret: number[] }
/** 코어(DS6 코어 40% + 위성) 구조 시험: ID 끝이 C인 것 + 이름 규칙 밖의 코어 구조 시험(PROTOCOL §7). */
const CORE_EXTRA = new Set(["DS13L", "DS13M", "DS14", "DS15L", "DS15M", "CF1", "CF2", "CW1", "CW2", "CRP1", "WKS1", "SDL1", "RBB1", "STG1", "OVX1", "SLM1", "OPN1", "FIP1M", "SRT1M", "CGO1M", "RWM1M", "TLN1M", "IRM1M"]);
const isCore = (id: string): boolean => id.endsWith("C") || CORE_EXTRA.has(id);
const f2 = (x: number): string => (Number.isFinite(x) ? x.toFixed(2) : "-");
const f3 = (x: number): string => (Number.isFinite(x) ? x.toFixed(3) : "-");
const pc = (x: number): string => (Number.isFinite(x) ? `${(x * 100).toFixed(1)}%` : "-");
const ann = (s: SrStat): number => s.sr * Math.sqrt(MT_DAYS_PER_YEAR);

async function main(): Promise<void> {
  const T0 = Date.now();
  // ---- 계열 읽기 ----
  const { data: files, error } = await nBucket().list(MT_STORE_PREFIX, { limit: 1000, sortBy: { column: "name", order: "asc" } });
  if (error) throw new Error(`목록 실패: ${error.message}`);
  const names = (files ?? []).map((f) => f.name).filter((n) => n.endsWith(".jsonl.gz")).sort();
  let bytes = 0;
  const ser = new Map<string, Line & { file: string }>(), dup: string[] = [];
  for (const nm of names) {
    const b = await downloadBuf(`${MT_STORE_PREFIX}/${nm}`);
    if (!b) continue;
    bytes += b.byteLength;
    for (const l of gunzipSync(Buffer.from(b)).toString("utf8").split("\n").filter(Boolean)) {
      const o = JSON.parse(l) as Line, key = `${o.trial}|${o.id}`, prev = ser.get(key);
      if (prev && o.id !== "069500") {
        const same = prev.dates.length === o.dates.length && prev.ret.every((v, i) => Math.abs(v - o.ret[i]) < 1e-9);
        dup.push(`${o.id}(${prev.file.slice(0, 11)}·${nm.slice(0, 11)} ${same ? "같음" : "다름!"})`);
        if (!same) throw new Error(`${o.id} 계열이 실행마다 다르다 — 중단`);
      }
      ser.set(key, { ...o, file: nm });
    }
  }
  const bh = ser.get("0|069500");
  if (!bh) throw new Error("069500 계열 없음");
  ser.delete("0|069500");
  const all = [...ser.values()].sort((a, b) => a.trial - b.trial || a.id.localeCompare(b.id));
  console.log(`=== [MT-1] 자료 점검 ===\n파일 ${names.length}개(${(bytes / MiB).toFixed(2)} MiB 내려받음), 계열 ${all.length}개 + 069500, 중복 ${dup.length}건(모두 같은 값): ${dup.slice(0, 12).join(", ")}${dup.length > 12 ? " …" : ""}`);
  const trials = new Set(all.map((s) => s.trial));
  const ranges: [string, number, number][] = [["1~141 임시 연구(번호 체계 문서마다 다름)", 1, 141], ["142~293 개별 연구 스크립트", 142, 293], ["294~354 묶음 5 개별 블록", 294, 354], ["355~512 자동 회차 1~13", 355, 512], ["513~536 자동 회차 15~19", 513, 536]];
  console.log("| 구간 | 시험 수 | 계열 재생성 | 비율 |\n|---|---|---|---|");
  for (const [nm, a, b] of ranges) { const n = b - a + 1, k = [...trials].filter((t) => t >= a && t <= b).length; console.log(`| ${nm} | ${n} | ${k} | ${pc(k / n)} |`); }
  console.log(`| 합계 | ${MT_TOTAL_TRIALS} | ${trials.size} | ${pc(trials.size / MT_TOTAL_TRIALS)} |`);
  const miss = []; for (let t = 294; t <= 536; t++) if (!trials.has(t)) miss.push(t);
  console.log(`294~536 중 빠진 번호: ${miss.length ? miss.join(", ") : "없음"}`);
  // 재현 대조: autolog.md(355~536)의 연속 CAGR/MDD
  const logRows = new Map<number, [number, number]>();
  for (const l of readFileSync("docs/research/autolog.md", "utf8").split("\n")) { const m = /^\| (\d{3}) \|[^|]*\| (-?[\d.]+)\/([\d.]+) \|/.exec(l); if (m) logRows.set(Number(m[1]), [Number(m[2]), Number(m[3])]); }
  let ok = 0;
  const bad: string[] = [];
  for (const s of all) { const r = logRows.get(s.trial); if (!r) continue; if (Math.abs((s.cagr as number) - r[0]) <= 0.011 && Math.abs((s.mdd as number) - r[1]) <= 0.011) ok++; else bad.push(`${s.id}(${s.trial}) 기록 ${r[0]}/${r[1]} vs 재생성 ${f2(s.cagr as number)}/${f2(s.mdd as number)}`); }
  console.log(`재현 대조(autolog.md 355~536 연속 CAGR/MDD, 허용 ±0.01): 일치 ${ok} · 불일치 ${bad.length}${bad.length ? `: ${bad.join(" | ")}` : ""}`);
  console.log(`294~354 재생성 값(기록 대조는 각 요약 문서): ${all.filter((s) => s.trial < 355).map((s) => `${s.id}(${s.trial}) ${f2(s.cagr as number)}/${f2(s.mdd as number)}`).join(" · ")}`);

  // ---- 시험별 샤프(원수익·069500 초과) ----
  const bm = new Map<string, number>(); bh.dates.forEach((d, i) => bm.set(d, bh.ret[i]));
  const exOf = (s: Line): number[] => s.dates.map((d, i) => s.ret[i] - (bm.get(d) ?? Number.NaN)).filter((v) => Number.isFinite(v));
  const kOf = (s: Line): string => `${s.trial}|${s.id}`;
  const st = new Map<string, { raw: SrStat; ex: SrStat }>();
  for (const s of all) st.set(kOf(s), { raw: srStat(s.ret), ex: srStat(exOf(s)) });
  console.log(`\n=== [MT-2] 시험별 일간 샤프(연환산 = 일간 × √${MT_DAYS_PER_YEAR}; 초과 = 일간 수익 − 069500 원주가 일간 수익) ===\n| 시험 | ID | 코어 | 시작 | 일수 | 연 샤프 | 왜도 | 첨도 | 초과 연 샤프 |\n|---|---|---|---|---|---|---|---|---|`);
  for (const s of all) { const x = st.get(kOf(s)) as { raw: SrStat; ex: SrStat }; console.log(`| ${s.trial} | ${s.id} | ${isCore(s.id) ? "O" : ""} | ${s.from} | ${x.raw.T} | ${f2(ann(x.raw))} | ${f2(x.raw.skew)} | ${f2(x.raw.kurt)} | ${f2(ann(x.ex))} |`); }
  const srs = all.map((s) => (st.get(kOf(s)) as { raw: SrStat }).raw.sr), exs = all.map((s) => (st.get(kOf(s)) as { ex: SrStat }).ex.sr);
  const Vall = variance(srs), VallEx = variance(exs);
  console.log(`시험 간 일간 샤프 분산 V: 원수익 ${Vall.toExponential(3)}(표준편차 연 ${f2(Math.sqrt(Vall * MT_DAYS_PER_YEAR))}) · 초과 ${VallEx.toExponential(3)}(연 ${f2(Math.sqrt(VallEx * MT_DAYS_PER_YEAR))}) | 연 샤프 평균 ${f2((srs.reduce((a, b) => a + b, 0) / srs.length) * Math.sqrt(MT_DAYS_PER_YEAR))}, 069500 ${f2(ann(srStat(bh.ret.filter((_, i) => bh.dates[i] >= MT_CSCV_STD_FROM))))}`);

  // ---- 상관·군집 ----
  const D = [...new Set(all.flatMap((s) => s.dates))].sort(), di = new Map(D.map((d, i) => [d, i]));
  const A = all.map((s) => { const a = new Float64Array(D.length).fill(Number.NaN); s.dates.forEach((d, i) => { a[di.get(d) as number] = s.ret[i]; }); return a; });
  const AX = A.map((a) => Float64Array.from(a, (v, t) => v - (bm.get(D[t]) ?? Number.NaN)));
  const n = all.length;
  const corrOf = (M: Float64Array[]): number[][] => {
    const c2: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(1));
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const x = M[i], y = M[j]; let c = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
      for (let t = 0; t < D.length; t++) { const u = x[t], v = y[t]; if (u === u && v === v) { c++; sx += u; sy += v; sxx += u * u; syy += v * v; sxy += u * v; } }
      const vx = c * sxx - sx * sx, vy = c * syy - sy * sy, r = c >= 120 && vx > 0 && vy > 0 ? (c * sxy - sx * sy) / Math.sqrt(vx * vy) : Number.NaN;
      c2[i][j] = r; c2[j][i] = r;
    }
    return c2;
  };
  const quant = (c2: number[][]): string => {
    const flat: number[] = []; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (Number.isFinite(c2[i][j])) flat.push(c2[i][j]);
    flat.sort((a, b) => a - b); const q = (p: number): number => flat[Math.min(flat.length - 1, Math.floor(p * flat.length))];
    return `쌍 ${flat.length}개: 최소 ${f2(flat[0])} · 10% ${f2(q(0.1))} · 중앙값 ${f2(q(0.5))} · 90% ${f2(q(0.9))} · 최대 ${f2(flat[flat.length - 1])}`;
  };
  const corr = corrOf(A), corrX = corrOf(AX);
  const groupsOf = (labels: number[]): number[][] => { const g = new Map<number, number[]>(); labels.forEach((l, i) => (g.get(l) ?? g.set(l, []).get(l) as number[]).push(i)); return [...g.values()].sort((a, b) => b.length - a.length); };
  /** 군집 대표 계열: 날짜마다 있는 구성원의 동일 비중 평균(초과는 그 평균 − 069500) → 군집 샤프들의 분산. */
  const clusterV = (gl: number[][], exc: boolean): number => (gl.length < 2 ? 0 : variance(gl.map((g) => {
    const out: number[] = [];
    for (let t = 0; t < D.length; t++) { let s = 0, c = 0; for (const i of g) { const v = A[i][t]; if (v === v) { s += v; c++; } } if (c > 0) { const b = bm.get(D[t]); if (!exc) out.push(s / c); else if (b !== undefined) out.push(s / c - b); } }
    return srStat(out).sr;
  })));
  interface Clu { nm: string; k: number; kExt: number; gl: number[][]; V: number; Vx: number }
  const mkClu = (nm: string, labels: number[]): Clu => { const gl = groupsOf(labels); return { nm, k: gl.length, kExt: Math.max(2, Math.round((gl.length * MT_TOTAL_TRIALS) / n)), gl, V: clusterV(gl, false), Vx: clusterV(gl, true) }; };
  const opt = { maxK: MT_ONC_MAX_K, inits: MT_ONC_INITS, maxIter: MT_ONC_MAX_ITER, seed: MT_ONC_SEED };
  const oncR = oncClusters(corr, opt), oncX = oncClusters(corrX, opt);
  const hierR = MT_HIER_RHO.map((r) => ({ r, ...hierClusters(corr, r) })), hierX = MT_HIER_RHO.map((r) => ({ r, ...hierClusters(corrX, r) }));
  const cR = mkClu("ONC 원수익 상관", oncR.labels), cX = mkClu("ONC 초과수익 상관", oncX.labels), cH = mkClu(`계층 ρ ${MT_HIER_RHO[0]} 원수익 상관`, hierR[0].labels);
  console.log(`\n=== [MT-3] 일간 상관 군집(독립 시험 수 추정; 재생성 ${n}개, 536 환산 = k × 536 ÷ ${n}) ===`);
  console.log(`원수익 일간 상관 ${quant(corr)}\n069500 초과수익 일간 상관 ${quant(corrX)}`);
  for (const [nm, o, c] of [["원수익", oncR, cR], ["초과수익", oncX, cX]] as const) console.log(`ONC(${nm} 상관, k = 2~${Math.min(MT_ONC_MAX_K, n - 1)}, 초기값 ${MT_ONC_INITS}회, 시드 ${MT_ONC_SEED}): 기본 단계 ${o.baseK}개 → 재귀 재군집 뒤 **${o.k}개**(실루엣 품질 ${f2(o.quality)}) → 536 환산 ${c.kExt} | 기본 단계 k별 최고 품질 상위 5: ${[...o.byK].sort((a, b) => b.q - a.q).slice(0, 5).map((x) => `k=${x.k} ${f2(x.q)}`).join(", ")}`);
  console.log(`평균 연결 계층 군집(군집 사이 평균 상관이 ρ 미만이 될 때까지 합침): 원수익 ${hierR.map((x) => `ρ ${x.r} → ${x.k}개`).join(" · ")} | 초과수익 ${hierX.map((x) => `ρ ${x.r} → ${x.k}개`).join(" · ")}`);
  for (const c of [cR, cX, cH]) console.log(`[${c.nm}] 군집 ${c.k}개(536 환산 ${c.kExt}) · 군집 대표 계열 일간 샤프 분산: 원수익 ${c.V.toExponential(3)}(연 표준편차 ${f2(Math.sqrt(c.V * MT_DAYS_PER_YEAR))}) · 초과 ${c.Vx.toExponential(3)}(연 ${f2(Math.sqrt(c.Vx * MT_DAYS_PER_YEAR))})`);
  for (const c of [cR, cX]) {
    console.log(`\n[${c.nm}] 군집 구성\n| 군집 | 크기 | 코어 비율 | 구성(시험 번호·ID) |\n|---|---|---|---|`);
    c.gl.forEach((g, k) => console.log(`| ${k + 1} | ${g.length} | ${pc(g.filter((i) => isCore(all[i].id)).length / g.length)} | ${g.map((i) => `${all[i].trial} ${all[i].id}`).join(", ")} |`));
  }

  // ---- DSR ----
  const sr0 = (N: number, V: number): number => expectedMaxSr(N, V, MT_EULER_GAMMA);
  const cfg: { nm: string; N: number; V: number; Vx: number }[] = [
    { nm: `N=${MT_TOTAL_TRIALS} 전체·V 전 시험`, N: MT_TOTAL_TRIALS, V: Vall, Vx: VallEx },
    ...[cR, cX, cH].map((c) => ({ nm: `N=${c.kExt} ${c.nm}`, N: c.kExt, V: c.V, Vx: c.Vx })),
  ];
  console.log(`\n=== [MT-4] 디플레이티드 샤프 비율(DSR, Bailey·López de Prado 2014; 유의 기준 ≥ ${MT_DSR_SIGNIFICANT}; 군집 N은 그 군집 대표 계열의 샤프 분산 V를 함께 씀) ===`);
  for (const c of cfg) console.log(`기대 최대 샤프 SR0 [${c.nm}]: 원수익 연 ${f2(sr0(c.N, c.V) * Math.sqrt(MT_DAYS_PER_YEAR))} · 초과 연 ${f2(sr0(c.N, c.Vx) * Math.sqrt(MT_DAYS_PER_YEAR))}`);
  const xOf = (s: Line, exc: boolean): SrStat => (st.get(kOf(s)) as { raw: SrStat; ex: SrStat })[exc ? "ex" : "raw"];
  const dsrRow = (s: Line, exc: boolean): string => {
    const x = xOf(s, exc), v = cfg.map((c) => psr(x, sr0(c.N, exc ? c.Vx : c.V)));
    return `| ${s.id}(${s.trial}) | ${s.from} | ${x.T} | ${f2(ann(x))} | ${f2(x.skew)} | ${f2(x.kurt)} | ${f3(psr(x, 0))} | ${v.map((d) => `${f3(d)}${d >= MT_DSR_SIGNIFICANT ? " ✓" : ""}`).join(" | ")} |`;
  };
  for (const exc of [false, true]) {
    console.log(`\n${exc ? "069500 초과수익 기준" : "원수익 기준"}\n| 후보(시험) | 시작 | 일수 | 연 샤프 | 왜도 | 첨도 | PSR(0) | ${cfg.map((c) => `DSR ${c.nm}`).join(" | ")} |\n|---|---|---|---|---|---|---|${cfg.map(() => "---").join("|")}|`);
    for (const id of MT_CANDIDATES) { const s = [...all].reverse().find((x) => x.id === id); console.log(s ? dsrRow(s, exc) : `| ${id} | (계열 없음) |`); }
  }
  for (const exc of [false, true]) for (const c of cfg) {
    const sig = all.filter((s) => psr(xOf(s, exc), sr0(c.N, exc ? c.Vx : c.V)) >= MT_DSR_SIGNIFICANT);
    console.log(`전체 ${n}개 중 DSR[${c.nm}] ≥ ${MT_DSR_SIGNIFICANT}(${exc ? "초과" : "원수익"}): ${sig.length}개${sig.length ? ` — ${sig.map((s) => `${s.id}(${s.trial})`).join(", ")}` : ""}`);
  }
  // 상위 초과 샤프 15개(후보 여부와 관계없이)
  console.log(`\n초과 연 샤프 상위 15(전 시험): ${[...all].sort((a, b) => xOf(b, true).sr - xOf(a, true).sr).slice(0, 15).map((s) => `${s.id}(${s.trial}) ${f2(ann(xOf(s, true)))}`).join(", ")}`);

  // ---- PBO(CSCV) ----
  console.log(`\n=== [MT-5] 과적합 확률 PBO(CSCV, 기간 ${MT_CSCV_S}등분 연속 덩어리, IS = ${MT_CSCV_S / 2}개 조합, 성과 = 일간 샤프; PBO = IS 1등의 OOS 순위가 중앙값 아래인 비율) ===`);
  const lastAll = D[D.length - 1];
  const sets: { nm: string; pick: Line[] }[] = [];
  const toEnd = all.filter((s) => s.dates[s.dates.length - 1] === lastAll);
  const std = toEnd.filter((s) => s.dates[0] <= MT_CSCV_STD_FROM);
  sets.push({ nm: `A 표준 틀(${MT_CSCV_STD_FROM} 이전부터 계산된 시험, 공통 ${MT_CSCV_STD_FROM}~)`, pick: std }, { nm: "A-코어(같은 기간, 코어 구조만)", pick: std.filter((s) => isCore(s.id)) });
  const latest = toEnd.reduce((m, s) => (s.dates[0] > m ? s.dates[0] : m), "");
  sets.push({ nm: `B 끝까지 계산된 모든 재생성 시험(공통 ${latest}~)`, pick: toEnd }, { nm: "B-코어(공통 기간, 코어 구조만)", pick: toEnd.filter((s) => isCore(s.id)) });
  console.log(`(끝 날짜 ${lastAll}까지 계산되지 않은 계열 ${all.length - toEnd.length}개는 PBO에서 뺌: ${all.filter((s) => !toEnd.includes(s)).map((s) => `${s.id}(${s.trial}) ~${s.dates[s.dates.length - 1]}`).join(", ") || "없음"})`);
  console.log("| 묶음 | 기준 | 전략 수 | 일수(덩어리 약) | PBO | 중앙값 동률 | IS 1등의 OOS 평균 백분위 | OOS 샤프 < 0 | IS 1등 연 샤프 평균 → OOS | 기울기(OOS~IS) | IS 1등 상위(비율) |\n|---|---|---|---|---|---|---|---|---|---|---|");
  for (const S of sets) {
    const from = S.pick.reduce((m, s) => (s.dates[0] > m ? s.dates[0] : m), MT_CSCV_STD_FROM), days = D.filter((d) => d >= from && d <= lastAll);
    const cols = S.pick.map((s) => all.findIndex((x) => kOf(x) === kOf(s)));
    for (const exc of [false, true]) {
      const M = days.map((d) => { const t = di.get(d) as number, b = bm.get(d) ?? Number.NaN; return Float64Array.from(cols.map((c) => A[c][t] - (exc ? b : 0))); }).filter((r) => r.every((v) => Number.isFinite(v)));
      const o = cscvPbo(M, MT_CSCV_S);
      console.log(`| ${S.nm} | ${exc ? "초과" : "원수익"} | ${o.N} | ${o.T}(${Math.round(o.T / MT_CSCV_S)}) | **${pc(o.pbo)}** | ${pc(o.tieShare)} | ${pc(o.meanOosPct)} | ${pc(o.probLoss)} | ${f2(o.meanIsSr * Math.sqrt(MT_DAYS_PER_YEAR))} → ${f2(o.meanOosSr * Math.sqrt(MT_DAYS_PER_YEAR))} | ${f2(o.slope)} | ${o.bestFreq.slice(0, 4).map((x) => `${S.pick[x.col].id} ${pc(x.n / o.combos)}`).join(", ")} |`);
    }
  }
  console.log(`\nStorage 읽기 ${(bytes / MiB).toFixed(2)} MiB | 쓰기 0 | 외부 요청 0 | 연구 DB 쓰기 0 | 소요 ${((Date.now() - T0) / 60000).toFixed(1)}분`);
}

main().catch((e) => { console.error(e instanceof Error ? e.stack : e); process.exit(1); });
