"""
Renders ONLY the updated S02 (60f = 2.5s: bowtie/mustache adjust + confident stride + slow push-in)
and S09 (72f = 3.0s: sudden startup jolt + flying hat + handrail grab + fast carry away + shocked punch-in)
while copying the untouched S01, S03-S08 frames directly into proof/ep29_v2_frames/ (total 624f = 26.0s).
"""

import math
import shutil
import sys
from pathlib import Path

import bpy
from mathutils import Vector

TEST_ONLY = "--test-only" in sys.argv
PROJ = Path("/Users/mzhanif/hnf/project-konten/blender/ep29-stopped-escalator")
HOME_BLEND = str(PROJ / "ep29_storyboard.blend")
OLD_DIR = PROJ / "proof" / "ep29_full_preview_frames"
V2_DIR = PROJ / "proof" / "ep29_v2_frames"
V2_DIR.mkdir(parents=True, exist_ok=True)

# 1. Copy untouched frames cleanly (S01: 0..47 -> 0..47; S03..S08: 132..575 -> 108..551)
if not TEST_ONLY:
    print("=== COPYING UNTOUCHED FRAMES (S01, S03-S08) ===")
    for i in range(0, 48):
        shutil.copy2(OLD_DIR / f"frame_{i:04d}.png", V2_DIR / f"frame_{i:04d}.png")
    for old_i, new_i in zip(range(132, 576), range(108, 552)):
        shutil.copy2(OLD_DIR / f"frame_{old_i:04d}.png", V2_DIR / f"frame_{new_i:04d}.png")

# 2. Load ep29_storyboard.blend and set up EEVEE 360x640
bpy.ops.wm.open_mainfile(filepath=HOME_BLEND)
scene = bpy.context.scene
scene.render.engine = 'BLENDER_EEVEE'
scene.render.resolution_x = 360
scene.render.resolution_y = 640
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.render.fps = 24
scene.camera = bpy.data.objects["MainCam"]

arm = bpy.data.objects["Armature"]
pb = arm.pose.bones
head_obj = bpy.data.objects["Wolf3D_Head"]
beard_obj = bpy.data.objects["Wolf3D_Beard"]
teeth_obj = bpy.data.objects["Wolf3D_Teeth"]
hat_obj = bpy.data.objects["FedoraHat"]
ik_lf = bpy.data.objects["IK_LeftFoot"]
ik_rf = bpy.data.objects["IK_RightFoot"]
pole_lk = bpy.data.objects["Pole_LeftKnee"]
pole_rk = bpy.data.objects["Pole_RightKnee"]
cam = bpy.data.objects["MainCam"]
led_box = bpy.data.objects["EscStatusLED"]

def ensure_led(name, col):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*col, 1.0)
    bsdf.inputs["Emission Color"].default_value = (*col, 1.0)
    bsdf.inputs["Emission Strength"].default_value = 6.0
    return m

mat_stop_led = ensure_led("StopLED", (1.0, 0.08, 0.05))
mat_go_led = ensure_led("GoLED", (0.06, 0.95, 0.25))
hat_arm_mod = next((m for m in hat_obj.modifiers if m.type == 'ARMATURE'), None)
right_side_nms = ("EscSkirt_R", "EscGlass_R", "EscRail_R", "EscNewelBase_R", "EscNewelRail_R", "EscApron_R", "EscStatusLED")
for nm in right_side_nms:
    if nm in bpy.data.objects:
        bpy.data.objects[nm].hide_render = False
        bpy.data.objects[nm].hide_viewport = False
esc_step_objs = [o for o in bpy.data.objects if o.name.startswith("EscStep")]
esc_step_base = {o.name: o.location.copy() for o in esc_step_objs}

l_ankle_local = pb["LeftFoot"].bone.head_local.copy()
r_ankle_local = pb["RightFoot"].bone.head_local.copy()

for o in (arm, hat_obj, ik_lf, ik_rf, pole_lk, pole_rk, cam):
    o.animation_data_clear()
cam.data.animation_data_clear()
arm.location = (0, 0, 0); arm.rotation_euler = (0, 0, 0)
for b in pb: b.rotation_euler = (0, 0, 0)
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
fwe = bpy.data.objects["Wolf3D_Outfit_Footwear"].evaluated_get(dg)
bm_fw = fwe.to_mesh()
foot_min_z = min((fwe.matrix_world @ v.co).z for v in bm_fw.vertices)
fwe.to_mesh_clear()

def clear_all_anim():
    for o in (arm, hat_obj, ik_lf, ik_rf, pole_lk, pole_rk, cam, *esc_step_objs):
        o.animation_data_clear()
    cam.data.animation_data_clear()
    for o in (head_obj, beard_obj, teeth_obj):
        if o.data.shape_keys:
            o.data.shape_keys.animation_data_clear()
    for o in esc_step_objs:
        o.location = esc_step_base[o.name].copy()
    for b in pb:
        b.rotation_euler = (0, 0, 0)
    hat_obj.parent = arm
    hat_obj.matrix_parent_inverse.identity()
    hat_obj.location = (0, 0, 0)
    hat_obj.rotation_mode = 'XYZ'
    hat_obj.rotation_euler = (0, 0, 0)
    if hat_arm_mod:
        hat_arm_mod.show_viewport = True
        hat_arm_mod.show_render = True

def set_sk(f, eyesWide=0.0, jawDrop=0.0, eyesClosed=0.0, smirk=0.0, mouthSmile=0.0):
    vals = {"eyesWide": eyesWide, "jawDrop": jawDrop, "eyesClosed": eyesClosed, "smirk": smirk, "mouthSmile": mouthSmile}
    for o in (head_obj, beard_obj, teeth_obj):
        for kb in o.data.shape_keys.key_blocks:
            if kb.name == "Basis": continue
            kb.value = vals.get(kb.name, 0.0)
            kb.keyframe_insert("value", frame=f)

def key_cam(f, loc, tgt, lens):
    cam.location = Vector(loc)
    cam.data.lens = lens
    cam.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    cam.keyframe_insert("location", frame=f)
    cam.keyframe_insert("rotation_euler", frame=f)
    cam.data.keyframe_insert("lens", frame=f)

def key_char(f, loc, rot_z, spine=(0,0,0), spine2=(0,0,0), neck=(0,0,0), head=(0,0,0),
             lsh=(0,0,0), rsh=(0,0,0), larm=(0.08,0,-0.16), rarm=(0.08,0,0.16),
             lfore=(0.22,0,0), rfore=(0.22,0,0), lf_fwd=0.0, lf_z=0.0, rf_fwd=0.0, rf_z=0.0):
    scene.frame_set(f)
    arm.location = Vector((loc[0], loc[1], loc[2] - foot_min_z))
    arm.rotation_euler = (0.0, 0.0, rot_z)
    arm.keyframe_insert("location", frame=f)
    arm.keyframe_insert("rotation_euler", frame=f)
    for bn, val in [("Spine", spine), ("Spine2", spine2), ("Neck", neck), ("Head", head),
                    ("LeftShoulder", lsh), ("RightShoulder", rsh),
                    ("LeftArm", larm), ("RightArm", rarm),
                    ("LeftForeArm", lfore), ("RightForeArm", rfore)]:
        pb[bn].rotation_euler = val
        pb[bn].keyframe_insert("rotation_euler", frame=f)
    bpy.context.view_layer.update()
    ik_lf.location = arm.matrix_world @ (l_ankle_local + Vector((0.0, -lf_fwd, lf_z)))
    ik_rf.location = arm.matrix_world @ (r_ankle_local + Vector((0.0, -rf_fwd, rf_z)))
    pole_lk.location = arm.matrix_world @ (l_ankle_local + Vector((0.0, -0.62, 0.38)))
    pole_rk.location = arm.matrix_world @ (r_ankle_local + Vector((0.0, -0.62, 0.38)))
    for e in (ik_lf, ik_rf, pole_lk, pole_rk):
        e.keyframe_insert("location", frame=f)

# ==============================================================================
# UPDATED S02 (2.0-4.5s, 60f = 2.5s max):
# Adjust bowtie/mustache smugly -> turn & stride confidently onto escalator! Slow camera push-in!
# ==============================================================================
clear_all_anim()
led_box.data.materials[0] = mat_stop_led

# f1..26: Left hand relaxed on hip, right hand reaches straight to bowtie via exact 2-bone IK!
key_char(1, (-0.18, -0.32, 0.0), 0.45, head=(-0.14, 0.12, -0.20),
         lsh=(0,0,0.04), rsh=(0,0,-0.04),
         larm=(0.14,0.14,-0.26), rarm=(0.08,0,0.16),
         lfore=(0.76,0,0.46), rfore=(0.22,0,0))
set_sk(1, eyesClosed=0.45, smirk=0.80, mouthSmile=0.25)

key_char(14, (-0.18, -0.32, 0.0), 0.45, spine=(-0.02,0,0.03), head=(-0.18, 0.16, -0.24),
         lsh=(0,0,0.04), rsh=(0,0,-0.04),
         larm=(0.14,0.14,-0.26), rarm=(0.08,0,0.16),
         lfore=(0.78,0,0.48), rfore=(0.22,0,0))
set_sk(14, eyesClosed=0.48, smirk=0.90, mouthSmile=0.35)

key_char(26, (-0.16, -0.28, 0.0), 0.55, spine=(0.02,0,-0.02), head=(-0.12, 0.08, 0.05),
         lsh=(0,0,0.04), rsh=(0,0,-0.04),
         larm=(0.14,0.14,-0.26), rarm=(0.08,0,0.16),
         lfore=(0.76,0,0.46), rfore=(0.22,0,0))
set_sk(26, eyesClosed=0.44, smirk=0.85, mouthSmile=0.30)

# Attach temporary 2-bone IK on RightForeArm so RightHand cleanly adjusts his bowtie (f1..26), then releases smoothly!
ik_rh = bpy.data.objects.new("IK_RightHand_S02", None)
pole_re = bpy.data.objects.new("Pole_RightElbow_S02", None)
scene.collection.objects.link(ik_rh)
scene.collection.objects.link(pole_re)
r_ik = pb["RightForeArm"].constraints.new('IK')
r_ik.target = ik_rh
r_ik.pole_target = pole_re
r_ik.pole_angle = math.radians(180)
r_ik.chain_count = 2

for f_ik, off, inf in [(1, (0.08, -0.18, -0.08), 0.75), (14, (0.04, -0.15, -0.02), 1.0),
                       (20, (0.01, -0.15, -0.02), 1.0), (26, (0.07, -0.16, -0.04), 0.90),
                       (34, (0.20, -0.16, -0.22), 0.0)]:
    scene.frame_set(f_ik)
    bpy.context.view_layer.update()
    neck_w = arm.matrix_world @ pb["Neck"].head
    fwd = (arm.matrix_world.to_3x3() @ Vector((0, -1, 0))).normalized()
    right = (arm.matrix_world.to_3x3() @ Vector((-1, 0, 0))).normalized()
    ik_rh.location = neck_w + right * off[0] + fwd * (-off[1]) + Vector((0, 0, off[2]))
    pole_re.location = neck_w + right * 0.75 + fwd * 0.10 + Vector((0, 0, -0.45))
    ik_rh.keyframe_insert("location", frame=f_ik)
    pole_re.keyframe_insert("location", frame=f_ik)
    r_ik.influence = inf
    r_ik.keyframe_insert("influence", frame=f_ik)

# f38: Drops hand, pivots decisively toward the escalator (+Y) and lifts right foot for confident stride!
key_char(38, (-0.08, -0.05, 0.01), 2.15, spine=(0.06,0,0), head=(-0.08,0,0),
         larm=(0.24,0,-0.16), rarm=(-0.22,0,0.16),
         lfore=(0.30,0,0), rfore=(0.30,0,0),
         lf_fwd=-0.10, lf_z=0.0, rf_fwd=0.22, rf_z=0.10)
set_sk(38, eyesClosed=0.32, smirk=0.75, mouthSmile=0.25)

# f50: Confident bold stride forward onto escalator landing!
key_char(50, (-0.02, 0.24, 0.01), 2.95, spine=(0.08,0,0), head=(-0.06,0,0),
         larm=(-0.24,0,-0.16), rarm=(0.26,0,0.16),
         lfore=(0.28,0,0), rfore=(0.28,0,0),
         lf_fwd=0.22, lf_z=0.10, rf_fwd=-0.12, rf_z=0.0)
set_sk(50, eyesClosed=0.25, smirk=0.65, mouthSmile=0.20)

# f60: Steps boldly toward Step 1 (leads right into S03 stumble replay!)
key_char(60, (0.0, 0.46, 0.02), math.pi, spine=(0.10,0,0), head=(-0.04,0,0),
         larm=(0.22,0,-0.16), rarm=(-0.24,0,0.16),
         lfore=(0.28,0,0), rfore=(0.28,0,0),
         lf_fwd=-0.12, lf_z=0.0, rf_fwd=0.24, rf_z=0.16)
set_sk(60, eyesClosed=0.15, smirk=0.45)

# Smooth slow push-in camera!
key_cam(1,  (0.64, -2.72, 1.22), (-0.06, 0.30, 1.02), 33.0)
key_cam(60, (0.46, -2.26, 1.28), (-0.02, 0.35, 1.06), 40.0)

print("=== RENDERING UPDATED S02 (60f = 2.5s) ===")
if TEST_ONLY:
    scene.frame_set(14)
    scene.render.filepath = str(PROJ / "proof" / "test_s02_bowtie.png")
    bpy.ops.render.render(write_still=True)
else:
    out_idx = 48
    for f in range(1, 61):
        scene.frame_set(f)
        scene.render.filepath = str(V2_DIR / f"frame_{out_idx:04d}.png")
        bpy.ops.render.render(write_still=True)
        out_idx += 1

# ==============================================================================
# UPDATED S09 (23.0-26.0s, 72f = 3.0s):
# f1..10: Proud smile facing camera -> f11: CLUNK! SUDDEN JOLT! Hat launches spinning!
# f12..46: Arms reach frantically for handrails while escalator carries him FAST upward/backward!
# f47..50: 3-frame fast overshoot punch-in to shocked face (eyesWide=1, jawDrop=1) like S01 -> hold -> hard cut to loop!
# ==============================================================================
# Remove S02 temporary right-hand IK before S09!
pb["RightForeArm"].constraints.remove(r_ik)
bpy.data.objects.remove(ik_rh, do_unlink=True)
bpy.data.objects.remove(pole_re, do_unlink=True)
clear_all_anim()
move_dy = 1.48
move_dz = 0.78
for o in esc_step_objs:
    b_loc = esc_step_base[o.name]
    o.location = b_loc.copy()
    o.keyframe_insert("location", frame=1)
    o.keyframe_insert("location", frame=10)
    o.location = b_loc + Vector((0.0, move_dy, move_dz))
    o.keyframe_insert("location", frame=72)

# Helper to compute world pos on escalator at frame f (linear ramp from f=10..72)
def esc_pos(f):
    u = max(0.0, min(1.0, (f - 10.0) / 62.0))
    return (0.0, 1.18 + move_dy * u, 0.38 + move_dz * u)

# f1..10: Proud smile facing camera
key_char(1,  esc_pos(1),  0.0, head=(-0.04,0,0), larm=(0.10,0,-0.20), rarm=(0.10,0,0.20), lfore=(0.55,0,0), rfore=(0.55,0,0))
set_sk(1, mouthSmile=0.85)
key_char(10, esc_pos(10), 0.0, head=(-0.04,0,0), larm=(0.10,0,-0.20), rarm=(0.10,0,0.20), lfore=(0.55,0,0), rfore=(0.55,0,0))
set_sk(10, mouthSmile=0.85)

# f13: VIOLENT STARTUP JOLT! Torso whips forward/down as feet get yanked backward, arms fling wide!
key_char(13, esc_pos(13), 0.0, spine=(0.24,0,0), spine2=(0.14,0,-0.05), head=(-0.18,0,0),
         lsh=(0,0,-0.06), rsh=(0,0,0.06),
         larm=(-0.55,0,-0.45), rarm=(-0.55,0,0.45),
         lfore=(0.35,0,0), rfore=(0.35,0,0),
         lf_fwd=0.14, lf_z=0.06, rf_fwd=-0.08, rf_z=0.0)
set_sk(13, eyesWide=1.0, jawDrop=0.90)

# f22: Reaches BOTH arms wide & slightly down to grab the black handrails as he's carried away fast!
key_char(22, esc_pos(22), 0.0, spine=(-0.12,0,0.04), spine2=(-0.08,0,0), head=(0.04,0,0),
         lsh=(0,0,-0.06), rsh=(0,0,0.06),
         larm=(-0.38,0.12,-0.68), rarm=(-0.38,-0.12,0.68),
         lfore=(0.45,0,-0.15), rfore=(0.45,0,0.15),
         lf_fwd=-0.10, lf_z=0.0, rf_fwd=0.10, rf_z=0.04)
set_sk(22, eyesWide=1.0, jawDrop=1.0)

# f36: Clinging/reaching out toward handrails, carried rapidly higher/further away!
key_char(36, esc_pos(36), 0.0, spine=(-0.10,0,-0.03), head=(0.02,0,0),
         lsh=(0,0,-0.05), rsh=(0,0,0.05),
         larm=(-0.32,0.10,-0.72), rarm=(-0.32,-0.10,0.72),
         lfore=(0.52,0,-0.18), rfore=(0.52,0,0.18))
set_sk(36, eyesWide=1.0, jawDrop=1.0)

# f46: Still carried fast upward, staring straight into camera before punch-in!
key_char(46, esc_pos(46), 0.0, spine=(-0.06,0,0), head=(0.0,0,0),
         lsh=(0,0,-0.05), rsh=(0,0,0.05),
         larm=(-0.30,0.10,-0.68), rarm=(-0.30,-0.10,0.68),
         lfore=(0.52,0,-0.18), rfore=(0.52,0,0.18))
set_sk(46, eyesWide=1.0, jawDrop=1.0)

# f72: Carried even further up while locked in shocked punch-in!
key_char(72, esc_pos(72), 0.0, spine=(-0.06,0,0), head=(0.0,0,0),
         lsh=(0,0,-0.05), rsh=(0,0,0.05),
         larm=(-0.30,0.10,-0.68), rarm=(-0.30,-0.10,0.68),
         lfore=(0.52,0,-0.18), rfore=(0.52,0,0.18))
set_sk(72, eyesWide=1.0, jawDrop=1.0)

# Detach FedoraHat at f=11 so it launches spinning into the air on the startup jolt!
scene.frame_set(10)
bpy.context.view_layer.update()
hat_w0 = hat_obj.matrix_world.copy()
# Compute exact hat world center at f=10
hat_loc0 = hat_w0.to_translation()
hat_rot0 = hat_w0.to_euler('XYZ')

# Keep hat following head cleanly for f=1..10, then detach & animate world flight f=11..72
def get_head_world_center(f):
    scene.frame_set(f)
    bpy.context.view_layer.update()
    hb = pb["Head"]
    return arm.matrix_world @ ((hb.head + hb.tail) * 0.5)

# Wide camera f=1..46, then 3-frame fast overshoot punch-in f=46->49->51..72 straight on his shocked face!
key_cam(1,  (0.08, -1.72, 1.50), (0.0, 1.18, 1.38), 32.0)
key_cam(10, (0.08, -1.72, 1.50), (0.0, 1.18, 1.38), 32.0)
key_cam(14, (0.10, -1.70, 1.48), (0.0, 1.24, 1.42), 32.0)  # tiny jolt shake
key_cam(46, (0.08, -1.72, 1.58), (0.0, 1.95, 1.78), 32.0)

# Punch-in target = straight-on eye-level at his moving head!
for f_p, dist, lens_p in [(49, 0.82, 66.0), (51, 0.88, 60.0), (72, 0.88, 60.0)]:
    hc = get_head_world_center(f_p)
    eye_tgt = Vector((hc.x, hc.y, hc.z + 0.03))
    cam_loc = Vector((hc.x, hc.y - dist, hc.z + 0.04))
    key_cam(f_p, cam_loc, eye_tgt, lens_p)

print("=== RENDERING UPDATED S09 (72f = 3.0s) ===")
out_idx = 552
hat_detached = False
hat_base_loc = Vector((0, 0, 0))
frames_to_render = [10, 11, 16] if TEST_ONLY else list(range(1, 73))
for f in frames_to_render:
    led_box.data.materials[0] = mat_stop_led if f < 11 else mat_go_led
    scene.frame_set(f)
    if f >= 11 and not hat_detached:
        # Measure actual evaluated hat world centroid at f=10
        scene.frame_set(10)
        bpy.context.view_layer.update()
        dg_h = bpy.context.evaluated_depsgraph_get()
        he = hat_obj.evaluated_get(dg_h)
        bm_h = he.to_mesh()
        verts_w = [he.matrix_world @ v.co for v in bm_h.vertices]
        hat_ctr0 = sum(verts_w, Vector((0,0,0))) / len(verts_w)
        he.to_mesh_clear()

        # Detach from armature AND recenter mesh vertices around (0,0,0) so rotation spins around hat's own center!
        hat_obj.parent = None
        if hat_arm_mod:
            hat_arm_mod.show_viewport = False
            hat_arm_mod.show_render = False
        hat_obj.location = (0, 0, 0)
        hat_obj.rotation_mode = 'XYZ'
        hat_obj.rotation_euler = (0, 0, 0)
        hat_obj.scale = (1, 1, 1)
        bpy.context.view_layer.update()
        local_ctr = sum((v.co for v in hat_obj.data.vertices), Vector((0,0,0))) / len(hat_obj.data.vertices)
        for v in hat_obj.data.vertices:
            v.co -= local_ctr
        hat_obj.data.update()
        hat_base_loc = hat_ctr0.copy()
        hat_detached = True
        scene.frame_set(f)

    if hat_detached:
        dt = (f - 10) / 24.0  # seconds since launch
        # Crisp comedic arc right above & to the side of his head inside the 9:16 frame, tumbling down to the steps!
        dy = -0.30 * dt
        dx = 0.48 * dt
        dz = 2.15 * dt - 4.4 * (dt ** 2)
        if dz < -1.10:
            dz = -1.10
        hat_obj.location = hat_base_loc + Vector((dx, dy, dz))
        hat_obj.rotation_euler = (dt * 6.5, dt * 4.0, dt * 5.2)
        bpy.context.view_layer.update()

    if TEST_ONLY:
        if f == 16:
            scene.render.filepath = str(PROJ / "proof" / "test_s09_hatfly.png")
            bpy.ops.render.render(write_still=True)
    else:
        scene.render.filepath = str(V2_DIR / f"frame_{out_idx:04d}.png")
        bpy.ops.render.render(write_still=True)
        out_idx += 1

if not TEST_ONLY:
    print(f"V2 S02 & S09 RENDERED! Total frames in {V2_DIR} = 624 (26.0s)")
