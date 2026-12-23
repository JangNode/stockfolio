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
    end = max(j for j, l in enumerate(L) if ID.search(l)) + 1  # 목록 뒤의 다른 표(전년 값)가 선언 수를 덮지 않게 마지막 번호 줄까지만 읽는다
    while i < end:
        if re.fullmatch(r"\d{1,2}", L[i]) and i + 2 < len(L) and re.fullmatch(r"\d{1,3}", L[i + 2]) and L[i + 1] and not L[i + 1].startswith("□") and not ID.search(L[i + 1]) and not re.fullmatch(r"[\d,.\s\-]+", L[i + 1]):
            flush(); grp = sq(L[i + 1]); decl[grp] = int(L[i + 2]); i += 3; continue
        if re.fullmatch(r"\d{1,2}", L[i]) and i + 3 < len(L) and re.fullmatch(r"\d{1,3}", L[i + 3]) and all(x and not x.startswith("□") and not ID.search(x) and not re.search(r"[\d(),]", x) for x in (L[i + 1], L[i + 2])):
            flush(); grp = sq(L[i + 1] + L[i + 2]); decl[grp] = int(L[i + 3]); i += 4; continue  # 집단 이름이 두 줄로 나뉜 경우
        if grp:
            if L[i].startswith("□"): flush(); buf = re.sub(r"^□[^:：]*[:：]\s*\d*", "", L[i])
            else: buf += L[i]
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
        if year in (2016, 2017): rows, decl = parse_hwp_paren([r[0] for r in tbs[0][1]])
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
