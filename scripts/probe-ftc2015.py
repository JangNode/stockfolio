# [임시 연구 — 병합 금지] 받은 2015년 XLS의 구조 확인(F2: 소속회사 전체 명단이 있는가). 외부 요청 0.
import re, xlrd
wb = xlrd.open_workbook("/tmp/ftc2015.xls")
ids, text = set(), []
for sh in wb.sheets():
    print(f"== 시트 {sh.name!r} {sh.nrows}행 x {sh.ncols}열")
    for r in range(sh.nrows):
        line = " | ".join(str(v).strip() for v in sh.row_values(r))
        text.append(line)
        ids.update(re.findall(r"(?<!\d)\d{6}-?\d{7}(?!\d)", line))
        if r < 25 or r >= sh.nrows - 5: print(f"{r:4d} {line[:220]}")
flat = re.sub(r"[\s㈜]|\(주\)", "", "".join(text))
known = ["한진해운", "현대증권", "롯데푸드", "LG화학", "엘지화학", "SK텔레콤", "에스케이텔레콤", "삼성전기", "현대모비스", "기아자동차", "지에스리테일", "GS리테일", "한화케미칼", "두산중공업", "씨제이제일제당", "CJ제일제당", "엘에스산전", "LS산전"]
print(f"법인등록번호 {len(ids)}개, 글자 {len(flat)}, 알려진 계열사 발견: {[k for k in known if k in flat]}")
