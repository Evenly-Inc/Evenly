#!/usr/bin/env bash
# Uses the real iPhone app in a simulator: join a friend, chat, and open the app again. Needs a Mac.
#   test/ios.sh some-word
set -eu; cd "$(dirname "$0")/.."
W=$1; P=app.evenly; mkdir -p shots; rm -f mia.log
(cd ios && xcodebuild -quiet -project Evenly.xcodeproj -scheme Evenly -configuration Debug -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' -derivedDataPath build-sim ARCHS="$(uname -m)" CODE_SIGNING_ALLOWED=NO build)
ID=$(xcrun simctl list devices available | grep -m1 -E '^ +iPhone' | grep -oE '[0-9A-F-]{36}'); xcrun simctl boot "$ID"; xcrun simctl bootstatus "$ID" -b > /dev/null
xcrun simctl install "$ID" ios/build-sim/Build/Products/Debug-iphonesimulator/Evenly.app
shot() { xcrun simctl io "$ID" screenshot "shots/ios-$1.png" > /dev/null 2>&1 || true; }
run() {
  SIMCTL_CHILD_EVENLY_TEST="$1" xcrun simctl launch --terminate-running-process --stdout="$PWD/ios.out" --stderr="$PWD/ios.err" "$ID" $P; sleep 8
  xcrun simctl spawn "$ID" launchctl list | grep -q "$P" || { echo "FAILED  the app closed by itself"; crash; exit 1; }
}
crash() {
  shot failed; echo "--- what the app printed"; cat ios.out ios.err 2>/dev/null | tail -30
  echo "--- system log"; xcrun simctl spawn "$ID" log show --last 1m --style compact --predicate 'process == "Evenly" OR (eventMessage CONTAINS "app.evenly" AND eventMessage CONTAINS[c] "exit")' 2>/dev/null | cut -c1-330 | tail -45
  F=; for _ in $(seq 1 45); do F=$(find ~/Library/Logs/DiagnosticReports "$HOME/Library/Developer/CoreSimulator/Devices/$ID/data/Library/Logs" -name 'Evenly*.ips' 2>/dev/null | head -1); [ -n "$F" ] && break; sleep 1; done
  echo "--- crash report: ${F:-none}"; [ -z "$F" ] || python3 - "$F" <<'PY'
import json,sys
t=open(sys.argv[1]).read().split('\n',1);d=json.loads(t[1]);print(json.dumps(d.get('exception')),json.dumps(d.get('termination')),json.dumps(d.get('asi')));im=d['usedImages']
th=d['threads'][d.get('faultingThread',0)];print('thread',th.get('name'),th.get('queue'))
for f in th['frames'][:28]:print('  ',im[f['imageIndex']].get('name'),f.get('symbol'),f.get('symbolLocation'),f.get('sourceFile'),f.get('sourceLine'))
print(json.dumps(d.get('lastExceptionBacktrace'))[:1500])
PY
}
mia() { for _ in $(seq 1 "$2"); do grep -q "$1" mia.log && { echo "ok  $1"; return; }; grep -q FAILED mia.log && break; sleep 1; done; echo "MISSING  $1"; cat mia.log; crash; exit 1; }

node test/apps.js mia "$W" > mia.log 2>&1 &
run '{"id":0,"cmd":"state"}'; sleep 6; shot 1-welcome
export SIMCTL_CHILD_EVENLY_KEYBOARD=1; run '{"id":0,"cmd":"state"}'; sleep 8; shot 1b-keyboard; unset SIMCTL_CHILD_EVENLY_KEYBOARD
grep -a "^page" ios.out | awk '{ exit !($2 > 100 && $2 + 336 <= $4 + 1) }' && echo "ok  the page makes room for the keyboard: $(grep -a '^page' ios.out)" || { echo "FAILED  the page does not make room for the keyboard: $(grep -a '^page' ios.out)"; crash; exit 1; }

# iPhone can stop the part that draws the page. In a simulator that is a process of the Mac itself. The first time iOS may
# load the page again without us, so stop it twice, shortly after each other. Only the ones of this simulator.
run '{"id":0,"cmd":"state"}'; loaded() { grep -ac "^loaded" ios.out || true; }
page() { for X in $(pgrep -f WebKit.WebContent); do ps -p "$X" -wwo command= | grep -q "$ID\|CoreSimulator" && echo "$X"; done; }
[ "$(loaded)" -ge 1 ] || { echo "FAILED  the page never loaded"; crash; exit 1; }
for T in first second; do
  N=$(loaded); PIDS=$(page); [ -n "$PIDS" ] || { echo "FAILED  no page to stop"; ps -axwwo pid,command | grep -i webcontent | cut -c1-300; exit 1; }
  kill -9 $PIDS; for _ in $(seq 1 20); do [ "$(loaded)" -gt "$N" ] && break; sleep 1; done
  [ "$(loaded)" -gt "$N" ] && echo "ok  the page comes back after iPhone stopped it, the $T time" || { echo "FAILED  the page did not come back, the $T time"; crash; exit 1; }
done; sleep 3; shot 1c-page-back
run "$(node test/apps.js signup "$W")"; mia "the app received the welcome" 240; sleep 3; shot 2-friends
run "$(node test/apps.js say "$W")"; mia "the app wrote back" 90; sleep 3; shot 3-opened-again; mia "ALL OK" 60
