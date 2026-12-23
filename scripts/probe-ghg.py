"""[임시 연구 — 병합 금지] 자율 회차 4: 새 공개 자료 경로·약관 확인(내용 판정 아님).
온실가스 명세서 공개 자료(공공데이터포털 파일·온실가스종합정보센터)와 KRX Open API 파생·ELW 서비스 이용 가능 여부.
요청 간격 2.5초, 저장 없음, 키 값 출력 없음."""
import html, json, os, re, time, urllib.request, urllib.error

UA = "research-probe/0.1 (academic research)"

def get(url, headers=None, timeout=60):
    time.sleep(2.5)
    try:
        r = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA, **(headers or {})}), timeout=timeout)
        return r.status, r.headers.get("content-type", ""), r.read()
    except urllib.error.HTTPError as e:
        return e.code, "", e.read()[:2000]
    except Exception as e:
        return 0, "", repr(e)[:200].encode()

def text(b):
    s = b.decode("utf-8", "replace")
    s = re.sub(r"(?is)<(script|style).*?</\1>", " ", s)
    s = re.sub(r"(?s)<[^>]+>", " ", s)
    return re.sub(r"\s+", " ", html.unescape(s)).strip()

for u in ["https://www.data.go.kr/robots.txt", "https://www.gir.go.kr/robots.txt", "https://ngms.gir.go.kr/robots.txt"]:
    st, ct, b = get(u)
    print("==", u, st, ct, "\n", b.decode("utf-8", "replace")[:900])

for u in ["https://www.data.go.kr/data/15148894/fileData.do", "https://www.data.go.kr/data/15053947/fileData.do"]:
    st, ct, b = get(u)
    t = text(b)
    print("\n==", u, st, len(b))
    i = t.find("파일데이터 정보")
    print(t[max(0, i):max(0, i) + 3500])
    raw = b.decode("utf-8", "replace")
    for m in sorted(set(re.findall(r"(?:fn_fileDataDown|fileDetailObj\.\w+|atchFileId|fileDetailSn|publicDataDetailPk|uddi:)[^\s<>]{0,120}", raw)))[:40]:
        print("  >", m[:200])

for u in ["https://www.gir.go.kr/home/index.do?menuId=9", "https://www.gir.go.kr/home/main.do", "https://ngms.gir.go.kr/"]:
    st, ct, b = get(u)
    raw = b.decode("utf-8", "replace")
    print("\n==", u, st, len(b), text(b)[:1500])
    for h, a in re.findall(r'(?is)<a[^>]+href="([^"]+)"[^>]*>(.*?)</a>', raw):
        a = text(a.encode())
        if re.search("명세서|배출량|저작권|이용약관|공공누리|통계|로그인", a):
            print("  a", a[:60], "->", html.unescape(h)[:200])

key = os.environ.get("KRX_API_KEY", "")
for path in ["drv/eqsfu_stk_bydd_trd", "drv/eqkfu_ksq_bydd_trd", "drv/eqsop_bydd_trd", "etp/elw_bydd_trd", "sto/stk_bydd_trd"]:
    for d in (["20111031", "20161031", "20260930"] if path != "sto/stk_bydd_trd" else ["20110131"]):
        st, ct, b = get(f"https://data-dbg.krx.co.kr/svc/apis/{path}?basDd={d}", {"AUTH_KEY": key})
        try:
            rows = json.loads(b).get("OutBlock_1", [])
            print("KRX", path, d, st, len(rows), json.dumps(rows[:2], ensure_ascii=False)[:700])
            if path == "drv/eqsfu_stk_bydd_trd":
                names = {re.sub(r"\s+F\s+\d+.*", "", str(r.get("ISU_NM", ""))) for r in rows}
                print("   기초자산 수(이름 기준)", len(names))
            if path == "sto/stk_bydd_trd":
                print("   과거 이름 확인", [r.get("ISU_NM") for r in rows if r.get("ISU_CD") in ("000660", "011200", "005490", "006400")])
        except Exception:
            print("KRX", path, d, st, b[:200].decode("utf-8", "replace"))
        if st in (401, 403): break
