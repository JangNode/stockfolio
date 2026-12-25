"""[임시 연구 — 병합 금지] 나라장터 계약정보 API 명세·이용 조건·한도 확인(시험 아님, 자료 값은 요청하지 않음). PROTOCOL §9-14, docs/research/g2b-probe.md.
공공데이터포털 화면과 참고문서만 읽는다(키 사용 0). robots.txt는 2026-12-25 15:46 확인(우리 경로 금지 없음). 간격 20초, 접속 실패 시 재시도 없이 멈춤."""
import html, io, os, re, sys, time, urllib.error, urllib.parse, urllib.request, zipfile

UA, BASE, GAP = "research-probe/0.1 (academic research)", "https://www.data.go.kr", 20
PAGES = [(p, d) for p, d in (("15129427", True), ("15058815", True), ("15129412", True))]
last = 0.0
def get(u):
    global last
    time.sleep(max(0, last + GAP - time.time()))
    try:
        r = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": UA}), timeout=90)
        return r.status, r.read(), dict(r.headers)
    except urllib.error.HTTPError as e: return e.code, b"", {}
    except Exception as e: print("접속 실패 — 멈춤:", repr(e)[:160]); sys.exit(0)
    finally: last = time.time()
def text(s):
    s = re.sub(r"(?is)<(script|style).*?</\1>|<!--.*?-->", " ", s)
    s = re.sub(r"(?i)</(p|div|tr|li|dt|dd|h\d|th|td)>|<br\s*/?>", "\n", s)
    return re.sub(r"\s*\n\s*", "\n", re.sub(r"[ \t\r]+", " ", html.unescape(re.sub(r"(?s)<[^>]+>", " ", s)))).strip()
def docx(b):
    x = zipfile.ZipFile(io.BytesIO(b)).read("word/document.xml").decode("utf-8")
    x = re.sub(r"</w:tc>", " | ", x); x = re.sub(r"</w:tr>|</w:p>(?!\s*</w:tc>)", "\n", x)
    return re.sub(r"[ \t]+", " ", html.unescape(re.sub(r"<[^>]+>", "", x)))

os.makedirs("/tmp/g2b/keep", exist_ok=True)
for pk, want in PAGES:
    st, b, _ = get(f"{BASE}/data/{pk}/openapi.do?format=md"); print(f"\n######## {pk} md {st} {len(b)}B\n{b.decode('utf-8', 'replace')[:9000]}")
    st, b, _ = get(f"{BASE}/data/{pk}/openapi.do"); h = b.decode("utf-8", "replace"); t = text(h)
    i = max(t.find("오픈API 정보"), 0); print(f"\n==== {pk} 화면 {st} {len(b)}B\n{t[i:i + 6000]}")
    fs = list(dict.fromkeys(re.findall(r"fn_fileDownload\('([^']+)'\s*,\s*'([^']+)'", h) + [(m.group(1), m.group(2)) for m in re.finditer(r"atchFileId=([A-Za-z0-9_]+)(?:&amp;|&)fileDetailSn=(\d+)", h)]))
    names = re.findall(r"[^\s<>\"']+\.(?:docx|hwpx?|zip|pdf)", h); print("  참고문서", fs[:6], list(dict.fromkeys(names))[:6])
    for fid, sn in fs[:1]:
        st, d, hd = get(f"{BASE}/cmm/cmm/fileDownload.do?atchFileId={fid}&fileDetailSn={sn}&insertDataPrcus=N")
        print(f"  문서 {st} {len(d)}B {hd.get('Content-Type')} {urllib.parse.unquote(hd.get('Content-Disposition', ''))[:160]}")
        if d[:2] != b"PK": print("  문서 형식 아님"); continue
        open(f"/tmp/g2b/keep/spec_{pk}.docx", "wb").write(d)
        try: x = docx(d)
        except Exception as e: print("  본문 읽기 실패", repr(e)[:150]); continue
        x = re.sub(r"\n\s*\n+", "\n", x); open(f"/tmp/g2b/keep/spec_{pk}.txt", "w").write(x); print(f"  본문 {len(x)}자\n<<<DOC {pk}\n{x}\nDOC>>>")
