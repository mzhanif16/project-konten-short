import json
import math
from pathlib import Path
import bpy

PROJ = Path("/Users/mzhanif/hnf/project-konten/blender/ep28-brain-freeze")
BLEND = str(PROJ / "ep28_brain_freeze.blend")
RENDER_DIR = PROJ / "render"
RENDER_DIR.mkdir(parents=True, exist_ok=True)
TIMINGS = json.loads((PROJ / "timings.json").read_text())
CUES = TIMINGS["cues"]
FPS = 30
TOTAL = int(math.ceil(TIMINGS["duration"] * FPS))

bpy.ops.wm.open_mainfile(filepath=BLEND)
scene = bpy.context.scene
scene.render.resolution_x = 1080
scene.render.resolution_y = 1920
scene.render.resolution_percentage = 100
scene.render.fps = FPS
scene.render.image_settings.file_format = 'PNG'
scene.render.use_overwrite = False
scene.render.use_placeholder = True
scene.render.filepath = str(RENDER_DIR / "frame_")
if hasattr(scene.eevee, "taa_render_samples"):
    scene.eevee.taa_render_samples = 12

scene.frame_start = 1
scene.frame_end = TOTAL

# Ensure timeline camera markers stay strictly bound
cam_cafe = bpy.data.objects["CamCafe"]
cam_anat = bpy.data.objects["CamAnat"]
scene.timeline_markers.clear()
def add_cut(name, t, cam):
    m = scene.timeline_markers.new(name, frame=max(1, int(round(t * FPS)) + 1))
    m.camera = cam
add_cut("S1_CafeHook", 0.0, cam_cafe)
add_cut("S2_AnatomyCut", CUES["mythBust"] - 0.15, cam_anat)
add_cut("S3_CafeRelief", CUES["relief"] - 0.25, cam_cafe)

print(f"Rendering {TOTAL} frames (1080x1920 @ {FPS}fps) -> {RENDER_DIR}")
bpy.ops.render.render(animation=True)
print("FULL BLENDER RENDER COMPLETE!")
