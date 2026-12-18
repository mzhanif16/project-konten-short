import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";
import { getCharacterDataUrl } from "../src/characters.mjs";
import { buildCaptionChunks, renderCaptionPng } from "../src/captions.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = path.resolve(__dirname, "..");

const timeline = JSON.parse(fs.readFileSync(path.join(PROJECT_DIR, "timeline.json"), "utf8"));
const shotsData = JSON.parse(fs.readFileSync(path.join(PROJECT_DIR, "shots.json"), "utf8"));
const captionChunks = buildCaptionChunks(timeline.words);
const fontPath = path.join(PROJECT_DIR, "assets/fonts/Montserrat-ExtraBold.ttf");

function easeInOutCubic(x) {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpVec(a, b, t) {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

function rmsToMouth(rms) {
  if (rms < 0.08) return "closed";
  if (rms < 0.24) return "small_open";
  if (rms < 0.48) return "mid_open";
  if (rms < 0.72) return "round_o";
  return "wide_open";
}

export function getFrameState(frameIndex) {
  const fps = timeline.fps || 30;
  const t = frameIndex / fps;
  const shot =
    shotsData.shots.find((s) => t >= s.startSec && t < s.endSec) ||
    shotsData.shots[shotsData.shots.length - 1];
  const u = Math.min(1, Math.max(0, (t - shot.startSec) / Math.max(0.01, shot.endSec - shot.startSec)));
  const eu = easeInOutCubic(u);

  const rms = timeline.rmsEnvelope[Math.min(frameIndex, timeline.rmsEnvelope.length - 1)] || 0;
  const mouth = rmsToMouth(rms);
  const blink = frameIndex % 110 >= 106;

  const resolveChar = (role, cfg) => {
    if (!cfg) return { cfg: null, url: null };
    const pos = cfg.posTo ? lerpVec(cfg.pos, cfg.posTo, eu) : cfg.pos;
    const m = cfg.talk ? mouth : "closed";
    const url = getCharacterDataUrl(role, cfg.expr || "netral", m, cfg.pose || "idle", blink, t * 10, t * 26);
    return { cfg: { ...cfg, pos }, url };
  };

  const leoR = resolveChar("leo", shot.leo);
  const cowR = resolveChar("coworker", shot.coworker);
  const engR = resolveChar("engineer", shot.engineer);

  const activeCap = captionChunks.find((c) => t >= c.startSec && t <= c.endSec);
  let captionUrl = null;
  let captionScale = 1;
  if (activeCap) {
    captionUrl = renderCaptionPng(activeCap.text, fontPath);
    const dt = t - activeCap.startSec;
    captionScale = dt < 0.1 ? lerp(0.85, 1.0, dt / 0.1) : 1.0;
  }

  const btnTap = shot.buttonPressed > 0.5 ? (Math.sin(t * 26) > 0 ? 1.0 : 0.2) : 0.0;

  return {
    t,
    location: shot.location,
    camPos: lerpVec(shot.camFrom, shot.camTo, eu),
    camTarget: lerpVec(shot.targetFrom, shot.targetTo, eu),
    fov: shot.fov,
    doorOpen: shot.doorOpen,
    buttonPressed: btnTap,
    leo: leoR.cfg,
    coworker: cowR.cfg,
    engineer: engR.cfg,
    leoUrl: leoR.url,
    coworkerUrl: cowR.url,
    engineerUrl: engR.url,
    vfx: shot.vfx,
    captionUrl,
    captionScale,
  };
}

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanPath = (req.url || "/").split("?")[0];
      const rel = cleanPath === "/" ? "renderer.html" : cleanPath.slice(1);
      const fullPath = path.join(PROJECT_DIR, rel);
      if (!fs.existsSync(fullPath)) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      const ext = path.extname(fullPath);
      const mime =
        ext === ".html" ? "text/html" : ext === ".js" || ext === ".mjs" ? "application/javascript" : "application/octet-stream";
      res.writeHead(200, { "Content-Type": mime });
      fs.createReadStream(fullPath).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

async function main() {
  const outDir = path.join(PROJECT_DIR, "storyboard_frames");
  fs.mkdirSync(outDir, { recursive: true });

  const { server, port } = await startServer();
  const browser = await puppeteer.launch({
    headless: "new",
    executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"],
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
    await page.goto(`http://127.0.0.1:${port}/renderer.html`, { waitUntil: "networkidle0" });

    // 9 representative key frames across all scenes
    const pickShots = [0, 1, 2, 3, 5, 7, 9, 11, 12];
    for (let idx = 0; idx < pickShots.length; idx++) {
      const shot = shotsData.shots[pickShots[idx]];
      const midSec = (shot.startSec + shot.endSec) * 0.5;
      const frameIdx = Math.min(timeline.totalFrames - 1, Math.round(midSec * 30));
      const state = getFrameState(frameIdx);
      await page.evaluate((s) => window.renderFrame(s), state);
      const file = path.join(outDir, `sb_${String(idx + 1).padStart(2, "0")}.png`);
      await page.screenshot({ path: file });
      console.log(`Captured ${shot.id} -> ${file}`);
    }

    const sbPath = path.join(PROJECT_DIR, "storyboard.png");
    execFileSync(
      "ffmpeg",
      [
        "-y",
        "-pattern_type",
        "glob",
        "-i",
        path.join(outDir, "sb_*.png"),
        "-vf",
        "scale=360:640,tile=3x3",
        sbPath,
      ],
      { stdio: "inherit" }
    );
    console.log(`Combined storyboard -> ${sbPath}`);
  } finally {
    await browser.close();
    server.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
