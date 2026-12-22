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
    ms = [m.start() for m in re.finditer(r"저작재산권|서면|공공누리|사전 별도 협의", b)]
    print(f"=== 저작권 정책 key={key} ({len(b)}자) ===\n", b[max(0, ms[0] - 300): ms[0] + 1600] if ms else "(관련 문구 없음)")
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

for sn in ("39722", "40748", "41915", "42416"):
    t = get(f"https://www.ftc.go.kr/www/selectBbsNttView.do?key=12&bordCd=3&nttSn={sn}")
    b = text(t)
    print(f"=== 게시물 {sn} ===")
    print("  머리:", cut(b, "지정", 200)[:300])
    print("  공공누리:", [b[max(0, m.start() - 40): m.start() + 120] for m in re.finditer(r"공공누리", b)][:3])
    links = re.findall(r'<a[^>]*href="([^"]*(?:[Dd]ownload)[^"]*)"[^>]*>(.*?)</a>', t, re.S)
    print("  첨부:", [(html.unescape(h)[-60:], text(x)[:80]) for h, x in links][:12])
    print("  파일 이름:", sorted(set(n.strip()[-90:] for n in re.findall(r"[^<>\"'\n=]{2,90}\.(?:hwpx?|pdf|xlsx?|zip)", html.unescape(t))))[:12])
    time.sleep(1)
