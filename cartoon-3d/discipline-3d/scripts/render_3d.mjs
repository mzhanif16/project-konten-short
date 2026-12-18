import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = path.resolve(__dirname, "..");
const isPreview = process.argv.includes("--preview");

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

    if (isPreview) {
      const times = [1.5, 4.5, 9.0, 18.0];
      for (let i = 0; i < times.length; i++) {
        await page.evaluate((sec) => window.renderFrame(sec), times[i]);
        const p = path.join(outDir, `preview_${i + 1}.png`);
        await page.screenshot({ path: p });
        console.log(`Preview -> ${p}`);
      }
      return;
    }

    const totalFrames = 1107;
    const fps = 30;
    const outMp4 = path.join(outDir, "Discipline_3D_Replica_V3.mp4");
    const audioPath = path.join(PROJECT_DIR, "audio.mp3");

    const ff = spawn(
      "ffmpeg",
      [
        "-y",
        "-f",
        "image2pipe",
        "-vcodec",
        "png",
        "-r",
        String(fps),
        "-i",
        "-",
        "-i",
        audioPath,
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

    for (let f = 0; f < totalFrames; f++) {
      await page.evaluate((sec) => window.renderFrame(sec), f / fps);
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
    console.log(`Done! -> ${outMp4}`);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
