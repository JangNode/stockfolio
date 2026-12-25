"""[임시 연구 — 병합 금지] 나라장터 계약정보 API 명세·이용 조건·한도 확인(시험 아님, 자료 값은 요청하지 않음). PROTOCOL §9-14, docs/research/g2b-probe.md.
공공데이터포털 화면과 참고문서만 읽는다(키 사용 0). robots.txt는 2026-12-25 15:46 확인(우리 경로 금지 없음). 간격 20초, 접속 실패 시 재시도 없이 멈춤.
인자(예: 15129397:api 15174268:file)를 주면 그 자료만: 화면 1건씩 열어 이용허락범위가 "제한 없음"일 때만 참고문서·파일을 받는다(docs/research/award-probe.md)."""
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

def button(pk, h):
    """화면의 "다운로드" 버튼이 부르는 함수(fn_fileDataDown)를 화면 또는 화면이 불러오는 자바스크립트에서 읽고, 그 함수가 쓰는 공개 주소로 파일 번호를 얻는다. robots.txt가 막는 경로면 멈춘다."""
    st, b, _ = get(f"{BASE}/robots.txt"); rob = b.decode("utf-8", "replace"); star = re.search(r"(?is)user-agent:\s*\*(.*?)(?=user-agent:|\Z)", rob); deny = re.findall(r"(?im)^\s*disallow:\s*(\S+)", star.group(1) if star else ""); print(f"  robots {st} {len(rob)}자 {rob[:160]!r} · 막은 경로 {deny[:20]}")
    call = re.search(r"fn_fileDataDown\(\s*'([^']*)'\s*,\s*'([^']*)'\s*,\s*'([^']*)'\s*,\s*'([^']*)'\s*,\s*'([^']*)'", h)
    src = list(dict.fromkeys(re.findall(r"<script[^>]+src=[\"']([^\"']+)[\"']", h))); print("  화면이 부르는 스크립트", src)
    js = sorted([u for u in src if urllib.parse.urlparse(urllib.parse.urljoin(BASE, u)).netloc == "www.data.go.kr" and not re.search(r"(?i)jquery|swiper|slick|bootstrap|chart|d3|select2|moment|lodash|swagger|tui|editor|polyfill", u)], key=lambda u: 0 if re.search(r"(?i)file|data|dss|tcs", u) else 1)[:10]
    body = ""
    for u in [None] + js:
        t = h if u is None else get(urllib.parse.urljoin(BASE, u))[1].decode("utf-8", "replace")
        m = re.search(r"function\s+fn_fileDataDown\s*\(([^)]*)\)|fn_fileDataDown\s*=\s*function\s*\(([^)]*)\)", t)
        if m: body = t[m.start():m.start() + 3500]; print(f"  버튼 함수 위치 {u or '화면 안'}\n<<<JS\n{body[:2600]}\nJS>>>"); break
    urls = list(dict.fromkeys(re.findall(r"[\"'](/[A-Za-z0-9_/]+\.do)", body))); print("  함수가 쓰는 주소", urls, "· 버튼 인자", call.groups() if call else None)
    u = next((x for x in urls if re.search(r"(?i)filedatadownload", x)), None)
    if not u and not body: u = "/tcs/dss/selectFileDataDownload.do"; print("  버튼 함수를 못 찾아 이 사이트의 공개 내려받기 주소로 1회만 요청", u) # 화면 안내: "파일데이터는 로그인 없이 다운로드를 통해 이용하실 수 있습니다"
    if not u or not call or any(d != "/" and u.startswith(d.rstrip("*")) for d in deny) or "/" in deny: print("  버튼 주소를 확인하지 못했거나 막힌 경로라 멈춤"); return []
    st, b, _ = get(f"{BASE}{u}?publicDataPk={call.group(1)}&publicDataDetailPk={urllib.parse.quote(call.group(2))}&fileDetailSn={call.group(4)}"); t = b.decode("utf-8", "replace"); a = re.search(r'"atchFileId"\s*:\s*"([^"]+)"', t); n = re.search(r'"fileDetailSn"\s*:\s*"?(\d+)', t)
    print(f"  파일 번호 응답 {st} {len(b)}B {re.sub(chr(10), ' ', t)[:300]}")
    return [(a.group(1), n.group(1) if n else "1")] if a else []

def down(pk, call):
    """화면에서 이미 확인한 버튼 인자로 파일만 받는다(이용허락범위 "제한 없음"은 같은 날 두 번 확인). 버튼 함수가 든 스크립트 1개를 읽어 함수가 쓰는 주소를 찾는다."""
    t = get(f"{BASE}/js/biz/datset/script_fileDetail.js")[1].decode("utf-8", "replace"); defs = [m.start() for m in re.finditer(r"fn_fileDataDown\s*[:=]\s*function|function\s+fn_fileDataDown\s*\(", t)]
    urls = list(dict.fromkeys(re.findall(r"[\"'](/[A-Za-z0-9_/]*(?:ownload|FileData)[A-Za-z0-9_/]*\.do)", t))); print(f"  스크립트 {len(t)}자 · 함수 정의 {len(defs)}곳 · 내려받기 주소 {urls}")
    for d in defs: print(f"<<<JS\n{t[d:d + 1500]}\nJS>>>")
    u = next((x for x in urls if x.startswith("/tcs/dss/") and "ownload" in x), "/tcs/dss/selectFileDataDownload.do")
    st, b, _ = get(f"{BASE}{u}?" + urllib.parse.urlencode({"publicDataPk": call[0], "publicDataDetailPk": call[1], "fileDetailSn": call[3]})); x = b.decode("utf-8", "replace"); a = re.search(r'"atchFileId"\s*:\s*"([^"]+)"', x); n = re.search(r'"fileDetailSn"\s*:\s*"?(\d+)', x)
    print(f"  파일 번호 응답 {u} {st} {len(b)}B {re.sub(chr(10), ' ', x)[:300]}")
    if a: save_csv(pk, a.group(1), n.group(1) if n else "1")

def save_csv(pk, fid, sn):
    st, d, hd = get(f"{BASE}/cmm/cmm/fileDownload.do?atchFileId={fid}&fileDetailSn={sn}&insertDataPrcus=N"); print(f"  받은 파일 {st} {len(d)}B {hd.get('Content-Type')} {urllib.parse.unquote(hd.get('Content-Disposition', ''))[:160]}")
    open(f"/tmp/g2b/keep/file_{pk}.bin", "wb").write(d) # 내용은 출력하지 않는다(머리글과 행 수만)
    for e in ("utf-8-sig", "cp949"):
        try: x = d.decode(e); break
        except UnicodeDecodeError: x = ""
    L = x.splitlines(); print(f"  글자표 {e} · {len(L)}줄 · 머리글 {L[0][:300] if L else '-'}")

def one(pk, kind):
    if kind == "down": return down(pk, (pk, "uddi:ae2c0b2e-55da-4859-be35-8a1eb99c0a73", "", "1", "2")) # 2026-12-25 21:46·21:50·21:53 화면의 버튼 인자
    page = f"{BASE}/data/{pk}/{'openapi' if kind == 'api' else 'fileData'}.do"
    st, b, _ = get(page); h = b.decode("utf-8", "replace"); t = text(h)
    m = re.search(r"이용허락범위\s*\n?\s*([^\n]{1,60})", t); lic = m.group(1).strip() if m else ""
    i = max(t.find("파일데이터 정보" if kind == "file" else "오픈API 정보"), 0)
    print(f"\n######## {pk} 화면 {st} {len(b)}B · 이용허락범위 [{lic}]\n{t[i:i + 4500]}")
    names = list(dict.fromkeys(re.findall(r"[^\s<>\"']+\.(?:docx|hwpx?|zip|pdf|csv|xlsx)", h)))
    if kind == "file": # 파일데이터는 화면에 직접 주소가 없으면 사이트의 표준 메타데이터(schema.org)에 적힌 contentUrl을 쓴다
        st, b, _ = get(f"{BASE}/catalog/{pk}/fileData.json"); meta = b.decode("utf-8", "replace"); print(f"  표준 메타데이터 {st} {len(b)}B · 주소 {re.findall(r'contentUrl[^,}]{0,220}', meta)[:3]} · 이용 조건 {re.findall(r'license[^,}]{0,160}', meta)[:2]}"); h += meta
    fs = list(dict.fromkeys(re.findall(r"fn_fileDownload\('([^']+)'\s*,\s*'([^']+)'", h) + [(x.group(1), x.group(2)) for x in re.finditer(r"atchFileId=([A-Za-z0-9_]+)(?:&amp;|&|\\u0026)fileDetailSn=(\d+)", h)]))
    print("  파일 이름", names[:6], "· 내려받기 번호", fs[:4], "· 내려받기 함수", list(dict.fromkeys(re.findall(r"fn_file\w*\([^)]{0,120}\)", h)))[:5])
    if kind == "file" and not fs: fs = button(pk, h)
    if "제한 없음" not in lic and "제한없음" not in lic: print("  이용허락범위가 '제한 없음'으로 확인되지 않아 파일을 받지 않음"); return
    for fid, sn in fs[:1]:
        st, d, hd = get(f"{BASE}/cmm/cmm/fileDownload.do?atchFileId={fid}&fileDetailSn={sn}&insertDataPrcus=N")
        print(f"  받은 파일 {st} {len(d)}B {hd.get('Content-Type')} {urllib.parse.unquote(hd.get('Content-Disposition', ''))[:160]}")
        if kind == "api":
            if d[:2] != b"PK": print("  문서 형식 아님"); continue
            open(f"/tmp/g2b/keep/spec_{pk}.docx", "wb").write(d); x = re.sub(r"\n\s*\n+", "\n", docx(d)); open(f"/tmp/g2b/keep/spec_{pk}.txt", "w").write(x); print(f"  본문 {len(x)}자\n<<<DOC {pk}\n{x}\nDOC>>>")
        else:
            open(f"/tmp/g2b/keep/file_{pk}.bin", "wb").write(d) # 내용은 출력하지 않는다(머리글과 행 수만)
            for e in ("utf-8-sig", "cp949"):
                try: x = d.decode(e); break
                except UnicodeDecodeError: x = ""
            L = x.splitlines(); print(f"  글자표 {e} · {len(L)}줄 · 머리글 {L[0][:300] if L else '-'}")

if len(sys.argv) > 1:
    for a in sys.argv[1:]: one(*a.split(":"))
    sys.exit(0)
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
