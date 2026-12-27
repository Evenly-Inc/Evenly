// Keep original welcome/keyboard/share checks, then use a native chat UI before expanding peers.
const fs = require('fs')
let s = fs.readFileSync('test/android.sh', 'utf8')
s = s.replace('rm -f again mia.log', 'rm -f again mia.log canary-five-start')
s = s.replaceAll('test/apps.js', 'test/private-five-apps.js')
s = s.replace(/^adb install -r -g -t android\/app\/build\/outputs\/apk\/debug\/app-debug\.apk\n/m, '')
const point = s.indexOf('send "$(node test/private-five-apps.js signup')
if (point < 0) throw Error('pinned Android script changed')
s = s.slice(0, point) + `send "$(node test/private-five-apps.js signup "$W")"; mia "the app received the welcome" 300
# The debug receiver takes over the screen listener. Restart before using the UI.
adb shell am force-stop $P; adb shell am start -W -n $P/.MainActivity >/dev/null; sleep 12
tap Chats; tap "Mia, 33"; find_ 'Welcome!'; echo 'ok  received welcome visible in native chat'
tap EditText; adb shell input text UI_NATIVE_001; tap Send
mia 'native UI message received' 180
find_ PEER_NATIVE_001; echo 'ok  tagged peer reply visible in native chat'
touch canary-five-start
mia 'FIVE ACCOUNT CANARY OK' 480
`
fs.writeFileSync('test/private-journey-local.sh', s)
