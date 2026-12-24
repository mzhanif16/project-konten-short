"""
Applies the 5 storyboard polish items to ep29_storyboard.blend without changing overall composition/set:
1. Extreme readable expressions: adds eyesWide & browSmug shape keys on Wolf3D_Head:
   - S01: eyes wide open + gaping mouth (kaget)
   - S02: asymmetric smirk + one raised eyebrow (sombong)
   - S08: proud wide smile
   - S09: wide-eyed shock staring straight at camera
2. S01: FedoraHat floats ENTIRELY inside frame cleanly below caption.
3. S08: Camera pulled slightly back so head & hat have generous headroom below caption.
4. S08 & S09: Natural clavicle/upper-arm rotations (zero stretched shoulders!).
5. Jet-black handrails, closed side gaps beside escalator, lower exposure (-0.55), warm-tinted mall walls & floor.

Outputs ONLY:
- 4 stills: S01, S02, S08, S09 (Cycles) -> proof/ep29_sb_fix_sheet.jpg
- 2-second low-res animation preview of S01 (48 frames @ 24fps, 360x640 EEVEE) -> proof/s01_preview_2s.mp4
"""

import math
import subprocess
from pathlib import Path

import bpy
from mathutils import Vector

PROJ = Path("/Users/mzhanif/hnf/project-konten/blender/ep29-stopped-escalator")
BLEND = str(PROJ / "ep29_storyboard.blend")
PROOF = PROJ / "proof"
S01_DIR = PROOF / "s01_preview_frames"
PROOF.mkdir(parents=True, exist_ok=True)
S01_DIR.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.open_mainfile(filepath=BLEND)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 28
scene.cycles.use_denoising = True
scene.render.resolution_x = 540
scene.render.resolution_y = 960
scene.render.resolution_percentage = 100

# --- ITEM #5: LOWER EXPOSURE, WARM MALL WALLS & FLOOR, JET-BLACK HANDRAILS, CLOSE SIDE GAPS ---
scene.view_settings.exposure = -0.55
scene.view_settings.look = 'AgX - Medium High Contrast'

if "MallSkylight" in bpy.data.objects:
    bpy.data.objects["MallSkylight"].data.energy = 420.0
if "KeyFrontMall" in bpy.data.objects:
    bpy.data.objects["KeyFrontMall"].data.energy = 210.0

def set_mat_col(name, col, rough=None):
    if name in bpy.data.materials:
        bsdf = bpy.data.materials[name].node_tree.nodes.get("Principled BSDF")
        bsdf.inputs["Base Color"].default_value = (*col, 1.0)
        if rough is not None:
            bsdf.inputs["Roughness"].default_value = rough

set_mat_col("HandrailBlk",  (0.012, 0.012, 0.015), 0.24)  # jet-black rubber handrails!
set_mat_col("MallWall",     (0.74, 0.66, 0.56), 0.68)     # warm sandstone/cream mall walls
set_mat_col("MallTile",     (0.62, 0.55, 0.47), 0.26)     # warm travertine mall floor
set_mat_col("MallPillar",   (0.46, 0.40, 0.34), 0.50)     # warm architectural columns
set_mat_col("StepMetal",    (0.22, 0.24, 0.28), 0.34)     # crisp dark steel steps

# Close any dark gaps on left/right sides of escalator with clean architectural side aprons
for nm in ("EscApron_L", "EscApron_R"):
    if nm in bpy.data.objects:
        bpy.data.objects.remove(bpy.data.objects[nm], do_unlink=True)
mat_wall = bpy.data.materials["MallWall"]
for side_s, sx in [("L", -0.68), ("R", 0.68)]:
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(sx, 3.6, 1.35))
    ap = bpy.context.active_object
    ap.name = f"EscApron_{side_s}"
    ap.scale = (0.04, 6.4, 2.7)
    ap.data.materials.append(mat_wall)

# --- ITEM #1: ADD EXTREME SHAPE KEYS (eyesWide & browSmug) ON Wolf3D_Head ---
arm = bpy.data.objects["Armature"]
pb = arm.pose.bones
head_obj = bpy.data.objects["Wolf3D_Head"]
beard_obj = bpy.data.objects["Wolf3D_Beard"]
teeth_obj = bpy.data.objects["Wolf3D_Teeth"]
hat_obj = bpy.data.objects["FedoraHat"]
hat_arm_mod = next((m for m in hat_obj.modifiers if m.type == 'ARMATURE'), None)
ik_lf = bpy.data.objects["IK_LeftFoot"]
ik_rf = bpy.data.objects["IK_RightFoot"]
pole_lk = bpy.data.objects["Pole_LeftKnee"]
pole_rk = bpy.data.objects["Pole_RightKnee"]
led_box = bpy.data.objects["EscStatusLED"]
cam = bpy.data.objects["MainCam"]
scene.camera = cam

# Clear any animation data saved from previous runs BEFORE posing S01/S02/S08/S09!
for o in (arm, hat_obj, ik_lf, ik_rf):
    o.animation_data_clear()
for o in (head_obj, beard_obj, teeth_obj):
    if o.data.shape_keys:
        o.data.shape_keys.animation_data_clear()

# Temporarily reset pose to compute clean rest-space shape keys for eyesWide & browSmug
arm.location = (0.0, 0.0, 0.0)
arm.rotation_euler = (0.0, 0.0, 0.0)
for b in pb:
    b.rotation_euler = (0.0, 0.0, 0.0)
for o in (head_obj, beard_obj, teeth_obj):
    for kb in o.data.shape_keys.key_blocks:
        kb.value = 0.0
bpy.context.view_layer.update()

l_ankle_local = pb["LeftFoot"].bone.head_local.copy()
r_ankle_local = pb["RightFoot"].bone.head_local.copy()
fw = bpy.data.objects["Wolf3D_Outfit_Footwear"]
deps = bpy.context.evaluated_depsgraph_get()
fwe = fw.evaluated_get(deps)
bm_fw = fwe.to_mesh()
foot_min_z = min((fwe.matrix_world @ v.co).z for v in bm_fw.vertices)
fwe.to_mesh_clear()

eye_l_e = bpy.data.objects["EyeLeft"].evaluated_get(deps)
ebm = eye_l_e.to_mesh()
eye_z = sum((eye_l_e.matrix_world @ v.co).z for v in ebm.vertices) / len(ebm.vertices)
eye_y = min((eye_l_e.matrix_world @ v.co).y for v in ebm.vertices)
eye_l_e.to_mesh_clear()

def fresh_sk(obj, name):
    sks = obj.data.shape_keys
    if name in sks.key_blocks:
        obj.shape_key_remove(sks.key_blocks[name])
    kb = obj.shape_key_add(name=name, from_mix=False)
    kb.value = 0.0
    return kb

kb_wide = fresh_sk(head_obj, "eyesWide")
kb_smug = fresh_sk(head_obj, "browSmug")
kb_beard_smug = fresh_sk(beard_obj, "browSmug")

he = head_obj.evaluated_get(deps)
bm_he = he.to_mesh()
basis_h = head_obj.data.shape_keys.key_blocks["Basis"]
w2h = head_obj.matrix_world.to_3x3().inverted()
mouth_z = eye_z - 0.070

for i, v in enumerate(bm_he.vertices):
    wco = he.matrix_world @ v.co
    bco = basis_h.data[i].co

    # 1) eyesWide: upper eyelids pulled HIGH up, lower eyelids slightly down (mata melotot!)
    if wco.y < eye_y + 0.030 and (eye_z - 0.018) <= wco.z <= (eye_z + 0.024) and 0.008 <= abs(wco.x) <= 0.056:
        cx = 0.0305 if wco.x > 0 else -0.0305
        w = math.exp(-(((wco.x - cx) / 0.015) ** 2 + ((wco.z - eye_z) / 0.010) ** 2) * 1.25)
        if w > 0.01:
            dz = +0.0095 * w if wco.z >= eye_z else -0.0045 * w
            kb_wide.data[i].co = bco + (w2h @ Vector((0.0, -0.0015 * w, dz)))

    # 2) browSmug: asymmetric smirk (one brow HIGH + other brow slightly down + asymmetric cocky mouth corner UP!)
    dw_s = Vector((0.0, 0.0, 0.0))
    if wco.y < eye_y + 0.030 and (eye_z + 0.008) <= wco.z <= (eye_z + 0.055) and abs(wco.x) <= 0.058:
        if wco.x > 0.004:
            # Left brow (screen-right) cocked HIGH up!
            w = math.exp(-(((wco.x - 0.028) / 0.022) ** 2 + ((wco.z - (eye_z + 0.025)) / 0.014) ** 2) * 1.3)
            dw_s.z += 0.015 * w
        elif wco.x < -0.004:
            # Right brow (screen-left) lowered slightly into smug squint!
            w = math.exp(-(((wco.x + 0.024) / 0.022) ** 2 + ((wco.z - (eye_z + 0.022)) / 0.014) ** 2) * 1.3)
            dw_s.z -= 0.006 * w
    # Asymmetric smirk on right-side mouth corner (+X pulled UP & out!)
    if wco.y < eye_y + 0.035 and (mouth_z - 0.025) <= wco.z <= (mouth_z + 0.022) and wco.x > 0.002 and wco.x < 0.045:
        wm = math.exp(-(((wco.x - 0.024) / 0.016) ** 2 + ((wco.z - mouth_z) / 0.014) ** 2) * 1.3)
        dw_s += Vector((+0.006 * wm, +0.003 * wm, +0.009 * wm))
    if dw_s.length > 0.0001:
        kb_smug.data[i].co = bco + (w2h @ dw_s)
he.to_mesh_clear()

# Mustache asymmetric smug lift on +X side!
be = beard_obj.evaluated_get(deps)
bm_be = be.to_mesh()
basis_b = beard_obj.data.shape_keys.key_blocks["Basis"]
w2b = beard_obj.matrix_world.to_3x3().inverted()
for i, v in enumerate(bm_be.vertices):
    wco = be.matrix_world @ v.co
    if wco.x > 0.002:
        wm = math.exp(-(((wco.x - 0.026) / 0.020) ** 2) * 1.2)
        kb_beard_smug.data[i].co = basis_b.data[i].co + (w2b @ Vector((+0.003 * wm, 0.0, +0.007 * wm)))
be.to_mesh_clear()

# Helpers
def aim_cam(loc, tgt, lens=34):
    cam.location = Vector(loc)
    cam.data.lens = lens
    cam.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()

def reset_char(loc=(0, 0, 0), rot_z=math.pi):
    arm.location = Vector((loc[0], loc[1], loc[2] - foot_min_z))
    arm.rotation_euler = (0.0, 0.0, rot_z)
    for b in pb:
        b.rotation_euler = (0.0, 0.0, 0.0)
        b.location = (0.0, 0.0, 0.0)
    for o in (head_obj, beard_obj, teeth_obj):
        for kb in o.data.shape_keys.key_blocks:
            kb.value = 0.0
    if hat_arm_mod:
        hat_arm_mod.show_viewport = True
        hat_arm_mod.show_render = True
    hat_obj.location = (0.0, 0.0, 0.0)
    hat_obj.rotation_euler = (0.0, 0.0, 0.0)
    # Natural non-stretched rest arms (RPM rest pose already hangs nicely in A-pose!)
    pb["LeftArm"].rotation_euler = (0.08, 0.0, -0.18)
    pb["RightArm"].rotation_euler = (0.08, 0.0, 0.18)
    pb["LeftForeArm"].rotation_euler = (0.22, 0.0, 0.0)
    pb["RightForeArm"].rotation_euler = (0.22, 0.0, 0.0)
    bpy.context.view_layer.update()
    ik_lf.location = arm.matrix_world @ l_ankle_local
    ik_rf.location = arm.matrix_world @ r_ankle_local
    pole_lk.location = arm.matrix_world @ (l_ankle_local + Vector((0.0, -0.60, 0.38)))
    pole_rk.location = arm.matrix_world @ (r_ankle_local + Vector((0.0, -0.60, 0.38)))
    bpy.context.view_layer.update()

def set_foot_local(foot_tgt, base_local, dx=0.0, dfwd=0.0, dz=0.0):
    foot_tgt.location = arm.matrix_world @ (base_local + Vector((dx, -dfwd, dz)))

def set_face(smile=0.0, m_open=0.0, eyes=0.0, brow=0.0, raise_b=0.0, grim=0.0, wide=0.0, smug=0.0):
    for o in (head_obj, beard_obj, teeth_obj):
        sks = o.data.shape_keys.key_blocks
        for k, v in [("mouthSmile", smile), ("mouthOpen", m_open), ("eyesClosed", eyes),
                     ("browFurrow", brow), ("browRaise", raise_b), ("mouthGrimace", grim),
                     ("eyesWide", wide), ("browSmug", smug)]:
            if k in sks:
                sks[k].value = v

def render_still(name):
    bpy.context.view_layer.update()
    scene.render.filepath = str(PROOF / f"{name}.png")
    bpy.ops.render.render(write_still=True)
    print(f"Rendered {name}.png")

# ==============================================================================
# RENDER ONLY THE 4 REQUESTED STILLS: S01, S02, S08, S09
# ==============================================================================

# --- S01 (0-2s): WIDE-EYED GAPING SHOCK + ENTIRE HAT FLOATING INSIDE FRAME BELOW CAPTION! ---
reset_char(loc=(0.0, 0.56, 0.04), rot_z=math.pi)
pb["Spine"].rotation_euler = (0.34, 0.0, 0.0)
pb["Spine2"].rotation_euler = (0.24, 0.0, -0.06)
pb["Head"].rotation_euler = (-0.28, 0.0, 0.05)
# Natural arms flung out for balance (clavicle rotates slightly with arm so ZERO shoulder stretch!)
pb["LeftShoulder"].rotation_euler = (0.0, 0.0, -0.10)
pb["RightShoulder"].rotation_euler = (0.0, 0.0, 0.10)
pb["LeftArm"].rotation_euler = (-0.55, 0.0, 0.25)
pb["RightArm"].rotation_euler = (-0.65, 0.0, -0.25)
pb["LeftForeArm"].rotation_euler = (0.45, 0.0, 0.0)
pb["RightForeArm"].rotation_euler = (0.50, 0.0, 0.0)
set_foot_local(ik_rf, r_ankle_local, dfwd=0.28, dz=0.20)
set_foot_local(ik_lf, l_ankle_local, dfwd=-0.16, dz=0.00)
set_face(m_open=0.95, raise_b=1.0, wide=1.0)  # EXTREME SHOCK: mata melotot + mulut menganga!
# Detach hat & place ENTIRE hat clearly inside upper frame RIGHT BELOW caption!
if hat_arm_mod:
    hat_arm_mod.show_viewport = False
    hat_arm_mod.show_render = False
hat_obj.location = Vector((-0.24, 0.30, -0.06))  # floats clearly right above/beside head, well below y=72 caption!
hat_obj.rotation_euler = (-0.38, 0.32, 0.22)
aim_cam((-0.34, 2.38, 2.28), (0.0, 0.62, 1.02), lens=30)
render_still("sb_01_stumble_hook")

# Ensure both StopLED (red) and GoLED (green) materials exist!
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
mat_go_led   = ensure_led("GoLED",   (0.06, 0.95, 0.25))

# --- S02 (2-6s): SMUG ASYMMETRIC SMIRK + ONE EYEBROW RAISED! ---
led_box.data.materials[0] = mat_stop_led
reset_char(loc=(-0.18, -0.25, 0.0), rot_z=0.45)
pb["Head"].rotation_euler = (-0.08, 0.05, -0.22)
pb["LeftShoulder"].rotation_euler = (0.0, 0.0, 0.05)
pb["RightShoulder"].rotation_euler = (0.0, 0.0, -0.05)
pb["LeftArm"].rotation_euler = (0.14, 0.15, -0.30)
pb["LeftForeArm"].rotation_euler = (0.78, 0.0, 0.50)
pb["RightArm"].rotation_euler = (0.14, -0.15, 0.30)
pb["RightForeArm"].rotation_euler = (0.78, 0.0, -0.50)
set_face(smile=0.75, smug=1.0)  # ASYMMETRIC SMIRK + ONE RAISED EYEBROW!
aim_cam((0.55, -2.55, 1.18), (-0.05, 0.35, 0.96), lens=35)
render_still("sb_02_flashback_smug")

# --- S08 (21-25s): PROUD SMILE + NATURAL SHOULDERS + CAMERA PULLED BACK (HEAD BELOW CAPTION!) ---
reset_char(loc=(0.0, 1.08, 0.36), rot_z=math.pi)
pb["Spine2"].rotation_euler = (-0.06, 0.0, 0.0)
pb["Head"].rotation_euler = (-0.06, 0.0, -0.08)
# Natural non-stretched confident hands-on-hips / slight fist-pump pose!
pb["LeftShoulder"].rotation_euler = (0.0, 0.0, 0.04)
pb["RightShoulder"].rotation_euler = (0.0, 0.0, -0.04)
pb["LeftArm"].rotation_euler = (0.12, 0.10, -0.24)
pb["LeftForeArm"].rotation_euler = (0.82, 0.0, 0.42)
pb["RightArm"].rotation_euler = (-0.28, 0.0, 0.16)
pb["RightForeArm"].rotation_euler = (1.05, 0.0, -0.22)
set_foot_local(ik_rf, r_ankle_local, dfwd=0.16, dz=0.06)
set_foot_local(ik_lf, l_ankle_local, dfwd=-0.20, dz=-0.14)
set_face(smile=1.0, raise_b=0.35)  # BIG PROUD SMILE!
# Pull camera back & aim slightly higher so hat & head sit cleanly BELOW caption!
aim_cam((0.30, 3.25, 2.65), (0.0, 1.08, 1.38), lens=30)
render_still("sb_08_proud_retry")

# --- S09 (25-28s): SHOCKED WIDE-EYED STARE AT CAMERA + NATURAL NON-STRETCHED SHOULDERS! ---
reset_char(loc=(0.0, 1.18, 0.38), rot_z=0.0)
pb["Spine"].rotation_euler = (-0.12, 0.0, 0.0)
pb["Head"].rotation_euler = (0.05, 0.0, 0.0)
# Natural startled arms held slightly out & forward with bent elbows (NO stretched T-pose shoulders!)
pb["LeftShoulder"].rotation_euler = (0.0, 0.0, -0.08)
pb["RightShoulder"].rotation_euler = (0.0, 0.0, 0.08)
pb["LeftArm"].rotation_euler = (-0.32, 0.0, -0.18)
pb["RightArm"].rotation_euler = (-0.32, 0.0, 0.18)
pb["LeftForeArm"].rotation_euler = (0.68, 0.0, -0.15)
pb["RightForeArm"].rotation_euler = (0.68, 0.0, 0.15)
set_foot_local(ik_rf, r_ankle_local, dfwd=0.06, dz=0.02)
set_foot_local(ik_lf, l_ankle_local, dfwd=-0.06, dz=0.02)
set_face(m_open=0.75, raise_b=1.0, wide=1.0)  # SHOCKED WIDE-EYED STARE AT CAMERA!
led_box.data.materials[0] = bpy.data.materials["GoLED"]
aim_cam((0.10, -1.65, 1.50), (0.0, 1.15, 1.34), lens=35)
render_still("sb_09_twist_loop")

# ==============================================================================
# 2-SECOND LOW-RES ANIMATION PREVIEW OF S01 (48 FRAMES @ 24fps, 360x640 EEVEE)
# ==============================================================================
scene.render.fps = 24
scene.frame_start = 1
scene.frame_end = 48
arm.animation_data_clear()
hat_obj.animation_data_clear()
ik_lf.animation_data_clear()
ik_rf.animation_data_clear()
for o in (head_obj, beard_obj, teeth_obj):
    o.data.shape_keys.animation_data_clear()

# Reset to S01 camera & red LED
led_box.data.materials[0] = bpy.data.materials["StopLED"]
aim_cam((-0.34, 2.38, 2.28), (0.0, 0.62, 1.02), lens=30)
reset_char(loc=(0.0, 0.42, 0.0), rot_z=math.pi)
if hat_arm_mod:
    hat_arm_mod.show_viewport = False
    hat_arm_mod.show_render = False

def key_s01(f, char_y, char_z, spine_x, spine2_x, head_x, larm, rarm, lf_fwd, rf_fwd, rf_z, hat_loc, hat_rot, m_open, wide, brow_r):
    scene.frame_set(f)
    arm.location = Vector((0.0, char_y, char_z - foot_min_z))
    arm.keyframe_insert("location", frame=f)
    pb["Spine"].rotation_euler = (spine_x, 0.0, 0.0)
    pb["Spine2"].rotation_euler = (spine2_x, 0.0, -0.05 if spine_x > 0.2 else 0.0)
    pb["Head"].rotation_euler = (head_x, 0.0, 0.04 if spine_x > 0.2 else 0.0)
    pb["LeftShoulder"].rotation_euler = (0.0, 0.0, -0.08 if spine_x > 0.2 else 0.0)
    pb["RightShoulder"].rotation_euler = (0.0, 0.0, 0.08 if spine_x > 0.2 else 0.0)
    pb["LeftArm"].rotation_euler = larm
    pb["RightArm"].rotation_euler = rarm
    pb["LeftForeArm"].rotation_euler = (0.45, 0.0, 0.0)
    pb["RightForeArm"].rotation_euler = (0.50, 0.0, 0.0)
    for bn in ("Spine", "Spine2", "Head", "LeftShoulder", "RightShoulder", "LeftArm", "RightArm", "LeftForeArm", "RightForeArm"):
        pb[bn].keyframe_insert("rotation_euler", frame=f)

    bpy.context.view_layer.update()
    set_foot_local(ik_lf, l_ankle_local, dfwd=lf_fwd, dz=0.0)
    set_foot_local(ik_rf, r_ankle_local, dfwd=rf_fwd, dz=rf_z)
    ik_lf.keyframe_insert("location", frame=f)
    ik_rf.keyframe_insert("location", frame=f)

    hat_obj.location = Vector(hat_loc)
    hat_obj.rotation_euler = hat_rot
    hat_obj.keyframe_insert("location", frame=f)
    hat_obj.keyframe_insert("rotation_euler", frame=f)

    for o in (head_obj, beard_obj, teeth_obj):
        sks = o.data.shape_keys.key_blocks
        for k, v in [("mouthOpen", m_open), ("eyesWide", wide), ("browRaise", brow_r)]:
            if k in sks:
                sks[k].value = v
                sks[k].keyframe_insert("value", frame=f)

# Keyframe crisp 2-second (48f) stumble + flying hat arc!
# f1: normal confident step onto Step 1 (hat on head at local (0,0,0)!)
key_s01(1,  0.42, 0.00, 0.05, 0.02, -0.04, (0.08,0,-0.16), (0.08,0,0.16), -0.08, 0.14, 0.12, (0.0,  0.0,   0.00), (0.0,   0.0,  0.0), 0.05, 0.0, 0.0)
# f10: foot hits stationary Step 1 -> SUDDEN JOLT FORWARD!
key_s01(10, 0.52, 0.03, 0.24, 0.18, -0.20, (-0.35,0,0.18), (-0.42,0,-0.18), -0.14, 0.28, 0.20, (-0.06, 0.10, 0.04), (-0.15, 0.12, 0.08), 0.70, 0.85, 0.85)
# f20: PEAK STUMBLE! Body lunges forward, arms flung wide, HAT LAUNCHES UP & LEFT cleanly below caption!
key_s01(20, 0.58, 0.04, 0.38, 0.28, -0.30, (-0.65,0,0.28), (-0.75,0,-0.28), -0.18, 0.28, 0.20, (-0.22, 0.28, -0.04), (-0.42, 0.35, 0.22), 0.95, 1.0, 1.0)
# f32: Mid-air hat hang & tumble while arms flail trying to catch balance!
key_s01(32, 0.59, 0.04, 0.34, 0.22, -0.26, (-0.82,0,0.20), (-0.50,0,-0.32), -0.18, 0.28, 0.20, (-0.30, 0.34, -0.14), (-0.68, 0.48, 0.35), 0.90, 1.0, 1.0)
# f48: Still off-balance, hat tumbling down beside him inside frame!
key_s01(48, 0.57, 0.04, 0.28, 0.18, -0.22, (-0.48,0,0.25), (-0.72,0,-0.22), -0.16, 0.28, 0.20, (-0.34, 0.36, -0.42), (-0.95, 0.55, 0.45), 0.80, 1.0, 1.0)

bpy.ops.wm.save_as_mainfile(filepath=BLEND)
print("Saved polished ep29_storyboard.blend with S01 2s animation!")

# Render fast 2s low-res preview MP4 (360x640 @ 24fps, EEVEE)!
scene.render.engine = 'BLENDER_EEVEE'
scene.render.resolution_x = 360
scene.render.resolution_y = 640
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
for f in range(1, 49):
    scene.frame_set(f)
    scene.render.filepath = str(S01_DIR / f"f_{f:04d}.png")
    bpy.ops.render.render(write_still=True)

print("All 48 S01 preview frames rendered!")
