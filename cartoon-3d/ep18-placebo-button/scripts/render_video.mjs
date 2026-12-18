import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";
import { getFrameState } from "./render_storyboard.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = path.resolve(__dirname, "..");
const timeline = JSON.parse(fs.readFileSync(path.join(PROJECT_DIR, "timeline.json"), "utf8"));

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
    server.listen(0, "127.0.0.1", () => resolve({ server, port: server.address().port }));
  });
}

async function main() {
  const outDir = path.join(PROJECT_DIR, "out");
  fs.mkdirSync(outDir, { recursive: true });
  const outMp4 = path.join(outDir, "PlainSight_EP18_PlaceboButton_V2.mp4");
  const audioMix = path.join(PROJECT_DIR, "audio", "final_mix.wav");

  const { server, port } = await startServer();
  const browser = await puppeteer.launch({
    headless: "new",
    executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"],
  });

  const ff = spawn(
    "ffmpeg",
    [
      "-y",
      "-f",
      "image2pipe",
      "-vcodec",
      "png",
      "-r",
      String(timeline.fps || 30),
      "-i",
      "-",
      "-i",
      audioMix,
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-crf",
      "17",
      "-preset",
      "medium",
      "-c:a",
      "aac",
      "-b:a",
      "192k",
      "-movflags",
      "+faststart",
      "-shortest",
      outMp4,
    ],
    { stdio: ["pipe", "inherit", "inherit"] }
  );

  const ffDone = new Promise((resolve, reject) => {
    ff.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`))));
    ff.on("error", reject);
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
    await page.goto(`http://127.0.0.1:${port}/renderer.html`, { waitUntil: "networkidle0" });

    const totalFrames = timeline.totalFrames;
    for (let f = 0; f < totalFrames; f++) {
      const state = getFrameState(f);
      await page.evaluate((s) => window.renderFrame(s), state);
      const pngBuf = await page.screenshot({ type: "png" });
      if (!ff.stdin.write(pngBuf)) {
        await new Promise((r) => ff.stdin.once("drain", r));
      }
      if (f % 150 === 0 || f === totalFrames - 1) {
        console.log(`Rendered frame ${f + 1}/${totalFrames}`);
      }
    }
    ff.stdin.end();
    await ffDone;
    console.log(`Done! Final video -> ${outMp4}`);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
