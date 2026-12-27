#!/usr/bin/env bash
# ./make.sh vis        one film, with sound: vis.mp4. Films: vis vergadering riet spook duim
set -eu; cd "$(dirname "$0")"; f=$1
[ -d fonts ] || python3 fonts.py
node render.js "$f"; python3 sound.py "$f"
ffmpeg -v error -y -i "$f.tmp.mp4" -i "$f.wav" -map 0:v -map 1:a -c:v libx264 -preset veryslow -crf 23 -pix_fmt yuv420p -af loudnorm=I=-15:TP=-1.5:LRA=11,aresample=48000 -c:a aac -b:a 128k -movflags +faststart -shortest "$f.mp4"
rm "$f.tmp.mp4" "$f.wav" "$f.json"
