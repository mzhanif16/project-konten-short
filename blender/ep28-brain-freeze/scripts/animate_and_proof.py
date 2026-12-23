import json
import math
from pathlib import Path

import bpy
from mathutils import Vector

PROJ = Path("/Users/mzhanif/hnf/project-konten/blender/ep28-brain-freeze")
BLEND_IN = str(PROJ / "ep28_brain_freeze.blend")
TIMINGS = json.loads((PROJ / "timings.json").read_text())
CUES = TIMINGS["cues"]
FPS = 30
TOTAL_FRAMES = int(math.ceil(TIMINGS["duration"] * FPS))
PROOF_DIR = PROJ / "proof"
PROOF_DIR.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.open_mainfile(filepath=BLEND_IN)
scene = bpy.context.scene
scene.render.resolution_x = 1080
scene.render.resolution_y = 1920
scene.render.resolution_percentage = 50
scene.render.fps = FPS
scene.frame_start = 1
scene.frame_end = TOTAL_FRAMES

# 1) Add warm golden-hour cafe wall right BEHIND hero (y = +1.9) + soft warm bounce light!
bpy.ops.mesh.primitive_plane_add(size=5.0, location=(0.0, 1.95, 1.5), rotation=(math.pi / 2, 0.0, 0.0))
back_wall = bpy.context.active_object
back_wall.name = "CafeBackWallWarm"
mw = bpy.data.materials.new("WarmPlasterWall")
mw.use_nodes = True
bsdf = mw.node_tree.nodes.get("Principled BSDF")
bsdf.inputs["Base Color"].default_value = (0.34, 0.22, 0.14, 1.0)
bsdf.inputs["Roughness"].default_value = 0.85
back_wall.data.materials.append(mw)

wl = bpy.data.lights.new("WallWashWarm", 'AREA')
wl.energy = 85; wl.color = (1.0, 0.72, 0.42); wl.size = 2.6
wlo = bpy.data.objects.new("WallWashWarm", wl)
wlo.location = (0.0, 0.9, 2.2)
wlo.rotation_euler = (Vector((0.0, 1.95, 1.4)) - wlo.location).to_track_quat('-Z', 'Y').to_euler()
scene.collection.objects.link(wlo)

# Slightly lift front key so hero's face & eyes read super cleanly
if "KeyFrontCafe" in bpy.data.objects:
    bpy.data.objects["KeyFrontCafe"].data.energy = 115

# 2) Nudge cafe table & cup forward slightly so zero hip/table overlap
shift_y = -0.18
for name in ("CafeTableTop", "TableStem", "TableBase", "Coaster", "IcedCup", "SlushieCore", "DomeLid", "Straw"):
    if name in bpy.data.objects:
        bpy.data.objects[name].location.y += shift_y
for o in bpy.data.objects:
    if o.name.startswith("Sphere"):
        o.location.y += shift_y

# 3) Clean organic pose keyframes on Ready Player Me Armature (works for both Armature & Character!)
arm = bpy.data.objects.get("Armature") or bpy.data.objects.get("Character")
if arm:
    arm.animation_data_clear()
    arm.location = (0.0, 0.0, 0.0)
    arm.rotation_euler = (0.0, 0.0, math.pi)
    pb = arm.pose.bones
    for b in pb:
        b.rotation_mode = 'XYZ'
        b.rotation_euler = (0.0, 0.0, 0.0)
        b.location = (0.0, 0.0, 0.0)
    def bone_name(short):
        for cand in (short, f"mixamorig:{short}"):
            if cand in pb:
                return cand
        return None
    def key_bone(short, frame, rx, ry, rz):
        n = bone_name(short)
        if n:
            pb[n].rotation_mode = 'XYZ'
            pb[n].rotation_euler = (rx, ry, rz)
            pb[n].keyframe_insert(data_path="rotation_euler", frame=frame)

    def set_pose(t, la, ra, lf, rf, hd=(0.04, 0.0, 0.0)):
        f = max(1, int(round(t * FPS)) + 1)
        key_bone("LeftArm", f, *la)
        key_bone("RightArm", f, *ra)
        key_bone("LeftForeArm", f, *lf)
        key_bone("RightForeArm", f, *rf)
        key_bone("Head", f, *hd)

    # Natural relaxed posture (arms resting cleanly at sides — slightly forward!)
    set_pose(0.0, (0.48, 0.0, 0.14), (0.48, 0.0, -0.14), (0.28, 0.0, 0.0), (0.28, 0.0, 0.0), (0.04, 0.05, 0.0))
    set_pose(CUES["stabbed"] - 0.5, (0.45, 0.0, 0.14), (0.45, 0.0, -0.14), (0.32, 0.0, 0.0), (0.32, 0.0, 0.0), (0.06, -0.04, 0.0))
    # Head tilt & forearm recoil on brain-freeze stab!
    set_pose(CUES["stabbed"] + 0.15, (0.42, 0.0, 0.15), (-0.45, 0.0, -0.25), (0.35, 0.0, 0.0), (1.15, 0.0, 0.0), (-0.16, 0.10, 0.14))
    # Calm relief at end!
    set_pose(CUES["relief"], (0.48, 0.0, 0.14), (0.48, 0.0, -0.14), (0.26, 0.0, 0.0), (0.26, 0.0, 0.0), (0.02, 0.0, 0.0))
    set_pose(TIMINGS["duration"], (0.48, 0.0, 0.14), (0.48, 0.0, -0.14), (0.26, 0.0, 0.0), (0.26, 0.0, 0.0), (0.04, -0.04, 0.0))

# 4) Animate Anatomy Cutaway (cold shock -> warm rush pulse -> nerve flare -> tongue fix!)
artery = bpy.data.objects.get("PalateArtery")
nerve = bpy.data.objects.get("TrigeminalNerve")
tongue = bpy.data.objects.get("AnatTongue")
cold = bpy.data.objects.get("ColdSpot")

def f_at(t): return max(1, int(round(t * FPS)) + 1)

if artery:
    ad = artery.data
    for t, r in [
        (0.0, 0.012),
        (CUES["coldShock"], 0.012),
        (CUES["coldShock"] + 1.2, 0.005),  # Constriction!
        (CUES["warmRush"], 0.006),
        (CUES["warmRush"] + 0.6, 0.022),   # Swell fast!
        (CUES["warmRush"] + 1.3, 0.018),
        (CUES["warmRush"] + 2.0, 0.023),
        (CUES["fixStart"] + 2.2, 0.012),   # Relaxes back to normal!
    ]:
        ad.bevel_depth = r
        ad.keyframe_insert(data_path="bevel_depth", frame=f_at(t))

if tongue:
    for t, z in [
        (0.0, 1.235),
        (CUES["fixStart"] + 0.8, 1.235),
        (CUES["fixStart"] + 2.2, 1.278),   # Tongue presses UP flat against roof of mouth!
        (CUES["relief"], 1.278),
    ]:
        tongue.location.z = z
        tongue.keyframe_insert(data_path="location", frame=f_at(t))

if cold:
    for t, s in [
        (0.0, 0.01),
        (CUES["coldShock"] - 0.1, 0.01),
        (CUES["coldShock"] + 0.5, 1.0),
        (CUES["fixStart"] + 1.8, 0.9),
        (CUES["fixStart"] + 3.2, 0.01),    # Melted away by warm tongue!
    ]:
        cold.scale = (1.15 * s, 1.25 * s, 0.42 * s)
        cold.keyframe_insert(data_path="scale", frame=f_at(t))

if nerve:
    nm = nerve.data.materials[0].node_tree.nodes.get("Principled BSDF")
    for t, st in [
        (0.0, 0.4),
        (CUES["painNerve"] - 0.2, 0.6),
        (CUES["painNerve"] + 0.4, 9.5),    # Bright pain flare!
        (CUES["fixStart"] + 2.5, 8.0),
        (CUES["relief"], 0.4),             # Calm!
    ]:
        nm.inputs["Emission Strength"].default_value = st
        nm.inputs["Emission Strength"].keyframe_insert(data_path="default_value", frame=f_at(t))

# 5) Camera Switcher Timeline Markers (Shot-Director cuts!)
cam_cafe = bpy.data.objects["CamCafe"]
cam_anat = bpy.data.objects["CamAnat"]
cam_cafe.location = (0.24, -1.92, 1.44)
cam_cafe.rotation_euler = (Vector((0.0, -0.05, 1.18)) - cam_cafe.location).to_track_quat('-Z', 'Y').to_euler()

scene.timeline_markers.clear()
def add_cut(name, t, cam):
    m = scene.timeline_markers.new(name, frame=f_at(t))
    m.camera = cam

add_cut("S1_CafeHook", 0.0, cam_cafe)
add_cut("S2_AnatomyCut", CUES["mythBust"] - 0.15, cam_anat)
add_cut("S3_CafeRelief", CUES["relief"] - 0.25, cam_cafe)

bpy.ops.wm.save_as_mainfile(filepath=BLEND_IN)
print("Saved animated blend:", BLEND_IN)

# Render 8 proof beats matching the exact storyboard!
beats = [
    ("01_hook", 1.5),
    ("02_freeze", CUES["stabbed"] + 0.2),
    ("03_myth", CUES["mythBust"] + 0.8),
    ("04_cold", CUES["coldShock"] + 1.5),
    ("05_swell", CUES["warmRush"] + 0.8),
    ("06_nerve", CUES["painNerve"] + 0.8),
    ("07_tongue", CUES["fixStart"] + 2.6),
    ("08_relief", CUES["relief"] + 1.2),
]
for name, t in beats:
    f = f_at(t)
    scene.frame_set(f)
    scene.camera = cam_cafe if (t < CUES["mythBust"] - 0.15 or t >= CUES["relief"] - 0.25) else cam_anat
    scene.render.filepath = str(PROOF_DIR / f"{name}.png")
    bpy.ops.render.render(write_still=True)
print("All 8 Blender proof frames rendered!")
