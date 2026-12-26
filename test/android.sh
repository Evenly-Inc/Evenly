#!/usr/bin/env bash
# Uses the real Android app on an emulator: join a friend, chat, restart the phone, and get a message in the background.
#   test/android.sh some-word     (needs a running emulator or phone, and a debug build)
set -eu; cd "$(dirname "$0")/.."
W=$1; P=app.evenly; mkdir -p shots; rm -f again mia.log
node test/apps.js mia "$W" again > mia.log 2>&1 &
shot() { adb exec-out screencap -p > "shots/android-$1.png" || true; }
send() { adb shell am broadcast -n $P/.TestReceiver --es b64 "$(printf %s "$1" | base64 | tr -d '\n')" > /dev/null; }
mia() { for _ in $(seq 1 "$2"); do grep -q "$1" mia.log && { echo "ok  $1"; return; }; grep -q FAILED mia.log && break; sleep 1; done; echo "MISSING  $1"; cat mia.log; shot failed; adb logcat -d | grep -E "evenly|AndroidRuntime|DEBUG" | tail -60; exit 1; }
fail() { echo "FAILED  $1"; shot failed; exit 1; }

adb install -r -g -t android/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -W -n $P/.MainActivity > /dev/null; sleep 12; shot 1-welcome
send "$(node test/apps.js signup "$W")"; mia "the app received the welcome" 240
send "$(node test/apps.js say "$W")"; mia "the app wrote back" 90
adb shell am force-stop $P; adb shell am start -W -n $P/.MainActivity > /dev/null; sleep 12; shot 2-opened-again

# Someone chose other icons, one for matches and one for messages. They have to be remembered after the restart below.
adb shell am broadcast -n $P/.TestReceiver --es icon dot --ez match true > /dev/null; sleep 1
adb shell am broadcast -n $P/.TestReceiver --es icon bell > /dev/null; sleep 2
ICON=$(adb logcat -d -s EvenlyTest | grep -oE 'icon 0x[0-9a-f]+' | tail -1 | cut -d' ' -f2); [ -n "$ICON" ] || fail "no icon"

# "Stay connected" is on, and the phone really restarts. Nobody opens the app after that.
adb shell "run-as $P sh -c 'mkdir -p shared_prefs && echo \"<map><boolean name=\\\"on\\\" value=\\\"true\\\" /></map>\" > shared_prefs/stay.xml'"
adb reboot; sleep 10; adb wait-for-device; for _ in $(seq 1 180); do [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && break; sleep 1; done; sleep 45
adb shell dumpsys activity services $P | grep -q "isForeground=true" && echo "ok  connected again after the phone restarted" || fail "not connected after the phone restarted"
touch again; mia "the app received it" 200; sleep 3
adb shell dumpsys notification --noredact | grep -q "Mia wrote to you" && echo "ok  a notification in the background" || fail "no notification"
SEEN=$(adb shell dumpsys notification --noredact | grep -oE "pkg=$P id=0x[0-9a-f]+" | sort -u); [ "$SEEN" = "pkg=$P id=$ICON" ] && echo "ok  with the chosen icon" || fail "another icon than $ICON: $SEEN"
adb shell cmd statusbar expand-notifications || true; sleep 3; shot 3-notification; mia "ALL OK" 60
