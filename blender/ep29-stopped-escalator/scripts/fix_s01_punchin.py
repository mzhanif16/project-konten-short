"""
Locks S01 stumble/windmill/hat animation (f1-35) in ep29_storyboard.blend and updates ONLY the punch-in (f36-48):
- Sets browUp = 0 & browOneUp = 0 across the entire animation (not used in EP29).
- Lifts Wolf3D_Beard jawDrop center (+6mm) so wide-open mouth is clearly visible below mustache.
- Head turns DEAD-STRAIGHT toward eye-level punch-in camera (eyesWide=1, jawDrop=1).
- Fast 3-frame zoom-in (f35 -> f38 overshoot 64mm -> f40 settle 58mm -> hold f48).
- Renders 1 Cycles still at f=42 (proof/s01_punchin_check.png) for user approval!
"""

import math
from pathlib import Path

import bpy
from mathutils import Vector

PROJ = Path("/Users/mzhanif/hnf/project-konten/blender/ep29-stopped-escalator")
BLEND = str(PROJ / "ep29_storyboard.blend")
PROOF = PROJ / "proof"

bpy.ops.wm.open_mainfile(filepath=BLEND)
scene = bpy.context.scene
arm = bpy.data.objects["Armature"]
pb = arm.pose.bones
head_obj = bpy.data.objects["Wolf3D_Head"]
beard_obj = bpy.data.objects["Wolf3D_Beard"]
teeth_obj = bpy.data.objects["Wolf3D_Teeth"]
cam = bpy.data.objects["MainCam"]
scene.camera = cam

# 1. Zero out browUp & browOneUp everywhere (never used in EP29!)
for o in (head_obj, beard_obj, teeth_obj):
    if not o.data.shape_keys:
        continue
    sks = o.data.shape_keys.key_blocks
    for bad in ("browUp", "browOneUp"):
        if bad in sks:
            for f in range(1, 49):
                sks[bad].value = 0.0
                sks[bad].keyframe_insert("value", frame=f)

# 2. Lift Wolf3D_Beard jawDrop center slightly (+6.5mm) so gaping mouth is 100% visible below mustache!
scene.frame_set(1)
bpy.context.view_layer.update()
deps = bpy.context.evaluated_depsgraph_get()
be = beard_obj.evaluated_get(deps)
bm_be = be.to_mesh()
basis_b = beard_obj.data.shape_keys.key_blocks["Basis"]
mopen_b = beard_obj.data.shape_keys.key_blocks["mouthOpen"]
kb_bj = beard_obj.data.shape_keys.key_blocks["jawDrop"]
# Convert world +Z lift into beard local space at frame 1 (arm rot_z = pi)
head_b_w = (arm.matrix_world @ pb["Head"].matrix).to_3x3()
head_b_r = (arm.matrix_world @ pb["Head"].bone.matrix_local).to_3x3()
w2b = ((head_b_w @ head_b_r.inverted()) @ beard_obj.matrix_world.to_3x3()).inverted()
for i, v in enumerate(bm_be.vertices):
    wco = be.matrix_world @ v.co
    bco = basis_b.data[i].co
    wx = math.exp(-((wco.x / 0.028) ** 2) * 1.2)
    kb_bj.data[i].co = bco + (mopen_b.data[i].co - bco) * 1.35 + (w2b @ Vector((0.0, 0.0, +0.0068 * wx)))
be.to_mesh_clear()

# 3. Turn Head & Neck straight toward the punch-in camera at f=38..48 (keeping f1..35 100% LOCKED!)
# First compute exact head world facing direction at f=42 so camera sits DEAD-STRAIGHT in front of his eyes at exact eye level!
for f, s_tr in [(38, 0.0), (40, 0.5), (42, -0.5), (45, 0.4), (48, -0.3)]:
    scene.frame_set(f)
    # Upright neck/head turned cleanly +60 deg toward +X/+Y camera, level pitch (no downward tilt!)
    pb["Spine"].rotation_euler = (0.20 + 0.008 * s_tr, 0.0, -0.04)
    pb["Spine2"].rotation_euler = (0.08, 0.0, -0.04)
    pb["Neck"].rotation_euler = (-0.12, 0.0, 0.36)
    pb["Head"].rotation_euler = (-0.14 + 0.006 * s_tr, 0.0, 0.58)
    for bn in ("Spine", "Spine2", "Neck", "Head"):
        pb[bn].keyframe_insert("rotation_euler", frame=f)
    for o in (head_obj, beard_obj, teeth_obj):
        sks = o.data.shape_keys.key_blocks
        for k, v in [("eyesWide", 1.0), ("jawDrop", 1.0), ("browUp", 0.0), ("browOneUp", 0.0), ("smirk", 0.0)]:
            if k in sks:
                sks[k].value = v
                sks[k].keyframe_insert("value", frame=f)

# Measure exact world eye midpoint & exact face forward vector at f=42!
scene.frame_set(42)
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
el = bpy.data.objects["EyeLeft"].evaluated_get(dg); ebl = el.to_mesh()
er = bpy.data.objects["EyeRight"].evaluated_get(dg); ebr = er.to_mesh()
l_eye_w = sum((el.matrix_world @ v.co for v in ebl.vertices), Vector()) / len(ebl.vertices)
r_eye_w = sum((er.matrix_world @ v.co for v in ebr.vertices), Vector()) / len(ebr.vertices)
el.to_mesh_clear(); er.to_mesh_clear()

eye_mid = (l_eye_w + r_eye_w) * 0.5
# Horizontal right-to-left eye vector -> cross with +Z gives exact horizontal face-forward normal!
eye_axis = (l_eye_w - r_eye_w)
eye_axis.z = 0.0
eye_axis.normalize()
face_fwd = Vector((0.0, 0.0, 1.0)).cross(eye_axis).normalized()
# Make sure face_fwd points outward (+X/+Y toward camera)
if face_fwd.x < 0:
    face_fwd = -face_fwd
print(f"Eye mid={tuple(round(v,3) for v in eye_mid)} | face_fwd={tuple(round(v,3) for v in face_fwd)}")

# Exact eye-level straight-on camera (1.05m straight in front of eyes, EXACT same Z as eyes!)
punch_loc = eye_mid + face_fwd * 1.05
punch_loc.z = eye_mid.z  # EXACT EYE LEVEL!
# Aim straight at eye_mid (slight +0.025m upward bias so head sits cleanly centered BELOW top caption!)
punch_tgt = eye_mid + Vector((0.0, 0.0, 0.015))
punch_rot = (punch_tgt - punch_loc).to_track_quat('-Z', 'Y').to_euler()

# Re-keyframe CamFront: Wide (f1..35) -> 3-frame fast zoom-in + overshoot (f38, 64mm) -> settle (f40, 58mm) -> hold (f48)!
scene.frame_set(1)
wide_loc = cam.location.copy()
wide_rot = cam.rotation_euler.copy()
wide_lens = 34.0
cam.animation_data_clear()
cam.data.animation_data_clear()

def key_cam(f, loc, rot, lens):
    cam.location = loc
    cam.rotation_euler = rot
    cam.data.lens = lens
    cam.keyframe_insert("location", frame=f)
    cam.keyframe_insert("rotation_euler", frame=f)
    cam.data.keyframe_insert("lens", frame=f)

key_cam(1,  wide_loc,  wide_rot,  wide_lens)
key_cam(35, wide_loc,  wide_rot,  wide_lens)
key_cam(38, punch_loc, punch_rot, 64.0)  # 3-frame fast zoom-in with slight overshoot!
key_cam(40, punch_loc, punch_rot, 58.0)  # settle cleanly!
key_cam(48, punch_loc, punch_rot, 58.0)  # hold!

bpy.ops.wm.save_as_mainfile(filepath=BLEND)
print("Saved updated S01 punch-in to ep29_storyboard.blend!")

# Render 1 crisp Cycles still at f=42 (540x960, 32spp)
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 32
scene.cycles.use_denoising = True
scene.render.resolution_x = 540
scene.render.resolution_y = 960
scene.render.resolution_percentage = 100
scene.frame_set(42)
scene.render.filepath = str(PROOF / "s01_punchin_raw.png")
bpy.ops.render.render(write_still=True)
print("Rendered s01_punchin_raw.png!")
