"""
Assembles Blender 5.3 PNG frames (render/frame_####.png) + crisp Montserrat word-by-word captions
+ top PlainSight brand mark + audio/master.mp3 (-14 LUFS) into Brain_Freeze_BLENDER_FINAL.mp4
"""

import json
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

PROJ = Path("/Users/mzhanif/hnf/project-konten/blender/ep28-brain-freeze")
RENDER_DIR = PROJ / "render"
AUDIO = PROJ / "audio" / "master.mp3"
TIMINGS = json.loads((PROJ / "timings.json").read_text())
FONT_PATH = "/Users/mzhanif/hnf/project-konten/kartun-3d/ep26-falling-elevator/public/Montserrat.ttf"
OUT_MP4 = PROJ / "Brain_Freeze_BLENDER_V2_FINAL.mp4"

FPS = 30
W, H = 1080, 1920
captions = TIMINGS["captions"]
frames = sorted(RENDER_DIR.glob("frame_*.png"))
if not frames:
    raise SystemExit("No rendered frames found!")

font_cap = ImageFont.truetype(FONT_PATH, 74)
font_brand = ImageFont.truetype(FONT_PATH, 36)

# Pre-render small top PlainSight brand overlay once
brand_layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
bd = ImageDraw.Draw(brand_layer)
t1, t2 = "Plain", "Sight"
w1 = bd.textlength(t1, font=font_brand)
w2 = bd.textlength(t2, font=font_brand)
bx = (W - (w1 + w2)) / 2
by = 88
bd.text((bx, by), t1, font=font_brand, fill=(255, 255, 255, 220), stroke_width=4, stroke_fill=(0, 0, 0, 140))
bd.text((bx + w1, by), t2, font=font_brand, fill=(249, 115, 22, 240), stroke_width=4, stroke_fill=(0, 0, 0, 140))

cmd = [
    "ffmpeg", "-v", "error", "-y",
    "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
    "-i", str(AUDIO),
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart",
    str(OUT_MP4),
]
proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)

cap_cache = {}
def get_cap_layer(text: str):
    if text in cap_cache:
        return cap_cache[text]
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    bbox = d.textbbox((0, 0), text, font=font_cap, stroke_width=11)
    tw = bbox[2] - bbox[0]
    tx = (W - tw) / 2
    ty = int(H * 0.68)  # 68% screen height: clear of face & clear of TikTok bottom UI!
    d.text((tx, ty), text, font=font_cap, fill=(255, 255, 255, 255), stroke_width=11, stroke_fill=(7, 11, 20, 255))
    cap_cache[text] = layer
    return layer

for idx, fp in enumerate(frames):
    t = idx / FPS
    img = Image.open(fp).convert("RGBA")
    img.alpha_composite(brand_layer)
    cap = next((c for c in captions if c["start"] <= t <= c["end"] + 0.08), None)
    if cap and cap["text"].strip():
        img.alpha_composite(get_cap_layer(cap["text"].strip()))
    proc.stdin.write(img.convert("RGB").tobytes())
    if idx % 150 == 0:
        print(f"Muxed {idx}/{len(frames)} frames")

proc.stdin.close()
rc = proc.wait()
if rc != 0:
    raise SystemExit(f"ffmpeg failed with code {rc}")
print(f"DONE! Saved: {OUT_MP4}")
