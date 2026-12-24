"""[임시 연구 — 병합 금지] 보류 자료 재시도 2단계(2026-12-25, docs/research/ghg-probe.md·wwg-probe.md).
(가) 공공데이터포털 15148894: 화면의 파일 주소가 포털 자신일 때만 1건 받아 컬럼을 본다(센터 gir.go.kr 주소면 받지 않는다).
(나) 정책브리핑 보도자료 목록에서 "동반성장지수" 제목·날짜만 찾는다(W1 연도 수 확인, 본문·첨부 요청 없음).
사이트마다 요청 간격 20초, 실패하면 그 사이트에 더 보내지 않는다. 받은 파일은 /tmp/ghg/keep에 두고 다음 단계가 연구 Storage에 올린다."""
import csv, html, io, os, re, threading, time, urllib.error, urllib.parse, urllib.request

UA, GAP = "research-probe/0.1 (academic research)", 20
class SameHost(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, hdrs, newurl):
        if urllib.parse.urlparse(newurl).hostname != urllib.parse.urlparse(req.full_url).hostname:
            raise urllib.error.HTTPError(newurl, code, "다른 사이트로 넘김 — 따라가지 않음", hdrs, fp)
        return super().redirect_request(req, fp, code, msg, hdrs, newurl)
opener = urllib.request.build_opener(SameHost)
def get(u):
    time.sleep(GAP)
    try:
        r = opener.open(urllib.request.Request(u, headers={"User-Agent": UA}), timeout=60)
        return r.status, r.read(), dict(r.headers)
    except urllib.error.HTTPError as e: return e.code, str(e.msg).encode(), {"url": e.url}
    except Exception as e: return 0, repr(e)[:200].encode(), {}
def text(s):
    s = re.sub(r"(?is)<(script|style).*?</\1>|<!--.*?-->", " ", s)
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"(?s)<[^>]+>", " ", s))).strip()

def ghg(o):
    base = "https://www.data.go.kr"
    st, b, _ = get(base + "/data/15148894/fileData.do"); t = b.decode("utf-8", "replace")
    o.append(f"== 포털 화면 {st} {len(b)}B")
    if st != 200: return
    for m in list(dict.fromkeys(re.findall(r'"(?:contentUrl|encodingFormat|url|temporalCoverage)"\s*:\s*"[^"]{1,300}"', t)))[:20]: o.append("  " + m)
    for m in list(dict.fromkeys(re.findall(r"(?:fn_fileDataDown|fileDownload|fileDetailObj)[^\n<]{0,200}", t)))[:12]: o.append("  js " + m)
    i = t.find("미리보기"); o.append("  미리보기 " + text(t[i:i + 12000])[:1800] if i >= 0 else "  미리보기 없음")
    urls = [html.unescape(u) for u in re.findall(r'"contentUrl"\s*:\s*"([^"]+)"', t)]
    if not urls: o.append("  파일 주소 없음"); return
    u = urls[0].replace("\\/", "/")
    if urllib.parse.urlparse(u).hostname != "www.data.go.kr": o.append(f"  파일 주소가 포털이 아님({urllib.parse.urlparse(u).hostname}) — 받지 않음"); return
    st, d, h = get(u)
    o.append(f"== 파일 {st} {len(d)}B {h.get('Content-Type')} {h.get('Content-Disposition', '')[:160]} {h.get('url', '')}")
    if st != 200 or d[:200].lstrip().lower().startswith((b"<!doctype", b"<html")): o.append("  파일이 아님: " + text(d[:3000].decode("utf-8", "replace"))[:400]); return
    os.makedirs("/tmp/ghg/keep", exist_ok=True); open("/tmp/ghg/keep/15148894.csv", "wb").write(d)
    for enc in ("utf-8-sig", "cp949"):
        try: s = d.decode(enc); break
        except UnicodeDecodeError: s = ""
    rows = list(csv.reader(io.StringIO(s)))
    o.append(f"  인코딩 {enc}, 행 {len(rows)}")
    for r in rows[:6] + rows[-2:]: o.append("  | " + " | ".join(r)[:400])
    for j, c in enumerate(rows[0] if rows else []): o.append(f"  컬럼 {c}: 값 종류 {len({r[j] for r in rows[1:] if len(r) > j})}")

def ftc(o):
    base, kw = "https://www.korea.kr", "동반성장지수"
    st, b, _ = get(base + "/briefing/pressReleaseList.do"); t = b.decode("utf-8", "replace")
    o.append(f"== 보도자료 목록 {st} {len(b)}B")
    if st != 200: return
    names = []
    for f in re.findall(r"(?is)<form[^>]*>.*?</form>", t):
        head = re.match(r"(?is)<form[^>]*>", f).group(0); inp = re.findall(r"(?is)<(?:input|select)[^>]*>", f)
        o.append("  폼 " + re.sub(r"\s+", " ", head)[:200])
        for x in inp[:25]:
            n = re.search(r'name="([^"]*)"', x); ty = re.search(r'type="([^"]*)"', x); v = re.search(r'value="([^"]*)"', x)
            o.append(f"     {n and n.group(1)} type={ty and ty.group(1)} value={v and v.group(1)[:40]}")
            if n and "pressReleaseList" in head or n and re.search(r"(?i)srch|search|keyword|word", n.group(1)): names.append(n.group(1))
    key = next((n for n in dict.fromkeys(names) if re.search(r"(?i)^(srch|search)?_?(keyword|word|txt|text)$", n)), None)
    o.append(f"  검색어 이름: {key} (후보 {list(dict.fromkeys(names))[:20]})")
    if not key: return
    seen = {}
    for pg in range(1, 5):
        q = urllib.parse.urlencode({"pageIndex": pg, "startDate": "2012-01-01", "endDate": "2026-12-25", key: kw})
        st, b, _ = get(f"{base}/briefing/pressReleaseList.do?{q}"); p = b.decode("utf-8", "replace")
        if st != 200: o.append(f"  {pg}쪽 {st} — 그만"); return
        got = [(m.group(1), text(m.group(2))) for m in re.finditer(r'(?is)<a[^>]+href="[^"]*pressReleaseView\.do\?newsId=(\d+)[^"]*"[^>]*>(.*?)</a>', p)]
        new = {k: v for k, v in got if k not in seen}
        o.append(f"  {pg}쪽 {len(got)}건, 새 {len(new)}건, 총 건수 문구: {re.findall(r'총[^<]{0,10}<[^>]*>[^<]{1,12}', p)[:2]}")
        seen.update(new)
        for k, v in new.items(): o.append(f"    {k} {v[:170]}")
        if not new or not any("동반성장" in v for v in new.values()): break

outs = [[], []]
def run(f, o):
    try: f(o)
    except Exception as e: o.append("  처리 오류 " + repr(e)[:300])
th = [threading.Thread(target=run, args=(f, o)) for f, o in zip((ghg, ftc), outs)]
[x.start() for x in th]; [x.join() for x in th]
for o in outs: print("\n".join(o), flush=True)
