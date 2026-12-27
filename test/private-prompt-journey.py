from pathlib import Path
p=Path('test/private-journey-local.sh')
s=p.read_text()
a=s.index('send "$(node test/private-five-apps.js signup')
s=s[:a]+'''send "$(node test/private-five-apps.js signup "$W")"
# Restore the screen listener and let the exact PR candidate display its own prompt.
adb shell am force-stop $P; adb shell am start -W -n $P/.MainActivity >/dev/null; sleep 12
tap Continue
for _ in $(seq 1 15); do
  F=$(look 'Allow'); [ -n "$F" ] && break
  F=$(look 'Allow only while using the app'); [ -n "$F" ] && break
  sleep 1
done
[ -n "$F" ] || fail 'Android local-network permission dialog not found'
adb shell input tap $(echo "$F" | cut -d' ' -f1,2); sleep 3
adb shell dumpsys package $P | grep 'android.permission.ACCESS_LOCAL_NETWORK: granted=true' || fail 'local-network permission not granted through UI'
echo 'ok  candidate permission granted through UI'
mia 'the app received the welcome' 120
tap Chats; tap 'Mia, 33'; find_ 'Welcome!'; echo 'ok  received welcome visible in native chat'
tap EditText; adb shell input text UI_NATIVE_001; tap Send
mia 'native UI message received' 120
find_ PEER_NATIVE_001; echo 'ok  tagged peer reply visible in native chat'
touch canary-five-start
mia 'FIVE ACCOUNT CANARY OK' 360
'''
Path('test/private-journey-prompt.sh').write_text(s)
