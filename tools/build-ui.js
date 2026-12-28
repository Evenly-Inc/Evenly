// Joins ui-src into one self-contained page. The app loads nothing from the internet.
const fs = require('fs'); const path = require('path'); const r = (f) => fs.readFileSync(path.join(__dirname, '..', f)); const b = (f) => 'data:font/woff2;base64,' + r('node_modules/' + f).toString('base64')
const css = `@font-face{font-family:Figtree;font-weight:300 900;src:url(${b('@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2')})}@font-face{font-family:Figtree;font-weight:300 900;unicode-range:U+0100-02FF,U+1E00-1EFF;src:url(${b('@fontsource-variable/figtree/files/figtree-latin-ext-wght-normal.woff2')})}@font-face{font-family:Gabarito;font-weight:400 900;src:url(${b('@fontsource-variable/gabarito/files/gabarito-latin-wght-normal.woff2')})}@font-face{font-family:Gabarito;font-weight:400 900;unicode-range:U+0100-02FF,U+1E00-1EFF;src:url(${b('@fontsource-variable/gabarito/files/gabarito-latin-ext-wght-normal.woff2')})}\n` + r('ui-src/base.css')
// Android 10 came with Chrome 74, and shows the page with that until the Play Store has updated it
const app = require('esbuild').transformSync(r('ui-src/app.js').toString().replace('/* chats */', () => r('ui-src/stickers.js') + '\n/* chats */'), { target: 'chrome74', charset: 'utf8' }).code
const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Evenly</title>
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'self' file: 'unsafe-inline';style-src 'unsafe-inline';img-src data: blob:;font-src data:;connect-src 'self'">
<style>${css}</style></head><body>
${r('ui-src/body.html')}<script>
{
${app}}
</script></body></html>
`
fs.writeFileSync(path.join(__dirname, '../ui/index.html'), html); console.log('ui/index.html', html.length)
