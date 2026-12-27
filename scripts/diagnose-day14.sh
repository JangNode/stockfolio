#!/bin/bash
# [점검용, 병합 금지] 2027-01-04 하루 전체와 그다음 날을 이어서 돌려 본다. 쓰기는 모두 그림자 표에만 남는다.
# 12-24~12-30·1-4 시세는 아직 없어 12-22·12-23의 실제 KRX 응답으로 대신한다(값은 연습용, 절차만 본다).
set +e -uo pipefail
export SHADOW_DIR=$PWD/.shadow SH_KRX_FROM=2026-12-24
export SH_KRX='{"2026-12-24":"2026-12-22","2026-12-28":"2026-12-23","2026-12-29":"2026-12-22","2026-12-30":"2026-12-23","2027-01-04":"2026-12-22"}'
FAIL=0
run() { # $1 기대(ok|fail), $2 맞출 시각, $3 명령(npm 스크립트 이름 또는 .ts 파일), 나머지는 환경변수
  local want=$1 at=$2 s=$3 cmd; shift 3
  case "$s" in *.ts) cmd="npx tsx --conditions=react-server $s";; *) cmd="npm run -s $s";; esac
  echo; echo "######## $s @ $at $*"
  env NY_NOW="$at" NODE_OPTIONS="--max-old-space-size=12288 --import=$PWD/scripts/diagnose-shadow-preload.mjs" "$@" $cmd 2>&1 | grep -v '^\[parquet-cache\] 20'
  local rc=${PIPESTATUS[0]} got=ok; [ "$rc" = 0 ] || got=fail
  if [ $got = "$want" ]; then echo "종료 코드 $rc (기대대로)"; else echo "종료 코드 $rc ★ 기대($want)와 다름"; FAIL=1; fi
}
rep() { node scripts/diagnose-shadow-report.mjs "$@"; }
prices() { # $1 맞출 시각, $2 시작 연도, $3 끝 연도 — 시장 국면 워크플로의 가격 갱신 단계
  run ok "$1" backfill:stock-daily-prices SKIP_EXISTING_DATES=true BACKFILL_YEAR_RANGE_START=$2 BACKFILL_YEAR_RANGE_END=$3
}

prices 2026-12-30T10:00:00+09:00 2026 2026
run ok 2027-01-02T06:00:00+09:00 scripts/diagnose-shadow-calendar.ts
rep "1-2 달력 갱신 뒤(12-30 가격은 아직 없음)"

echo; echo "== [가] 1-4 가격 갱신이 실패했을 때: FIP1C·SM3는 저장하지 않고 실패해야 한다"
run fail 2027-01-04T11:10:00+09:00 fip1c:signal
run fail 2027-01-04T11:36:00+09:00 sm3:daily
rep "가격 갱신 실패를 가정한 1-4 오전"

echo; echo "== [나] 1-4 정상 진행"
prices 2027-01-04T10:00:00+09:00 2026 2027
run ok 2027-01-04T10:01:00+09:00 market-regime
run ok 2027-01-04T10:00:00+09:00 kodex:sector-signal SH_HOT_END=2026-12-29
run ok 2027-01-04T11:10:00+09:00 fip1c:signal
run ok 2027-01-04T11:36:00+09:00 sm3:daily
rep "1-4 11:36 SM3 수동 실행 뒤"
run ok 2027-01-04T19:42:00+09:00 fip1c:virtual
run ok 2027-01-04T19:58:00+09:00 sm3:daily
rep "1-4 저녁 정규 실행까지 뒤(수동 실행과 겹침)"

echo; echo "== [다] 1-5: 1-4 종가로 체결이 기록되는 날. 같은 날 두 번씩 실행"
prices 2027-01-05T10:00:00+09:00 2026 2027
run ok 2027-01-05T10:01:00+09:00 market-regime
run ok 2027-01-05T11:36:00+09:00 sm3:daily
rep "1-5 SM3 첫 실행 뒤"
run ok 2027-01-05T19:58:00+09:00 sm3:daily
run ok 2027-01-05T19:42:00+09:00 fip1c:virtual
run ok 2027-01-05T20:42:00+09:00 fip1c:virtual
rep "1-5 두 번째 실행까지 뒤" check
echo; [ $FAIL = 0 ] && echo "연습 결과: 모든 단계가 기대대로" || echo "연습 결과: ★ 기대와 다른 단계 있음"
exit $FAIL
