"""
Muxes EP29 final Cycles 1080x1920 PNG sequence (624 frames = 26.0s @ 24fps) with:
- Crisp 1080p Montserrat captions from timings.json (upper-safe zone y=114, never covering face or feet!)
- Synced master VO + SFX audio (audio/master.mp3)
- High-bitrate hardware H.264 encode (h264_videotoolbox 12 Mbps) -> ep29_final_1080x1920.mp4!
"""

import json
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

PROJ = Path(__file__).resolve().parent.parent
FRAMES_DIR = PROJ / "final_frames"
CAP_DIR = PROJ / "final_frames_captioned"
TIMINGS_JSON = PROJ / "timings.json"
MASTER_MP3 = PROJ / "audio" / "master.mp3"
OUT_MP4 = PROJ / "ep29_final_1080x1920.mp4"

FONT_CANDIDATES = [
    "/Users/mzhanif/Library/Fonts/Montserrat-ExtraBold.ttf",
    "/Users/mzhanif/Library/Fonts/Montserrat-Bold.ttf",
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
    "/System/Library/Fonts/Helvetica.ttc",
]

def load_font(size):
    for p in FONT_CANDIDATES:
        if Path(p).exists():
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                pass
    return ImageFont.load_default()

def wrap_lines(draw, text, font, max_w):
    words = text.split()
    lines, cur = [], []
    for w in words:
        cand = " ".join(cur + [w])
        bbox = draw.textbbox((0, 0), cand, font=font)
        if bbox[2] - bbox[0] <= max_w or not cur:
            cur.append(w)
        else:
            lines.append(" ".join(cur))
            cur = [w]
    if cur:
        lines.append(" ".join(cur))
    return lines

def draw_caption_1080(img, text, font, y_top=114):
    if not text:
        return img
    draw = ImageDraw.Draw(img, "RGBA")
    W, H = img.size
    lines = wrap_lines(draw, text, font, int(W * 0.86))
    line_h = int(font.size * 1.24)
    total_h = line_h * len(lines)
    max_lw = max((draw.textbbox((0, 0), ln, font=font)[2] - draw.textbbox((0, 0), ln, font=font)[0]) for ln in lines)
    pad_x, pad_y = 42, 21
    bx0 = (W - max_lw) // 2 - pad_x
    by0 = y_top - pad_y
    bx1 = (W + max_lw) // 2 + pad_x
    by1 = y_top + total_h + pad_y - 6
    draw.rounded_rectangle([bx0, by0, bx1, by1], radius=28, fill=(10, 12, 18, 168))

    y = y_top
    for ln in lines:
        bbox = draw.textbbox((0, 0), ln, font=font)
        tw = bbox[2] - bbox[0]
        x = (W - tw) // 2
        fill_col = (255, 224, 72, 255) if "NOT EVEN" in text else (255, 255, 255, 255)
        draw.text((x, y), ln, font=font, fill=fill_col, stroke_width=5, stroke_fill=(0, 0, 0, 235))
        y += line_h
    return img

def main():
    CAP_DIR.mkdir(parents=True, exist_ok=True)
    data = json.loads(TIMINGS_JSON.read_text())
    fps = data.get("fps", 24)
    total = data.get("totalFrames", 624)
    captions = data.get("captions", [])
    font_cap = load_font(66)

    missing = [f for f in range(total) if not (FRAMES_DIR / f"frame_{f:04d}.png").exists()]
    if missing:
        raise RuntimeError(f"Missing {len(missing)} final PNG frames! First few: {missing[:10]}")

    for f in range(total):
        t = f / float(fps)
        active = ""
        for c in captions:
            if c["start"] <= t <= c["end"]:
                active = c["text"]
                break
        img = Image.open(FRAMES_DIR / f"frame_{f:04d}.png").convert("RGB")
        if active:
            img = draw_caption_1080(img, active, font_cap, y_top=114)
        img.save(CAP_DIR / f"frame_{f:04d}.png", compress_level=1)

    cmd = [
        "ffmpeg", "-v", "warning", "-y",
        "-framerate", str(fps), "-start_number", "0",
        "-i", str(CAP_DIR / "frame_%04d.png"),
        "-i", str(MASTER_MP3),
        "-c:v", "h264_videotoolbox", "-b:v", "12M", "-pix_fmt", "yuv420p",
        "-c:a", "copy", "-movflags", "+faststart", "-t", str(data.get("duration", 26.0)),
        str(OUT_MP4),
    ]
    subprocess.run(cmd, check=True)
    print(f"FINAL 1080x1920 MP4 READY: {OUT_MP4}")

if __name__ == "__main__":
    main()
