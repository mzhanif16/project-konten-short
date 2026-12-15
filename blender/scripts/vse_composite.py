"""
Composites render/gravity_plate.mp4 + audio/gravity_vo.mp3 + editorial captions
using Blender's Video Sequence Editor (VSE) into render/PlainSight_EP04_Gravity_FINAL.mp4.
"""

import json
from pathlib import Path
import bpy

ROOT = Path("/Users/mzhanif/hnf/blender")
PLATE_MP4 = str(ROOT / "render" / "gravity_plate.mp4")
VO_MP3 = str(ROOT / "audio" / "gravity_vo.mp3")
MANIFEST = ROOT / "audio" / "gravity_manifest.json"
OUT_MP4 = str(ROOT / "render" / "PlainSight_EP04_Gravity_FINAL.mp4")

FPS = 60

bpy.ops.wm.read_homefile(use_empty=True)
scene = bpy.context.scene
scene.render.resolution_x = 1080
scene.render.resolution_y = 1920
scene.render.resolution_percentage = 100
scene.render.fps = FPS
scene.frame_start = 1
scene.frame_end = 3000

im = scene.render.image_settings
if hasattr(im, "media_type"):
    im.media_type = 'VIDEO'
im.file_format = 'FFMPEG'
scene.render.ffmpeg.format = 'MPEG4'
scene.render.ffmpeg.codec = 'H264'
scene.render.ffmpeg.constant_rate_factor = 'HIGH'
scene.render.ffmpeg.audio_codec = 'AAC'
scene.render.ffmpeg.audio_bitrate = 192
scene.render.filepath = OUT_MP4

scene.sequence_editor_create()
seq = scene.sequence_editor
strips = seq.strips if hasattr(seq, "strips") else seq.sequences

# Channel 1: 3D Rendered Plate
strips.new_movie(name="Plate_3D", filepath=PLATE_MP4, channel=1, frame_start=1)

# Channel 2: Cloned Voiceover
strips.new_sound(name="Voiceover", filepath=VO_MP3, channel=2, frame_start=1)


def add_text_strip(name, text, f_start, f_end, channel, loc_y, size, color_rgba, outline_rgba):
    fs = max(1, int(f_start))
    fe = min(3001, int(f_end))
    t = strips.new_effect(
        name=name,
        type='TEXT',
        channel=channel,
        frame_start=fs,
        length=max(2, fe - fs),
    )
    t.text = text
    t.font_size = size
    t.location = (0.5, loc_y)
    t.color = color_rgba
    t.use_outline = True
    t.outline_color = outline_rgba
    t.outline_width = 0.08
    if hasattr(t, "alignment_x"):
        t.alignment_x = 'CENTER'
    if hasattr(t, "align_x"):
        t.align_x = 'CENTER'
    t.blend_type = 'ALPHA_OVER'
    return t


# Colors (linear-ish RGBA for VSE)
CHARCOAL = (0.05, 0.045, 0.04, 1.0)
PEACH_OUT = (0.92, 0.84, 0.77, 1.0)
OFF_WHITE = (0.96, 0.95, 0.93, 1.0)
NAVY_OUT = (0.02, 0.04, 0.10, 1.0)
ORANGE = (0.85, 0.22, 0.05, 1.0)

# Top editorial headline during Scene 1 (0.15s .. 4.35s)
add_text_strip(
    "Title_Hook",
    "Gravity Isn't Actually\nPulling You Down",
    int(0.15 * FPS),
    int(4.35 * FPS),
    channel=4,
    loc_y=0.84,
    size=54,
    color_rgba=CHARCOAL,
    outline_rgba=PEACH_OUT,
)

# Outro PlainSight wordmark (48.0s .. 50.0s)
add_text_strip(
    "Outro_Wordmark",
    "PlainSight",
    int(48.0 * FPS),
    3001,
    channel=4,
    loc_y=0.50,
    size=84,
    color_rgba=OFF_WHITE,
    outline_rgba=NAVY_OUT,
)

# Kinetic captions from word-level manifest (Channel 3)
data = json.loads(MANIFEST.read_text(encoding="utf-8"))
words = data["words"]
chunk_size = 3
for i in range(0, len(words), chunk_size):
    chunk = words[i : i + chunk_size]
    start_s = chunk[0]["start"]
    end_s = chunk[-1]["end"]
    if i + chunk_size < len(words):
        end_s = min(end_s + 0.10, words[i + chunk_size]["start"])
    else:
        end_s = min(end_s + 0.30, 47.9)

    f_start = max(1, int(start_s * FPS))
    f_end = max(f_start + 2, int(end_s * FPS))
    line_text = " ".join(w["word"] for w in chunk)

    is_peach = start_s < 13.0
    col = CHARCOAL if is_peach else OFF_WHITE
    out_col = PEACH_OUT if is_peach else NAVY_OUT

    add_text_strip(
        f"Cap_{i}",
        line_text,
        f_start,
        f_end,
        channel=3,
        loc_y=0.24,
        size=64,
        color_rgba=col,
        outline_rgba=out_col,
    )

print("Starting VSE final render...")
bpy.ops.render.render(animation=True)
print("VSE Final Render Done ->", OUT_MP4)
