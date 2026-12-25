"""[임시 점검 — 병합 금지] KRX Open API 종료 대응(PROTOCOL §9-17, docs/research/krx-eol.md): 공공데이터포털 금융위원회 시세 API 안내 화면·활용자 가이드와 KRX Open API 공지 화면만 읽는다.
키 사용 0, 자료 값 요청 0. 포털 간격 25초, 접속이 끊기면 그 사이트는 재시도 없이 멈춤. 이용허락범위를 먼저 읽고, 공공누리 1유형·제한 없음일 때만 가이드 문서를 받는다. 받은 것은 /tmp/krxeol/keep → Storage research/krx-eol/spec/."""
import html, io, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request, zipfile

UA, KEEP = "research-probe/0.1 (academic research)", "/tmp/krxeol/keep"
os.makedirs(KEEP, exist_ok=True)
last, dead = {}, set()
def get(u, gap):
    h = urllib.parse.urlparse(u).netloc
    if h in dead: return 0, b"", {}
    time.sleep(max(0, last.get(h, 0) + gap - time.time()))
    try:
        r = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": UA}), timeout=90); return r.status, r.read(), dict(r.headers)
    except urllib.error.HTTPError as e: return e.code, b"", {}
    except Exception as e: print("접속 실패 — 이 사이트는 멈춤:", h, repr(e)[:160]); dead.add(h); return 0, b"", {}
    finally: last[h] = time.time()
def text(s):
    s = re.sub(r"(?is)<(script|style).*?</\1>|<!--.*?-->", " ", s)
    s = re.sub(r"(?i)</(p|div|tr|li|dt|dd|h\d|th|td|option)>|<br\s*/?>", "\n", s)
    return re.sub(r"\s*\n\s*", "\n", re.sub(r"[ \t\r]+", " ", html.unescape(re.sub(r"(?s)<[^>]+>", " ", s)))).strip()
def docx(b):
    x = zipfile.ZipFile(io.BytesIO(b)).read("word/document.xml").decode("utf-8")
    x = re.sub(r"</w:tc>", " | ", x); x = re.sub(r"</w:tr>|</w:p>(?!\s*</w:tc>)", "\n", x)
    return re.sub(r"\n\s*\n+", "\n", re.sub(r"[ \t]+", " ", html.unescape(re.sub(r"<[^>]+>", "", x))))

P = "https://www.data.go.kr"
for pk in sys.argv[1:]:
    st, b, _ = get(f"{P}/data/{pk}/openapi.do", 25); h = b.decode("utf-8", "replace"); t = text(h)
    if not b: print(f"\n######## {pk} 화면 {st} 못 읽음"); continue
    open(f"{KEEP}/page_{pk}.html", "wb").write(b)
    lic = re.search(r"이용허락범위\s*\n?\s*([^\n]{1,80})", t); lic = lic.group(1).strip() if lic else ""
    title = re.search(r"(?is)<title>(.*?)</title>", h); meta = re.search(r'(?is)<meta\s+name="description"\s+content="([^"]*)"', h)
    print(f"\n######## {pk} 화면 {st} {len(b)}B · 제목 [{html.unescape(title.group(1)).strip() if title else '-'}] · 이용허락범위 [{lic}]")
    print("  이용허락 그림:", sorted(set(re.findall(r"(?:alt|title)=\"([^\"]*(?:공공누리|출처표시|유형|이용허락)[^\"]*)\"", h)))[:8])
    print("  설명:", html.unescape(meta.group(1))[:1500] if meta else "-")
    i = max(t.find("오픈API 정보"), t.find("OpenAPI 정보"), 0); print("  ---- 본문\n" + t[i:i + 6500])
    sw = re.search(r"swaggerJson\s*=\s*`(\{.*?\})`", h, re.S) or re.search(r"swaggerJson\s*=\s*(\{.*?\});", h, re.S)
    if sw:
        try:
            j = json.loads(sw.group(1)); print("  ---- 명세", j.get("host"), j.get("basePath"), j.get("schemes"))
            for path, m in j.get("paths", {}).items():
                for k, v in m.items():
                    if isinstance(v, dict): print("   ", k.upper(), path, "|", v.get("summary"), "|", (v.get("description") or "")[:300], "| 요청", [q.get("name") for q in v.get("parameters", [])])
        except Exception as e: print("  명세 읽기 실패", repr(e)[:120])
    names = list(dict.fromkeys(re.findall(r"[^\s<>\"']+\.(?:docx|hwpx?|zip|pdf)", h)))
    fs = list(dict.fromkeys(re.findall(r"fn_fileDownload\('([^']+)'\s*,\s*'([^']+)'", h) + [(m.group(1), m.group(2)) for m in re.finditer(r"atchFileId=([A-Za-z0-9_]+)(?:&amp;|&|\\u0026)fileDetailSn=(\d+)", h)]))
    print("  참고문서", names[:4], fs[:3])
    if not re.search(r"제한\s*없음|제\s*1\s*유형|1유형|출처\s*표시(?!.*(금지))", lic): print("  이용허락범위가 1유형·제한 없음으로 확인되지 않아 문서를 받지 않음"); continue
    for fid, sn in fs[:1]:
        st, d, hd = get(f"{P}/cmm/cmm/fileDownload.do?atchFileId={fid}&fileDetailSn={sn}&insertDataPrcus=N", 25)
        print(f"  받은 문서 {st} {len(d)}B {hd.get('Content-Type')} {urllib.parse.unquote(hd.get('Content-Disposition', ''))[:160]}")
        if not d: continue
        open(f"{KEEP}/guide_{pk}.bin", "wb").write(d)
        if d[:2] != b"PK": print("  문서 형식 아님"); continue
        try: x = docx(d)
        except Exception as e: print("  본문 읽기 실패", repr(e)[:150]); continue
        open(f"{KEEP}/guide_{pk}.txt", "w").write(x); print(f"  본문 {len(x)}자\n<<<DOC {pk}\n{x}\nDOC>>>")

K = "https://openapi.krx.co.kr"
st, b, _ = get(f"{K}/robots.txt", 5); rob = b.decode("utf-8", "replace"); print(f"\n######## KRX Open API robots.txt {st} {len(b)}B\n{rob[:1500]}")
star = re.search(r"(?is)user-agent:\s*\*(.*?)(?=user-agent:|\Z)", rob) if re.search(r"(?i)user-agent", rob) else None
deny = re.findall(r"(?im)^\s*disallow:\s*(\S+)", star.group(1)) if star else []
if "/" in deny or any("/contents".startswith(d.rstrip("*")) and d != "" for d in deny if d.startswith("/c")) or re.search(r"(?i)claudebot|gptbot|anthropic", rob): print("  막힌 경로이거나 AI 수집기 금지 — 화면을 읽지 않음"); sys.exit(0)
st, b, _ = get(f"{K}/contents/OPP/MAIN/main/index.cmd", 5); h = b.decode("utf-8", "replace"); open(f"{KEEP}/krx_main.html", "wb").write(b)
print(f"######## KRX Open API 첫 화면 {st} {len(b)}B\n{text(h)[:5000]}\n  ---- 공지 관련 주소")
for m in list(dict.fromkeys(re.findall(r"[\"'(]([^\"'()\s]*(?:notice|NOTICE|OPPINFO|BBS|bbs|popup|POP|board)[^\"'()\s]*)", h)))[:40]: print("   ", m[:200])
