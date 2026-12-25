/**
 * [임시 연구 — 병합 금지] 나라장터 계약정보 표본 점검 2단계(시험 아님): 표본 시점의 직전 52주에서 8주를 골라 전체 행을 받는다(docs/research/g2b-probe.md §1-2, 받기 전 고정).
 * 법인 번호 행만 저장하고 이름은 해시로만 남긴다. 대표자·담당자·전화는 저장·출력하지 않는다. 하루 상한 800건, 간격 2초, 키 값 출력 없음, DB 쓰기 0.
 * IDS = 표본 월(쉼표 구분, 예 2014-12,2020-11). 받은 주·업무구분은 진행 파일로 건너뛴다.
 */
import { createHash } from "node:crypto";
import { g2b, hasG2bKey, loadCalls, saveCalls, usedToday, type G2bRes } from "@/lib/g2bApi";
import { decodeTable, downloadBuf, encodeTable, MiB, uploadBuf, type ColDef, type Row } from "@/lib/nBookStore";
import { normStakeName } from "@/lib/stakeNames";

const S = "CntrctInfoService" as const, DIR = "research/g2b/sample", PAGE = 999;
const OPS = [["물품", "Thng"], ["공사", "Cnstwk"], ["용역", "Servc"], ["외자", "Frgcpt"]] as const;
const WEEKS = Array.from({ length: 8 }, (_, i) => Math.floor((i + 0.5) * 6.5));
/** 등록일 − 계약일 구간(일) 경계. */
const LAG = [0, 7, 30, 60, 180, 365];
const COLS: ColDef[] = [["w", "DOUBLE"], ["op", "DOUBLE"], ["biz", "STRING"], ["nh", "STRING"], ["sh", "DOUBLE"], ["rg", "DOUBLE"], ["cd", "DOUBLE"], ["ch", "DOUBLE"], ["sx", "STRING"], ["bh", "STRING"], ["amt", "DOUBLE"], ["tot", "DOUBLE"], ["lng", "STRING"]].map(([name, type]) => ({ name, type: type as "STRING" | "DOUBLE" }));
interface Stat { total: number; got: number; uniq: number; dom: number; domBiz: number; noRg: number; lagN: number[]; lagAmt: number[]; chg: number; chgAmt: number; rev: number; revAmt: number; amt: number }
type Prog = Record<string, Stat>;

const h40 = (s: string): string => createHash("sha1").update(s).digest("hex").slice(0, 10);
const num = (v: unknown): number => Number(String(v ?? "").replace(/[^0-9.-]/g, "")) || 0;
const ymd = (v: unknown): number => Number(String(v ?? "").slice(0, 10).replace(/\D/g, "")) || 0;
const dayDiff = (a: unknown, b: unknown): number => Math.round((Date.parse(String(a).slice(0, 10)) - Date.parse(String(b).slice(0, 10))) / 86400e3);
const fmt = (t: number): string => new Date(t).toISOString().slice(0, 10).replace(/-/g, "");
const pct = (a: number, b: number): string => (b ? `${((100 * a) / b).toFixed(1)}%` : "-");
const list = (op: string, a: string, b: string, page: number): Promise<G2bRes> => g2b(S, `getCntrctInfoList${op}`, { inqryDiv: 1, inqryBgnDt: `${a}0000`, inqryEndDt: `${b}2359`, pageNo: page, numOfRows: PAGE });
async function all(op: string, a: string, b: string): Promise<{ total: number; rows: Record<string, unknown>[] }> {
  const first = await list(op, a, b, 1);
  if (first.code !== "00" && first.code !== "03") throw new Error(`응답 코드 ${first.code} ${first.msg.slice(0, 80)}`);
  const rows = [...first.items];
  for (let p = 2; p <= Math.ceil(first.total / PAGE); p++) { const r = await list(op, a, b, p); if (r.code !== "00") throw new Error(`응답 코드 ${r.code} ${r.msg.slice(0, 80)}`); rows.push(...r.items); }
  return { total: first.total, rows };
}

/** 1단계에서 본 "금액이 바뀐 계약" 4건: 처음 등록일의 목록에 처음 금액의 행이 남아 있는지(G5). */
const REV = [["20190627", "2019060232248", 630000000], ["20241230", "2024120928460", 1980000000], ["20240822", "2024080322085", 9046400], ["20250218", "R25TE01080156", 2335250000]] as const;

async function main(): Promise<void> {
  if (!hasG2bKey) throw new Error("DATA_GO_KR_KEY 없음");
  const months = (process.env.IDS ?? "").split(",").map((s) => s.trim()).filter((s) => /^\d{4}-\d{2}$/.test(s));
  if (!months.length) throw new Error("IDS에 표본 월이 없음");
  await loadCalls();
  console.log(`표본 월 ${months.join(", ")} · 주 ${WEEKS.join(",")} · 오늘 이미 쓴 호출 ${usedToday(S)}`);
  const pb = await downloadBuf(`${DIR}/progress.json`), prog: Prog = pb ? (JSON.parse(Buffer.from(pb).toString("utf-8")) as Prog) : {};
  if (!prog.rev) {
    let ok = 0;
    for (const [d, no, amt] of REV) {
      const r = await all("Thng", d, d), hit = r.rows.filter((x) => String(x.untyCntrctNo) === no);
      const good = hit.some((x) => num(x.thtmCntrctAmt) === amt); if (good) ok++;
      console.log(`G5 ${d} 물품 ${r.total}건(받음 ${r.rows.length}) 계약 ${no}: ${hit.length ? hit.map((x) => `금액 ${num(x.thtmCntrctAmt)} 수정차수 ${String(x.dcsnCntrctNo).slice(-2)} 등록 ${String(x.rgstDt).slice(0, 10)} 변경 ${String(x.chgDt).slice(0, 10)}`).join(" / ") : "목록에 없음"} → ${good ? "처음 금액 그대로" : "불일치"}`);
    }
    prog.rev = { total: REV.length, got: ok, uniq: 0, dom: 0, domBiz: 0, noRg: 0, lagN: [], lagAmt: [], chg: 0, chgAmt: 0, rev: 0, revAmt: 0, amt: 0 };
    console.log(`G5 확인: ${ok}/${REV.length}건에서 처음 등록일 목록에 처음 금액이 남아 있음`);
  }
  for (const m of months) {
    const end = Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0), path = `${DIR}/${m}.parquet`, prev = await downloadBuf(path);
    const rows: Row[] = prev ? await decodeTable(prev) : [];
    const save = async (): Promise<void> => {
      const buf = encodeTable(COLS, rows);
      await uploadBuf(path, buf); await uploadBuf(`${DIR}/progress.json`, Buffer.from(JSON.stringify(prog))); await saveCalls();
      console.log(`  저장 ${path} ${rows.length}행 ${(buf.byteLength / MiB).toFixed(2)} MiB`);
    };
    for (const w of WEEKS) {
      const a = fmt(end - (364 - 7 * w - 1) * 86400e3), b = fmt(end - (364 - 7 * w - 7) * 86400e3);
      for (const [i, [name, op]] of OPS.entries()) {
        const key = `${m}|${w}|${op}`; if (prog[key]) continue;
        const r = await all(op, a, b).catch(async (e: unknown) => { await save(); throw e; }); // 끊겨도 끝난 업무구분은 남긴다
        const st: Stat = { total: r.total, got: r.rows.length, uniq: new Set(r.rows.map((x) => String(x.untyCntrctNo))).size, dom: 0, domBiz: 0, noRg: 0, lagN: Array(7).fill(0) as number[], lagAmt: Array(7).fill(0) as number[], chg: 0, chgAmt: 0, rev: 0, revAmt: 0, amt: 0 };
        for (const x of r.rows) {
          const amt = num(x.thtmCntrctAmt), sx = String(x.dcsnCntrctNo ?? "").slice(-2), lag = x.rgstDt && x.cntrctCnclsDate ? dayDiff(x.rgstDt, x.cntrctCnclsDate) : null, ch = x.chgDt && x.rgstDt ? dayDiff(x.chgDt, x.rgstDt) : 0;
          st.amt += amt; if (!x.rgstDt) st.noRg++;
          if (lag !== null) { const k = LAG.findIndex((v) => lag <= v), j = k < 0 ? 6 : k; st.lagN[j]++; st.lagAmt[j] += amt; }
          if (ch > 30) { st.chg++; st.chgAmt += amt; }
          if (sx !== "00") { st.rev++; st.revAmt += amt; }
          for (const g of String(x.corpList ?? "").matchAll(/\[(\d+\^[^\]]*)\]/g)) {
            const f = g[1].split("^"), biz = String(f[f.length - 1] ?? "").replace(/\D/g, ""), korean = !f[5] || /한국|한민국|korea/i.test(f[5]);
            if (korean) { st.dom++; if (biz.length === 10) st.domBiz++; }
            if (biz.length !== 10 || !/^8[1-8]$/.test(biz.slice(3, 5))) continue;
            rows.push({ w, op: i + 1, biz, nh: h40(normStakeName(f[3] ?? "")), sh: num(f[6]) || 100, rg: ymd(x.rgstDt), cd: ymd(x.cntrctCnclsDate), ch: Math.max(0, ch), sx, bh: h40(String(x.dcsnCntrctNo ?? "").slice(0, -2)), amt, tot: num(x.totCntrctAmt), lng: String(x.lngtrmCtnuDivNm ?? "").slice(0, 4) });
          }
        }
        prog[key] = st;
        console.log(`${m} ${w}번째 주 ${a}~${b} ${name}: ${st.total}건(받음 ${st.got}, 고유 ${st.uniq}) · 국내업체 번호 ${pct(st.domBiz, st.dom)} · 등록일시 없음 ${st.noRg} · 1년 넘게 늦음 ${pct(st.lagN[6], st.got)} · 60일 넘게 늦음 ${pct(st.lagN[4] + st.lagN[5] + st.lagN[6], st.got)} · 수정차수 ${pct(st.rev, st.got)}(금액 ${pct(st.revAmt, st.amt)}) · 30일 뒤 변경 ${pct(st.chg, st.got)}(금액 ${pct(st.chgAmt, st.amt)}) · 오늘 호출 ${usedToday(S)}`);
      }
      await save();
    }
  }
}
main().catch((e) => { console.error((e as Error).message); process.exitCode = 1; }).finally(async () => { try { await saveCalls(); console.log(`오늘 쓴 호출 ${usedToday(S)}`); } catch (e) { console.error((e as Error).message); } });
