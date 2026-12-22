# [임시 연구 — 병합 금지] 자율 회차 1: 공정위 지정 보도자료 첨부(2016·2018·2021·2022)에 소속회사 명단이 있는지 확인(docs/research/ftc-group-probe.md §3). 저장 없음.
import html, io, re, struct, urllib.parse, time, urllib.request, zipfile, zlib
import olefile

def get(u):
    for a in range(1, 4):
        try:
            return urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "research-probe"}), timeout=60).read()
        except OSError as e:
            print(f"  (요청 실패 {a}회: {e})")
            if a == 3: raise
            time.sleep(10 * a)

def hwp_text(data):
    o = olefile.OleFileIO(io.BytesIO(data))
    comp = o.openstream("FileHeader").read()[36] & 1
    out = []
    for name in sorted((s for s in o.listdir() if s[0] == "BodyText"), key=lambda s: int(s[1][7:])):
        d = o.openstream(name).read()
        if comp: d = zlib.decompress(d, -15)
        i = 0
        while i + 4 <= len(d):
            h = struct.unpack_from("<I", d, i)[0]; i += 4
            tag, size = h & 0x3FF, h >> 20
            if size == 0xFFF: size = struct.unpack_from("<I", d, i)[0]; i += 4
            if tag == 67:
                raw, j, buf = d[i:i + size], 0, []
                while j + 1 < len(raw):
                    c = raw[j] | raw[j + 1] << 8
                    if c >= 32: buf.append(chr(c)); j += 2
                    elif c in (0, 10, 13, 24, 25, 26, 27, 28, 29, 30, 31): j += 2
                    else: j += 16
                out.append("".join(buf))
            i += size
    return "\n".join(out)

def texts(name, data):
    low = name.lower()
    if low.endswith(".hwp"): yield name, hwp_text(data)
    elif low.endswith(".hwpx"):
        z = zipfile.ZipFile(io.BytesIO(data))
        yield name, "\n".join(re.sub(r"<[^>]+>", "", z.read(n).decode("utf-8", "replace").replace("</hp:p>", "\n")) for n in z.namelist() if re.match(r"Contents/section\d+\.xml", n))
    elif low.endswith(".xlsx"):
        z = zipfile.ZipFile(io.BytesIO(data))
        parts = [n for n in z.namelist() if n == "xl/sharedStrings.xml" or n.startswith("xl/worksheets/sheet")]
        yield name, "\n".join(html.unescape(v) for n in parts for v in re.findall(r"<(?:t|v)(?: [^>]*)?>([^<]*)</(?:t|v)>", z.read(n).decode("utf-8", "replace")))
    elif low.endswith(".zip"):
        z = zipfile.ZipFile(io.BytesIO(data))
        for n in z.infolist():
            fixed = n.filename
            if not n.flag_bits & 0x800:
                try:
                    raw = n.filename.encode("cp437")
                    try: fixed = raw.decode("utf-8")
                    except UnicodeDecodeError: fixed = raw.decode("cp949", "replace")
                except UnicodeEncodeError: pass
            yield from texts(fixed, z.read(n))
    else: print("    (읽지 않는 형식)", name, len(data))

F1 = ["한진해운", "현대증권", "지에스홈쇼핑", "롯데푸드", "씨제이오쇼핑"]
F4 = [["LG화학", "엘지화학"], ["LG전자", "엘지전자"], ["SK이노베이션", "에스케이이노베이션"], ["SK텔레콤", "에스케이텔레콤"], ["삼성전기"], ["삼성바이오로직스"], ["현대모비스"], ["기아"],
      ["GS리테일", "지에스리테일"], ["한화케미칼", "한화솔루션"], ["CJ제일제당", "씨제이제일제당"], ["두산중공업"], ["LS산전", "엘에스산전", "LS ELECTRIC", "엘에스일렉트릭"]]
BASE = "https://www.ftc.go.kr/www/"
def plain(t): return html.unescape(re.sub(r"\s+", " ", re.sub(r"(?s)<[^>]+>", " ", t))).strip()

def post(sn):
    t = get(BASE + f"selectBbsNttView.do?key=12&bordCd=3&nttSn={sn}").decode("utf-8", "replace")
    b = plain(t)
    reg = (re.search(r"등록 ?: ?(\d{4}-\d\d-\d\d)", b) or [None, "?"])[1]
    title = (re.search(r"내용 정보 제공 (.{0,80})", b) or [None, "?"])[1]
    links = [(n, plain(x)) for n, x in re.findall(r'href="[^"]*downloadBbsFile\.do\?atchmnflNo=(\d+)"[^>]*>(.*?)</a>', t, re.S)]
    return reg, title, links

# 2015년 4월 지정 게시물 찾기
cands = {38346}
for kw in ("61개", "1,696", "2015년 상호출자제한", "상호출자·채무보증 제한 기업집단", "상호출자제한기업집단 61", "기업집단 61개 지정"):
    for page in range(1, 5):
        u = BASE + "selectBbsNttList.do?" + urllib.parse.urlencode({"bordCd": "3", "key": "12", "searchCtgry": "01,02", "searchCnd": "all", "searchKrwd": kw, "pageIndex": page})
        t = get(u).decode("utf-8", "replace")
        rows = re.findall(r'href="[^"]*selectBbsNttView\.do[^"]*nttSn=(\d+)[^"]*"[^>]*>(.*?)</a>', t, re.S)
        for sn, title in rows:
            title = plain(title)
            if 37500 <= int(sn) <= 39000 and "집단" in title:
                cands.add(int(sn)); print(f"  검색 '{kw}': {sn} {title[:70]}")
        time.sleep(0.5)
        if not rows: break
for sn in sorted(cands):
    reg, title, links = post(sn)
    print(f"  게시물 {sn} {reg} {title[:70]} | 첨부 {[(n, l[:50]) for n, l in links]}")
    if reg[:4] != "2015" or reg[5:7] not in ("04", "03") or "지정" not in title: continue
    all_text, names = "", []
    for i, label in links:
        data = get(BASE + f"downloadBbsFile.do?atchmnflNo={i}")
        ext = "hwp" if data.startswith(b"\xd0\xcf\x11\xe0") else None
        if ext is None and data.startswith(b"PK"):
            inner = zipfile.ZipFile(io.BytesIO(data)).namelist()
            ext = "xlsx" if any(n.startswith("xl/") for n in inner) else "hwpx" if any(n.startswith("Contents/") for n in inner) else "zip"
        try:
            for n, tx in texts(f"{i}.{ext}", data): all_text += tx + "\n"; names.append(n[-30:])
        except Exception as e:
            print(f"    첨부 {i} 읽기 실패: {type(e).__name__} {str(e)[:100]} 머리 {data[:8]!r} ({label[:60]})")
    ids = set(re.findall(r"(?<!\d)\d{6}-?\d{7}(?!\d)", all_text))
    flat = re.sub(r"[\s㈜]", "", all_text)
    print(f"  F2 2015 게시물 {sn} ({reg}): 읽은 파일 {len(names)}, 법인등록번호 {len(ids)}개, 글자 {len(all_text)} | F4 {sum(any(re.sub(r'\s', '', a) in flat for a in al) for al in F4)}/{len(F4)}")
