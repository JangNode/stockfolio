# [임시 연구 — 병합 금지] 저장해 둔 공정위 명단 파일(/tmp/ftc/files)을 (연도, 기업집단, 회사명, 법인등록번호)로 읽는다. 외부 요청 0.
import importlib.util, json, re, glob, os, sys
spec = importlib.util.spec_from_file_location("cf", os.path.join(os.path.dirname(os.path.abspath(__file__)), "collect-ftc.py"))
cf = importlib.util.module_from_spec(spec); sys.modules["cf"] = cf
src = open(spec.origin, encoding="utf-8").read().split("\ntry: main()")[0]
exec(compile(src, spec.origin, "exec"), cf.__dict__)
import xlrd

ID = re.compile(r"(?<!\d)(\d{6})-?(\d{7})(?!\d)")
def sq(s): return re.sub(r"\s", "", s)

def parse_2015(path):
    wb = xlrd.open_workbook(path)
    rows, decl = [], {}
    sh = wb.sheet_by_name("2")
    for r in range(3, sh.nrows):
        v = sh.row_values(r)
        name, jid, grp = str(v[5]).strip(), v[6], str(v[7]).strip()
        jid = str(int(jid)).zfill(13) if isinstance(jid, float) else re.sub(r"\D", "", str(jid))
        if name and len(jid) == 13: rows.append((grp, name, jid))
    s1 = wb.sheet_by_name("1")
    for r in range(3, s1.nrows):
        v = s1.row_values(r)
        for a, b in ((1, 3), (5, 7)):
            if str(v[a]).strip() and isinstance(v[b], float) and "합" not in str(v[a]): decl[sq(str(v[a]))] = int(v[b])
    return rows, decl

def parse_hwp_paren(lines):
    start = max(i for i, l in enumerate(lines) if "소속회사명(법인등록번호)" in sq(l))
    while "소속회사명(법인등록번호)" not in sq(lines[start]): start -= 1
    first = next(i for i, l in enumerate(lines) if "소속회사명(법인등록번호)" in sq(l) and i > len(lines) * 0.3)
    rows, decl, grp, buf = [], {}, None, ""
    i = first + 1
    def flush():
        nonlocal buf
        pos = 0
        for m in re.finditer(r"\(\s*(\d{6})-?(\d{7})\s*\)", buf):
            name = buf[pos:m.start()].strip(" ,·\n"); pos = m.end()
            rows.append((grp, name, m.group(1) + m.group(2)))
        buf = ""
    L = [l.strip() for l in lines]
    while i < len(L):
        if re.fullmatch(r"\d{1,2}", L[i]) and i + 2 < len(L) and re.fullmatch(r"\d{1,3}", L[i + 2]) and L[i + 1] and not re.search(r"[\d(□,]", L[i + 1]):
            flush(); grp = sq(L[i + 1]); decl[grp] = int(L[i + 2]); i += 3; continue
        if grp and not L[i].startswith("□"): buf += L[i]
        elif grp: flush()
        i += 1
    flush()
    return rows, decl

def parse_2018(lines):
    rows, decl, grp, prev = [], {}, None, ""
    for l in (x.strip() for x in lines):
        m = re.fullmatch(r"(\d{1,2})\s*\.\s*(.+?)\s*\(\s*(\d+)\s*개\s*\)", l)
        if m: grp = sq(m.group(2)); decl[grp] = int(m.group(3)); prev = ""; continue
        m = ID.fullmatch(l)
        if m and grp: rows.append((grp, prev, m.group(1) + m.group(2))); prev = ""; continue
        if l: prev = l
    return rows, decl

def parse_xlsx(tbs):
    name, rows_ = max(tbs, key=lambda t: cf.nids(t[1]))
    hdr = next(j for j, r in enumerate(rows_) if any("법인등록번호" in sq(c) for c in r) and any("집단" in sq(c) for c in r))
    H = [sq(c) for c in rows_[hdr]]
    gi = next(i for i, c in enumerate(H) if "집단" in c)
    ii = next(i for i, c in enumerate(H) if "법인등록번호" in c)
    di = next((i for i, c in enumerate(H) if "전체" in c), None)
    ni = [i for i, c in enumerate(H) if i not in (gi, ii) and re.search(r"회사명|명단|회사\s*명|소속회사$", c)]
    print(f"    표 {name[-50:]} 머리 {H} 이름 열 {ni}")
    rows, decl, grp = [], {}, None
    for r in rows_[hdr + 1:]:
        r = r + [""] * (len(H) - len(r))
        if sq(r[gi]): grp = sq(r[gi])
        nm = next((r[i].strip() for i in ni if r[i].strip() and not re.fullmatch(r"[\d.]+", r[i].strip())), "")
        jid = re.sub(r"\D", "", r[ii].split(".")[0])
        if grp and nm and len(jid) == 13:
            rows.append((grp, nm, jid))
            if di is not None and re.fullmatch(r"\d+(\.0)?", r[di].strip()): decl[grp] = int(float(r[di]))
    return rows, decl

out = {}
for path in sorted(glob.glob("/tmp/ftc/files/*")):
    year = int(os.path.basename(path).split("_")[0])
    print(f"== {year} {os.path.basename(path)}")
    if year == 2015: rows, decl = parse_2015(path)
    else:
        tbs = list(cf.tables(str(year), open(path, "rb").read()))
        if year in (2016, 2017):
            L = [r[0].strip() for r in tbs[0][1]]
            marks = [i for i, l in enumerate(L) if "소속회사명(법인등록번호)" in sq(l)]
            heads = [i for i, l in enumerate(L) if "계열회사" in l and "현황" in l]
            print(f"    [디버그] 줄 {len(L)} 표식 {marks} 현황 제목 {[(i, L[i][:40]) for i in heads]}")
            for i in marks[:2] + marks[-1:]: print(f"    [디버그 {i}] " + " / ".join(x[:30] for x in L[max(0, i - 6):i + 12]))
            idl = [i for i, l in enumerate(L) if ID.search(l)]
            print(f"    [디버그] 번호 있는 줄 {len(idl)}: 처음 {idl[:3]} 끝 {idl[-3:]}")
            trip = [(i, L[i], L[i + 1], L[i + 2]) for i in range(len(L) - 2) if re.fullmatch(r"\d{1,2}", L[i]) and re.fullmatch(r"\d{1,3}", L[i + 2]) and L[i + 1] and not re.search(r"[\d(□,]", L[i + 1])]
            print(f"    [디버그] 머리 후보 {len(trip)}: " + " ".join(f"{t[0]}:{t[1]}.{t[2]}={t[3]}" for t in trip))
            rows, decl = parse_hwp_paren(L)
        elif year == 2018: rows, decl = parse_2018([r[0] for r in tbs[0][1]])
        else: rows, decl = parse_xlsx(tbs)
    cnt = {}
    for g, n, j in set((g, "", j) for g, n, j in rows): cnt[g] = cnt.get(g, 0) + 1
    bad = {g: (cnt.get(g, 0), d) for g, d in decl.items() if cnt.get(g, 0) != d}
    extra = [g for g in cnt if g not in decl]
    ids = len({j for _, _, j in rows}); noname = sum(1 for _, n, _ in rows if not n or len(n) > 60)
    print(f"    행 {len(rows)} · 고유 법인등록번호 {ids} · 집단 {len(cnt)} (선언 {len(decl)}, 선언 합 {sum(decl.values())}) · 선언과 다른 집단 {len(bad)} {dict(list(bad.items())[:12])} · 선언 없는 집단 {extra[:8]} · 이름 이상 {noname}")
    print("    예:", rows[:2], rows[-2:])
    out[year] = rows
json.dump(out, open("/tmp/ftc/parsed.json", "w", encoding="utf-8"), ensure_ascii=False)
