/**
 * FIP1C(코어 40% + FIP1 60%) 전략 후보 월간 신호 배치 — 스크리닝 화면 "FIP1C 전략 후보" 카드가 읽는 fip1c_signals를 채운다.
 * 정의: 연구 docs/research/fip1c-forward-freeze.md §1(동결 24b8947). 계산: lib/fip1cEngine.ts(연구 포워드 도구와 같은 코드·같은 데이터 표준).
 * 검증 중인 후보(포워드 관찰 중)이며 매매 권유가 아니다.
 *
 * 실행 시점: 매월 첫 거래일 오전(pg_cron 'trigger-fip1c-signal', 평일 11:10 KST, SQL이 첫 거래일 아닌 날은 거름).
 * 신호일 = 직전 거래일(전월 마지막 거래일) 종가, 체결 = 그 다음 거래일(= 실행일) 종가 — 연구 규칙(월말 신호 → 다음 거래일 종가) 그대로다.
 * 마지막 거래일 저녁이 아니라 다음 날 오전에 도는 이유: 신호일 종가·시총은 KRX Open API 일별매매정보에서 받는데(연구와 같은 출처),
 * 그 자료가 다음 영업일 오전에야 나오고, 연도별 Parquet는 시장 국면 배치(평일 10:00 KST)가 그때 갱신한다.
 *
 * 모드:
 *  - 기본: 오늘(KST)이 그 달 첫 거래일이면 직전 거래일을 신호일로 계산해 저장(같은 신호일 행이 있으면 건드리지 않음). 아니면 바로 끝.
 *  - FIP1C_SIGNAL_DATE=YYYY-MM-DD: 그 신호일(월 마지막 거래일)을 계산해 저장(수동 복구). 이미 있으면 건드리지 않음.
 *  - FIP1C_VERIFY_DATES=a,b,…: 저장 없이(DB·Storage 쓰기 0) 각 신호일의 목표와 체결일 코어 보유를 연구 포워드 기록과 같은 형식으로 출력(대조용).
 * 외부 호출: KRX Open API stk_bydd_trd(월말 KOSPI 목록이 없을 때 그 월말마다 1회). KIS 호출 없음.
 *
 *   tsx --conditions=react-server scripts/fip1c-signal.ts
 * 필요 환경변수: KRX_API_KEY, NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY. 권장: PARQUET_CACHE_DIR, NODE_OPTIONS=--max-old-space-size=12288
 */
import { computeFip1cSignal, coreHoldingsAt, prepareFip1c, signalCloseField, type Fip1cData, type Fip1cSignal } from "@/lib/fip1cEngine";
import {
  assertDbGuard,
  fetchKrxKospiCodes,
  getDbBytes,
  getFip1cSignal,
  getNextOpenDay,
  getNextSignalDate,
  getPrevOpenDay,
  insertFip1cSignal,
  insertKospiMonthEnds,
  isOpenDay,
  listKospiMonthEnds,
  loadFip1cData,
  readKospiSnapshotFile,
  recordFip1cAttempt,
  type Fip1cSignalRow,
  type Fip1cTargetRow,
  type KospiMonthEnd,
} from "@/lib/fip1cStorage";
import { FIP1C_CANDIDATE_DEPTH, FIP1C_CORE_WEIGHT, FIP1C_FIP1_N } from "@/lib/fip1cConfig";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const todayKst = (): string => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Seoul" });

function toRow(sig: Fip1cSignal, nameOf: (code: string) => string, closeOf: (code: string) => { close: number; date: string } | null, execDate: string | null, nextSignalDate: string | null, dataEnd: string): Fip1cSignalRow {
  const prevFip1 = new Set(sig.prev?.targets ?? []), prevCore = new Set((sig.prev?.coreTargets ?? []).map((w) => w.code));
  const rankOf = new Map(sig.candidates.map((c) => [c.code, c] as const));
  const sleeveW = 1 / FIP1C_FIP1_N;
  const coreRows: Fip1cTargetRow[] = sig.core.targets
    .slice()
    .sort((a, b) => b.weightInCore - a.weightInCore)
    .map((w) => ({ sleeve: "core", code: w.code, name: nameOf(w.code), weight: w.weightInCore * FIP1C_CORE_WEIGHT, weight_in_sleeve: w.weightInCore, ...signalCloseField(closeOf(w.code), sig.signalDate), is_new: sig.prev !== null && !prevCore.has(w.code) }));
  const fipRows: Fip1cTargetRow[] = sig.targets
    .map((code) => rankOf.get(code)!)
    .sort((a, b) => a.rank - b.rank)
    .map((c) => ({ sleeve: "fip1", code: c.code, name: nameOf(c.code), weight: sleeveW * (1 - FIP1C_CORE_WEIGHT), weight_in_sleeve: sleeveW, ...signalCloseField(closeOf(c.code), sig.signalDate), rank: c.rank, score: c.score, kept: sig.kept.includes(c.code), is_new: sig.prev !== null && !prevFip1.has(c.code) }));
  const curFip1 = new Set(sig.targets), curCore = new Set(sig.core.targets.map((w) => w.code));
  const added = [...coreRows, ...fipRows].filter((r) => r.is_new).map((r) => ({ sleeve: r.sleeve, code: r.code, name: r.name }));
  const removed = [
    ...[...prevCore].filter((c) => !curCore.has(c)).map((code) => ({ sleeve: "core" as const, code, name: nameOf(code) })),
    ...[...prevFip1].filter((c) => !curFip1.has(c)).map((code) => ({ sleeve: "fip1" as const, code, name: nameOf(code) })),
  ];
  return {
    signal_date: sig.signalDate,
    exec_date: execDate,
    next_signal_date: nextSignalDate,
    data_end: dataEnd,
    first_signal_date: sig.firstSignalDate,
    prev_signal_date: sig.prev?.signalDate ?? null,
    k200_count: sig.k200Count,
    valid_count: sig.validCount,
    targets: [...coreRows, ...fipRows],
    added,
    removed,
    core_state: {
      holdings: sig.core.holdings.map((w) => ({ code: w.code, name: nameOf(w.code), weight_in_core: w.weightInCore })),
      pending: sig.core.pending ? { sells: sig.core.pending.sells, buys: sig.core.pending.buys } : null,
      out_days: sig.core.outDays,
    },
    candidates: sig.candidates.slice(0, FIP1C_CANDIDATE_DEPTH).map((c) => ({ rank: c.rank, code: c.code, name: nameOf(c.code), score: c.score, k200_rank: c.k200Rank, selected: curFip1.has(c.code) })),
  };
}

async function main(): Promise<void> {
  const apiKey = process.env.KRX_API_KEY;
  if (!apiKey) throw new Error("KRX_API_KEY 환경 변수가 없습니다.");
  const verifyDates = (process.env.FIP1C_VERIFY_DATES ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  const manual = (process.env.FIP1C_SIGNAL_DATE ?? "").trim();
  const verify = verifyDates.length > 0;
  for (const d of [...verifyDates, ...(manual ? [manual] : [])]) if (!DATE_RE.test(d)) throw new Error(`날짜 형식이 아니다: ${d}`);
  const today = todayKst();
  console.log(`FIP1C 월간 신호 배치 시작: 오늘(KST) ${today} | 모드 ${verify ? `대조(저장 없음) ${verifyDates.join(",")}` : manual ? `수동 ${manual}` : "정규"}`);

  // ---- 신호일 정하기 ----
  let signalDates: string[];
  if (verify) signalDates = verifyDates;
  else if (manual) signalDates = [manual];
  else {
    const open = await isOpenDay(today);
    if (open === false) { console.log(`오늘(${today})은 휴장일 — 계산하지 않고 끝낸다.`); return; }
    const prev = await getPrevOpenDay(today);
    if (prev !== null && prev.slice(0, 7) === today.slice(0, 7)) { console.log(`오늘(${today})은 그 달 첫 거래일이 아니다(직전 거래일 ${prev}) — 계산하지 않고 끝낸다.`); return; }
    if (prev === null) console.log("거래일 캘린더에서 직전 거래일을 찾지 못했다(연초 캘린더 교체) — 가격 데이터의 마지막 거래일로 정한다.");
    signalDates = prev ? [prev] : [];
  }
  if (!verify && signalDates.length === 1 && (await getFip1cSignal(signalDates[0]))) {
    console.log(`신호일 ${signalDates[0]} 행이 이미 있다 — 덮어쓰지 않고 끝낸다.`);
    return;
  }

  // ---- 월말 KOSPI 목록: 연구 수집 파일(~2026-10-23) + 그 뒤 월말은 KRX에서 받아 fip1c_kospi_month_end에 쌓은 것 ----
  const fileSnaps = await readKospiSnapshotFile();
  if (!fileSnaps.length) throw new Error("월말 시장 구분 파일에 KOSPI 행이 없다");
  const fileEnd = fileSnaps[fileSnaps.length - 1].date;
  const stored: KospiMonthEnd[] = [...fileSnaps, ...(verify ? [] : (await listKospiMonthEnds()).filter((r) => r.date > fileEnd))];
  const snapshots: Fip1cData["kospiSnapshots"] = stored.map((r) => ({ date: r.date, codes: new Set(r.codes) }));

  // ---- 가격·제외 규칙 ----
  const T0 = Date.now();
  const loaded = await loadFip1cData(snapshots);
  const { data, nameOf, rawCloseAsOf, dataEnd } = loaded;
  console.log(`가격: 종목 ${data.stocks.length}개, 거래일 ${data.cal.length}일 ${data.cal[0]}~${dataEnd} | 제외 규칙 ${data.excluded.size}종목 | 월말 KOSPI 목록 ${stored.length}개(${stored[0].date}~${stored[stored.length - 1].date}, 수집 파일 ~${fileEnd}) | ${((Date.now() - T0) / 1000).toFixed(0)}초`);
  if (signalDates.length === 0) {
    if (dataEnd.slice(0, 7) === today.slice(0, 7)) { console.log(`가격 데이터 마지막 거래일 ${dataEnd}이 이번 달이라 첫 거래일로 볼 수 없다 — 끝낸다.`); return; }
    signalDates = [dataEnd];
    if (await getFip1cSignal(dataEnd)) { console.log(`신호일 ${dataEnd} 행이 이미 있다 — 덮어쓰지 않고 끝낸다.`); return; }
  }
  const calSet = new Set(data.cal);
  for (const d of signalDates) {
    if (!calSet.has(d)) throw new Error(`신호일 ${d} 가격 자료가 Parquet에 없다(데이터 마지막 ${dataEnd}) — 시장 국면 배치의 현재 연도 Parquet 갱신이 아직이거나 실패했을 수 있다. 갱신 뒤 signal_date 입력으로 다시 실행한다`);
    const k = data.cal.indexOf(d);
    if (k + 1 < data.cal.length && data.cal[k + 1].slice(0, 7) === d.slice(0, 7)) throw new Error(`${d}은 그 달 마지막 거래일이 아니다(다음 거래일 ${data.cal[k + 1]})`);
  }

  // 스냅샷 뒤 월말(신호일 포함)의 KOSPI 목록을 KRX에서 받아 채운다.
  const maxSig = signalDates.reduce((a, b) => (a > b ? a : b));
  const lastSnap = stored.length ? stored[stored.length - 1].date : "";
  const needed: string[] = [];
  for (let k = 0; k < data.cal.length; k++) {
    const d = data.cal[k];
    if (d <= lastSnap || d > maxSig) continue;
    const isMonthEnd = k + 1 < data.cal.length ? data.cal[k + 1].slice(0, 7) !== d.slice(0, 7) : signalDates.includes(d);
    if (isMonthEnd) needed.push(d);
  }
  const fetched: KospiMonthEnd[] = [];
  for (const d of needed) {
    const codes = await fetchKrxKospiCodes(d, apiKey);
    fetched.push({ date: d, codes });
    snapshots.push({ date: d, codes: new Set(codes) });
    console.log(`월말 KOSPI 목록 ${d}: KRX ${codes.length}종목`);
  }
  snapshots.sort((a, b) => (a.date < b.date ? -1 : 1));

  const p = prepareFip1c(data);
  const name = (code: string): string => nameOf.get(code) ?? code;

  if (verify) {
    // 연구 포워드 도구는 연구 수집 스냅샷만 쓴다. KRX로 채운 월말이 있으면 스냅샷만 쓴 계산(접두어 끝 S)도 함께 찍어 차이의 원인을 가른다.
    const variants: [string, typeof p][] = [["", p]];
    if (fetched.length) variants.push(["S", { ...p, data: { ...p.data, kospiSnapshots: snapshots.filter((x) => x.date <= fileEnd) } }]);
    console.log("\n=== FIP1C 대조 출력(연구 fip1c-forward-signals.csv·holdings.csv와 같은 열) ===");
    for (const d of signalDates) {
      const k = data.cal.indexOf(d), exec = data.cal[k + 1];
      for (const [tag, pv] of variants) {
        const T = Date.now();
        const sig = computeFip1cSignal(pv, d);
        const t = new Set(sig.targets), w = 1 / FIP1C_FIP1_N;
        sig.candidates.slice(0, FIP1C_CANDIDATE_DEPTH).forEach((c) => {
          const picked = t.has(c.code);
          console.log(`FIP1C_SIG${tag},${d},${exec ?? ""},${c.rank},${c.code},${c.score.toFixed(6)},${picked ? 1 : 0},${picked ? (w * 100).toFixed(3) : ""},${picked ? (w * (1 - FIP1C_CORE_WEIGHT) * 100).toFixed(3) : ""}`);
        });
        for (const code of [...t].sort()) console.log(`FIP1C_HOLD${tag},${d},${exec ?? ""},fip1,${code},${(w * 100).toFixed(3)},${(w * (1 - FIP1C_CORE_WEIGHT) * 100).toFixed(3)}`);
        if (exec) for (const x of coreHoldingsAt(pv, exec).sort((a, b) => b.weightInCore - a.weightInCore)) console.log(`FIP1C_HOLD${tag},${d},${exec},core,${x.code},${(x.weightInCore * 100).toFixed(3)},${(x.weightInCore * FIP1C_CORE_WEIGHT * 100).toFixed(3)}`);
        for (const x of sig.core.targets) console.log(`FIP1C_CORE_AT_SIGNAL${tag},${d},${x.code},${(x.weightInCore * 100).toFixed(3)},pending=${sig.core.pending ? `${sig.core.pending.sells.join("+")}->${sig.core.pending.buys.join("+")}` : "-"}`);
        console.log(`FIP1C_META${tag},${d},첫 신호일 ${sig.firstSignalDate},K200P ${sig.k200Count},신호값 계산 ${sig.validCount},유지 ${sig.kept.length},직전 ${sig.prev?.signalDate ?? "-"},편입 ${sig.targets.filter((c) => !(sig.prev?.targets ?? []).includes(c)).length},${((Date.now() - T) / 1000).toFixed(1)}초`);
        if (!tag) console.log(`FIP1C_ROW_BYTES,${d},${JSON.stringify(toRow(sig, name, (code) => rawCloseAsOf(code, d), exec ?? null, null, dataEnd)).length}`);
      }
    }
    console.log(`\nDB 크기 ${((await getDbBytes()) / 1024 ** 2).toFixed(1)} MiB(가드 0.4 GB) | 대조 끝 — DB·Storage 쓰기 0, KRX 호출 ${needed.length}회`);
    return;
  }

  // ---- 정규·수동: 계산 → 저장 ----
  const d = signalDates[0];
  const sig = computeFip1cSignal(p, d);
  const execDate = await getNextOpenDay(d);
  const nextSignalDate = await getNextSignalDate(d);
  const row = toRow(sig, name, (code) => rawCloseAsOf(code, d), execDate, nextSignalDate, dataEnd);
  // 신호일에 행이 없는 목표 종목(거래정지 등)은 직전 원 종가로 수량을 계산하고 행에 그 날짜를 남긴다(화면에 "종가 없음(직전 종가 사용)").
  const staleClose = row.targets.filter((r) => r.close_date);
  if (staleClose.length) console.warn(`경고: 신호일 ${d} 종가 없음 — 직전 종가 사용: ${staleClose.map((r) => `${r.name}(${r.code}) ${r.close_date} ${r.close}원`).join(", ")}`);
  const missingClose = row.targets.filter((r) => r.close === null).map((r) => r.code);
  if (missingClose.length) throw new Error(`목표 종목 신호일 이전 종가가 하나도 없음: ${missingClose.join(",")}`);
  const dbBytes = await getDbBytes();
  assertDbGuard(dbBytes);
  await insertKospiMonthEnds(fetched);
  const inserted = await insertFip1cSignal(row);
  await recordFip1cAttempt(null, row.targets.length);
  console.log(`\n=== FIP1C 신호 ${d}(체결 예정 ${execDate ?? "?"} 종가, 다음 신호일 ${nextSignalDate ?? "캘린더 밖"}) ===`);
  console.log(`첫 신호일 ${sig.firstSignalDate} | K200P ${sig.k200Count} · 신호값 계산 ${sig.validCount} | FIP1 30종목 중 유지 ${sig.kept.length} · 편입 ${row.added.filter((x) => x.sleeve === "fip1").length} · 편출 ${row.removed.filter((x) => x.sleeve === "fip1").length}`);
  console.log(`코어: ${row.targets.filter((r) => r.sleeve === "core").map((r) => `${r.name}(${r.code}) ${(r.weight * 100).toFixed(2)}%`).join(", ")}${sig.core.pending ? ` | 교체 예정 ${sig.core.pending.sells.join("+") || "-"} → ${sig.core.pending.buys.join("+") || "-"}` : ""}`);
  console.log(`FIP1: ${row.targets.filter((r) => r.sleeve === "fip1").map((r) => `${r.rank}.${r.name}`).join(", ")}`);
  console.log(`저장: fip1c_signals ${inserted ? "1행 추가" : "이미 있어 건너뜀"} · 월말 KOSPI 목록 ${fetched.length}행 추가 | DB ${(dbBytes / 1024 ** 2).toFixed(1)} MiB(가드 0.4 GB) | 행 크기 약 ${(JSON.stringify(row).length / 1024).toFixed(1)} KiB`);
}

main().catch(async (error) => {
  const msg = error instanceof Error ? error.message : String(error);
  console.error(`FIP1C 월간 신호 배치 실패: ${msg}`);
  if (!(process.env.FIP1C_VERIFY_DATES ?? "").trim()) {
    try { await recordFip1cAttempt(msg, null); } catch (e) { console.error(`상태 기록도 실패: ${e instanceof Error ? e.message : String(e)}`); }
  }
  process.exit(1);
});
