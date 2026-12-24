# [임시 연구 — 병합 금지] 동반성장지수 평가결과 보도자료 13건(2013~2025년도)과 첨부를 정책브리핑에서 한 번씩만 받는다(docs/research/wwg-probe.md W1). 간격 4초, 접속 실패 시 재시도 없이 멈춤.
import html, importlib.util, io, json, os, re, sys, time, urllib.request
spec = importlib.util.spec_from_file_location("cf", os.path.join(os.path.dirname(os.path.abspath(__file__)), "collect-ftc.py"))
cf = importlib.util.module_from_spec(spec); sys.modules["cf"] = cf
exec(compile(open(spec.origin, encoding="utf-8").read().split("\ntry: main()")[0], spec.origin, "exec"), cf.__dict__)
import pypdf

POSTS = {2013: 155970678, 2014: 156061611, 2015: 156139749, 2016: 156212050, 2017: 156277359, 2018: 156338426, 2019: 156409837,
         2020: 156471204, 2021: 156526850, 2022: 156590753, 2023: 156653931, 2024: 156724419, 2025: 156788730}
OUT, BASE, GAP = "/tmp/wwg/keep", "https://www.korea.kr", 4.0
ORDER = ["hwpx", "hwp", "pdf"]
last = 0.0
def get(u):
    global last
    time.sleep(max(0, last + GAP - time.time()))
    try: return urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "research-probe/0.1 (academic research)"}), timeout=60).read()
    finally: last = time.time()
def plain(s):
    s = re.sub(r"(?is)<(script|style).*?</\1>|<!--.*?-->", " ", s)
    s = re.sub(r"(?i)<br\s*/?>|</(p|div|tr|li|td|dd|dt|h\d)>", "\n", s)
    return re.sub(r"\n\s*\n+", "\n", re.sub(r"[ \t\r]+", " ", html.unescape(re.sub(r"(?s)<[^>]+>", " ", s)))).strip()
def body(name, d):
    if d.startswith(b"%PDF"): return "\n".join((p.extract_text() or "") for p in pypdf.PdfReader(io.BytesIO(d)).pages)
    return "\n".join(" ".join(r) for _, rows in cf.tables(name, d) for r in rows)

os.makedirs(OUT, exist_ok=True)
meta, total, nreq = [], 0, 0
try:
    for y, nid in POSTS.items():
        h = get(f"{BASE}/briefing/pressReleaseView.do?newsId={nid}").decode("utf-8", "replace"); nreq += 1
        t = plain(h); s = max(t.rfind("콘텐츠 영역"), 0)
        d = re.search(r"20\d\d\.\d\d\.\d\d", t[s:]); lic = re.search(r"[^\n]*공공누리[^\n]*(?:\n[^\n]*){0,2}", t[s:])
        open(f"{OUT}/{y}_page.txt", "w", encoding="utf-8").write(t[s:]); total += len(t[s:].encode())
        links = list(dict.fromkeys(html.unescape(m) for m in re.findall(r'href="([^"]*/common/download\.do\?[^"]+)"', h)))
        names = [n.strip() for n in re.findall(r"(?m)^\s*(.+?\.(?:hwpx|hwp|pdf|xlsx|xls|zip|jpe?g|png|docx?|pptx?))\s*$", t[s:], re.I)]
        print(f"\n##### {y}년도 newsId={nid} 날짜 {d and d.group(0)} 글 {len(t[s:])}자 · 이용 조건: {re.sub(chr(10), ' ', lic.group(0))[:130] if lic else '문구 없음'}")
        print(f"  첨부 이름 {names} · 링크 {len(links)}")
        pick = {}
        if len(names) == len(links):
            for n, u in zip(names, links):
                b, e = n.rsplit(".", 1); e = e.lower()
                if e in ORDER and (b not in pick or ORDER.index(e) < ORDER.index(pick[b][0])): pick[b] = (e, u)
        else: print("  이름 수와 링크 수가 다름 — 첨부 받지 않음")
        files = []
        for i, (b, (e, u)) in enumerate(pick.items()):
            data = get(BASE + u if u.startswith("/") else u); nreq += 1
            fn = f"{y}_{i}.{e}"; open(f"{OUT}/{fn}", "wb").write(data); total += len(data); files.append({"file": fn, "name": f"{b}.{e}", "bytes": len(data)})
            if total > 19 * 1048576: raise SystemExit("새 자료 19 MiB 초과 — 멈춤")
            try: x = body(fn, data)
            except Exception as ex: print(f"  {fn} 글자 추출 실패 {ex!r:.150}"); continue
            open(f"{OUT}/{fn}.txt", "w", encoding="utf-8").write(x)
            L = [re.sub(r"\s+", " ", l).strip() for l in x.split("\n")]; L = [l for l in L if l]
            k = [j for j, l in enumerate(L) if l.count(",") + l.count("，") + l.count("、") + l.count("·") >= 6 and re.search("삼성|현대|롯데|엘지|LG|SK|포스코", l)]
            print(f"  {fn} '{b[:50]}' {len(data)}B 글자 {len(x)} · 이름이 많은 줄 {len(k)}")
            show = sorted({m for j in k for m in range(max(0, j - 3), min(len(L), j + 2))})
            for m in show[:40]: print(f"    {m}: {L[m][:420]}")
        meta.append({"year": y, "newsId": nid, "date": d and d.group(0), "files": files})
except Exception as e: print("중단:", repr(e)[:200])
json.dump(meta, open(f"{OUT}/meta.json", "w"), ensure_ascii=False)
print(f"\n요청 {nreq}건 · {total / 1048576:.2f} MiB · 연도 {len(meta)}개")
