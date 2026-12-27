#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
cleanup() {
  sudo iptables -D OUTPUT ! -d 127.0.0.0/8 -j REJECT 2>/dev/null || true
  sudo ip6tables -D OUTPUT ! -d ::1/128 -j REJECT 2>/dev/null || true
  [ -z "${DHT_PID:-}" ] || { kill -USR1 "$DHT_PID" 2>/dev/null || true; sleep 1; cat canary-dht.log || true; kill "$DHT_PID" 2>/dev/null || true; }
  [ -z "${ECHO_PID:-}" ] || kill "$ECHO_PID" 2>/dev/null || true
  [ -z "${TCPDUMP_PID:-}" ] || sudo kill "$TCPDUMP_PID" 2>/dev/null || true
  [ ! -f canary-udp.log ] || cat canary-udp.log
  [ ! -f canary-packets.log ] || tail -100 canary-packets.log
  adb logcat -d -s EvenlyProbe:V Evenly:V EvenlyTest:V '*:S' | tail -120 || true
  [ -z "${MIA_PID:-}" ] || kill "$MIA_PID" 2>/dev/null || true
}
trap cleanup EXIT
printf 'Tested source: '; git rev-parse HEAD
adb devices -l
adb shell getprop sys.boot_completed | tr -d '\r' | grep -x 1
adb shell getprop ro.build.version.release
adb install -r -g -t android/app/build/outputs/apk/debug/app-debug.apk
rm -f canary-android-bootstrap.json canary-peer-bootstrap.json canary-udp.log canary-packets.log
node test/private-dht-canary.js > canary-dht.log 2>&1 & DHT_PID=$!
node test/private-udp-echo.js > canary-udp.log 2>&1 & ECHO_PID=$!
for _ in $(seq 1 20); do grep -q UDP_ECHO_READY canary-udp.log && break; kill -0 "$ECHO_PID"; sleep 1; done
grep -q UDP_ECHO_READY canary-udp.log
for _ in $(seq 1 60); do [ -s canary-android-bootstrap.json ] && break; kill -0 "$DHT_PID"; sleep 1; done
[ -s canary-android-bootstrap.json ] || { cat canary-dht.log; exit 1; }
cat canary-dht.log
export EVENLY_BOOTSTRAP="$(cat canary-peer-bootstrap.json)"
adb shell run-as app.evenly mkdir -p files/evenly
adb shell 'run-as app.evenly sh -c "cat > files/evenly/bootstrap.json"' < canary-android-bootstrap.json
adb exec-out run-as app.evenly cat files/evenly/bootstrap.json | cmp - canary-android-bootstrap.json
printf 'Android and companion private bootstrap configured\n'
# Block all non-loopback IPv4/IPv6 egress for the host, including emulator NAT.
# GitHub connectivity is restored by the EXIT trap before the runner uploads logs.
sudo iptables -I OUTPUT 1 ! -d 127.0.0.0/8 -j REJECT
sudo ip6tables -I OUTPUT 1 ! -d ::1/128 -j REJECT
sudo iptables -C OUTPUT ! -d 127.0.0.0/8 -j REJECT
sudo ip6tables -C OUTPUT ! -d ::1/128 -j REJECT
if curl --noproxy '*' -fsS --connect-timeout 3 http://1.1.1.1/ >/dev/null 2>&1; then echo 'FAIL: external network reachable'; exit 1; fi
sudo iptables -L OUTPUT -v -n -x | head -5
printf 'External egress blocked before account creation or messaging\n'
if command -v tcpdump >/dev/null; then sudo tcpdump -U -nn -i lo 'udp port 49737 or udp port 48888' > canary-packets.log 2>&1 & TCPDUMP_PID=$!; fi
adb logcat -c
adb shell am broadcast -n app.evenly/.CanaryUdpReceiver >/dev/null
for _ in $(seq 1 12); do adb logcat -d -s EvenlyProbe:V '*:S' | grep -q 'UDP_ROUNDTRIP_' && break; sleep 1; done
adb logcat -d -s EvenlyProbe:V '*:S'
grep -q 'UDP_ECHO_RECEIVED evenly-private-udp-probe' canary-udp.log
adb logcat -d -s EvenlyProbe:V '*:S' | grep -q UDP_ROUNDTRIP_OK || { echo 'FAIL: emulator UDP roundtrip'; exit 1; }
adb shell am start -W -n app.evenly/.MainActivity >/dev/null
for _ in $(seq 1 30); do adb logcat -d -s Evenly:V '*:S' | grep -qE 'CANARY_DHT_(PING_OK|FAIL)' && break; sleep 1; done
adb logcat -d -s Evenly:V '*:S' | grep CANARY_ || true
adb logcat -d -s Evenly:V '*:S' | grep -q CANARY_DHT_PING_OK || { echo 'FAIL: Android Bare DHT bootstrap ping'; exit 1; }
sudo iptables -L OUTPUT -v -n -x | head -5
printf 'UDP roundtrip and Android DHT ping passed before signup\n'
# The probe starts the app. Reset its state and restore the bootstrap before the UI journey.
adb shell am force-stop app.evenly
adb shell pm clear app.evenly | grep -q Success
adb shell run-as app.evenly mkdir -p files/evenly
adb shell 'run-as app.evenly sh -c "cat > files/evenly/bootstrap.json"' < canary-android-bootstrap.json
adb exec-out run-as app.evenly cat files/evenly/bootstrap.json | cmp - canary-android-bootstrap.json
# The APK was already installed above; avoid reinstalling and killing the fresh process.
node test/private-make-journey.js
bash test/private-journey-local.sh "private-${GITHUB_RUN_ID:-local}-${GITHUB_RUN_ATTEMPT:-1}"
