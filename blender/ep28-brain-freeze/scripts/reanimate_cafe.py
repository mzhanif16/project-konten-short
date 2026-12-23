import json
import math
from pathlib import Path

import bpy
from mathutils import Vector

PROJ = Path("/Users/mzhanif/hnf/project-konten/blender/ep28-brain-freeze")
BLEND = str(PROJ / "ep28_brain_freeze.blend")
RENDER_DIR = PROJ / "render"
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
if hasattr(scene.eevee, "taa_render_samples"):
    scene.eevee.taa_render_samples = 12

arm = bpy.data.objects.get("Armature")
if not arm:
    raise SystemExit("Armature not found!")

# Clear old static keyframes on Armature
arm.animation_data_clear()
arm.location = (0.0, 0.0, 0.0)
arm.rotation_euler = (0.0, 0.0, math.pi)
pb = arm.pose.bones

def set_b(name, rx, ry, rz, frame):
    if name in pb:
        pb[name].rotation_mode = 'XYZ'
        pb[name].rotation_euler = (rx, ry, rz)
        pb[name].keyframe_insert(data_path="rotation_euler", frame=frame)

def smooth(k):
    k = max(0.0, min(1.0, k))
    return k * k * (3.0 - 2.0 * k)

def lerp(a, b, k):
    return a + (b - a) * k

# Dense keyframe baking every 2 frames ONLY during visible cafe ranges!
f_cut1_end = int(math.ceil((CUES["mythBust"] - 0.1) * FPS)) + 2
f_cut2_start = max(1, int(math.floor((CUES["relief"] - 0.3) * FPS)) - 2)
cafe_frames = sorted(set(list(range(1, f_cut1_end + 1)) + list(range(f_cut2_start, TOTAL + 1))))

for f in range(1, TOTAL + 1, 2):
    t = (f - 1) / FPS
    breath = math.sin(t * 2.2)
    sway = math.sin(t * 1.1)

    # Default relaxed alive posture (gentle breathing + subtle shoulder/head drift)
    spine_x = 0.03 + breath * 0.025
    spine_y = sway * 0.035
    spine_z = math.sin(t * 0.9) * 0.02
    head_x = 0.04 + math.sin(t * 1.6) * 0.04
    head_y = math.sin(t * 1.0) * 0.10
    head_z = sway * 0.03

    la = [0.46 + breath * 0.02, 0.0, 0.14]
    ra = [0.46 + breath * 0.02, 0.0, -0.14]
    lf = [0.28 + breath * 0.04, 0.0, 0.0]
    rf = [0.28 + breath * 0.04, 0.0, 0.0]

    # ACT 1 (0 -> 2.8s): Look down at iced drink & reach right arm out toward straw!
    if t < CUES["stabbed"]:
        reach = smooth(t / 1.4) * (1.0 - smooth((t - 2.6) / 1.2))
        sip = smooth((t - 1.3) / 0.8) * (1.0 - smooth((t - 3.6) / 0.7))
        head_x += sip * 0.22
        head_y -= reach * 0.22
        spine_x += sip * 0.12
        # Right arm lifts smoothly toward the cup straw
        ra[0] = lerp(ra[0], -0.58, reach)
        ra[2] = lerp(ra[2], -0.28, reach)
        rf[0] = lerp(rf[0], 1.05, reach)
        # Left arm counterbalances slightly
        la[0] = lerp(la[0], 0.35, reach)

    # ACT 2 (stabbed -> mythBust): Dramatic BRAIN FREEZE recoil + right hand up near forehead + shiver!
    if t >= CUES["stabbed"] - 0.3 and t < CUES["mythBust"] + 0.5:
        w = smooth((t - (CUES["stabbed"] - 0.3)) / 0.35)
        shiver = math.sin(t * 24.0) * 0.045 * w
        spine_x = lerp(spine_x, -0.10, w)
        head_x = lerp(head_x, -0.22 + shiver, w)
        head_y = lerp(head_y, 0.10 + math.sin(t * 18.0) * 0.06, w)
        head_z = lerp(head_z, 0.18, w)
        ra[0] = lerp(ra[0], -1.08, w)
        ra[2] = lerp(ra[2], -0.18, w)
        rf[0] = lerp(rf[0], 1.45, w)
        la[0] = lerp(la[0], 0.25, w)
        lf[0] = lerp(lf[0], 0.65, w)

    # ACT 3 (relief -> outro): Relaxed relief exhale, warm nod, friendly wave on "Comment below."!
    if t >= CUES["relief"] - 0.4:
        w_out = smooth((t - CUES["outro"]) / 0.6)
        nod = math.sin((t - CUES["relief"]) * 3.0) * 0.08 * (1.0 - w_out)
        wave = math.sin((t - CUES["outro"]) * 8.5) * 0.22 * w_out
        head_x += nod
        ra[0] = lerp(ra[0], -0.78, w_out)
        ra[2] = lerp(ra[2], -0.35 + wave, w_out)
        rf[0] = lerp(rf[0], 1.15, w_out)
        # Gentle encouraging camera-left arm lift
        la[0] = lerp(la[0], 0.30, w_out)
        lf[0] = lerp(lf[0], 0.55, w_out)

    set_b("Spine", spine_x, spine_y, spine_z, f)
    set_b("Head", head_x, head_y, head_z, f)
    set_b("LeftArm", la[0], la[1], la[2], f)
    set_b("RightArm", ra[0], ra[1], ra[2], f)
    set_b("LeftForeArm", lf[0], lf[1], lf[2], f)
    set_b("RightForeArm", rf[0], rf[1], rf[2], f)

# Subtle alive camera push-in on cafe hook & pull-back on outro
cam_cafe = bpy.data.objects["CamCafe"]
cam_cafe.animation_data_clear()
for t, loc in [
    (0.0, (0.28, -2.02, 1.46)),
    (CUES["stabbed"] - 0.2, (0.20, -1.80, 1.42)),
    (CUES["stabbed"] + 0.3, (0.16, -1.68, 1.40)),
    (CUES["relief"], (0.22, -1.86, 1.44)),
    (TIMINGS["duration"], (0.28, -2.04, 1.46)),
]:
    f = max(1, int(round(t * FPS)) + 1)
    cam_cafe.location = loc
    cam_cafe.rotation_euler = (Vector((0.0, -0.05, 1.18)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    cam_cafe.keyframe_insert(data_path="location", frame=f)
    cam_cafe.keyframe_insert(data_path="rotation_euler", frame=f)

bpy.ops.wm.save_as_mainfile(filepath=BLEND)
print(f"Saved animated blend! Re-rendering {len(cafe_frames)} cafe frames (anatomy frames untouched!)")

# Re-render ONLY cafe frames!
scene.camera = cam_cafe
scene.render.use_overwrite = True
for idx, f in enumerate(cafe_frames):
    scene.frame_set(f)
    scene.render.filepath = str(RENDER_DIR / f"frame_{f:04d}.png")
    bpy.ops.render.render(write_still=True)
    if idx % 60 == 0:
        print(f"Re-rendered {idx+1}/{len(cafe_frames)} cafe frames (frame {f})")

print("CAFE RE-ANIMATION RENDER COMPLETE!")
