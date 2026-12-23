"""
Portable Final Muxer for PlainSight EP28 (Mac / Windows / Linux).
Composites render/final_frames/frame_*.png (auto-upscaling 720p->1080p cleanly with Lanczos if needed)
+ top PlainSight brand mark + synced Montserrat captions at 68% height + audio/master.mp3 (-14 LUFS)
-> Brain_Freeze_EP28_FINAL.mp4 (1080x1920 @ 24fps).
"""

import json
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

PROJ = Path(__file__).resolve().parent.parent
FDIR = PROJ / "render" / "final_frames"
AUDIO = PROJ / "audio" / "master.mp3"
TIMINGS = json.loads((PROJ / "timings.json").read_text())
FONT_PATH = PROJ / "Montserrat.ttf"
OUT_MP4 = PROJ / "Brain_Freeze_EP28_FINAL.mp4"

W, H, FPS = 1080, 1920, 24
frames = sorted(FDIR.glob("frame_*.png"))
if not frames:
    raise SystemExit(f"No frames found in {FDIR}! Run render_final_ep28.py first.")

captions = TIMINGS["captions"]
font_cap = ImageFont.truetype(str(FONT_PATH), 74)
font_brand = ImageFont.truetype(str(FONT_PATH), 36)

brand_layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
bd = ImageDraw.Draw(brand_layer)
w1 = bd.textlength("Plain", font=font_brand)
w2 = bd.textlength("Sight", font=font_brand)
bx = (W - (w1 + w2)) / 2
bd.text((bx, 88), "Plain", font=font_brand, fill=(255, 255, 255, 220), stroke_width=4, stroke_fill=(0, 0, 0, 140))
bd.text((bx + w1, 88), "Sight", font=font_brand, fill=(249, 115, 22, 240), stroke_width=4, stroke_fill=(0, 0, 0, 140))

cmd = [
    "ffmpeg", "-v", "error", "-y",
    "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
    "-i", str(AUDIO),
    "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart",
    str(OUT_MP4),
]
proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)

cap_cache = {}
def get_cap_layer(text: str):
    if text not in cap_cache:
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(lay)
        bb = d.textbbox((0, 0), text, font=font_cap, stroke_width=11)
        d.text(((W - (bb[2] - bb[0])) / 2, int(H * 0.68)), text, font=font_cap,
               fill=(255, 255, 255, 255), stroke_width=11, stroke_fill=(7, 11, 20, 255))
        cap_cache[text] = lay
    return cap_cache[text]

for idx, fp in enumerate(frames):
    t = idx / FPS
    img = Image.open(fp).convert("RGBA")
    if img.size != (W, H):
        img = img.resize((W, H), Image.LANCZOS)
    img.alpha_composite(brand_layer)
    cap = next((c for c in captions if c["start"] <= t <= c["end"] + 0.08), None)
    if cap and cap["text"].strip():
        img.alpha_composite(get_cap_layer(cap["text"].strip()))
    proc.stdin.write(img.convert("RGB").tobytes())
    if idx % 150 == 0:
        print(f"Muxed {idx}/{len(frames)} frames")

proc.stdin.close()
if proc.wait() != 0:
    raise SystemExit("ffmpeg failed!")
print(f"DONE! Final video saved to: {OUT_MP4}")
