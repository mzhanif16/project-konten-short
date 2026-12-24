"""
1. Polishes browUp (flat even lift), browOneUp (only one brow up, same shape), and smirk (subtle corner lift & light mustache tilt)
   in ep29_storyboard.blend, and renders 3 close-up stills (browUp, browOneUp, smirk @ 1.0) -> proof/ep29_expr_fix_3.jpg.
2. Upgrades S01 (48 frames @ 24fps, 3/4 side camera):
   - Full 360-540 deg propeller arm rotations + front-back torso rocking (no static pose > 4 frames).
   - Hat stays visible throughout its spinning arc and visibly lands on Escalator Step 2 (Y=1.22, Z=0.415).
   - Punch-in (f36-48): ENTIRE head from forehead to chin centered in frame cleanly BELOW caption, eyesWide=1 & jawDrop=1!
"""

import math
from pathlib import Path

import bpy
from mathutils import Vector

PROJ = Path("/Users/mzhanif/hnf/project-konten/blender/ep29-stopped-escalator")
BLEND = str(PROJ / "ep29_storyboard.blend")
PROOF = PROJ / "proof"
S01_DIR = PROOF / "s01_v3_frames"
S01_DIR.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.open_mainfile(filepath=BLEND)
scene = bpy.context.scene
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

# Clear animations to sculpt clean rest-space shape keys
for o in (arm, hat_obj, ik_lf, ik_rf, pole_lk, pole_rk, cam):
    o.animation_data_clear()
cam.data.animation_data_clear()
for o in (head_obj, beard_obj, teeth_obj):
    if o.data.shape_keys:
        o.data.shape_keys.animation_data_clear()
        for kb in o.data.shape_keys.key_blocks:
            kb.value = 0.0

arm.location = (0.0, 0.0, 0.0)
arm.rotation_euler = (0.0, 0.0, 0.0)
for b in pb:
    b.rotation_euler = (0.0, 0.0, 0.0)
    b.location = (0.0, 0.0, 0.0)
l_ankle_local = pb["LeftFoot"].bone.head_local.copy()
r_ankle_local = pb["RightFoot"].bone.head_local.copy()
ik_lf.location = arm.matrix_world @ l_ankle_local
ik_rf.location = arm.matrix_world @ r_ankle_local

# Re-attach hat temporarily for clean expression close-ups
hat_arm_mod = next((m for m in hat_obj.modifiers if m.type == 'ARMATURE'), None)
hat_obj.parent = arm
hat_obj.matrix_parent_inverse.identity()
hat_obj.location = (0.0, 0.0, 0.0)
hat_obj.rotation_mode = 'XYZ'
hat_obj.rotation_euler = (0.0, 0.0, 0.0)
if hat_arm_mod:
    hat_arm_mod.show_viewport = True
    hat_arm_mod.show_render = True
bpy.context.view_layer.update()

# Measure exact landmarks
deps = bpy.context.evaluated_depsgraph_get()
fw = bpy.data.objects["Wolf3D_Outfit_Footwear"]
fwe = fw.evaluated_get(deps); bm_fw = fwe.to_mesh()
foot_min_z = min((fwe.matrix_world @ v.co).z for v in bm_fw.vertices)
fwe.to_mesh_clear()

el = bpy.data.objects["EyeLeft"].evaluated_get(deps); ebm = el.to_mesh()
eye_x = sum((el.matrix_world @ v.co).x for v in ebm.vertices) / len(ebm.vertices)
eye_y = min((el.matrix_world @ v.co).y for v in ebm.vertices)
eye_z = sum((el.matrix_world @ v.co).z for v in ebm.vertices) / len(ebm.vertices)
el.to_mesh_clear()

te = teeth_obj.evaluated_get(deps); tbm = te.to_mesh()
mouth_z = sum((te.matrix_world @ v.co).z for v in tbm.vertices) / len(tbm.vertices)
te.to_mesh_clear()

def clear_to_basis(obj, name):
    sks = obj.data.shape_keys
    kb = sks.key_blocks[name] if name in sks.key_blocks else obj.shape_key_add(name=name, from_mix=False)
    basis = sks.key_blocks["Basis"]
    for i in range(len(kb.data)):
        kb.data[i].co = basis.data[i].co.copy()
    return kb

kb_browUp    = clear_to_basis(head_obj, "browUp")
kb_browOneUp = clear_to_basis(head_obj, "browOneUp")
kb_smirk     = clear_to_basis(head_obj, "smirk")
kb_beard_smk = clear_to_basis(beard_obj, "smirk")

def smooth_plateau(val, lo, hi, feather=0.010):
    """Returns 1.0 flat inside [lo, hi], smooth cosine falloff over feather outside -> keeps brow shape flat & undistorted!"""
    if val < lo - feather or val > hi + feather:
        return 0.0
    if lo <= val <= hi:
        return 1.0
    t = (val - (lo - feather)) / feather if val < lo else ((hi + feather) - val) / feather
    return 0.5 - 0.5 * math.cos(math.pi * max(0.0, min(1.0, t)))

he = head_obj.evaluated_get(deps); bm_he = he.to_mesh()
basis_h = head_obj.data.shape_keys.key_blocks["Basis"]
msmile_h = head_obj.data.shape_keys.key_blocks["mouthSmile"]
w2h = head_obj.matrix_world.to_3x3().inverted()

for i, v in enumerate(bm_he.vertices):
    wco = he.matrix_world @ v.co
    bco = basis_h.data[i].co
    ms_delta = msmile_h.data[i].co - bco

    # Vertical band centered strictly on eyebrow height (eye_z + 0.016 .. eye_z + 0.036)
    if wco.y < eye_y + 0.036 and (eye_z + 0.008) <= wco.z <= (eye_z + 0.056):
        wz = smooth_plateau(wco.z, eye_z + 0.017, eye_z + 0.034, feather=0.012)
        if wz > 0.005:
            # 1) browUp: FLAT EVEN LIFT on both eyebrows (no inward slant!)
            wx_both = smooth_plateau(abs(wco.x), 0.010, 0.044, feather=0.010)
            if wx_both > 0.005:
                kb_browUp.data[i].co = bco + (w2h @ Vector((0.0, -0.0015 * wx_both * wz, +0.0135 * wx_both * wz)))

            # 2) browOneUp: ONLY left brow (+X) lifts evenly with exact same flat shape; right brow stays 100% untouched!
            if wco.x > 0.002:
                wx_one = smooth_plateau(wco.x, 0.011, 0.044, feather=0.009)
                if wx_one > 0.005:
                    kb_browOneUp.data[i].co = bco + (w2h @ Vector((0.0, -0.0015 * wx_one * wz, +0.0155 * wx_one * wz)))

    # 3) smirk: subtle, classy mouth-corner lift ONLY on +X side (no extreme cheek pull!)
    if wco.y < eye_y + 0.040 and (mouth_z - 0.022) <= wco.z <= (mouth_z + 0.018) and wco.x > 0.004 and wco.x < 0.042:
        wm = math.exp(-(((wco.x - 0.024) / 0.013) ** 2 + ((wco.z - mouth_z) / 0.011) ** 2) * 1.4)
        if wm > 0.01:
            kb_smirk.data[i].co = bco + ms_delta * (0.45 * wm) + (w2h @ Vector((+0.0042 * wm, +0.0025 * wm, +0.0058 * wm)))
he.to_mesh_clear()

# Subtle asymmetric mustache tilt ONLY on +X tip (+3.5mm)
be = beard_obj.evaluated_get(deps); bm_be = be.to_mesh()
basis_b = beard_obj.data.shape_keys.key_blocks["Basis"]
w2b = beard_obj.matrix_world.to_3x3().inverted()
for i, v in enumerate(bm_be.vertices):
    wco = be.matrix_world @ v.co
    if wco.x > 0.006:
        wm = math.exp(-(((wco.x - 0.028) / 0.020) ** 2) * 1.2)
        kb_beard_smk.data[i].co = basis_b.data[i].co + (w2b @ Vector((+0.0015 * wm, 0.0, +0.0038 * wm)))
be.to_mesh_clear()

# --- RENDER 3 CLOSE-UP STILLS: browUp, browOneUp, smirk @ 1.0 (Cycles 24spp) ---
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 24
scene.cycles.use_denoising = True
scene.render.resolution_x = 450
scene.render.resolution_y = 540
scene.render.resolution_percentage = 100

cd_e = bpy.data.cameras.new("ExprCam2"); cd_e.lens = 85
ecam = bpy.data.objects.new("ExprCam2", cd_e)
ecam.location = Vector((0.0, -0.78, eye_z - 0.01))
ecam.rotation_euler = (Vector((0.0, 0.0, eye_z - 0.015)) - ecam.location).to_track_quat('-Z', 'Y').to_euler()
scene.collection.objects.link(ecam)
scene.camera = ecam

for fn, skn in [("expr_fix_browUp", "browUp"), ("expr_fix_browOneUp", "browOneUp"), ("expr_fix_smirk", "smirk")]:
    for o in (head_obj, beard_obj, teeth_obj):
        for kb in o.data.shape_keys.key_blocks:
            kb.value = 1.0 if kb.name == skn else 0.0
    bpy.context.view_layer.update()
    scene.render.filepath = str(PROOF / f"{fn}.png")
    bpy.ops.render.render(write_still=True)
    print(f"Rendered {fn}.png")

bpy.data.objects.remove(ecam, do_unlink=True)
bpy.data.cameras.remove(cd_e, do_unlink=True)
scene.camera = cam

# ==============================================================================
# UPGRADED S01 ANIMATION (48 FRAMES @ 24fps, 3/4 SIDE CAMERA)
# ==============================================================================
scene.render.fps = 24
scene.frame_start = 1
scene.frame_end = 48

# Keep near-side (+X) balustrade hidden for clean unobstructed 3/4 side view
for nm in ("EscSkirt_R", "EscGlass_R", "EscRail_R", "EscNewelBase_R", "EscNewelRail_R", "EscApron_R", "EscStatusLED"):
    if nm in bpy.data.objects:
        bpy.data.objects[nm].hide_render = True
        bpy.data.objects[nm].hide_viewport = True

# Detach hat cleanly with XYZ rotation mode so we control exact world parabolic flight & landing on Step 2!
if hat_arm_mod:
    hat_arm_mod.show_viewport = False
    hat_arm_mod.show_render = False
hat_obj.parent = None
hat_obj.matrix_parent_inverse.identity()
hat_obj.rotation_mode = 'XYZ'
head_rest_mat = pb["Head"].bone.matrix_local.copy()
hat_to_head_rest = head_rest_mat.inverted()

# Compute exact hat mesh center offset in local space so we can place hat crown accurately on Step 2 (Z=0.415)!
h_zs = [v.co.z for v in hat_obj.data.vertices]
hat_local_min_z = min(h_zs)  # ~1.753m -> to put hat bottom at world Z=0.415, hat_obj.location.z = 0.415 - 1.753!
hat_local_mid = Vector((0.0, 0.0, 0.5 * (min(h_zs) + max(h_zs))))

arm.rotation_euler = (0.0, 0.0, math.pi)

def set_sk(f, eyesWide=0.0, browUp=0.0, browOneUp=0.0, jawDrop=0.0, smirk=0.0):
    vals = {"eyesWide": eyesWide, "browUp": browUp, "browOneUp": browOneUp, "jawDrop": jawDrop, "smirk": smirk}
    for o in (head_obj, beard_obj, teeth_obj):
        for kb in o.data.shape_keys.key_blocks:
            if kb.name == "Basis":
                continue
            kb.value = vals.get(kb.name, 0.0)
            kb.keyframe_insert("value", frame=f)

def set_hat_world_center(f, world_pos, world_rot):
    """Places the hat's actual visual center at world_pos with Euler rotation world_rot (accounting for mesh Z~1.80 offset)."""
    from mathutils import Euler
    rot_m = Euler(world_rot, 'XYZ').to_matrix()
    hat_obj.rotation_euler = world_rot
    hat_obj.location = Vector(world_pos) - (rot_m @ hat_local_mid)
    hat_obj.keyframe_insert("location", frame=f)
    hat_obj.keyframe_insert("rotation_euler", frame=f)

def key_pose(f, char_y, char_z, spine=(0,0,0), spine2=(0,0,0), neck=(0,0,0), head=(0,0,0),
             lsh=(0,0,0), rsh=(0,0,0), larm=(0.08,0,-0.16), rarm=(0.08,0,0.16),
             lfore=(0.22,0,0), rfore=(0.22,0,0),
             lf_fwd=0.0, lf_z=0.0, rf_fwd=0.0, rf_z=0.0,
             hat_on_head=True, hat_wpos=None, hat_wrot=None):
    scene.frame_set(f)
    arm.location = Vector((0.0, char_y, char_z - foot_min_z))
    arm.keyframe_insert("location", frame=f)

    for bn, val in [("Spine", spine), ("Spine2", spine2), ("Neck", neck), ("Head", head),
                    ("LeftShoulder", lsh), ("RightShoulder", rsh),
                    ("LeftArm", larm), ("RightArm", rarm),
                    ("LeftForeArm", lfore), ("RightForeArm", rfore)]:
        pb[bn].rotation_euler = val
        pb[bn].keyframe_insert("rotation_euler", frame=f)

    bpy.context.view_layer.update()
    ik_lf.location = arm.matrix_world @ (l_ankle_local + Vector((0.0, -lf_fwd, lf_z)))
    ik_rf.location = arm.matrix_world @ (r_ankle_local + Vector((0.0, -rf_fwd, rf_z)))
    pole_lk.location = arm.matrix_world @ (l_ankle_local + Vector((0.0, -0.65, 0.40)))
    pole_rk.location = arm.matrix_world @ (r_ankle_local + Vector((0.0, -0.65, 0.40)))
    for e in (ik_lf, ik_rf, pole_lk, pole_rk):
        e.keyframe_insert("location", frame=f)

    bpy.context.view_layer.update()
    if hat_on_head:
        m = (arm.matrix_world @ pb["Head"].matrix) @ hat_to_head_rest
        hat_obj.location = m.translation
        hat_obj.rotation_euler = m.to_euler('XYZ')
        hat_obj.keyframe_insert("location", frame=f)
        hat_obj.keyframe_insert("rotation_euler", frame=f)
    else:
        set_hat_world_center(f, hat_wpos, hat_wrot)

# --- BEAT 1 (f1-10): CONFIDENT WALK (every 3-4 frames, lively stride!) ---
key_pose(1,  -0.12, 0.00, spine=(0.03,0,0), larm=(0.24,0,-0.16), rarm=(-0.20,0,0.16), lf_fwd=0.16, lf_z=0.00, rf_fwd=-0.16, rf_z=0.02)
set_sk(1, smirk=0.75, browOneUp=0.45)

key_pose(4,   0.12, 0.02, spine=(0.05,0,0), larm=(-0.10,0,-0.16), rarm=(0.18,0,0.16), lf_fwd=-0.05, lf_z=0.00, rf_fwd=0.08, rf_z=0.14)
set_sk(4, smirk=0.80, browOneUp=0.50)

key_pose(7,   0.30, 0.01, spine=(0.04,0,0), larm=(0.08,0,-0.16), rarm=(-0.08,0,0.16), lf_fwd=-0.12, lf_z=0.00, rf_fwd=0.20, rf_z=0.20)
set_sk(7, smirk=0.70, browOneUp=0.40)

key_pose(10,  0.44, 0.01, spine=(0.06,0,0), larm=(0.16,0,-0.16), rarm=(-0.16,0,0.16), lf_fwd=-0.14, lf_z=0.00, rf_fwd=0.26, rf_z=0.22)
set_sk(10, smirk=0.50, browOneUp=0.20)

# --- BEAT 2 (f11-14): FOOT LANDS -> VIOLENT FAST JOLT FORWARD! ---
key_pose(11,  0.52, 0.03, spine=(0.14,0,0), spine2=(0.08,0,0), larm=(0.0,0,-0.18), rarm=(0.0,0,0.18),
         lf_fwd=-0.16, lf_z=0.02, rf_fwd=0.28, rf_z=0.20, hat_on_head=True)
set_sk(11, eyesWide=0.5, browUp=0.5, jawDrop=0.35)

# f14: Snap forward violently! Hat pops cleanly UP right above head!
key_pose(14,  0.60, 0.04, spine=(0.44,0,0), spine2=(0.28,0,-0.08), head=(-0.24,0,0.05),
         lsh=(0,0,-0.08), rsh=(0,0,0.08), larm=(-1.20,0,0.18), rarm=(-0.40,0,-0.18), lfore=(0.25,0,0), rfore=(0.25,0,0),
         lf_fwd=-0.20, lf_z=0.14, rf_fwd=0.28, rf_z=0.20,
         hat_on_head=False, hat_wpos=(-0.02, 0.72, 1.88), hat_wrot=(0.35, 0.20, math.pi + 0.3))
set_sk(14, eyesWide=1.0, browUp=1.0, jawDrop=0.85)

# --- BEAT 3 (f15-26): FULL 360-540 DEG PROPELLER ARMS + FRONT-BACK BODY ROCKING + VISIBLE HAT ARC! ---
# LeftArm continuously rotates from -1.2 -> -10.6 rad (~1.5 full 360° spins!)
# RightArm continuously rotates from -0.4 -> -9.8 rad (~1.5 full 360° spins, out of phase!)
# Torso rocks forward/back every 3 frames (0.44 -> 0.24 -> 0.50 -> 0.28 -> 0.56) -> ZERO static pose > 4 frames!
windmill = [
    # (f, char_y, sp_x, sp2_z, l_rot_x, r_rot_x, lf_z, hat_wpos, hat_wrot)
    (17, 0.62, 0.26,  0.08, -3.14, -2.10, 0.26, ( 0.02, 0.84, 1.98), (1.4, 0.45, math.pi + 0.9)),
    (20, 0.65, 0.50, -0.09, -5.20, -4.20, 0.32, ( 0.06, 0.96, 1.88), (2.7, 0.70, math.pi + 1.6)),
    (23, 0.61, 0.28,  0.09, -7.40, -6.30, 0.26, ( 0.10, 1.08, 1.56), (4.1, 0.85, math.pi + 2.3)),
    (26, 0.66, 0.54, -0.10, -9.50, -8.40, 0.18, ( 0.12, 1.18, 1.02), (5.4, 0.55, math.pi + 2.9)),
]
for f, cy, spx, sp2z, lrx, rrx, lfz, hpos, hrot in windmill:
    key_pose(f, cy, 0.05, spine=(spx,0,0), spine2=(spx*0.55,0,sp2z), head=(-spx*0.5,0,0),
             lsh=(0,0,-0.08), rsh=(0,0,0.08), larm=(lrx,0,0.18), rarm=(rrx,0,-0.18), lfore=(0.20,0,0), rfore=(0.20,0,0),
             lf_fwd=-0.24, lf_z=lfz, rf_fwd=0.28, rf_z=0.20,
             hat_on_head=False, hat_wpos=hpos, hat_wrot=hrot)
    set_sk(f, eyesWide=1.0, browUp=1.0, jawDrop=1.0)

# --- BEAT 4 (f27-34): NEARLY FALLS -> HAND SNATCHES HANDRAIL + HAT LANDS ON STEP 2 (Y=1.22, Z=0.45)! ---
# f29: Deepest near-fall lurch, hat almost touching Step 2
key_pose(29, 0.67, 0.04, spine=(0.58,0,0), spine2=(0.34,0,-0.12), head=(-0.34,0,0.08),
         lsh=(0,0,-0.10), rsh=(0,0,0.10), larm=(-10.8,0,0.22), rarm=(-9.8,0,-0.22), lfore=(0.25,0,0), rfore=(0.30,0,0),
         lf_fwd=-0.20, lf_z=0.10, rf_fwd=0.28, rf_z=0.20,
         hat_on_head=False, hat_wpos=(0.14, 1.22, 0.62), hat_wrot=(6.1, 0.25, math.pi + 3.1))
set_sk(29, eyesWide=1.0, browUp=1.0, jawDrop=1.0)

# f32: Hat LANDS on Step 2 (Z=0.46) with tiny bounce, left arm snaps toward black handrail!
key_pose(32, 0.65, 0.04, spine=(0.40,0,-0.08), spine2=(0.22,0,-0.10), head=(-0.22,0,0.08),
         lsh=(0,0,-0.06), rsh=(0,0,0.06), larm=(-12.9,0,-0.32), rarm=(-12.6,0,0.20), lfore=(0.35,0,0), rfore=(0.55,0,0),
         lf_fwd=-0.18, lf_z=0.02, rf_fwd=0.28, rf_z=0.20,
         hat_on_head=False, hat_wpos=(0.15, 1.24, 0.46), hat_wrot=(6.28, 0.08, math.pi + 3.2))
set_sk(32, eyesWide=1.0, browUp=1.0, jawDrop=1.0)

# f34: Left hand SNATCHES handrail, hat settles flat on Step 2 (Z=0.45)!
key_pose(34, 0.64, 0.04, spine=(0.30,0,-0.08), spine2=(0.16,0,-0.10), head=(-0.16,0,0.08),
         lsh=(0,0,-0.06), rsh=(0,0,0.06), larm=(-13.35,0,-0.32), rarm=(-12.78,0,0.20), lfore=(0.35,0,0), rfore=(0.65,0,0),
         lf_fwd=-0.18, lf_z=0.00, rf_fwd=0.28, rf_z=0.20,
         hat_on_head=False, hat_wpos=(0.15, 1.24, 0.45), hat_wrot=(6.28, 0.0, math.pi + 3.2))
set_sk(34, eyesWide=1.0, browUp=1.0, jawDrop=1.0)

# --- BEAT 5 (f35-48): FREEZES, TURNS HEAD STRAIGHT TO CAMERA (eyesWide=1, jawDrop=1) + CENTERED FULL-HEAD PUNCH-IN! ---
# Subtle stunned micro-tremor every 3-4 frames so NO static pose > 4 frames!
for f, s_tr, turn_frac in [(36, 0.0, 0.25), (39, 1.0, 0.75), (42, -1.0, 1.0), (45, 0.6, 1.0), (48, -0.4, 1.0)]:
    key_pose(f, 0.64, 0.04,
             spine=(0.26 + 0.01 * s_tr, 0, -0.06),
             spine2=(0.12, 0, -0.06),
             neck=(0.02, 0, 0.34 * turn_frac),
             head=(-0.06 + 0.01 * s_tr, 0.01 * s_tr, 0.56 * turn_frac),
             lsh=(0,0,-0.06), rsh=(0,0,0.06),
             larm=(-13.35,0,-0.32), rarm=(-12.78,0,0.20), lfore=(0.35,0,0), rfore=(0.65,0,0),
             lf_fwd=-0.18, lf_z=0.00, rf_fwd=0.28, rf_z=0.20,
             hat_on_head=False, hat_wpos=(0.15, 1.24, 0.45), hat_wrot=(6.28, 0.0, math.pi + 3.2))
    set_sk(f, eyesWide=1.0, browUp=0.85, jawDrop=1.0)

# --- CAMERA: 3/4 SIDE WIDE (f1-35) -> FAST PUNCH-IN WITH ENTIRE HEAD (FOREHEAD TO CHIN) CENTERED BELOW CAPTION! ---
scene.frame_set(42)
bpy.context.view_layer.update()
# Exact head center (between eyes & chin) so entire head from forehead to chin sits cleanly in middle of frame!
head_mid_f42 = (arm.matrix_world @ pb["Head"].head) + Vector((0.02, 0.04, 0.11))

wide_loc  = Vector((1.88, 2.15, 1.38))
wide_tgt  = Vector((0.00, 0.62, 1.06))
wide_rot  = (wide_tgt - wide_loc).to_track_quat('-Z', 'Y').to_euler()

# Aim straight at his turned face from ~1.18m away with 56mm lens -> FULL HEAD centered with generous room below caption!
punch_loc = head_mid_f42 + Vector((0.88, 0.74, 0.02))
punch_tgt = head_mid_f42 + Vector((0.0, 0.0, 0.015))  # shifts head slightly down into middle below top caption!
punch_rot = (punch_tgt - punch_loc).to_track_quat('-Z', 'Y').to_euler()

def key_cam(f, loc, rot, lens):
    cam.location = loc
    cam.rotation_euler = rot
    cam.data.lens = lens
    cam.keyframe_insert("location", frame=f)
    cam.keyframe_insert("rotation_euler", frame=f)
    cam.data.keyframe_insert("lens", frame=f)

key_cam(1,  wide_loc,  wide_rot,  34.0)
key_cam(35, wide_loc,  wide_rot,  34.0)
key_cam(41, punch_loc, punch_rot, 56.0)
key_cam(48, punch_loc, punch_rot, 56.0)

bpy.ops.wm.save_as_mainfile(filepath=BLEND)
print("Saved upgraded S01 v3 animation!")

# Render 48 low-res preview frames (360x640 @ 24fps, EEVEE)
scene.render.engine = 'BLENDER_EEVEE'
scene.render.resolution_x = 360
scene.render.resolution_y = 640
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
for f in range(1, 49):
    scene.frame_set(f)
    scene.render.filepath = str(S01_DIR / f"f_{f:04d}.png")
    bpy.ops.render.render(write_still=True)

print("All 48 S01 v3 frames rendered!")
