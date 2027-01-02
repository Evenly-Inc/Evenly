#!/usr/bin/env bash
# Uses the real Android app on an emulator: join a friend, chat, restart the phone, and get a message in the background.
#   test/android.sh some-word     (needs a running emulator or phone, and a debug build)
set -eu; cd "$(dirname "$0")/.."
W=$1; P=app.evenly; mkdir -p shots; rm -f again mia.log
node test/apps.js mia "$W" again > mia.log 2>&1 &
shot() { adb exec-out screencap -p > "shots/android-$1.png" || true; }
send() { adb shell am broadcast -n $P/.TestReceiver --es b64 "$(printf %s "$1" | base64 | tr -d '\n')" > /dev/null; }
# After a failure: why Android stopped the app, what is in front, what is on the screen, and how much memory is left.
why() {
  echo "-- why the app stopped"; adb shell dumpsys activity exit-info $P | head -40 || true
  echo "-- in front"; adb shell dumpsys window | grep mCurrentFocus || true
  echo "-- on the screen"; adb exec-out cat /sdcard/u.xml | grep -oE 'text="[^"]+"' | head -20 || true
  echo "-- memory of the computer and the phone"; free -m || true; adb shell cat /proc/meminfo | head -3 || true
}
mia() { for _ in $(seq 1 "$2"); do grep -q "$1" mia.log && { echo "ok  $1"; return; }; grep -q FAILED mia.log && break; sleep 1; done; echo "MISSING  $1"; cat mia.log; shot failed; seen; why; adb logcat -d | grep -E "evenly|AndroidRuntime|DEBUG" | tail -60; exit 1; }
# Pictures of a failed run are not always kept, so say in words what the test phone shows.
seen() { echo "On the screen now: $(adb shell dumpsys window 2>/dev/null | grep -m1 mCurrentFocus | tr -d '\r')"; adb shell "rm -f /sdcard/u.xml; uiautomator dump /sdcard/u.xml" 2>&1 | tail -1; adb exec-out "cat /sdcard/u.xml 2>/dev/null" | python3 -c '
import re,sys
for n in re.findall(r"<node[^>]*>",sys.stdin.read()):
  a=dict(re.findall(r"([\w-]+)=\"([^\"]*)\"",n)); t=a.get("text") or a.get("content-desc")
  if t or a.get("class","").endswith("EditText"): print("  ",a.get("package",""),a.get("class","").split(".")[-1],repr(t)[:80],a.get("bounds",""))' || true; }
fail() { echo "FAILED  $1"; shot failed; seen; why; adb logcat -d -b crash | tail -40; adb logcat -d --pid="$(adb shell pidof $P || echo 1)" | tail -60; exit 1; }

# What is on the screen, and where: tap a text, or print the bottom of it. An old answer is thrown away first,
# so that a look that fails is not taken for the screen before.
# With a * at the end: what begins with it. Android 10 reads a switch and the explanation below it as one text.
look() { adb shell "rm -f /sdcard/u.xml; uiautomator dump /sdcard/u.xml" > /dev/null 2>&1 || true; adb exec-out "cat /sdcard/u.xml 2>/dev/null" | python3 -c '
import re,sys
want=sys.argv[1]
for n in re.findall(r"<node[^>]*>",sys.stdin.read()):
  a=dict(re.findall(r"([\w-]+)=\"([^\"]*)\"",n)); b=list(map(int,re.findall(r"\d+",a.get("bounds","0 0 0 0"))))
  names=(a.get("text",""),a.get("content-desc",""))
  if want in names or want[-1]=="*" and any(x.startswith(want[:-1]) for x in names) or a.get("class","").endswith(want): print((b[0]+b[2])//2,(b[1]+b[3])//2,b[3]); break' "$1"; }
# The test phone is slow, and sometimes says that its own start screen does not respond. Then tap Wait.
find_() { for _ in $(seq 1 15); do F=$(look "$1"); [ -n "$F" ] && return; W_=$(look Wait); [ -z "$W_" ] || adb shell input tap $(echo "$W_" | cut -d" " -f1,2); sleep 1; done; fail "not on the screen: $1"; }
tap() { find_ "$1"; adb shell input tap $(echo "$F" | cut -d' ' -f1,2); sleep 2; }

# The message about its start screen can also come between looking and tapping, and then it takes the tap. So keep it away.
# If Evenly itself stops, its screen is gone and the test fails.
adb shell settings put global hide_error_dialogs 1
adb install -r -g -t android/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -W -n $P/.MainActivity > /dev/null; sleep 12; shot 1-welcome; find_ "Create your profile"; echo "ok  the first screen is there"

# Someone types in the box: the whole page has to end above the keyboard, here and on every other screen.
adb shell settings put secure show_ime_with_hard_keyboard 1; tap "Create your profile"; tap EditText; sleep 4; shot 1b-keyboard
adb shell dumpsys input_method | grep -q "mInputShown=true" || fail "no keyboard"
H=$(adb shell wm size | grep -oE '[0-9]+$' | tail -1); find_ WebView; B=$(echo "$F" | cut -d' ' -f3); find_ EditText; E=$(echo "$F" | cut -d' ' -f3); [ "$B" -lt $((H * 75 / 100)) ] && [ "$E" -le "$B" ] && echo "ok  the page ends above the keyboard ($B of $H) and shows the box ($E)" || fail "behind the keyboard: the page ends at $B of $H, the box at $E"
# Android changes its colours and the size of the text. What someone was typing has to stay.
adb shell input text Kai; find_ Kai
adb shell "settings put secure theme_customization_overlay_packages '{\"android.theme.customization.system_palette\":\"B3261E\",\"android.theme.customization.accent_color\":\"B3261E\",\"android.theme.customization.color_source\":\"preset\"}'"
adb shell settings put system font_scale 1.15; sleep 8; adb shell rm -f /sdcard/u.xml; find_ Kai; adb shell settings put system font_scale 1.0; sleep 4; adb shell rm -f /sdcard/u.xml; find_ Kai; echo "ok  the page stays when Android changes its colours and text size"
adb shell input keyevent 4; sleep 2
# A message from another app, with the code broken into pieces.
adb shell am start -n $P/.MainActivity -a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT "'Join me on Evenly: $(node test/apps.js code "$W" | sed 's/.\{17\}/& /g') see you there'" > /dev/null
find_ "Invitation from Mia"; echo "ok  a shared message is read"; shot 1c-shared
send "$(node test/apps.js signup "$W")"; mia "the app received the welcome" 240
send "$(node test/apps.js say "$W")"; mia "the app wrote back" 90
adb shell am force-stop $P; adb shell am start -W -n $P/.MainActivity > /dev/null; sleep 12; shot 2-opened-again

# Someone chose other icons, one for matches and one for messages. They have to be remembered after the restart below.
adb shell am broadcast -n $P/.TestReceiver --es icon dot --ez match true > /dev/null; sleep 1
adb shell am broadcast -n $P/.TestReceiver --es icon bell > /dev/null; sleep 2
ICON=$(adb logcat -d -s EvenlyTest | grep -oE 'icon 0x[0-9a-f]+' | tail -1 | cut -d' ' -f2); [ -n "$ICON" ] || fail "no icon"

# "Stay connected" is on, and the phone really restarts. Nobody opens the app after that.
adb shell "run-as $P sh -c 'mkdir -p shared_prefs && echo \"<map><boolean name=\\\"on\\\" value=\\\"true\\\" /></map>\" > shared_prefs/stay.xml'"
adb reboot; sleep 10; adb wait-for-device; for _ in $(seq 1 180); do [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && break; sleep 1; done
# A test phone can take minutes before it tells the apps that it has started.
on=; for _ in $(seq 1 60); do adb shell dumpsys activity services $P 2>/dev/null | grep -q "isForeground=true" && { on=1; break; }; sleep 3; done
[ -n "$on" ] || { adb shell dumpsys activity broadcasts | grep -B2 -A6 "BOOT_COMPLETED" | grep -E "$P|BOOT_COMPLETED" | head -20; adb logcat -d | grep -E "$P|ForegroundService" | tail -40; fail "not connected after the phone restarted"; }
echo "ok  connected again after the phone restarted"; sleep 20
touch again; mia "the app received it" 200; sleep 3
adb shell dumpsys notification --noredact | grep -q "Mia wrote to you" && echo "ok  a notification in the background" || fail "no notification"
SEEN=$(adb shell dumpsys notification --noredact | grep -oE "pkg=$P id=0x[0-9a-f]+" | sort -u); [ "$SEEN" = "pkg=$P id=$ICON" ] && echo "ok  with the chosen icon" || fail "another icon than $ICON: $SEEN"
adb shell cmd statusbar expand-notifications || true; sleep 3; shot 3-notification; mia "ALL OK" 60

# Opening the app shows what is new, so the notification goes. Being connected gives no dot on the icon.
adb shell cmd statusbar collapse || true; adb shell am start -W -n $P/.MainActivity > /dev/null; sleep 5
LEFT=$(adb shell dumpsys notification --noredact | grep -oE "NotificationRecord\(.*pkg=$P user=[^ ]* id=-?[0-9]+" | grep -oE "id=-?[0-9]+$" | sort -u)
[ "$LEFT" = "id=1" ] && echo "ok  opening the app clears what was new" || fail "still there after opening the app: $LEFT"
adb shell dumpsys notification --noredact | grep "mId='connected'" | grep -q "mShowBadge=false" && echo "ok  being connected gives no dot" || fail "being connected gives a dot"

# The line that says you are connected is no news. Opening the app must not put it up again, also not after someone swiped it away.
line() { adb shell dumpsys notification --noredact | tr -d '\r' | awk -v p="pkg=$P " '/NotificationRecord\(/ { on = index($0, p) && / id=1 / } on && match($0, /mUpdateTimeMs=[0-9]+/) { print substr($0, RSTART, RLENGTH); exit }'; }
reopen() { adb shell input keyevent 3; sleep 4; adb shell am start -W -n $P/.MainActivity > /dev/null; sleep 6; }
T1=$(line); [ -n "$T1" ] || fail "no line that says you are connected"; reopen; T2=$(line); [ "$T1" = "$T2" ] && echo "ok  opening the app leaves the line alone" || fail "opening the app puts the line up again: $T1, then $T2"

# Which icon people see: exactly one, and a change does not stop the app.
face() { adb shell cmd package query-activities --brief -a android.intent.action.MAIN -c android.intent.category.LAUNCHER | tr -d '\r' | grep -oE "$P/[A-Za-z.]+" | sort -u | paste -sd' ' -; }
face_is() { for _ in $(seq 1 10); do G=$(face); case "$G" in "$P/$1"|"$P/$P$1") return;; esac; sleep 1; done; fail "the icon should be $1, but it is: $G"; }
face_is .Usual; PID=$(adb shell pidof $P)

# The neutral look, chosen on the real screen: what the phone shows outside the app does not say who or what.
# Scrolls until it is in the middle part of the screen. One swipe goes further on one phone than on another, so also back when it went too far.
reach() {
  for _ in $(seq 1 12); do
    F=$(look "$1"); Y=$(echo "$F" | cut -d' ' -f2)
    # 0 is how a newer phone says "not on the screen yet". Android 10 gives the upper edge for what is above it.
    if [ -n "$F" ] && [ "$Y" -gt 0 ] && [ "$Y" -le $((H / 8)) ]; then adb shell input swipe 500 $((H * 40 / 100)) 500 $((H * 60 / 100)) 1000
    elif [ -n "$F" ] && [ "$Y" -gt 0 ] && [ "$Y" -lt $((H * 80 / 100)) ]; then return
    else adb shell input swipe 500 $((H * 70 / 100)) 500 $((H * 40 / 100)) 400; fi
    sleep 2
  done
  seen; echo "FAILED  not reached: $1"; exit 1
}
notes() { adb shell dumpsys notification --noredact | tr -d '\r'; }
note() { adb shell "am broadcast -n $P/.TestReceiver --es notice 'Mia wrote to you'" > /dev/null; sleep 3; } # one string, or the phone cuts it at the spaces
note; notes | grep -q "Mia wrote to you" || fail "the test notification is not there"
tap You; reach "Neutral look*"; tap "Neutral look*"; sleep 3; shot 3a-neutral
notes | grep -q "So you hear about matches" && fail "with the neutral look the line still says what the app is for"
notes | grep -q "So you hear what is new" || fail "the line did not follow the neutral look at once"
note; N=$(notes); echo "$N" | grep -q "Mia wrote to you" && fail "a name in a notification with the neutral look"; echo "$N" | grep -q "New message" || fail "no neutral notification"
reopen; notes | grep -q "So you hear what is new" || fail "the neutral line is gone after opening the app again"
adb shell input keyevent 3; sleep 2; note; N=$(notes); echo "$N" | grep -q "Mia wrote to you" && fail "a name in a notification after opening again"; echo "$N" | grep -q "New message" || fail "no neutral notification after opening again"
face_is .Neutral; [ "$(adb shell pidof $P)" = "$PID" ] || fail "changing the icon stopped the app"
adb shell am start -W -n $P/.Neutral > /dev/null; sleep 5; find_ You; shot 3a-neutral-icon; echo "ok  the icon follows the neutral look, opens the app, and the app keeps running"
echo "ok  with the neutral look, the line and the notifications do not say who or what, also after opening again"
adb shell am start -W -n $P/.MainActivity > /dev/null; sleep 6; reach "Neutral look*"; tap "Neutral look*"; sleep 3
notes | grep -q "So you hear about matches" && echo "ok  and the house style brings the usual line back" || fail "the usual line did not come back"
reopen; face_is .Usual; [ "$(adb shell pidof $P)" = "$PID" ] || fail "changing the icon back stopped the app"; echo "ok  and the usual icon"
if [ "$(adb shell getprop ro.build.version.sdk | tr -d '\r')" -ge 34 ]; then # older ones do not let anyone swipe it away
  adb shell input keyevent 3; sleep 2; adb shell cmd statusbar expand-notifications; sleep 3; find_ "Staying connected"; shot 3b-line
  # A slow test phone sometimes misses a quick swipe, or the list moves just then. So look where the line is and swipe again, as anyone would.
  for MS in 200 300 400 600; do F=$(look "Staying connected"); Y=$(echo "$F" | cut -d' ' -f2); [ -z "$Y" ] || adb shell input swipe 200 "$Y" 1000 "$Y" $MS; sleep 4; [ -n "$(line)" ] || break; echo "    a swipe of $MS ms did nothing"; done
  [ -z "$(line)" ] || fail "the line could not be swiped away"
  adb shell cmd statusbar collapse; reopen; [ -z "$(line)" ] || fail "the line came back"; adb shell dumpsys activity services $P | grep -q "isForeground=true" || fail "not connected any more"; echo "ok  swiped away it stays away, and the app stays connected"
fi

# A backup, through the screen of Android itself, and then opened again as on a new phone.
adb shell "rm -f /sdcard/Download/evenly-backup-*"
tap You; reach "Make a backup"; tap "Make a backup"; tap EditText; adb shell input text correct-horse; adb shell input keyevent 61; adb shell input text correct-horse; adb shell input keyevent 61; sleep 2; shot 4-backup-form
tap "Save the file"; sleep 4; shot 4-backup # not with Enter: Android loses that key while the keyboard closes
S=; for _ in $(seq 1 15); do for w in SAVE Save; do F=$(look $w); [ -n "$F" ] && S=1 && break 2; done; sleep 1; done; [ -n "$S" ] || fail "Android does not ask where to keep the backup"
adb shell input tap $(echo "$F" | cut -d' ' -f1,2); sleep 6; shot 5-backup-made
adb shell "cat /sdcard/Download/evenly-backup-*.txt" > backup.txt || fail "no backup file"
node -e '
const fs=require("fs"),os=require("os"),path=require("path"),B=require("./core/backup");const d=fs.mkdtempSync(path.join(os.tmpdir(),"evenly-"))
B.restore(d,fs.readFileSync("backup.txt","utf8"),"correct-horse");const me=JSON.parse(fs.readFileSync(path.join(d,"me.json"),"utf8"));if(me.profile.n!=="Anna"||!Object.keys(me.chats).length)throw Error("something is missing")' && echo "ok  a backup is saved, and opens again" || fail "the backup does not open"
rm -f backup.txt

# Which version this is, at the bottom of You.
adb shell am force-stop $P; adb shell am start -W -n $P/.MainActivity > /dev/null; sleep 12; tap You
F=; for _ in $(seq 1 12); do F=$(look "Version 0*"); Y=$(echo "$F" | cut -d' ' -f2); [ -n "$F" ] && [ "$Y" -gt 0 ] && break; F=; adb shell input swipe 500 $((H * 70 / 100)) 500 $((H * 40 / 100)) 400; sleep 2; done
[ -n "$F" ] && echo "ok  the app says which version it is" || fail "no version under You"; shot 6-version

# A GIF close to the largest there may be, through the real page and the real core: larger than any photo.
adb shell am start -W -n $P/.MainActivity > /dev/null; sleep 5; PID=$(adb shell pidof $P | tr -d '\r'); adb forward tcp:9333 "localabstract:webview_devtools_remote_$PID" > /dev/null
node test/gif-app.js 9333 || fail "a large GIF"
[ "$(adb shell pidof $P | tr -d '\r')" = "$PID" ] || fail "a large GIF stopped the app"; shot 6-gif
