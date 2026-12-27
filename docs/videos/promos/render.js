// node render.js vis        draws one film: vis.tmp.mp4, and when each sound comes: vis.json
const k = require('./kit'); const fs = require('fs'); const { spawn } = require('child_process')
const f = process.argv[2]; const F = require('./' + f); const n = Math.round(F.dur * 30)
const p = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '1080x1920', '-r', '30', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-pix_fmt', 'yuv420p', '-vf', 'scale=out_color_matrix=bt709', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', f + '.tmp.mp4'], { stdio: ['pipe', 'inherit', 'inherit'] })
;(async () => {
  for (let i = 0; i < n; i++) { F.draw(i / 30); if (!p.stdin.write(Buffer.from(k.cv.data()))) await new Promise(resolve => p.stdin.once('drain', resolve)) }
  p.stdin.end(); p.on('close', code => { if (code) process.exit(code); fs.writeFileSync(f + '.json', JSON.stringify({ dur: F.dur, ev: [...k.E.values()].sort((a, b) => a.t - b.t) })) })
})()
