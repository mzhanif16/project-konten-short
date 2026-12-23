import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

PROJ = Path("/Users/mzhanif/hnf/project-konten/blender/ep28-brain-freeze")
BLEND = str(PROJ / "ep28_brain_freeze.blend")
RENDER_DIR = PROJ / "render"
PROOF_DIR = PROJ / "proof"
TIMINGS = json.loads((PROJ / "timings.json").read_text())
CUES = TIMINGS["cues"]
FPS = 30

bpy.ops.wm.open_mainfile(filepath=BLEND)
scene = bpy.context.scene
scene.render.resolution_x = 1080
scene.render.resolution_y = 1920
scene.render.resolution_percentage = 100
scene.render.fps = FPS
if hasattr(scene.eevee, "taa_render_samples"):
    scene.eevee.taa_render_samples = 12

# Re-parent cup cleanly with exact rest coaster offsets (relative to base_pos!)
cup_names = ("IcedCup", "SlushieCore", "DomeLid", "Straw")
cup_objs = [bpy.data.objects[n] for n in cup_names if n in bpy.data.objects]
cup_objs += [o for o in bpy.data.objects if o.name.startswith("Sphere")]

old_rig = bpy.data.objects.get("CupRig")
if old_rig:
    old_rig.location = Vector((0.16, -0.48, 0.85))
    old_rig.rotation_euler = (0.0, 0.0, 0.0)
    bpy.context.view_layer.update()
    saved = [(o, o.matrix_world.copy()) for o in cup_objs]
    for o, mw in saved:
        o.parent = None
        o.matrix_world = mw
    bpy.data.objects.remove(old_rig, do_unlink=True)
    bpy.context.view_layer.update()

# Reset CupRig strictly to IcedCup's exact world position!
cup_origin = bpy.data.objects["IcedCup"].matrix_world.translation.copy()
rig = bpy.data.objects.new("CupRig", None)
rig.location = cup_origin
scene.collection.objects.link(rig)
bpy.context.view_layer.update()
for o in cup_objs:
    offset = o.matrix_world.translation - cup_origin
    rot = o.matrix_world.to_euler()
    scl = o.matrix_world.to_scale()
    o.parent = rig
    o.location = offset
    o.rotation_euler = rot
    o.scale = scl
base_pos = cup_origin.copy()
bpy.context.view_layer.update()
print("CupRig base_pos:", tuple(round(x, 3) for x in base_pos))

rig.animation_data_clear()
slush = bpy.data.objects.get("SlushieCore")
if slush:
    slush.animation_data_clear()

arm = bpy.data.objects.get("Armature")
arm.animation_data_clear()
arm.location = (0.0, 0.0, 0.0)
arm.rotation_euler = (0.0, 0.0, math.pi)
pb = arm.pose.bones

# Also drive Wolf3D_Head & Wolf3D_Beard/Teeth shape keys!
head_meshes = [bpy.data.objects.get(n) for n in ("Wolf3D_Head", "Wolf3D_Teeth", "Wolf3D_Beard") if bpy.data.objects.get(n)]
for hm in head_meshes:
    if hm.data.shape_keys:
        hm.data.shape_keys.animation_data_clear()

def set_sk(key_name, val, frame):
    for hm in head_meshes:
        if hm.data.shape_keys and key_name in hm.data.shape_keys.key_blocks:
            kb = hm.data.shape_keys.key_blocks[key_name]
            kb.value = max(0.0, min(1.0, val))
            kb.keyframe_insert(data_path="value", frame=frame)

def set_b(name, rx, ry, rz, frame):
    if name in pb:
        pb[name].rotation_mode = 'XYZ'
        pb[name].rotation_euler = (rx, ry, rz)
        pb[name].keyframe_insert(data_path="rotation_euler", frame=frame)

def curl_right_hand_cup(amount, frame):
    # Realistic cylindrical grip: index/middle/ring/pinky wrap tightly around the cup!
    for f_name, s1, s2, s3 in [
        ("Index", 0.92, 1.05, 0.72),
        ("Middle", 0.98, 1.12, 0.78),
        ("Ring", 1.02, 1.14, 0.80),
        ("Pinky", 0.95, 1.08, 0.74),
    ]:
        set_b(f"RightHand{f_name}1", s1 * amount, 0.0, 0.0, frame)
        set_b(f"RightHand{f_name}2", s2 * amount, 0.0, 0.0, frame)
        set_b(f"RightHand{f_name}3", s3 * amount, 0.0, 0.0, frame)
    # Thumb opposes around the opposite side of the cup!
    set_b("RightHandThumb1", 0.42 * amount, -0.35 * amount, -0.25 * amount, frame)
    set_b("RightHandThumb2", 0.55 * amount, 0.0, 0.0, frame)
    set_b("RightHandThumb3", 0.45 * amount, 0.0, 0.0, frame)

def smooth(k):
    k = max(0.0, min(1.0, k))
    return k * k * (3.0 - 2.0 * k)

def lerp(a, b, k):
    return a + (b - a) * k

# First measure exact RightHand palm world position when drinking pose is active
pb["Spine"].rotation_euler = (0.10, 0.0, 0.0)
pb["Head"].rotation_euler = (0.18, -0.04, 0.0)
pb["RightArm"].rotation_euler = (0.40, 0.80, -0.80)
pb["RightForeArm"].rotation_euler = (1.65, 0.0, 0.0)
pb["RightHand"].rotation_euler = (0.12, 0.15, -0.22)
bpy.context.view_layer.update()
hand_head = arm.matrix_world @ pb["RightHand"].head
hand_mid = arm.matrix_world @ pb["RightHandMiddle2"].head
palm_center = (hand_head + hand_mid) * 0.5
# Pull cup cleanly FORWARD in front of wrist cuff so fingers grip outer side with ZERO clipping!
sip_cup_pos = Vector((palm_center.x - 0.022, palm_center.y - 0.068, palm_center.z + 0.028))
print("Solved palm_center:", tuple(round(x, 3) for x in palm_center), "-> sip_cup_pos:", tuple(round(x, 3) for x in sip_cup_pos))

f_end = int(math.ceil((CUES["mythBust"] - 0.1) * FPS)) + 2
for f in range(1, f_end + 1, 2):
    t = (f - 1) / FPS
    breath = math.sin(t * 2.2)

    lift_in = smooth((t - 0.35) / 0.85)
    lift_out = smooth((t - 3.65) / 0.90)
    k_sip = lift_in * (1.0 - lift_out)

    # Spine & head naturally lean forward to meet the orange straw!
    spine_x = 0.03 + breath * 0.02 + k_sip * 0.09
    spine_y = math.sin(t * 1.1) * 0.02
    head_x = 0.04 + k_sip * 0.16
    head_y = -k_sip * 0.04
    head_z = 0.0

    la = [0.46 + breath * 0.02, 0.0, 0.14]
    lf = [0.28 + breath * 0.03, 0.0, 0.0]
    ra = [lerp(0.46, 0.40, k_sip), lerp(0.0, 0.80, k_sip), lerp(-0.14, -0.80, k_sip)]
    rf = [lerp(0.28, 1.65, k_sip), 0.0, 0.0]
    rh = [lerp(0.0, 0.12, k_sip), lerp(0.0, 0.15, k_sip), lerp(0.0, -0.22, k_sip)]

    # Open lips cleanly around the straw while sipping!
    mouth_open = k_sip * (0.42 + 0.08 * math.sin(t * 7.0))
    mouth_smile = (1.0 - k_sip) * 0.18

    # Brain freeze recoil at "stabbed"!
    if t >= CUES["stabbed"] - 0.35:
        w = smooth((t - (CUES["stabbed"] - 0.35)) / 0.35)
        shiver = math.sin(t * 24.0) * 0.045 * w
        spine_x = lerp(spine_x, -0.10, w)
        head_x = lerp(head_x, -0.22 + shiver, w)
        head_y = lerp(head_y, 0.10 + math.sin(t * 18.0) * 0.06, w)
        head_z = lerp(head_z, 0.18, w)
        ra = [lerp(ra[0], 0.12, w), lerp(ra[1], 0.85, w), lerp(ra[2], -0.45, w)]
        rf = [lerp(rf[0], 1.75, w), 0.0, -0.45]
        la = [lerp(la[0], 0.25, w), 0.0, 0.14]
        lf = [lerp(lf[0], 0.65, w), 0.0, 0.0]
        mouth_open = lerp(mouth_open, 0.72, w)
        mouth_smile = 0.0

    set_b("Spine", spine_x, spine_y, 0.0, f)
    set_b("Head", head_x, head_y, head_z, f)
    set_b("LeftArm", la[0], la[1], la[2], f)
    set_b("RightArm", ra[0], ra[1], ra[2], f)
    set_b("LeftForeArm", lf[0], lf[1], lf[2], f)
    set_b("RightForeArm", rf[0], rf[1], rf[2], f)
    set_b("RightHand", rh[0], rh[1], rh[2], f)

    # Fingers tightly grip the cup while lifted!
    curl_right_hand_cup(lerp(0.18, 1.0, k_sip), f)

    # Facial expressions!
    set_sk("mouthOpen", mouth_open, f)
    set_sk("mouthSmile", mouth_smile, f)

    # Track CupRig smoothly between coaster and exact gripped palm position!
    sip_bob = math.sin(t * 5.0) * 0.008 * k_sip
    rig.location = base_pos.lerp(sip_cup_pos, k_sip) + Vector((0, 0, sip_bob))
    rig.rotation_euler = (k_sip * 0.12, 0.0, k_sip * 0.04)
    rig.keyframe_insert(data_path="location", frame=f)
    rig.keyframe_insert(data_path="rotation_euler", frame=f)

    if slush:
        drain = smooth((t - 1.3) / 2.2)
        slush.scale.z = lerp(1.0, 0.72, drain)
        slush.keyframe_insert(data_path="scale", frame=f)

bpy.ops.wm.save_as_mainfile(filepath=BLEND)

# Quick tight close-up proof (hand grip + straw + open mouth!) AND full mid_sip frame!
scene.camera = bpy.data.objects["CamCafe"]
scene.frame_set(75)
scene.render.resolution_percentage = 50
scene.render.filepath = str(PROOF_DIR / "mid_sip.png")
bpy.ops.render.render(write_still=True)

# Close-up proof camera on hand/cup/mouth!
cd = bpy.data.cameras.new("CamSipClose")
cd.lens = 75
co = bpy.data.objects.new("CamSipClose", cd)
co.location = (0.16, -0.96, 1.48)
co.rotation_euler = (Vector((0.02, -0.18, 1.44)) - co.location).to_track_quat('-Z', 'Y').to_euler()
scene.collection.objects.link(co)
scene.camera = co
scene.render.filepath = str(PROOF_DIR / "mid_sip_close.png")
bpy.ops.render.render(write_still=True)
bpy.data.objects.remove(co, do_unlink=True)
bpy.data.cameras.remove(cd, do_unlink=True)
scene.camera = bpy.data.objects["CamCafe"]
print("Saved mid_sip.png & mid_sip_close.png!")

if "--render" in sys.argv:
    scene.render.resolution_percentage = 100
    scene.render.use_overwrite = True
    for f in range(1, f_end + 1):
        scene.frame_set(f)
        scene.render.filepath = str(RENDER_DIR / f"frame_{f:04d}.png")
        bpy.ops.render.render(write_still=True)
        if f % 40 == 0:
            print(f"Rendered sip frame {f}/{f_end}")
    print("SIP ANIMATION RENDER COMPLETE!")
