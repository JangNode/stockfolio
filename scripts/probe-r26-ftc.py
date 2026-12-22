# [임시 연구 — 병합 금지] 자율 회차 1: 공정위 지정 보도자료의 접근·약관(F0)·첨부 구성 확인. 첨부 본문은 받지 않는다(파일 이름만).
import html, re, time, urllib.parse, urllib.request

def get(u):
    r = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "research-probe"}), timeout=30)
    return r.read().decode("utf-8", "replace")

def text(t):
    t = re.sub(r"(?is)<(script|style)[^>]*>.*?</\1>", " ", t)
    return html.unescape(re.sub(r"\s+", " ", re.sub(r"(?s)<[^>]+>", " ", t))).strip()

def cut(b, key, n=900):
    i = b.find(key)
    return b[max(0, i - 100): i + n] if i >= 0 else "(없음)"

for key in ("520", "450"):
    b = text(get(f"https://www.ftc.go.kr/www/contents.do?key={key}"))
    print(f"=== 저작권 정책 key={key} ===\n", cut(b, "저작권", 0), "\n", b[b.find("저작권 정책") + 3000: b.find("저작권 정책") + 5200] if key == "520" else cut(b, "서면", 700))
    for m in list(re.finditer(r"자동|크롤|로봇|수집", b))[:5]:
        print("  …", b[max(0, m.start() - 120): m.start() + 200])
    time.sleep(1)

seen = []
for kw in ("상호출자제한기업집단 지정", "공시대상기업집단", "대기업집단 지정"):
    u = "https://www.ftc.go.kr/www/selectBbsNttList.do?" + urllib.parse.urlencode({"bordCd": "3", "key": "12", "searchCtgry": "01,02", "searchCnd": "all", "searchKrwd": kw, "pageUnit": "100"})
    t = get(u)
    rows = re.findall(r'href="([^"]*selectBbsNttView\.do[^"]*nttSn=(\d+)[^"]*)"[^>]*>(.*?)</a>', t, re.S)
    print(f"=== 목록 '{kw}': {len(rows)}건 ===")
    for href, sn, title in rows:
        title = text(title)
        if "지정" in title and "집단" in title and sn not in [s for s, _, _ in seen]:
            seen.append((sn, title, html.unescape(href)))
    time.sleep(1)
for sn, title, _ in sorted(seen, key=lambda x: int(x[0]))[:60]:
    print(f"  {sn} {title[:80]}")

annual = [x for x in sorted(seen, key=lambda x: int(x[0])) if re.search(r"(20\d\d|올해).{0,40}(지정)", x[1]) and "집단" in x[1]]
for sn, title, href in (annual[:2] + annual[-2:]):
    t = get(urllib.parse.urljoin("https://www.ftc.go.kr/www/", href))
    b = text(t)
    files = [text(x) for x in re.findall(r"<a[^>]*download[^>]*>(.*?)</a>", t, re.S | re.I)]
    names = sorted(set(re.findall(r"[^<>\"'\n]{2,80}\.(?:hwpx?|pdf|xlsx?|zip)", t)))
    print(f"=== 게시물 {sn} {title[:70]} ===")
    print("  등록일:", cut(b, "등록일", 30)[100:160])
    print("  공공누리:", cut(b, "공공누리", 200))
    print("  첨부 이름:", [html.unescape(n).strip()[-80:] for n in names][:12], files[:6])
    time.sleep(1)
