#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
cleanup() {
  sudo iptables -D OUTPUT ! -d 127.0.0.0/8 -j REJECT 2>/dev/null || true
  sudo ip6tables -D OUTPUT ! -d ::1/128 -j REJECT 2>/dev/null || true
  [ -z "${DHT_PID:-}" ] || kill "$DHT_PID" 2>/dev/null || true
  [ -z "${MIA_PID:-}" ] || kill "$MIA_PID" 2>/dev/null || true
}
trap cleanup EXIT
printf 'Tested source: '; git rev-parse HEAD
adb devices -l
adb shell getprop sys.boot_completed | tr -d '\r' | grep -x 1
adb shell getprop ro.build.version.release
adb install -r -g -t android/app/build/outputs/apk/debug/app-debug.apk
node test/private-dht-canary.js > canary-dht.log 2>&1 & DHT_PID=$!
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
test/android.sh "private-${GITHUB_RUN_ID:-local}-${GITHUB_RUN_ATTEMPT:-1}"
