"""
Final Cycles 1080x1920 @ 24fps (624 frames = 26.0s) PNG renderer for PlainSight EP29:
"Why Stopped Escalators Feel So Weird"
- S01 (0..47, 48f): Locked S01 v3 from ep29_storyboard.blend (welded armpits, Preserve Volume, wild opposite arms, behind-head hat arc)
- S02 (48..107, 60f): Locked v2 S02 (2.5s bowtie IK adjust + confident stride + slow push-in)
- S03 (108..191, 84f): Slow-mo side replay using the EXACT same approved S01 shoulder limits (1/3 clavicle + 2/3 upper arm, bent elbows)
- S04-S07 (192..467, 276f): Animated X-ray cutaway (blinking brain, racing spine signals, leaning X-ray silhouette, shockwave rings)
- S08 (468..551, 84f): Careful retry -> proud smile
- S09 (552..623, 72f): Locked v2 S09 (CLUNK + green LED + flying spinning hat + handrail grab + fast carry away + shocked punch-in -> loop)
- Fully resumable: skips any already-rendered PNG (>10 KB).
- Pass `--check-s03` to render only 1 Cycles 1080x1920 still of S03 (f52) to verify shoulders & benchmark speed!
"""

import math
import sys
import time
from pathlib import Path

import bpy
from mathutils import Vector

CHECK_S03 = "--check-s03" in sys.argv
PROJ = Path(__file__).resolve().parent.parent
HOME_BLEND = str(PROJ / "ep29_storyboard.blend")
EP28_BLEND = str(PROJ.parent / "ep28-brain-freeze" / "ep28_home_anim.blend")
OUT_DIR = PROJ / "final_frames"
OUT_DIR.mkdir(parents=True, exist_ok=True)

def setup_cycles_1080(scene, samples=32):
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = 'METAL'
    if hasattr(prefs, "use_metalrt"):
        prefs.use_metalrt = 'OFF'
    if hasattr(prefs, "kernel_optimization_level"):
        prefs.kernel_optimization_level = 'OFF'
    prefs.get_devices()
    for d in prefs.devices:
        d.use = (d.type == 'METAL')
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'GPU'
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.04
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = 'OPENIMAGEDENOISE'
    scene.cycles.denoising_use_gpu = False
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 3
    scene.cycles.glossy_bounces = 3
    scene.cycles.transmission_bounces = 4
    scene.cycles.transparent_max_bounces = 8
    scene.render.use_persistent_data = True
    scene.render.resolution_x = 1080
    scene.render.resolution_y = 1920
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.fps = 24
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'

def render_frames(scene, f_start, f_end, out_idx):
    for f in range(f_start, f_end + 1):
        out_fp = OUT_DIR / f"frame_{out_idx:04d}.png"
        if out_fp.exists() and out_fp.stat().st_size > 10000:
            out_idx += 1
            continue
        t0 = time.time()
        scene.frame_set(f)
        scene.render.filepath = str(out_fp)
        bpy.ops.render.render(write_still=True)
        print(f"  [frame_{out_idx:04d}.png] rendered in {time.time()-t0:.1f}s", flush=True)
        out_idx += 1
    return out_idx

# ==============================================================================
# 1. SHOT 1 (0..47, 48f): LOCKED S01 v3 DIRECTLY FROM ep29_storyboard.blend!
# ==============================================================================
bpy.ops.wm.open_mainfile(filepath=HOME_BLEND)
scene = bpy.context.scene
setup_cycles_1080(scene, samples=32)
scene.camera = bpy.data.objects["MainCam"]

if not CHECK_S03:
    print("=== CYCLES 1080x1920: S01 (LOCKED v3, 48f) ===", flush=True)
    render_frames(scene, 1, 48, 0)

# Shared references for S02, S03, S08, S09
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
esc_step_objs = [o for o in bpy.data.objects if o.name.startswith("EscStep")]
esc_step_base = {o.name: o.location.copy() for o in esc_step_objs}

# Note: In S01 v3, FedoraHat vertices were recentered around (0,0,0) and animated in world space!
# Measure exact head-to-hat offset from f1 of S01 so we can place hat cleanly on Head for S02, S03, S08, S09!
scene.frame_set(1)
bpy.context.view_layer.update()
hat_head_dz = hat_obj.location.z - (arm.matrix_world @ pb["Head"].tail).z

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

def show_right_side(vis: bool):
    for nm in right_side_nms:
        if nm in bpy.data.objects:
            bpy.data.objects[nm].hide_render = not vis
            bpy.data.objects[nm].hide_viewport = not vis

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
    hat_obj.parent = None
    hat_obj.rotation_mode = 'XYZ'
    if hat_arm_mod:
        hat_arm_mod.show_viewport = False
        hat_arm_mod.show_render = False

def sync_hat_to_head(f_start, f_end):
    """Places recentered FedoraHat cleanly on top of Head bone using exact delta rotation from rest pose."""
    rest_inv = pb["Head"].bone.matrix_local.to_3x3().inverted()
    for f in range(f_start, f_end + 1):
        scene.frame_set(f)
        bpy.context.view_layer.update()
        hb = pb["Head"]
        delta_rot = arm.matrix_world.to_3x3() @ (hb.matrix.to_3x3() @ rest_inv)
        hb_tail_w = arm.matrix_world @ hb.tail
        hat_obj.location = hb_tail_w + delta_rot @ Vector((0.0, 0.0, hat_head_dz))
        hat_obj.rotation_euler = delta_rot.to_euler('XYZ')
        hat_obj.keyframe_insert("location", frame=f)
        hat_obj.keyframe_insert("rotation_euler", frame=f)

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

def arm_split(l_elev, l_fwd, l_elbow, r_elev, r_fwd, r_elbow):
    """Approved anatomical S01 shoulder limits: 1/3 clavicle + 2/3 upper arm, zero inverted twist, bent elbows!"""
    return dict(
        lsh=(-0.33 * max(0.0, l_elev), 0.0,  0.25 * max(0.0, l_fwd)),
        larm=(-0.67 * l_elev,          0.0,  0.75 * l_fwd),
        lfore=(0.10,                   0.0,  l_elbow),
        rsh=(-0.33 * max(0.0, r_elev), 0.0, -0.25 * max(0.0, r_fwd)),
        rarm=(-0.67 * r_elev,          0.0, -0.75 * r_fwd),
        rfore=(0.10,                   0.0, -r_elbow),
    )

# ==============================================================================
# 3. SHOT 3 (108..191, 84f): SLOW-MO SIDE REPLAY (USES EXACT APPROVED S01 SHOULDER LIMITS!)
# ==============================================================================
clear_all_anim()
show_right_side(False)
led_box.data.materials[0] = mat_stop_led

key_char(1,  (0.0, 0.48, 0.02), math.pi, spine=(0.10,0,0),
         **arm_split(0.10, 0.20, 0.48, 0.10, -0.10, 0.48), lf_fwd=-0.14, rf_fwd=0.26, rf_z=0.20)
set_sk(1, eyesWide=0.3, jawDrop=0.2)
key_char(24, (0.0, 0.58, 0.04), math.pi, spine=(0.50, 0.10, -0.10), spine2=(0.30, 0.08, -0.12), head=(-0.22,0,0),
         **arm_split(1.16, 0.92, 0.92, 0.08, 0.18, 0.72), lf_fwd=-0.20, lf_z=0.14, rf_fwd=0.28, rf_z=0.20)
set_sk(24, eyesWide=1.0, jawDrop=0.85)
key_char(52, (0.0, 0.62, 0.05), math.pi, spine=(0.24, -0.12, 0.12), spine2=(0.14, -0.10, 0.14), head=(-0.26,0,0),
         **arm_split(0.08, 0.16, 0.76, 1.18, 0.88, 0.95), lf_fwd=-0.26, lf_z=0.28, rf_fwd=0.28, rf_z=0.20)
set_sk(52, eyesWide=1.0, jawDrop=1.0)
key_char(84, (0.0, 0.65, 0.04), math.pi, spine=(0.56, 0.12, -0.12), spine2=(0.32, 0.10, -0.14), head=(-0.30,0,0.06),
         **arm_split(1.16, 0.86, 0.94, 0.10, 0.20, 0.74), lf_fwd=-0.22, lf_z=0.20, rf_fwd=0.28, rf_z=0.20)
set_sk(84, eyesWide=1.0, jawDrop=1.0)

sync_hat_to_head(1, 84)
key_cam(1,  (2.75, 0.80, 1.05), (0.0, 0.68, 0.96), 36.0)
key_cam(84, (2.45, 0.92, 1.10), (0.0, 0.72, 1.02), 40.0)

if CHECK_S03:
    t0 = time.time()
    scene.frame_set(52)
    fp = PROJ / "proof" / "s03_cycles_1080_check.png"
    scene.render.filepath = str(fp)
    bpy.ops.render.render(write_still=True)
    print(f"CHECK_S03 rendered {fp} in {time.time()-t0:.1f}s!", flush=True)
    sys.exit(0)

print("=== CYCLES 1080x1920: S03 (SLOW-MO SIDE, 84f) ===", flush=True)
render_frames(scene, 1, 84, 108)

# ==============================================================================
# 2. SHOT 2 (48..107, 60f = 2.5s): LOCKED v2 BOWTIE IK ADJUST + CONFIDENT STRIDE!
# ==============================================================================
clear_all_anim()
show_right_side(True)
led_box.data.materials[0] = mat_stop_led

key_char(1, (-0.18, -0.32, 0.0), 0.45, head=(-0.14, 0.12, -0.20),
         lsh=(0,0,0.04), rsh=(0,0,-0.04), larm=(0.14,0.14,-0.26), rarm=(0.08,0,0.16),
         lfore=(0.76,0,0.46), rfore=(0.22,0,0))
set_sk(1, eyesClosed=0.45, smirk=0.80, mouthSmile=0.25)
key_char(14, (-0.18, -0.32, 0.0), 0.45, spine=(-0.02,0,0.03), head=(-0.18, 0.16, -0.24),
         lsh=(0,0,0.04), rsh=(0,0,-0.04), larm=(0.14,0.14,-0.26), rarm=(0.08,0,0.16),
         lfore=(0.78,0,0.48), rfore=(0.22,0,0))
set_sk(14, eyesClosed=0.48, smirk=0.90, mouthSmile=0.35)
key_char(26, (-0.16, -0.28, 0.0), 0.55, spine=(0.02,0,-0.02), head=(-0.12, 0.08, 0.05),
         lsh=(0,0,0.04), rsh=(0,0,-0.04), larm=(0.14,0.14,-0.26), rarm=(0.08,0,0.16),
         lfore=(0.76,0,0.46), rfore=(0.22,0,0))
set_sk(26, eyesClosed=0.44, smirk=0.85, mouthSmile=0.30)

ik_rh = bpy.data.objects.new("IK_RightHand_S02", None)
pole_re = bpy.data.objects.new("Pole_RightElbow_S02", None)
scene.collection.objects.link(ik_rh); scene.collection.objects.link(pole_re)
r_ik = pb["RightForeArm"].constraints.new('IK')
r_ik.target = ik_rh; r_ik.pole_target = pole_re
r_ik.pole_angle = math.radians(180); r_ik.chain_count = 2
for f_ik, off, inf in [(1, (0.08, -0.18, -0.08), 0.75), (14, (0.04, -0.15, -0.02), 1.0),
                       (20, (0.01, -0.15, -0.02), 1.0), (26, (0.07, -0.16, -0.04), 0.90),
                       (34, (0.20, -0.16, -0.22), 0.0)]:
    scene.frame_set(f_ik); bpy.context.view_layer.update()
    neck_w = arm.matrix_world @ pb["Neck"].head
    fwd = (arm.matrix_world.to_3x3() @ Vector((0, -1, 0))).normalized()
    right = (arm.matrix_world.to_3x3() @ Vector((-1, 0, 0))).normalized()
    ik_rh.location = neck_w + right * off[0] + fwd * (-off[1]) + Vector((0, 0, off[2]))
    pole_re.location = neck_w + right * 0.75 + fwd * 0.10 + Vector((0, 0, -0.45))
    ik_rh.keyframe_insert("location", frame=f_ik)
    pole_re.keyframe_insert("location", frame=f_ik)
    r_ik.influence = inf; r_ik.keyframe_insert("influence", frame=f_ik)

key_char(38, (-0.08, -0.05, 0.01), 2.15, spine=(0.06,0,0), head=(-0.08,0,0),
         larm=(0.24,0,-0.16), rarm=(-0.22,0,0.16), lfore=(0.30,0,0), rfore=(0.30,0,0),
         lf_fwd=-0.10, lf_z=0.0, rf_fwd=0.22, rf_z=0.10)
set_sk(38, eyesClosed=0.32, smirk=0.75, mouthSmile=0.25)
key_char(50, (-0.02, 0.24, 0.01), 2.95, spine=(0.08,0,0), head=(-0.06,0,0),
         larm=(-0.24,0,-0.16), rarm=(0.26,0,0.16), lfore=(0.28,0,0), rfore=(0.28,0,0),
         lf_fwd=0.22, lf_z=0.10, rf_fwd=-0.12, rf_z=0.0)
set_sk(50, eyesClosed=0.25, smirk=0.65, mouthSmile=0.20)
key_char(60, (0.0, 0.46, 0.02), math.pi, spine=(0.10,0,0), head=(-0.04,0,0),
         larm=(0.22,0,-0.16), rarm=(-0.24,0,0.16), lfore=(0.28,0,0), rfore=(0.28,0,0),
         lf_fwd=-0.12, lf_z=0.0, rf_fwd=0.24, rf_z=0.16)
set_sk(60, eyesClosed=0.15, smirk=0.45)

sync_hat_to_head(1, 60)
key_cam(1,  (0.64, -2.72, 1.22), (-0.06, 0.30, 1.02), 33.0)
key_cam(60, (0.46, -2.26, 1.28), (-0.02, 0.35, 1.06), 40.0)

print("=== CYCLES 1080x1920: S02 (2.5s BOWTIE + STRIDE, 60f) ===", flush=True)
render_frames(scene, 1, 60, 48)
pb["RightForeArm"].constraints.remove(r_ik)
bpy.data.objects.remove(ik_rh, do_unlink=True); bpy.data.objects.remove(pole_re, do_unlink=True)

# ==============================================================================
# 8. SHOT 8 (468..551, 84f): CAREFUL RETRY -> PROUD SMILE
# ==============================================================================
clear_all_anim()
show_right_side(True)
led_box.data.materials[0] = mat_stop_led

key_char(1,  (0.0, 0.65, 0.08), math.pi, spine=(0.18,0,0), head=(0.22,0,0),
         larm=(-0.20,0,-0.28), rarm=(-0.20,0,0.28), lfore=(0.45,0,0), rfore=(0.45,0,0),
         lf_fwd=-0.10, lf_z=0.0, rf_fwd=0.22, rf_z=0.20)
set_sk(1, eyesClosed=0.25)
key_char(26, (0.0, 0.88, 0.22), math.pi, spine=(0.15,0,0.04), head=(0.18,0,0),
         larm=(-0.18,0,-0.32), rarm=(-0.22,0,0.32), lfore=(0.48,0,0), rfore=(0.48,0,0),
         lf_fwd=0.16, lf_z=0.16, rf_fwd=-0.04, rf_z=0.04)
set_sk(26, eyesClosed=0.20)
key_char(50, (0.0, 1.08, 0.36), math.pi, spine=(0.06,0,0), head=(0.04,0,0),
         larm=(0.10,0,-0.22), rarm=(0.10,0,0.22), lfore=(0.55,0,0), rfore=(0.55,0,0),
         lf_fwd=-0.16, lf_z=-0.12, rf_fwd=0.16, rf_z=0.06)
set_sk(50, mouthSmile=0.55)
key_char(66, (0.0, 1.08, 0.36), math.pi, spine2=(-0.06,0,0), head=(-0.10,0,-0.08),
         lsh=(0,0,0.04), rsh=(0,0,-0.04), larm=(0.12,0.10,-0.24), rarm=(-0.26,0,0.16),
         lfore=(0.82,0,0.42), rfore=(1.02,0,-0.22), lf_fwd=-0.16, lf_z=-0.12, rf_fwd=0.16, rf_z=0.06)
set_sk(66, mouthSmile=1.0, smirk=0.35)
key_char(84, (0.0, 1.08, 0.36), math.pi, spine2=(-0.08,0,0), head=(-0.04,0,-0.05),
         lsh=(0,0,0.04), rsh=(0,0,-0.04), larm=(0.12,0.10,-0.24), rarm=(-0.24,0,0.16),
         lfore=(0.82,0,0.42), rfore=(1.00,0,-0.22), lf_fwd=-0.16, lf_z=-0.12, rf_fwd=0.16, rf_z=0.06)
set_sk(84, mouthSmile=1.0, smirk=0.30)

sync_hat_to_head(1, 84)
key_cam(1,  (0.32, 3.10, 2.55), (0.0, 0.95, 1.32), 30.0)
key_cam(84, (0.30, 3.35, 2.68), (0.0, 1.08, 1.42), 30.0)
print("=== CYCLES 1080x1920: S08 (CAREFUL -> PROUD, 84f) ===", flush=True)
render_frames(scene, 1, 84, 468)

# ==============================================================================
# 9. SHOT 9 (552..623, 72f): LOCKED v2 CLUNK + FLYING HAT + FAST CARRY + PUNCH-IN!
# ==============================================================================
clear_all_anim()
show_right_side(True)

move_dy = 1.48; move_dz = 0.78
for o in esc_step_objs:
    b_loc = esc_step_base[o.name]
    o.location = b_loc.copy()
    o.keyframe_insert("location", frame=1); o.keyframe_insert("location", frame=10)
    o.location = b_loc + Vector((0.0, move_dy, move_dz))
    o.keyframe_insert("location", frame=72)

def esc_pos(f):
    u = max(0.0, min(1.0, (f - 10.0) / 62.0))
    return (0.0, 1.18 + move_dy * u, 0.38 + move_dz * u)

key_char(1,  esc_pos(1),  0.0, head=(-0.04,0,0), larm=(0.10,0,-0.20), rarm=(0.10,0,0.20), lfore=(0.55,0,0), rfore=(0.55,0,0))
set_sk(1, mouthSmile=0.85)
key_char(10, esc_pos(10), 0.0, head=(-0.04,0,0), larm=(0.10,0,-0.20), rarm=(0.10,0,0.20), lfore=(0.55,0,0), rfore=(0.55,0,0))
set_sk(10, mouthSmile=0.85)
key_char(13, esc_pos(13), 0.0, spine=(0.24,0,0), spine2=(0.14,0,-0.05), head=(-0.18,0,0),
         lsh=(0,0,-0.06), rsh=(0,0,0.06), larm=(-0.55,0,-0.45), rarm=(-0.55,0,0.45),
         lfore=(0.35,0,0), rfore=(0.35,0,0), lf_fwd=0.14, lf_z=0.06, rf_fwd=-0.08, rf_z=0.0)
set_sk(13, eyesWide=1.0, jawDrop=0.90)
key_char(22, esc_pos(22), 0.0, spine=(-0.12,0,0.04), spine2=(-0.08,0,0), head=(0.04,0,0),
         lsh=(0,0,-0.06), rsh=(0,0,0.06), larm=(-0.38,0.12,-0.68), rarm=(-0.38,-0.12,0.68),
         lfore=(0.45,0,-0.15), rfore=(0.45,0,0.15), lf_fwd=-0.10, lf_z=0.0, rf_fwd=0.10, rf_z=0.04)
set_sk(22, eyesWide=1.0, jawDrop=1.0)
key_char(36, esc_pos(36), 0.0, spine=(-0.10,0,-0.03), head=(0.02,0,0),
         lsh=(0,0,-0.05), rsh=(0,0,0.05), larm=(-0.32,0.10,-0.72), rarm=(-0.32,-0.10,0.72),
         lfore=(0.52,0,-0.18), rfore=(0.52,0,0.18))
set_sk(36, eyesWide=1.0, jawDrop=1.0)
key_char(46, esc_pos(46), 0.0, spine=(-0.06,0,0), head=(0.0,0,0),
         lsh=(0,0,-0.05), rsh=(0,0,0.05), larm=(-0.30,0.10,-0.68), rarm=(-0.30,-0.10,0.68),
         lfore=(0.52,0,-0.18), rfore=(0.52,0,0.18))
set_sk(46, eyesWide=1.0, jawDrop=1.0)
key_char(72, esc_pos(72), 0.0, spine=(-0.06,0,0), head=(0.0,0,0),
         lsh=(0,0,-0.05), rsh=(0,0,0.05), larm=(-0.30,0.10,-0.68), rarm=(-0.30,-0.10,0.68),
         lfore=(0.52,0,-0.18), rfore=(0.52,0,0.18))
set_sk(72, eyesWide=1.0, jawDrop=1.0)

# Hat tracks head f1..10, then launches spinning cleanly above & right of head f11..72!
sync_hat_to_head(1, 10)
scene.frame_set(10); bpy.context.view_layer.update()
hat_base_s09 = hat_obj.location.copy()
for f in range(11, 73):
    dt = (f - 10) / 24.0
    dz = max(-1.10, 2.15 * dt - 4.4 * (dt ** 2))
    hat_obj.location = hat_base_s09 + Vector((0.48 * dt, -0.30 * dt, dz))
    hat_obj.rotation_euler = (dt * 6.5, dt * 4.0, dt * 5.2)
    hat_obj.keyframe_insert("location", frame=f)
    hat_obj.keyframe_insert("rotation_euler", frame=f)

def get_head_wc(f):
    scene.frame_set(f); bpy.context.view_layer.update()
    hb = pb["Head"]
    return arm.matrix_world @ ((hb.head + hb.tail) * 0.5)

key_cam(1,  (0.08, -1.72, 1.50), (0.0, 1.18, 1.38), 32.0)
key_cam(10, (0.08, -1.72, 1.50), (0.0, 1.18, 1.38), 32.0)
key_cam(14, (0.10, -1.70, 1.48), (0.0, 1.24, 1.42), 32.0)
key_cam(46, (0.08, -1.72, 1.58), (0.0, 1.95, 1.78), 32.0)
for f_p, dist, lens_p in [(49, 0.82, 66.0), (51, 0.88, 60.0), (72, 0.88, 60.0)]:
    hc = get_head_wc(f_p)
    key_cam(f_p, Vector((hc.x, hc.y - dist, hc.z + 0.04)), Vector((hc.x, hc.y, hc.z + 0.03)), lens_p)

print("=== CYCLES 1080x1920: S09 (CLUNK + HAT FLY + PUNCH-IN, 72f) ===", flush=True)
out_idx = 552
for f in range(1, 73):
    out_fp = OUT_DIR / f"frame_{out_idx:04d}.png"
    if not (out_fp.exists() and out_fp.stat().st_size > 10000):
        t0 = time.time()
        led_box.data.materials[0] = mat_stop_led if f < 11 else mat_go_led
        scene.frame_set(f)
        scene.render.filepath = str(out_fp)
        bpy.ops.render.render(write_still=True)
        print(f"  [frame_{out_idx:04d}.png] rendered in {time.time()-t0:.1f}s", flush=True)
    out_idx += 1

# ==============================================================================
# 4-7. ANIMATED CUTAWAY SHOTS (S04-S07: frames 192..467 = 276f, Cycles 24 samples!)
# ==============================================================================
bpy.ops.wm.read_homefile(use_empty=True)
sc = bpy.context.scene
setup_cycles_1080(sc, samples=24)
w2 = bpy.data.worlds.new("CutW29"); sc.world = w2
w2.node_tree.nodes.get("Background").inputs["Color"].default_value = (0.015, 0.024, 0.048, 1.0)

def make_xray(name, rim_col, rim_str=1.35, base_a=0.07):
    m = bpy.data.materials.new(name)
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial"); mix = nt.nodes.new("ShaderNodeMixShader")
    tr = nt.nodes.new("ShaderNodeBsdfTransparent"); em = nt.nodes.new("ShaderNodeEmission")
    lw = nt.nodes.new("ShaderNodeLayerWeight"); pw = nt.nodes.new("ShaderNodeMath")
    pw.operation = 'POWER'; pw.inputs[1].default_value = 2.2
    ad = nt.nodes.new("ShaderNodeMath"); ad.operation = 'ADD'; ad.inputs[1].default_value = base_a; ad.use_clamp = True
    lw.inputs["Blend"].default_value = 0.42
    em.inputs["Color"].default_value = (*rim_col, 1.0); em.inputs["Strength"].default_value = rim_str
    nt.links.new(lw.outputs["Facing"], pw.inputs[0]); nt.links.new(pw.outputs[0], ad.inputs[0])
    nt.links.new(ad.outputs[0], mix.inputs["Fac"]); nt.links.new(tr.outputs["BSDF"], mix.inputs[1])
    nt.links.new(em.outputs["Emission"], mix.inputs[2]); nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])
    return m, em

def make_em(name, col, strength=4.0):
    m = bpy.data.materials.new(name)
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*col, 1.0)
    bsdf.inputs["Emission Color"].default_value = (*col, 1.0)
    bsdf.inputs["Emission Strength"].default_value = strength
    return m, bsdf

def add_cyl(name, p1, p2, r, mat):
    v1, v2 = Vector(p1), Vector(p2)
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=(v2 - v1).length, location=(v1 + v2) * 0.5)
    o = bpy.context.active_object; o.name = name
    o.rotation_euler = (v2 - v1).to_track_quat('Z', 'Y').to_euler()
    o.data.materials.append(mat)
    return o

def add_arrow_group(name, p1, p2, r, mat):
    v1, v2 = Vector(p1), Vector(p2); d = v2 - v1
    sh = add_cyl(name + "_s", v1, v2 - d.normalized() * (r * 3.5), r, mat)
    bpy.ops.mesh.primitive_cone_add(radius1=r * 2.4, depth=r * 3.8, location=v2 - d.normalized() * (r * 1.8))
    hd = bpy.context.active_object; hd.name = name + "_h"
    hd.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); hd.data.materials.append(mat)
    return sh, hd

with bpy.data.libraries.load(EP28_BLEND, link=False) as (df, dt):
    dt.objects = ["Wolf3D_Head"]
h_xray = dt.objects[0]; sc.collection.objects.link(h_xray)
h_xray.parent = None; h_xray.matrix_parent_inverse.identity(); h_xray.modifiers.clear(); h_xray.shape_key_clear()
bb = [Vector(c) for c in h_xray.bound_box]
ctr = Vector((0.5*(min(v.x for v in bb)+max(v.x for v in bb)), 0.5*(min(v.y for v in bb)+max(v.y for v in bb)), 0.5*(min(v.z for v in bb)+max(v.z for v in bb))))
for v in h_xray.data.vertices: v.co -= ctr
h_xray.rotation_mode = 'XYZ'; h_xray.rotation_euler = (0, 0, math.pi / 2.0)
h_xray.scale = (3.8, 3.8, 3.8); h_xray.location = (0, 0, 0.06)
h_xray.data.materials.clear()
mat_hx, _ = make_xray("HX29", (0.48, 0.78, 1.0), 1.35, 0.06)
h_xray.data.materials.append(mat_hx)

mat_red, _    = make_em("Red29", (1.0, 0.12, 0.08), 4.2)
mat_cyan, _   = make_em("Cyan29", (0.08, 0.85, 1.0), 4.5)
mat_amber, _  = make_em("Amber29", (1.0, 0.65, 0.08), 4.5)
mat_br_r, br_r_em = make_xray("BrainR29", (1.0, 0.20, 0.16), 2.0, 0.22)
mat_br_c, _       = make_xray("BrainC29", (0.15, 0.85, 1.0), 1.8, 0.18)

bpy.ops.mesh.primitive_uv_sphere_add(radius=1.0, location=(-0.06, 0.02, 0.28))
brain_s = bpy.context.active_object; brain_s.scale = (0.31, 0.22, 0.24); brain_s.data.materials.append(mat_br_r)
bpy.ops.object.shade_smooth()

cd2 = bpy.data.cameras.new("CutCam29"); cd2.lens = 48
cam2 = bpy.data.objects.new("CutCam29", cd2); sc.collection.objects.link(cam2); sc.camera = cam2

# S04 (192..263, 72f)
add_arrow_group("EyeRay", (0.58, -0.05, 0.11), (0.32, -0.05, 0.11), 0.011, mat_cyan)
add_arrow_group("ToBrain", (0.28, -0.05, 0.12), (0.05, -0.05, 0.28), 0.011, mat_red)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.024, location=(0.58, -0.06, 0.11))
eye_bead = bpy.context.active_object; eye_bead.data.materials.append(mat_cyan); bpy.ops.object.shade_smooth()

print("=== CYCLES 1080x1920: S04 (BRAIN STOP, 72f) ===", flush=True)
c_idx = 192
for f in range(1, 73):
    out_fp = OUT_DIR / f"frame_{c_idx:04d}.png"
    if not (out_fp.exists() and out_fp.stat().st_size > 10000):
        t0 = time.time()
        t = (f - 1) / 72.0
        br_r_em.inputs["Strength"].default_value = 1.2 + 2.2 * (0.5 + 0.5 * math.sin(f * 0.65))
        brain_s.scale = Vector((0.31, 0.22, 0.24)) * (1.0 + 0.03 * math.sin(f * 0.65))
        ph = (f * 0.07) % 1.0
        eye_bead.location = (Vector((0.58, -0.06, 0.11)).lerp(Vector((0.28, -0.06, 0.12)), ph * 2.0) if ph < 0.5
                             else Vector((0.28, -0.06, 0.12)).lerp(Vector((0.02, -0.06, 0.28)), (ph - 0.5) * 2.0))
        cam2.location = Vector((0.06, -2.42 + 0.14 * t, 0.05))
        cam2.rotation_euler = (Vector((0.04, 0.0, 0.05)) - cam2.location).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = str(out_fp)
        bpy.ops.render.render(write_still=True)
        print(f"  [frame_{c_idx:04d}.png] rendered in {time.time()-t0:.1f}s", flush=True)
    c_idx += 1

# S05 (264..335, 72f)
brain_s.data.materials[0] = mat_br_c; brain_s.scale = Vector((0.31, 0.22, 0.24)); eye_bead.scale = (0, 0, 0)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.11, location=(-0.18, -0.04, 0.06))
cereb = bpy.context.active_object; cereb.data.materials.append(mat_amber); bpy.ops.object.shade_smooth()
add_arrow_group("Sp1", (-0.18, -0.05, 0.04), (-0.15, -0.05, -0.25), 0.015, mat_amber)
add_arrow_group("Sp2", (-0.15, -0.05, -0.25), (-0.12, -0.05, -0.52), 0.015, mat_amber)
spine_beads = []
for k in range(3):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.032, location=(-0.18, -0.07, 0.04))
    b = bpy.context.active_object; b.data.materials.append(mat_amber); bpy.ops.object.shade_smooth()
    spine_beads.append(b)

print("=== CYCLES 1080x1920: S05 (AUTOPILOT SPINE, 72f) ===", flush=True)
for f in range(1, 73):
    out_fp = OUT_DIR / f"frame_{c_idx:04d}.png"
    if not (out_fp.exists() and out_fp.stat().st_size > 10000):
        t0 = time.time()
        t = (f - 1) / 72.0
        cereb.scale = Vector((1, 1, 1)) * (1.0 + 0.12 * math.sin(f * 0.55))
        for k, b in enumerate(spine_beads):
            ph = ((f * 0.065) + k / 3.0) % 1.0
            b.location = Vector((-0.18, -0.07, 0.05)).lerp(Vector((-0.12, -0.07, -0.54)), ph)
        cam2.location = Vector((0.04, -2.30 - 0.10 * t, 0.02 - 0.05 * t))
        cam2.rotation_euler = (Vector((0.02, 0.0, 0.02 - 0.04 * t)) - cam2.location).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = str(out_fp)
        bpy.ops.render.render(write_still=True)
        print(f"  [frame_{c_idx:04d}.png] rendered in {time.time()-t0:.1f}s", flush=True)
    c_idx += 1

# S06 & S07 (336..467, 132f)
for o in list(bpy.data.objects):
    if o.name != "CutCam29":
        bpy.data.objects.remove(o, do_unlink=True)

with bpy.data.libraries.load(HOME_BLEND, link=False) as (df, dt):
    keep = ["Armature", "IK_LeftFoot", "IK_RightFoot", "Pole_LeftKnee", "Pole_RightKnee",
            "Wolf3D_Body", "Wolf3D_Head", "Wolf3D_Outfit_Top", "Wolf3D_Outfit_Bottom", "Wolf3D_Outfit_Footwear",
            "EscalatorLanding", "EscStep_00", "EscStep_01", "EscStep_02", "EscStep_03"]
    dt.objects = [n for n in keep if n in df.objects]
for o in dt.objects:
    sc.collection.objects.link(o)

mat_step_x, _ = make_xray("StepX29", (0.60, 0.72, 0.85), 1.0, 0.10)
for o in dt.objects:
    if o.type == 'MESH':
        o.data.materials.clear()
        o.data.materials.append(mat_step_x if o.name.startswith("Esc") else mat_hx)

lean_s, lean_h = add_arrow_group("LeanArr", (0.20, 0.65, 1.32), (0.20, 1.25, 1.40), 0.030, mat_amber)
print("=== CYCLES 1080x1920: S06 (X-RAY LEAN, 72f) ===", flush=True)
for f in range(1, 73):
    out_fp = OUT_DIR / f"frame_{c_idx:04d}.png"
    if not (out_fp.exists() and out_fp.stat().st_size > 10000):
        t0 = time.time()
        t = (f - 1) / 71.0
        sc.frame_set(int(round(4 + 11 * t))); sc.view_layers[0].update()
        lean_s.scale = Vector((1.0, 1.0, 0.85 + 0.25 * math.sin(f * 0.45)))
        lean_h.location.y = 1.18 + 0.12 * math.sin(f * 0.45)
        cam2.location = Vector((3.40 - 0.18 * t, 0.72 + 0.08 * t, 0.96))
        cam2.data.lens = 42.0
        cam2.rotation_euler = (Vector((0.0, 0.72 + 0.06 * t, 0.96)) - cam2.location).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = str(out_fp)
        bpy.ops.render.render(write_still=True)
        print(f"  [frame_{c_idx:04d}.png] rendered in {time.time()-t0:.1f}s", flush=True)
    c_idx += 1

lean_s.scale = (0, 0, 0); lean_h.scale = (0, 0, 0)
spd_s, spd_h = add_arrow_group("SpdArr", (0.20, 0.30, 0.35), (0.20, 0.78, 0.35), 0.024, mat_cyan)
bpy.ops.mesh.primitive_torus_add(major_radius=0.16, minor_radius=0.016, location=(0.20, 0.84, 0.22), rotation=(0, math.pi/2, 0))
ring1 = bpy.context.active_object; ring1.data.materials.append(mat_red)
bpy.ops.mesh.primitive_torus_add(major_radius=0.28, minor_radius=0.012, location=(0.20, 0.84, 0.22), rotation=(0, math.pi/2, 0))
ring2 = bpy.context.active_object; ring2.data.materials.append(mat_red)

print("=== CYCLES 1080x1920: S07 (X-RAY MISMATCH, 60f) ===", flush=True)
for f in range(1, 61):
    out_fp = OUT_DIR / f"frame_{c_idx:04d}.png"
    if not (out_fp.exists() and out_fp.stat().st_size > 10000):
        t0 = time.time()
        t = (f - 1) / 59.0
        sc.frame_set(int(round(7 + 7 * min(1.0, t * 1.4)))); sc.view_layers[0].update()
        ring1.scale = Vector((1, 1, 1)) * (0.35 + 1.15 * ((f * 0.08) % 1.0))
        ring2.scale = Vector((1, 1, 1)) * (0.35 + 1.15 * (((f * 0.08) + 0.5) % 1.0))
        spd_h.location.y = 0.72 + 0.08 * math.sin(f * 0.5)
        cam2.location = Vector((2.18 - 0.12 * t, 0.68, 0.42))
        cam2.data.lens = 44.0
        cam2.rotation_euler = (Vector((0.0, 0.72, 0.40)) - cam2.location).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = str(out_fp)
        bpy.ops.render.render(write_still=True)
        print(f"  [frame_{c_idx:04d}.png] rendered in {time.time()-t0:.1f}s", flush=True)
    c_idx += 1

print("ALL 624 CYCLES 1080x1920 PNG FRAMES COMPLETE!", flush=True)
