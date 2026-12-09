// 자동 회차 11 신호(GPA1·INV1·SGA1)의 주 구현. 독립 재계산은 scripts/research-batch5.ts axIndep에 따로 짠다.
// 사업보고서(11011) 한 건에서 당기(thstrm)·전기(frmtrm) 금액을 읽는다. 접수일 = 접수번호 앞 8자리, 신호일 d에는 접수일 < d인 보고서만(점-시점).
import { R11_ASSETS_NAME, R11_INV_NAME, R11_GP_NAME_RE, R11_SGA_IDS, R11_SGA_NAME_RE } from "./autoRound11Config";

type Cell = string | number | null;
type Row = Record<string, Cell>;
const str = (v: Cell | undefined): string => (v === null || v === undefined ? "" : String(v)).trim();
const nsp = (v: Cell | undefined): string => str(v).replace(/\s+/g, "");
export const r11Num = (v: Cell | undefined): number | null => { const t = str(v).replace(/,/g, ""); if (t === "" || t === "-") return null; const x = Number(t); return Number.isFinite(x) ? x : null; };
const ageDays = (d: string, r: string): number => (Date.parse(d) - Date.parse(r)) / 86_400_000;

export interface R11Rep { fy: number; rcept: string; assets: number | null; assetsP: number | null; inv: number | null; invP: number | null; gp: number | null; sga: number | null }
export interface R11Data { by: Map<string, R11Rep[]>; stat: Record<string, number> }

export function buildR11(fs: Row[]): R11Data {
  const out: R11Data = { by: new Map(), stat: {} };
  const st = (k: string): void => { out.stat[k] = (out.stat[k] ?? 0) + 1; };
  const g = new Map<string, Row[]>();
  for (const r of fs) { if (str(r.status) !== "000" || str(r.rcept_date) === "") continue; const k = `${str(r.stock_code)}|${str(r.bsns_year)}|${str(r.rcept_no)}`; const a = g.get(k); if (a) a.push(r); else g.set(k, [r]); }
  for (const rs of g.values()) {
    const bs = rs.filter((r) => str(r.sj_div) === "BS"), is = rs.filter((r) => str(r.sj_div) === "IS" || str(r.sj_div) === "CIS");
    const a = bs.find((r) => nsp(r.account_nm) === R11_ASSETS_NAME), iv = bs.find((r) => nsp(r.account_nm) === R11_INV_NAME);
    const gp = is.find((r) => R11_GP_NAME_RE.test(nsp(r.account_nm)));
    const sg = is.find((r) => (R11_SGA_IDS as readonly string[]).includes(str(r.account_id))) ?? is.find((r) => R11_SGA_NAME_RE.test(nsp(r.account_nm)));
    const rep: R11Rep = { fy: Number(rs[0].bsns_year), rcept: str(rs[0].rcept_date), assets: a ? r11Num(a.thstrm_amount) : null, assetsP: a ? r11Num(a.frmtrm_amount) : null, inv: iv ? r11Num(iv.thstrm_amount) : null, invP: iv ? r11Num(iv.frmtrm_amount) : null, gp: gp ? r11Num(gp.thstrm_amount) : null, sga: sg ? r11Num(sg.thstrm_amount) : null };
    st(rep.assets !== null ? "assets_ok" : "assets_none"); st(rep.gp !== null ? "gp_ok" : "gp_none"); st(rep.inv !== null ? "inv_ok" : "inv_none"); st(rep.sga !== null ? "sga_ok" : "sga_none");
    const code = str(rs[0].stock_code), arr = out.by.get(code); if (arr) arr.push(rep); else out.by.set(code, [rep]);
  }
  return out;
}
const latest = (L: R11Rep[] | undefined, d: string): R11Rep | undefined => { let b: R11Rep | undefined; for (const x of L ?? []) { if (!(x.rcept < d)) continue; if (!b || x.rcept > b.rcept || (x.rcept === b.rcept && x.fy > b.fy)) b = x; } return b; };
/** 신호값: GPA1 = 매출총이익 ÷ 자산총계, INV1 = (재고자산 − 전기 재고자산) ÷ 평균 자산총계, SGA1 = 판관비 ÷ 자산총계. 최신 사업보고서가 maxAge일보다 오래되면 계산 불가. */
export function r11At(D: R11Data, id: string, code: string, d: string, maxAge: number): number | null {
  const b = latest(D.by.get(code), d);
  if (!b || ageDays(d, b.rcept) > maxAge || b.assets === null || !(b.assets > 0)) return null;
  if (id === "GPA1") return b.gp === null ? null : b.gp / b.assets;
  if (id === "SGA1") return b.sga === null || b.sga < 0 ? null : b.sga / b.assets;
  if (b.inv === null || b.invP === null || b.assetsP === null || !(b.assetsP > 0)) return null;
  return (b.inv - b.invP) / ((b.assets + b.assetsP) / 2);
}
