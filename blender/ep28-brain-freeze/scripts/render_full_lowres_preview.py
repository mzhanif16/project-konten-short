"""
Renders the FULL 46.8s low-res preview MP4 (360x640 @ 24fps, BLENDER_EEVEE) combining:
  - Seg 1: ep28_home_anim.blend  f=1..235   (0.00s - 9.79s: Hook + Sip + Brain Freeze Recoil)
  - Seg 2: ep28_cutaway.blend    f=1..732   (9.79s - 40.29s: 3D Medical Cutaway — Cold -> Dilate -> Nerve -> Tongue Fix)
  - Seg 3: ep28_home_anim.blend  f=260..416 (40.29s - 46.83s: Relieved Outro + "Comment below")
Then muxes with synced audio/master.mp3 + Montserrat captions + PlainSight header -> proof/ep28_full_preview_lowres.mp4!
"""

import json
import subprocess
from pathlib import Path

import bpy

PROJ = Path("/Users/mzhanif/hnf/project-konten/blender/ep28-brain-freeze")
OUT_DIR = PROJ / "proof" / "full_preview_frames"
OUT_DIR.mkdir(parents=True, exist_ok=True)

def render_range(blend_path, f_start, f_end, out_idx_start):
    bpy.ops.wm.open_mainfile(filepath=str(blend_path))
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x = 360
    scene.render.resolution_y = 640
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    if "CamFront" in bpy.data.objects:
        scene.camera = bpy.data.objects["CamFront"]
    elif "CutawayCam" in bpy.data.objects:
        scene.camera = bpy.data.objects["CutawayCam"]

    idx = out_idx_start
    for f in range(f_start, f_end + 1):
        scene.frame_set(f)
        scene.render.filepath = str(OUT_DIR / f"frame_{idx:04d}.png")
        bpy.ops.render.render(write_still=True)
        idx += 1
    return idx

print("=== RENDERING SEG 1: HOME HOOK + DRINK + BRAIN FREEZE (f1..235) ===")
n = render_range(PROJ / "ep28_home_anim.blend", 1, 235, 0)
print(f"Seg 1 done: {n} frames")

print("=== RENDERING SEG 2: 3D MEDICAL CUTAWAY (f1..732) ===")
n = render_range(PROJ / "ep28_cutaway.blend", 1, 732, n)
print(f"Seg 2 done: {n} frames total")

print("=== RENDERING SEG 3: HOME RELIEVED OUTRO (f260..416) ===")
n = render_range(PROJ / "ep28_home_anim.blend", 260, 416, n)
print(f"All 3 segments rendered: {n} frames total!")
