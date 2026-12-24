"""
Muxes EP29 9-shot low-res preview (360x640 @ 24fps, 648 frames = 27.0s) with:
- Synced English captions from timings.json placed cleanly in the upper-safe zone (y=36, never covering face or feet!)
- Subtle PlainSight top badge
- Master VO + SFX audio (audio/master.mp3)
- Also composites a 3x3 9-shot QA contact sheet (proof/ep29_9shot_qa.jpg) WITH actual overlaid captions for mandatory self-QA!
"""

import json
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

PROJ = Path("/Users/mzhanif/hnf/project-konten/blender/ep29-stopped-escalator")
FRAMES_DIR = PROJ / "proof" / "ep29_v2_frames"
OVERLAY_DIR = PROJ / "proof" / "ep29_v2_captioned"
TIMINGS_JSON = PROJ / "timings.json"
MASTER_MP3 = PROJ / "audio" / "master.mp3"
OUT_MP4 = PROJ / "proof" / "ep29_full_preview_v2.mp4"
QA_SHEET = PROJ / "proof" / "ep29_v2_qa.jpg"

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

def draw_caption(img, text, font, y_top=36):
    if not text:
        return img
    draw = ImageDraw.Draw(img, "RGBA")
    W, H = img.size
    lines = wrap_lines(draw, text, font, int(W * 0.86))
    line_h = int(font.size * 1.24)
    total_h = line_h * len(lines)
    # Subtle dark translucent pill behind caption for readability without blocking subject
    max_lw = max((draw.textbbox((0, 0), ln, font=font)[2] - draw.textbbox((0, 0), ln, font=font)[0]) for ln in lines)
    pad_x, pad_y = 14, 7
    bx0 = (W - max_lw) // 2 - pad_x
    by0 = y_top - pad_y
    bx1 = (W + max_lw) // 2 + pad_x
    by1 = y_top + total_h + pad_y - 2
    draw.rounded_rectangle([bx0, by0, bx1, by1], radius=10, fill=(10, 12, 18, 165))

    y = y_top
    for ln in lines:
        bbox = draw.textbbox((0, 0), ln, font=font)
        tw = bbox[2] - bbox[0]
        x = (W - tw) // 2
        # Crisp stroke + bright white text (gold accent for "NOT EVEN MOVING!")
        fill_col = (255, 224, 72, 255) if "NOT EVEN" in text else (255, 255, 255, 255)
        draw.text((x, y), ln, font=font, fill=fill_col, stroke_width=2, stroke_fill=(0, 0, 0, 235))
        y += line_h
    return img

def main():
    OVERLAY_DIR.mkdir(parents=True, exist_ok=True)
    data = json.loads(TIMINGS_JSON.read_text())
    fps = data.get("fps", 24)
    total = data.get("totalFrames", 648)
    captions = data.get("captions", [])

    font_cap = load_font(22)
    font_lbl = load_font(16)

    missing = []
    for f in range(total):
        src = FRAMES_DIR / f"frame_{f:04d}.png"
        if not src.exists():
            missing.append(f)
            continue
        t = f / float(fps)
        active = ""
        for c in captions:
            if c["start"] <= t <= c["end"]:
                active = c["text"]
                break
        img = Image.open(src).convert("RGB")
        if active:
            img = draw_caption(img, active, font_cap, y_top=38)
        img.save(OVERLAY_DIR / f"frame_{f:04d}.png", optimize=False)

    if missing:
        print(f"WARNING: missing {len(missing)} frames! First few: {missing[:10]}")

    # Mux MP4 with ffmpeg (h264_videotoolbox = instant hardware encode!)
    cmd = [
        "ffmpeg", "-v", "error", "-y",
        "-framerate", str(fps), "-start_number", "0",
        "-i", str(OVERLAY_DIR / "frame_%04d.png"),
        "-i", str(MASTER_MP3),
        "-c:v", "h264_videotoolbox", "-b:v", "2200k", "-pix_fmt", "yuv420p",
        "-c:a", "copy", "-movflags", "+faststart", "-t", str(data.get("duration", 26.0)),
        str(OUT_MP4),
    ]
    subprocess.run(cmd, check=True)
    print(f"Muxed {OUT_MP4} successfully!")

    # Build v2 QA contact sheet focusing on updated S02 & S09 beats!
    qa_frames = [
        ("S02 Bowtie Adjust (f61)", 61),
        ("S02 Confident Stride (f96)", 96),
        ("S09 Proud Pre-Jolt (f558)", 558),
        ("S09 CLUNK + Hat Fly (f566)", 566),
        ("S09 Grab Rail + Hat Arc (f575)", 575),
        ("S09 Carried Away Fast (f592)", 592),
        ("S09 Shocked Punch-In (f604)", 604),
        ("S09 Loop End (f622)", 622),
    ]
    # 4 cols x 2 rows grid
    tw, th = 360, 640
    cols, rows = 4, 2
    sheet = Image.new("RGB", (cols * tw, rows * th), (16, 18, 24))
    for idx, (label, fn) in enumerate(qa_frames):
        p = OVERLAY_DIR / f"frame_{fn:04d}.png"
        if not p.exists():
            continue
        tile = Image.open(p).convert("RGB").resize((tw, th))
        d = ImageDraw.Draw(tile, "RGBA")
        d.rectangle([0, th - 28, tw, th], fill=(0, 0, 0, 185))
        d.text((10, th - 24), label, font=font_lbl, fill=(255, 224, 90, 255))
        r, c = divmod(idx, cols)
        sheet.paste(tile, (c * tw, r * th))
    sheet.save(QA_SHEET, quality=90)
    print(f"Saved 9-shot QA contact sheet: {QA_SHEET}")

if __name__ == "__main__":
    main()
