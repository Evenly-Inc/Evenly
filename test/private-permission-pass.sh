#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
cleanup() {
 sudo iptables -D OUTPUT ! -d 127.0.0.0/8 -j REJECT 2>/dev/null || true
 sudo ip6tables -D OUTPUT ! -d ::1/128 -j REJECT 2>/dev/null || true
 [ -z "${DHT_PID:-}" ] || { kill -USR1 "$DHT_PID" 2>/dev/null || true; sleep 1; cat canary-dht.log; kill "$DHT_PID" 2>/dev/null || true; }
 [ -z "${ECHO_PID:-}" ] || { cat canary-udp.log; kill "$ECHO_PID" 2>/dev/null || true; }
 adb logcat -d -s EvenlyProbe:V Evenly:V EvenlyTest:V '*:S' | tail -100 || true
}
trap cleanup EXIT
P=app.evenly; PERM=android.permission.ACCESS_LOCAL_NETWORK
printf 'Harness '; git rev-parse HEAD
printf 'Candidate 91c66f4ea9504bdfaa4b42aa1df692e1e6628124\n'
adb devices -l
adb shell getprop sys.boot_completed | tr -d '\r' | grep -x 1
adb install -r -g -t android/app/build/outputs/apk/debug/app-debug.apk
permission() { echo "PERMISSION $1"; adb shell dumpsys package "$P" | grep -A2 ACCESS_LOCAL_NETWORK || true; }
bootstrap() { adb shell run-as "$P" mkdir -p files/evenly; adb shell 'run-as app.evenly sh -c "cat > files/evenly/bootstrap.json"' < canary-android-bootstrap.json; adb exec-out run-as "$P" cat files/evenly/bootstrap.json | cmp - canary-android-bootstrap.json; }
probe() {
 local phase=$1
 adb logcat -c
 adb shell am broadcast -n "$P"/.CanaryUdpReceiver >/dev/null || true
 sleep 6
 adb shell am start -W -n "$P"/.MainActivity >/dev/null
 sleep 12
 echo "PROBE $phase"; adb logcat -d -s EvenlyProbe:V Evenly:V '*:S' | grep -E 'UDP_ROUNDTRIP|CANARY_' || true
}
rm -f canary-android-bootstrap.json canary-peer-bootstrap.json
node test/private-dht-canary.js > canary-dht.log 2>&1 & DHT_PID=$!
node test/private-udp-echo.js > canary-udp.log 2>&1 & ECHO_PID=$!
for i in $(seq 1 30); do [ -s canary-android-bootstrap.json ] && grep -q UDP_ECHO_READY canary-udp.log && break; sleep 1; done
[ -s canary-android-bootstrap.json ] && grep -q UDP_ECHO_READY canary-udp.log
export EVENLY_BOOTSTRAP="$(cat canary-peer-bootstrap.json)"
sudo iptables -I OUTPUT 1 ! -d 127.0.0.0/8 -j REJECT
sudo ip6tables -I OUTPUT 1 ! -d ::1/128 -j REJECT
sudo iptables -C OUTPUT ! -d 127.0.0.0/8 -j REJECT
sudo ip6tables -C OUTPUT ! -d ::1/128 -j REJECT
if curl --noproxy '*' -fsS --connect-timeout 3 http://1.1.1.1/ >/dev/null 2>&1; then exit 1; fi
permission BEFORE_CLEAR
adb shell am force-stop "$P"; adb shell pm clear "$P" | grep -q Success
bootstrap
permission AFTER_CLEAR
adb shell pm revoke "$P" "$PERM"
permission DENIED
adb shell dumpsys package "$P" | grep -q "android.permission.ACCESS_LOCAL_NETWORK: granted=false" || { echo "FAIL cannot confirm denied"; exit 1; }
probe DENIED
adb shell am force-stop "$P"
adb shell pm grant "$P" "$PERM"
permission GRANTED
adb shell dumpsys package "$P" | grep -q "android.permission.ACCESS_LOCAL_NETWORK: granted=true" || { echo "FAIL cannot confirm granted"; exit 1; }
probe GRANTED
adb logcat -d -s EvenlyProbe:V '*:S' | grep -q UDP_ROUNDTRIP_OK || { echo 'FAIL granted UDP'; exit 1; }
adb logcat -d -s Evenly:V '*:S' | grep -q CANARY_DHT_PING_OK || { echo 'FAIL granted DHT'; exit 1; }
echo 'Old APK denied versus granted probe completed'
adb shell am force-stop "$P"; adb uninstall "$P" >/dev/null
adb install -t "$RUNNER_TEMP/candidate.apk"
bootstrap
permission CANDIDATE_NO_PREGRANT
adb shell dumpsys package "$P" | grep -q "android.permission.ACCESS_LOCAL_NETWORK: granted=false" || { echo "FAIL candidate permission already granted"; exit 1; }
node test/private-make-journey.js
python3 test/private-prompt-journey.py
bash test/private-journey-prompt.sh "private-${GITHUB_RUN_ID}-${GITHUB_RUN_ATTEMPT}"
