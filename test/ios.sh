#!/usr/bin/env bash
# Uses the real iPhone app in a simulator: join a friend, chat, and open the app again. Needs a Mac.
#   test/ios.sh some-word
set -eu; cd "$(dirname "$0")/.."
W=$1; P=app.evenly; mkdir -p shots; rm -f mia.log
(cd ios && xcodebuild -quiet -project Evenly.xcodeproj -scheme Evenly -configuration Debug -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' -derivedDataPath build-sim ARCHS="$(uname -m)" CODE_SIGNING_ALLOWED=NO build)
ID=$(xcrun simctl list devices available | grep -m1 -E '^ +iPhone' | grep -oE '[0-9A-F-]{36}'); xcrun simctl boot "$ID"; xcrun simctl bootstatus "$ID" -b > /dev/null
xcrun simctl install "$ID" ios/build-sim/Build/Products/Debug-iphonesimulator/Evenly.app
shot() { xcrun simctl io "$ID" screenshot "shots/ios-$1.png" > /dev/null 2>&1 || true; }
run() { SIMCTL_CHILD_EVENLY_TEST="$1" xcrun simctl launch --terminate-running-process "$ID" $P; }
mia() { for _ in $(seq 1 "$2"); do grep -q "$1" mia.log && { echo "ok  $1"; return; }; grep -q FAILED mia.log && break; sleep 1; done; echo "MISSING  $1"; cat mia.log; shot failed; xcrun simctl spawn "$ID" log show --last 5m --predicate 'process == "Evenly"' 2>/dev/null | tail -60; exit 1; }

node test/apps.js mia "$W" > mia.log 2>&1 &
run '{"id":0,"cmd":"state"}'; sleep 12; shot 1-welcome
run "$(node test/apps.js signup "$W")"; mia "the app received the welcome" 240; sleep 3; shot 2-friends
run "$(node test/apps.js say "$W")"; mia "the app wrote back" 90; sleep 3; shot 3-opened-again; mia "ALL OK" 60
