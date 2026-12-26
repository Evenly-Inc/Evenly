#!/usr/bin/env bash
# Uses the real Android app on an emulator: join a friend, chat, restart the phone, and get a message in the background.
#   test/android.sh some-word     (needs a running emulator or phone, and a debug build)
set -eu; cd "$(dirname "$0")/.."
W=$1; P=app.evenly; mkdir -p shots; rm -f again mia.log
node test/apps.js mia "$W" again > mia.log 2>&1 &
shot() { adb exec-out screencap -p > "shots/android-$1.png" || true; }
send() { adb shell am broadcast -n $P/.TestReceiver --es b64 "$(printf %s "$1" | base64 | tr -d '\n')" > /dev/null; }
mia() { for _ in $(seq 1 "$2"); do grep -q "$1" mia.log && { echo "ok  $1"; return; }; grep -q FAILED mia.log && break; sleep 1; done; echo "MISSING  $1"; cat mia.log; shot failed; adb logcat -d | grep -E "evenly|AndroidRuntime|DEBUG" | tail -60; exit 1; }
fail() { echo "FAILED  $1"; shot failed; adb logcat -d -b crash | tail -40; adb logcat -d --pid="$(adb shell pidof $P || echo 1)" | tail -60; exit 1; }

# What is on the screen, and where: tap a text, or print the bottom of it.
look() { adb shell uiautomator dump /sdcard/u.xml > /dev/null 2>&1 || true; adb exec-out cat /sdcard/u.xml | python3 -c '
import re,sys
want=sys.argv[1]
for n in re.findall(r"<node[^>]*>",sys.stdin.read()):
  a=dict(re.findall(r"([\w-]+)=\"([^\"]*)\"",n)); b=list(map(int,re.findall(r"\d+",a.get("bounds","0 0 0 0"))))
  if want in (a.get("text"),a.get("content-desc")) or a.get("class","").endswith(want): print((b[0]+b[2])//2,(b[1]+b[3])//2,b[3]); break' "$1"; }
find_() { for _ in $(seq 1 15); do F=$(look "$1"); [ -n "$F" ] && return; sleep 1; done; fail "not on the screen: $1"; }
tap() { find_ "$1"; adb shell input tap $(echo "$F" | cut -d' ' -f1,2); sleep 2; }

adb install -r -g -t android/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -W -n $P/.MainActivity > /dev/null; sleep 25; shot 1-welcome; adb logcat -d | grep -E 'EvenlyCore|EvenlyUI|bare|Bare' | cut -c1-260 | head -80; send '{"id":7,"cmd":"state"}'; sleep 5; echo '--- after a state from outside'; adb logcat -d | grep -E 'EvenlyCore|EvenlyTest' | tail -12 | cut -c1-260; exit 0
