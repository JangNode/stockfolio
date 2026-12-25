"""[임시 점검 — 병합 금지] KRX Open API 종료 공지 주간 확인(PROTOCOL §9-17-4, docs/research/krx-eol.md §5). 키 사용 0.
첫 화면 1장을 읽어 종료 안내 문구와 최근 공지 제목을 아는 내용과 견준다. 바뀐 공지만 본문을 읽는다(간격 5초, 접속이 끊기면 재시도 없이 멈춤).
마지막 줄 "KRXEOL_WATCH 변화 없음 | 변화 있음 … | 확인 못 함 …"으로 판정한다. 바뀌면 KNOWN_*을 새 내용으로 고친다."""
import html, re, sys, time, urllib.error, urllib.request

K, UA = "https://openapi.krx.co.kr", "research-probe/0.1 (academic research)"
MAIN, DETAIL = "/contents/OPP/MAIN/main/index.cmd", "/contents/OPP/COMM/notice/OPPCOMM001_S2.cmd?bbsSeq={}"
# 2026-12-26 확인한 내용
KNOWN_TEXT = ["2027년 1분기 경", "구체적인 일정은 추후 안내", "기존 인증키의 기간 연장은 가능"]
KNOWN_SEQ = {"6": "회원제 운영 범위 변경 및 Open API 서비스 종료 안내", "5": "KRX Open API 미제공 데이터에 대한 안내", "4": "OpenAPI 홈페이지 작업 공지 안내"}

def get(path):
    time.sleep(5)
    try:
        r = urllib.request.urlopen(urllib.request.Request(K + path, headers={"User-Agent": UA}), timeout=60)
        return r.status, r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e: return e.code, ""
    except Exception as e: print("접속 실패:", repr(e)[:160]); return 0, ""
def text(s):
    s = re.sub(r"(?is)<(script|style).*?</\1>|<!--.*?-->", " ", s)
    s = re.sub(r"(?i)</(p|div|tr|li|dt|dd|h\d|th|td)>|<br\s*/?>", "\n", s)
    return re.sub(r"\s*\n\s*", "\n", re.sub(r"[ \t\r]+", " ", html.unescape(re.sub(r"(?s)<[^>]+>", " ", s)))).strip()
def end(msg): print("KRXEOL_WATCH " + msg); sys.exit(0)

st, rob = get("/robots.txt")
if st == 200 and re.search(r"(?im)^\s*disallow:\s*/(contents\S*)?\s*$|claudebot|gptbot|anthropic", rob): end(f"확인 못 함: robots.txt가 막음\n{rob[:800]}")
st, h = get(MAIN)
if not h: end(f"확인 못 함: 첫 화면 HTTP {st}")
t = text(h)
i = t.find("일원화됨에 따라"); part = t[max(0, i - 120):i + 700] if i >= 0 else ""
seqs = list(dict.fromkeys(re.findall(r"OPPCOMM001_S2\.cmd\?bbsSeq=(\d+)", h)))
j = t.find("공지사항\n이전"); print("종료 안내 문구:\n" + (part or "(없음)")); print("최근 공지:", seqs, "|", t[j:j + 260].replace("\n", " / ") if j >= 0 else "(목록 위치 못 찾음)")
change = [f"문구 없음: {k}" for k in KNOWN_TEXT if k not in t] + [f"새 공지 {s}" for s in seqs if s not in KNOWN_SEQ]
for s in [x for x in seqs if x not in KNOWN_SEQ or ("--read" in sys.argv and x == "6")][:3]:
    st, d = get(DETAIL.format(s)); d = text(d); a = d.find("공지사항", d.find("데이터 분배") + 1)
    print(f"\n---- 공지 {s} HTTP {st}\n{d[max(a, 0):max(a, 0) + 3500]}")
end("변화 있음 — " + "; ".join(change) if change else "변화 없음")
