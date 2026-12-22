// node scripts/render.mjs <mode> ...   mode: frames <outdir> <f1,f2,...>  |  video <out.mp4> <start> <end>
import puppeteer from '../node_modules/puppeteer/lib/esm/puppeteer/puppeteer.js';
import http from 'http'; import fs from 'fs'; import path from 'path'; import { spawn } from 'child_process';
const ROOT = process.env.ROOT || process.cwd();
const types = { '.js': 'text/javascript', '.html': 'text/html', '.png': 'image/png', '.json': 'application/json', '.ttf': 'font/ttf' };
const srv = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
});
await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
const [mode, outp, a, b] = process.argv.slice(2);
const browser = await puppeteer.launch({
  headless: 'new',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox']
});
const page = await browser.newPage();
await page.setViewport({ width: 400, height: 400 });
page.on('console', m => { if (m.type() === 'error') console.error('PAGE:', m.text()); });
page.on('pageerror', e => console.error('PAGEERR:', e.message));
await page.goto(`http://localhost:${port}/web/index.html`);
await page.waitForFunction(() => window.READY === true, { timeout: 120000 });
const dec = s => Buffer.from(s.split(',')[1], 'base64');
if (mode === 'frames') {
  fs.mkdirSync(outp, { recursive: true });
  for (const f of a.split(',').map(Number)) {
    const t0 = Date.now();
    const d = await page.evaluate(f => window.renderFrame(f), f);
    fs.writeFileSync(`${outp}/f${String(f).padStart(5, '0')}.jpg`, dec(d));
    console.log('frame', f, Date.now() - t0, 'ms');
  }
} else {
  const s = +a, e = +b;
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-pix_fmt', 'yuv420p', outp], { stdio: ['pipe', 'inherit', 'inherit'] });
  const T = Date.now();
  for (let f = s; f < e; f++) {
    const d = await page.evaluate(f => window.renderFrame(f), f);
    if (!ff.stdin.write(dec(d))) await new Promise(r => ff.stdin.once('drain', r));
    if (f % 60 === 0) console.log(`${outp} ${f}/${e} ${((Date.now() - T) / (f - s + 1)).toFixed(0)}ms/f`);
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r));
}
await browser.close(); srv.close();
