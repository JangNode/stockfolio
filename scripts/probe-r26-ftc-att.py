# [임시 연구 — 병합 금지] 자율 회차 1: 공정위 지정 보도자료 첨부(2016·2018·2021·2022)에 소속회사 명단이 있는지 확인(docs/research/ftc-group-probe.md §3). 저장 없음.
import io, re, struct, time, urllib.request, zipfile, zlib
import olefile

def get(u):
    r = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "research-probe"}), timeout=60)
    return r.read()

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
    elif low.endswith(".zip"):
        z = zipfile.ZipFile(io.BytesIO(data))
        for n in z.infolist():
            fixed = n.filename if n.flag_bits & 0x800 else n.filename.encode("cp437").decode("cp949", "replace")
            yield from texts(fixed, z.read(n))
    else: print("    (읽지 않는 형식)", name, len(data))

F1 = ["한진해운", "현대증권", "지에스홈쇼핑", "롯데푸드", "씨제이오쇼핑"]
F4 = [["LG화학", "엘지화학"], ["LG전자", "엘지전자"], ["SK이노베이션", "에스케이이노베이션"], ["SK텔레콤", "에스케이텔레콤"], ["삼성전기"], ["삼성바이오로직스"], ["현대모비스"], ["기아"],
      ["GS리테일", "지에스리테일"], ["한화케미칼", "한화솔루션"], ["CJ제일제당", "씨제이제일제당"], ["두산중공업"], ["LS산전", "엘에스산전", "LS ELECTRIC", "엘에스일렉트릭"]]
posts = {"2016": [40247, 40248], "2018": [41442, 41443], "2021": [42776, 42777], "2022": [43890, 43893]}
for year, ids in posts.items():
    all_text = ""
    for i in ids:
        data = get(f"https://www.ftc.go.kr/www/downloadBbsFile.do?atchmnflNo={i}")
        head = data[:8]
        name = f"{i}.hwp" if head.startswith(b"\xd0\xcf\x11\xe0") else f"{i}.zip" if head.startswith(b"PK") else f"{i}.bin"
        try:
            for n, t in texts(name, data):
                all_text += t + "\n"
                print(f"  {year} 첨부 {i} {n[-60:]}: {len(data)}B, 글자 {len(t)}, '계열회사' {t.count('계열회사')}, '소속회사' {t.count('소속회사')}")
        except Exception as e:
            print(f"  {year} 첨부 {i} 읽기 실패: {type(e).__name__} {str(e)[:120]} 머리 {head!r}")
        time.sleep(1)
    flat = re.sub(r"[\s㈜]", "", all_text)
    has = lambda n: re.sub(r"\s", "", n) in flat
    if year == "2016": print(f"  F1 {year}: " + " ".join(f"{n}:{'○' if has(n) else '×'}" for n in F1))
    print(f"  F4 {year}: {sum(any(has(a) for a in al) for al in F4)}/{len(F4)} 미발견 {[al[0] for al in F4 if not any(has(a) for a in al)]}")
    for key in ("계열회사 현황", "소속회사 현황", "소속회사 명단", "계열회사 명단", "소속회사 목록"):
        for m in list(re.finditer(key, all_text))[:2]:
            print(f"    [{key}] …{all_text[m.start(): m.start() + 500]!r}")
    for key in ("삼성전기", "롯데푸드", "한진해운"):
        m = re.search(key, all_text)
        if m: print(f"    [주변 {key}] …{all_text[max(0, m.start() - 250): m.start() + 250]!r}")
