import fs from "node:fs";
import path from "node:path";
import { Resvg } from "@resvg/resvg-js";

const captionCache = new Map();

export function buildCaptionChunks(words) {
  const chunks = [];
  let i = 0;
  while (i < words.length) {
    const first = words[i];
    const second = words[i + 1];
    // 1-2 words per display (max 3 if very short)
    const group = [first];
    if (second && !first.word.endsWith(".") && !first.word.endsWith("?") && first.word.length + second.word.length <= 13) {
      group.push(second);
    }
    const text = group.map((w) => w.word).join(" ");
    const startSec = first.startSec;
    const nextW = words[i + group.length];
    const rawEnd = group[group.length - 1].endSec;
    const endSec = nextW ? Math.min(rawEnd + 0.1, nextW.startSec) : rawEnd + 0.25;
    chunks.push({ text, startSec, endSec });
    i += group.length;
  }
  return chunks;
}

export function renderCaptionPng(text, fontPath) {
  if (captionCache.has(text)) return captionCache.get(text);

  const safeText = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="1080" height="220" viewBox="0 0 1080 220">
      <defs>
        <filter id="capShadow" x="-10%" y="-10%" width="120%" height="130%">
          <feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#000000" flood-opacity="0.65"/>
        </filter>
      </defs>
      <text
        x="540"
        y="128"
        text-anchor="middle"
        font-family="Montserrat"
        font-weight="800"
        font-size="72"
        fill="#FFFFFF"
        stroke="#000000"
        stroke-width="12"
        stroke-linejoin="round"
        paint-order="stroke"
        filter="url(#capShadow)"
      >${safeText}</text>
    </svg>
  `;

  const resvg = new Resvg(svg, {
    font: {
      fontFiles: fs.existsSync(fontPath) ? [path.resolve(fontPath)] : [],
      loadSystemFonts: true,
      defaultFontFamily: "Montserrat",
    },
    fitTo: { mode: "width", value: 1080 },
  });
  const pngBuffer = resvg.render().asPng();
  const dataUrl = `data:image/png;base64,${pngBuffer.toString("base64")}`;
  captionCache.set(text, dataUrl);
  return dataUrl;
}
