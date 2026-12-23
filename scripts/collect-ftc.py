# [임시 연구 — 병합 금지] 자율 연구: 공정위 연간 지정 게시물의 소속회사 명단 첨부 수집(docs/research/ftc-group-probe.md). 요청 간격 2초, 접속 실패 시 재시도 없이 거기서 멈춤. 명단 파일만 /tmp/ftc/keep에 남긴다.
import html, io, json, os, re, struct, sys, time, urllib.request, zipfile, zlib
import olefile, openpyxl, xlrd

BASE = "https://www.ftc.go.kr/www/"
POSTS = {2016: 39722, 2017: 40410, 2018: 40748, 2019: 41119, 2020: 41476, 2021: 41915, 2022: 42416, 2023: 42836, 2024: 43406, 2025: 46053, 2026: 47410}
OUT = "/tmp/ftc/keep"
last, n_req, n_bytes = 0.0, 0, 0

def get(u):
    global last, n_req, n_bytes
    time.sleep(max(0, last + 2.0 - time.time()))
    n_req += 1
    try:
        d = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "research-probe"}), timeout=90).read()
    finally:
        last = time.time()
    n_bytes += len(d)
    return d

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

def zname(n):
    if n.flag_bits & 0x800: return n.filename
    try: raw = n.filename.encode("cp437")
    except UnicodeEncodeError: return n.filename
    try: return raw.decode("utf-8")
    except UnicodeDecodeError: return raw.decode("cp949", "replace")

def tables(name, data):
    """(표 이름, 행 목록) — 행은 문자열 목록. HWP는 글 조각 하나가 한 행."""
    if data.startswith(b"\xd0\xcf\x11\xe0"):
        if olefile.OleFileIO(io.BytesIO(data)).exists("FileHeader"):
            yield name, [[x.strip()] for x in hwp_text(data).split("\n")]
        else:
            wb = xlrd.open_workbook(file_contents=data)
            for sh in wb.sheets():
                yield f"{name}#{sh.name}", [[str(v).strip() for v in sh.row_values(r)] for r in range(sh.nrows)]
    elif data.startswith(b"PK"):
        z = zipfile.ZipFile(io.BytesIO(data))
        names = z.namelist()
        if any(n.startswith("xl/") for n in names):
            wb = openpyxl.load_workbook(io.BytesIO(data), read_only=True, data_only=True)
            for ws in wb.worksheets:
                ws.reset_dimensions()
                yield f"{name}#{ws.title}", [["" if v is None else str(v).strip() for v in r] for r in ws.iter_rows(values_only=True)]
        elif any(n.startswith("Contents/") for n in names):
            yield name, [[x.strip()] for n in names if re.match(r"Contents/section\d+\.xml", n) for x in re.sub(r"<[^>]+>", "", z.read(n).decode("utf-8", "replace").replace("</hp:p>", "\n")).split("\n")]
        else:
            for n in z.infolist():
                try: yield from tables(name + "/" + zname(n), z.read(n))
                except Exception as e: print(f"    zip 항목 읽기 실패 {type(e).__name__} {str(e)[:80]!r}")

ID = re.compile(r"(?<!\d)\d{6}-?\d{7}(?!\d)")
def nids(rows): return len({m.group().replace("-", "") for r in rows for c in r for m in ID.finditer(c)})

def main():
    os.makedirs(OUT, exist_ok=True)
    meta = []
    for year, sn in POSTS.items():
        page = get(BASE + f"selectBbsNttView.do?key=12&bordCd=3&nttSn={sn}").decode("utf-8", "replace")
        plain = lambda t: html.unescape(re.sub(r"\s+", " ", re.sub(r"(?s)<[^>]+>", " ", t))).strip()
        reg = re.search(r"등록 ?: ?(\d{4}-\d\d-\d\d)", plain(page)).group(1)
        links = [(i, plain(x)) for i, x in re.findall(r'href="[^"]*downloadBbsFile\.do\?atchmnflNo=(\d+)"[^>]*>(.*?)</a>', page, re.S)]
        print(f"== {year} 게시물 {sn} 등록 {reg} 첨부 {[(i, l[:60]) for i, l in links]}", flush=True)
        score = lambda l: (re.search(r"\.(xlsx?|zip)", l) is not None) * 4 + (re.search(r"별첨|붙임|명단|계열|소속", l) is not None) * 2 - (re.search(r"\.pdf", l) is not None) * 8
        got = False
        for i, label in sorted(links, key=lambda x: -score(x[1])):
            if ".pdf" in label: continue
            data = get(BASE + f"downloadBbsFile.do?atchmnflNo={i}")
            try: tb = list(tables(i, data))
            except Exception as e:
                print(f"  첨부 {i} 읽기 실패 {type(e).__name__} {str(e)[:80]!r} 머리 {data[:8]!r}"); continue
            best = max(tb, key=lambda t: nids(t[1]), default=(None, []))
            total = nids([r for _, rows in tb for r in rows])
            print(f"  첨부 {i}: {len(data)}B 표 {[(t.encode('utf-8','replace').decode()[-40:], len(r), nids(r)) for t, r in tb][:12]} 법인등록번호 합 {total}")
            if total >= 1000:
                open(f"{OUT}/{year}_{i}.bin", "wb").write(data)
                meta.append({"year": year, "nttSn": sn, "published": reg, "atchmnflNo": i, "label": label, "bytes": len(data)})
                json.dump(meta, open(f"{OUT}/meta.json", "w"), ensure_ascii=False)
                rows = best[1]
                k = next(j for j, r in enumerate(rows) if any(ID.search(c) for c in r))
                for j in range(max(0, k - 25), min(len(rows), k + 45)): print(f"    {j:5d} {' | '.join(rows[j])[:150]}")
                got = True
                break
        if not got: print(f"  {year}: 명단 첨부를 찾지 못함")
    print(f"요청 {n_req}건 · 받은 바이트 {n_bytes} · 저장 {sum(m['bytes'] for m in meta)}B / {len(meta)}개 연도")

try: main()
except OSError as e:
    print(f"접속 실패(재시도 없음, 여기서 멈춤): {e} — 요청 {n_req}건")
