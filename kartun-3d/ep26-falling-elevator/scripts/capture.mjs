// node scripts/capture.mjs qa | video [start end out.mp4]
import puppeteer from '../node_modules/puppeteer/lib/esm/puppeteer/puppeteer.js';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';

const ROOT = process.cwd();
const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.json': 'application/json',
  '.ttf': 'font/ttf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.mp3': 'audio/mpeg',
  '.glb': 'model/gltf-binary',
};

const srv = http.createServer((req, res) => {
  const urlPath = decodeURIComponent(req.url.split('?')[0]);
  const fp = path.join(ROOT, urlPath === '/' ? 'index.html' : urlPath);
  if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
    res.writeHead(404);
    return res.end();
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(fp)] || 'application/octet-stream' });
  fs.createReadStream(fp).pipe(res);
});
await new Promise((r) => srv.listen(0, r));
const port = srv.address().port;

const mode = process.argv[2] || 'qa';
const browser = await puppeteer.launch({
  headless: 'new',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });

const errors = [];
page.on('console', (m) => {
  if (m.type() === 'error') {
    const txt = m.text();
    if (!txt.includes('favicon.ico')) {
      errors.push(txt);
      console.error('CONSOLE ERR:', txt);
    }
  }
});
page.on('pageerror', (e) => {
  errors.push(e.message);
  console.error('PAGE ERR:', e.stack || e.message);
});

await page.goto(`http://localhost:${port}/index.html`);
await page.waitForFunction(() => window.READY === true, { timeout: 120000 });

const cues = await page.evaluate(() => window.DirectorTimeline.getCues());
const dur = await page.evaluate(() => window.DirectorTimeline.getDuration());

if (mode === 'qa') {
  fs.mkdirSync('qa', { recursive: true });
  const beats = [
    ['01_snap', cues.cableSnap + 0.15],
    ['02_fall', cues.freeFall + 1.2],
    ['03_jump', cues.jumpTry + 0.25],
    ['04_impact', cues.subtract70 + 0.15],
    ['05_ceiling', cues.ceilingBonk + 0.1],
    ['06_flat', cues.lieFlat + 1.2],
    ['07_spread', cues.spreadForce + 0.8],
    ['08_outro', cues.outro + 0.8],
  ];
  for (const [name, t] of beats) {
    await page.evaluate((tt) => window.DirectorTimeline.setTime(tt), t);
    await page.screenshot({ path: `qa/${name}.png`, type: 'png' });
    console.log('QA beat', name, t.toFixed(2) + 's');
  }
  // Verify reverse seeking works deterministically
  const revOk = await page.evaluate((tt) => {
    const a = window.DirectorTimeline.setTime(tt);
    const b = window.DirectorTimeline.setTime(0.5);
    const c = window.DirectorTimeline.setTime(tt);
    return a && b && c;
  }, cues.spreadForce);
  console.log('Reverse seek check:', revOk ? 'PASS' : 'FAIL');
  console.log('Console/WebGL errors:', errors.length);
  console.log('Duration:', dur.toFixed(2) + 's', 'Total frames @30fps:', Math.ceil(dur * 30));
} else {
  const s = +(process.argv[3] || 0);
  const e = +(process.argv[4] || Math.ceil(dur * 30));
  const outp = process.argv[5] || 'video_noaudio.mp4';
  const ff = spawn(
    'ffmpeg',
    [
      '-v', 'error', '-y',
      '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-',
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p',
      outp,
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] }
  );
  const T0 = Date.now();
  for (let f = s; f < e; f++) {
    await page.evaluate((tt) => window.DirectorTimeline.setTime(tt), f / 30);
    const buf = await page.screenshot({ type: 'jpeg', quality: 92 });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (f % 60 === 0) console.log(`${outp} ${f}/${e} ${((Date.now() - T0) / Math.max(1, f - s + 1)).toFixed(0)}ms/f`);
  }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
}

await browser.close();
srv.close();
