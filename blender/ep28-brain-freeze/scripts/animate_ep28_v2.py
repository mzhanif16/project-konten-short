"""
Upgrades ep28_home_anim.blend from untouched ep28_home_cycles_v2.blend:
- LOCKED: Right-hand grip & approved "minum" pose (Zero changes to grip/mouthPucker/cheekSuck!).
1. Adds NEW animatable shape keys (0 -> 1) on Wolf3D_Head: eyesClosed & browFurrow.
   Animates clear mobile-readable brain freeze reaction:
     sudden freeze (f130-138) -> eyes shut + brow furrow + head down + shoulders tense +
     left hand holds temple/forehead + subtle shiver for 1.5s (f148-184) -> slow relax (f184-216) -> set cup down (f216-242).
2. Locks Wolf3D_Headwear (hat + hair) 100% rigidly to Head bone (weight=1.0 exclusively on Head) so hat/hair NEVER shift.
3. Moves table cup/coaster position inward (-0.065, -0.30) fully inside TikTok safe zone.
4. Raises exposure from -0.55 to -0.15 (+0.40 EV) for clear face readability on mobile screens.
5. Renders 1 Cycles still at minum frame (f=88) + 1 Cycles still at brain freeze peak (f=162) + low-res preview MP4 (252f @ 24fps).
"""

import math
import subprocess
from pathlib import Path

import bpy
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

PROJ = Path("/Users/mzhanif/hnf/project-konten/blender/ep28-brain-freeze")
SRC_BLEND = str(PROJ / "ep28_home_cycles_v2.blend")
DST_BLEND = str(PROJ / "ep28_home_anim.blend")
PROOF = PROJ / "proof"
PREV_FRAMES = PROOF / "preview_frames_v2"
PROOF.mkdir(parents=True, exist_ok=True)
PREV_FRAMES.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.open_mainfile(filepath=SRC_BLEND)
bpy.ops.wm.save_as_mainfile(filepath=DST_BLEND)

scene = bpy.context.scene
scene.render.fps = 24
scene.frame_start = 1
scene.frame_end = 252

# --- POINT #4: RAISE EXPOSURE SLIGHTLY FOR MOBILE SCREENS (-0.55 -> -0.15) ---
scene.view_settings.exposure = -0.15

arm = bpy.data.objects["Armature"]
pb = arm.pose.bones
rig = bpy.data.objects["CupRig"]
straw = bpy.data.objects["Straw"]
tbl = bpy.data.objects["DiningTable"]
coaster = bpy.data.objects["Coaster"]
slush = bpy.data.objects["SlushieCore"]
ice_cubes = [bpy.data.objects[f"Cube.0{n}"] for n in range(29, 35) if f"Cube.0{n}" in bpy.data.objects]
head_obj = bpy.data.objects["Wolf3D_Head"]
beard_obj = bpy.data.objects["Wolf3D_Beard"]
teeth_obj = bpy.data.objects["Wolf3D_Teeth"]
headwear_obj = bpy.data.objects["Wolf3D_Headwear"]
ik_r = bpy.data.objects["IK_RightHand_Target"]
pole_r = bpy.data.objects["IK_RightElbow_Pole"]
ik_l = bpy.data.objects["IK_LeftHand_Target"]
pole_l = bpy.data.objects["IK_LeftElbow_Pole"]

for obj in (arm, ik_r, pole_r, ik_l, pole_l, slush, *ice_cubes):
    obj.animation_data_clear()
for obj in (head_obj, beard_obj, teeth_obj):
    if obj.data.shape_keys:
        obj.data.shape_keys.animation_data_clear()

# --- POINT #2: LOCK HAT & HAIR (Wolf3D_Headwear) 100% RIGIDLY TO HEAD BONE ---
if "Head" not in headwear_obj.vertex_groups:
    headwear_obj.vertex_groups.new(name="Head")
head_vg = headwear_obj.vertex_groups["Head"]
all_vidx = [v.index for v in headwear_obj.data.vertices]
for vg in headwear_obj.vertex_groups:
    if vg.name != "Head":
        vg.remove(all_vidx)
head_vg.add(all_vidx, 1.0, 'REPLACE')
print(f"Locked Wolf3D_Headwear ({len(all_vidx)} verts) 100% exclusively to Head bone!")

# --- POINT #1A: CREATE NEW ANIMATABLE SHAPE KEYS (eyesClosed & browFurrow) ON Wolf3D_Head ---
def ensure_fresh_sk(obj, name):
    sks = obj.data.shape_keys
    if name in sks.key_blocks:
        obj.shape_key_remove(sks.key_blocks[name])
    kb = obj.shape_key_add(name=name, from_mix=False)
    kb.value = 0.0
    kb.slider_min = 0.0
    kb.slider_max = 1.0
    return kb

# Reset shape keys to 0 while computing exact world->local deltas
for o in (head_obj, beard_obj, teeth_obj):
    for kb in o.data.shape_keys.key_blocks:
        kb.value = 0.0
bpy.context.view_layer.update()

deps = bpy.context.evaluated_depsgraph_get()
head_bone_world = arm.matrix_world @ pb["Head"].matrix
head_bone_rest = arm.matrix_world @ pb["Head"].bone.matrix_local
head_eval_rot = (head_bone_world @ head_bone_rest.inverted()).to_3x3()
world_to_head_local = (head_eval_rot @ head_obj.matrix_world.to_3x3()).inverted()

he_eval = head_obj.evaluated_get(deps)
bm_he = he_eval.to_mesh()

# Eye centers measured from EyeLeft / EyeRight: X = ±0.0305, front Y = -0.1484, center Z = 1.3667
kb_eyes_closed = ensure_fresh_sk(head_obj, "eyesClosed")
kb_brow_furrow = ensure_fresh_sk(head_obj, "browFurrow")

for i, v in enumerate(bm_he.vertices):
    wco = he_eval.matrix_world @ v.co
    basis_co = head_obj.data.shape_keys.key_blocks["Basis"].data[i].co

    # 1) eyesClosed: upper eyelid pulls tightly down, lower eyelid squeezes up to close eyes completely!
    if wco.y < -0.122 and 1.348 <= wco.z <= 1.386 and 0.008 <= abs(wco.x) <= 0.056:
        cx = 0.0305 if wco.x > 0 else -0.0305
        dx = wco.x - cx
        dz = wco.z - 1.3667
        wx = math.exp(-((dx / 0.015) ** 2) * 1.4)
        wz = math.exp(-((dz / 0.010) ** 2) * 1.3)
        w = wx * wz
        if w > 0.01:
            if wco.z >= 1.3662:
                # Upper eyelid down firmly over eyeball + tiny forward wrap so eyeball doesn't poke through!
                delta_w = Vector((0.0, -0.0032 * w, -0.0105 * w))
            else:
                # Lower eyelid squints upward tightly!
                delta_w = Vector((0.0, -0.0020 * w, +0.0052 * w))
            kb_eyes_closed.data[i].co = basis_co + (world_to_head_local @ delta_w)

    # 2) browFurrow: inner brows pull strongly down & inward toward glabella (pain/brain-freeze scowl!)
    if wco.y < -0.124 and 1.374 <= wco.z <= 1.410 and abs(wco.x) <= 0.054:
        sx = 1.0 if wco.x >= 0 else -1.0
        # Peak furrow over inner-mid brow (|X| ~ 0.016, Z ~ 1.388)
        w_in = math.exp(-((abs(wco.x) - 0.014) / 0.022) ** 2 * 1.3)
        w_z = math.exp(-((wco.z - 1.388) / 0.012) ** 2 * 1.4)
        w = w_in * w_z
        if w > 0.01:
            delta_w = Vector((-sx * 0.0065 * w, -0.0028 * w, -0.0095 * w))
            kb_brow_furrow.data[i].co = basis_co + (world_to_head_local @ delta_w)

he_eval.to_mesh_clear()
print("Added Wolf3D_Head shape keys: eyesClosed & browFurrow")

# Record exact locked "minum" pose BEFORE animating!
bpy.context.view_layer.update()
ik_r_sip = ik_r.location.copy()
pole_r_sip = pole_r.location.copy()
ik_l_base = ik_l.location.copy()
pole_l_base = pole_l.location.copy()
cup_sip_world = rig.matrix_world.translation.copy()
right_hand_world_rot_sip = (arm.matrix_world @ pb["RightHand"].matrix).to_3x3().copy()
left_hand_world_rot_base = (arm.matrix_world @ pb["LeftHand"].matrix).to_3x3().copy()
head_rot_base = pb["Head"].rotation_euler.copy()
neck_rot_base = pb["Neck"].rotation_euler.copy()
spine2_rot_base = pb["Spine2"].rotation_euler.copy()
lsh_rot_base = pb["LeftShoulder"].rotation_euler.copy()
rsh_rot_base = pb["RightShoulder"].rotation_euler.copy()
slush_loc_base = slush.location.copy()
slush_scale_base = slush.scale.copy()
ice_locs_base = {ic.name: ic.location.copy() for ic in ice_cubes}

# Smooth straw curve (same silky C1 AUTO curve from v1 preview!)
rig_inv = rig.matrix_world.inverted()
p0_local = Vector((0.0, 0.0, -0.045))
p1_local = Vector((0.0, 0.0,  0.090))
p2_world = Vector((-0.014, -0.208, 1.2785))
p3_world = Vector(( 0.000, -0.128, 1.2962))
sc = straw.data
sc.splines.clear()
spl = sc.splines.new('BEZIER')
spl.bezier_points.add(3)
for bp, co in zip(spl.bezier_points, [p0_local, p1_local, rig_inv @ p2_world, rig_inv @ p3_world]):
    bp.co = co
    bp.handle_left_type = 'AUTO'
    bp.handle_right_type = 'AUTO'
bpy.context.view_layer.update()

# --- POINT #3: MOVE TABLE CUP/COASTER INWARD INTO TIKTOK SAFE ZONE (-0.065, -0.30) ---
tbl_bb = [tbl.matrix_world @ Vector(c) for c in tbl.bound_box]
tbl_top_z = max(v.z for v in tbl_bb)
coaster.location = Vector((-0.065, -0.30, tbl_top_z + 0.003))
cup_rest_world = Vector((-0.065, -0.30, tbl_top_z + 0.006 + 0.075))
delta_rest = cup_rest_world - cup_sip_world

def set_bone_world_rot(bone, desired_rot_3x3):
    bpy.context.view_layer.update()
    parent_w = arm.matrix_world @ bone.parent.matrix
    rest_rel = bone.parent.bone.matrix_local.inverted() @ bone.bone.matrix_local
    base_w = (parent_w @ rest_rel).to_3x3()
    basis_mat = base_w.inverted() @ desired_rot_3x3
    bone.rotation_mode = 'XYZ'
    bone.rotation_euler = basis_mat.to_euler('XYZ')
    bpy.context.view_layer.update()

def make_basis(x_w, y_w, z_w):
    y = y_w.normalized()
    z = (z_w - y * z_w.dot(y)).normalized()
    x = y.cross(z).normalized()
    z = x.cross(y).normalized()
    return Matrix(((x.x, y.x, z.x), (x.y, y.y, z.y), (x.z, y.z, z.z)))

# Left hand temple-hold orientation: palm (+Z) faces inward toward left temple (-X), fingertips (+Y) angle gently up-inward BELOW hat brim
left_hand_temple_rot = make_basis(Vector((0.0, -1.0, 0.0)), Vector((-0.55, 0.10, 0.82)), Vector((-0.82, 0.15, -0.55)))

def set_sk(frame, pucker=0.0, cheek=0.0, m_open=0.0, eyes=0.0, brow=0.0):
    for obj in (head_obj, beard_obj, teeth_obj):
        sks = obj.data.shape_keys.key_blocks
        for k, val in (("mouthPucker", pucker), ("cheekSuck", cheek), ("mouthOpen", m_open), ("eyesClosed", eyes), ("browFurrow", brow)):
            if k in sks:
                sks[k].value = val
                sks[k].keyframe_insert("value", frame=frame)

def set_liquid(frame, level_frac):
    slush.scale = Vector((slush_scale_base.x, slush_scale_base.y, slush_scale_base.z * level_frac))
    drop = 0.047 * (1.0 - level_frac)
    slush.location = Vector((slush_loc_base.x, slush_loc_base.y, slush_loc_base.z - drop))
    slush.keyframe_insert("scale", frame=frame)
    slush.keyframe_insert("location", frame=frame)
    for ic in ice_cubes:
        base = ice_locs_base[ic.name]
        ic.location = Vector((base.x, base.y, base.z - drop * 1.65))
        ic.keyframe_insert("location", frame=frame)

def set_left_fingers(frame, curl_level=0.0):
    """curl_level=0: flat on table; curl_level=1: gently curved pressing against temple."""
    for fn, b1, b2, b3 in [
        ("Index",  0.04, 0.10, 0.06),
        ("Middle", 0.05, 0.11, 0.07),
        ("Ring",   0.05, 0.11, 0.07),
        ("Pinky",  0.05, 0.10, 0.06),
    ]:
        pb[f"LeftHand{fn}1"].rotation_euler = (b1 + 0.24 * curl_level, 0.0, 0.0)
        pb[f"LeftHand{fn}2"].rotation_euler = (b2 + 0.30 * curl_level, 0.0, 0.0)
        pb[f"LeftHand{fn}3"].rotation_euler = (b3 + 0.18 * curl_level, 0.0, 0.0)
        for s in (1, 2, 3):
            pb[f"LeftHand{fn}{s}"].keyframe_insert("rotation_euler", frame=frame)

def key_pose(frame, cup_delta, pole_r_d=Vector((0,0,0)), head_d=(0,0,0), neck_d=(0,0,0), spine_d=(0,0,0),
             sh_tense=0.0, lhand_pos=None, pole_l_pos=None, lhand_rot=None, lcurl=0.0):
    scene.frame_set(frame)
    ik_r.location = ik_r_sip + cup_delta
    pole_r.location = pole_r_sip + pole_r_d
    ik_l.location = lhand_pos if lhand_pos is not None else ik_l_base
    pole_l.location = pole_l_pos if pole_l_pos is not None else pole_l_base
    ik_r.keyframe_insert("location", frame=frame)
    pole_r.keyframe_insert("location", frame=frame)
    ik_l.keyframe_insert("location", frame=frame)
    pole_l.keyframe_insert("location", frame=frame)

    pb["Head"].rotation_euler = Vector(head_rot_base) + Vector(head_d)
    pb["Neck"].rotation_euler = Vector(neck_rot_base) + Vector(neck_d)
    pb["Spine2"].rotation_euler = Vector(spine2_rot_base) + Vector(spine_d)
    # Shoulder tension shrug upward (both shoulders hunch up during brain freeze!)
    pb["LeftShoulder"].rotation_euler = Vector(lsh_rot_base) + Vector((0.0, 0.0, -0.14 * sh_tense))
    pb["RightShoulder"].rotation_euler = Vector(rsh_rot_base) + Vector((0.0, 0.0, 0.14 * sh_tense))
    for bn in ("Head", "Neck", "Spine2", "LeftShoulder", "RightShoulder"):
        pb[bn].keyframe_insert("rotation_euler", frame=frame)

    set_bone_world_rot(pb["RightHand"], right_hand_world_rot_sip)
    pb["RightHand"].keyframe_insert("rotation_euler", frame=frame)

    set_bone_world_rot(pb["LeftHand"], lhand_rot if lhand_rot is not None else left_hand_world_rot_base)
    pb["LeftHand"].keyframe_insert("rotation_euler", frame=frame)
    set_left_fingers(frame, lcurl)

# --- 2. KEYFRAME FULL 252-FRAME (10.5s @ 24fps) ANIMATION ---
# A. Rest on coaster inside TikTok safe zone (f1..14)
for f in (1, 14):
    key_pose(f, delta_rest, pole_r_d=Vector((-0.02, 0.02, -0.05)))
    set_sk(f)
    set_liquid(f, 1.0)

# B. Ambil gelas -> Pre-entry hover (f14..44)
key_pose(28, delta_rest * 0.45 + Vector((-0.015, -0.03, 0.02)), pole_r_d=Vector((-0.01, 0.01, -0.02)))
key_pose(44, Vector((0.0, -0.044, -0.008)), head_d=(0.03, 0.0, 0.0))
set_sk(44)
set_liquid(44, 1.0)

# C. Sedotan masuk (f44..58) -> LOCKED "minum" pose at f58!
set_sk(46)
key_pose(58, Vector((0.0, 0.0, 0.0)))
set_sk(58, pucker=1.0)
set_liquid(58, 1.0)

# D. Sipping (f58..116): pose LOCKED, liquid drops ONLY during f62..112!
set_liquid(62, 1.0)
key_pose(76, Vector((0.0, 0.0, 0.001)))
set_sk(76, pucker=1.0, cheek=1.0)
set_liquid(86, 0.78)
key_pose(92, Vector((0.0, 0.0, 0.0)))
set_sk(92, pucker=1.0, cheek=0.55)
key_pose(106, Vector((0.0, 0.0, 0.001)))
set_sk(106, pucker=1.0, cheek=1.0)
set_liquid(112, 0.58)
key_pose(116, Vector((0.0, 0.0, 0.0)))

# E. mouthPucker & cheekSuck drop to 0 BEFORE straw exits (f112..119)
set_sk(112, pucker=1.0, cheek=0.85)
set_sk(119)

# F. Sedotan lepas cleanly forward-down (f118..130)
key_pose(118, Vector((0.0, 0.0, 0.0)))
key_pose(124, Vector((0.0, -0.042, -0.012)))
cup_freeze_delta = Vector((-0.035, -0.090, -0.095))
key_pose(130, cup_freeze_delta)
set_sk(130)

# G. SUDDEN FREEZE / BERHENTI MENDADAK (hold 8 frames: f130..138!)
key_pose(138, cup_freeze_delta, sh_tense=0.25)
set_sk(138, brow=0.30)

# H. BRAIN FREEZE WINCE PEAK + 1.5s HOLD (36 frames: f148..184) WITH SUBTLE SHIVER!
# Gentle head nod DOWN (+0.07) so squeezed-shut eyes & furrowed brows stay 100% VISIBLE under the hat brim!
# Left wrist at (0.148, -0.175, 1.275) places fingertips directly on left temple (Z~1.35) cleanly BELOW hat brim!
temple_pos = Vector((0.148, -0.175, 1.275))
temple_pole = Vector((0.42, -0.12, 1.00))
cup_wince_delta = Vector((-0.040, -0.100, -0.145))

# Mid-transition f143 so left hand clears table cleanly on the way up to temple
key_pose(143, cup_wince_delta * 0.85, head_d=(0.04, 0.0, -0.04), neck_d=(0.02, 0.0, 0.0), spine_d=(0.01, 0.0, 0.0),
         sh_tense=0.7, lhand_pos=Vector((0.24, -0.26, 1.06)), pole_l_pos=Vector((0.44, -0.08, 0.92)),
         lhand_rot=left_hand_temple_rot, lcurl=0.5)
set_sk(143, m_open=0.18, eyes=0.75, brow=0.80)

# Hold 1.5 seconds (f148..184) with subtle tense shiver every 4 frames!
shiver_frames = [148, 152, 156, 160, 164, 168, 172, 176, 180, 184]
for idx, f in enumerate(shiver_frames):
    s = 1.0 if (idx % 2 == 0) else -1.0
    t_fade = 1.0 if idx < 8 else 0.7
    key_pose(
        f,
        cup_wince_delta + Vector((0.0, 0.0, 0.003 * s)),
        pole_r_d=Vector((-0.03, 0.02, -0.05)),
        head_d=(0.075 + 0.016 * s * t_fade, 0.022 * s * t_fade, -0.08 + 0.015 * s * t_fade),
        neck_d=(0.03, 0.0, -0.02),
        spine_d=(0.02, 0.0, 0.0),
        sh_tense=1.0 - 0.08 * (1 - s) * 0.5,
        lhand_pos=temple_pos + Vector((0.003 * s, 0.0, 0.003 * s)),
        pole_l_pos=temple_pole,
        lhand_rot=left_hand_temple_rot,
        lcurl=0.85,
    )
    set_sk(f, m_open=0.30 if idx < 8 else 0.22, eyes=1.0, brow=1.0)

# I. SLOW RELAX (f184..216 = 1.33s)
key_pose(200, cup_wince_delta * 1.05, head_d=(0.10, 0.0, -0.03), neck_d=(0.03, 0.0, 0.0), spine_d=(0.02, 0.0, 0.0),
         sh_tense=0.35, lhand_pos=Vector((0.25, -0.30, 1.02)), pole_l_pos=Vector((0.46, -0.02, 0.90)),
         lhand_rot=left_hand_world_rot_base, lcurl=0.2)
set_sk(200, m_open=0.05, eyes=0.35, brow=0.40)

key_pose(216, delta_rest * 0.85 + Vector((-0.01, -0.02, 0.05)), pole_r_d=Vector((-0.02, 0.02, -0.04)))
set_sk(216)

# J. TARUH GELAS cleanly on coaster inside TikTok safe zone (f216..242), hold to f252!
for f in (242, 252):
    key_pose(f, delta_rest, pole_r_d=Vector((-0.02, 0.02, -0.05)))
    set_sk(f)
    set_liquid(f, 0.58)

# --- CHECK BVHTree ON BRAIN FREEZE PEAK (f=160) & EXIT (f=124, 130) ---
def audit_frame(frame):
    scene.frame_set(frame)
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    se = straw.evaluated_get(dg)
    bm_s = se.to_mesh()
    bvh_s = BVHTree.FromPolygons([se.matrix_world @ v.co for v in bm_s.vertices], [tuple(p.vertices) for p in bm_s.polygons])
    res = {}
    for nm in ("Wolf3D_Beard", "Wolf3D_Outfit_Top", "Wolf3D_Head"):
        oe = bpy.data.objects[nm].evaluated_get(dg)
        bm = oe.to_mesh()
        bvh_o = BVHTree.FromPolygons([oe.matrix_world @ v.co for v in bm.vertices], [tuple(p.vertices) for p in bm.polygons])
        res[nm] = len(bvh_s.overlap(bvh_o))
        oe.to_mesh_clear()
    se.to_mesh_clear()
    return res

print("=== BVHTree AUDIT V2 ===")
for f in (28, 88, 124, 130, 160, 242):
    print(f"  f={f:3d}: {audit_frame(f)}")

scene.frame_set(88)
bpy.ops.wm.save_as_mainfile(filepath=DST_BLEND)
print("Saved v2 animated blend:", DST_BLEND)

# --- POINT #5: RENDER 1 CYCLES STILL AT MINUM FRAME (f=88) + 1 AT BRAIN FREEZE PEAK (f=160) + 1 AT TARUH GELAS (f=242) ---
scene.render.engine = 'CYCLES'
scene.cycles.samples = 48
scene.render.resolution_x = 1080
scene.render.resolution_y = 1920
scene.render.resolution_percentage = 50
scene.camera = bpy.data.objects["CamFront"]

for f, nm in [(88, "cycles_minum_v2"), (160, "cycles_brainfreeze_v2"), (242, "cycles_taruh_v2")]:
    scene.frame_set(f)
    scene.render.filepath = str(PROOF / f"{nm}.png")
    bpy.ops.render.render(write_still=True)

# --- RENDER FAST LOW-RES PREVIEW MP4 (360x640 @ 24fps, 252 frames, BLENDER_EEVEE) ---
scene.render.engine = 'BLENDER_EEVEE'
scene.render.resolution_x = 360
scene.render.resolution_y = 640
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
for f in range(scene.frame_start, scene.frame_end + 1):
    scene.frame_set(f)
    scene.render.filepath = str(PREV_FRAMES / f"f_{f:04d}.png")
    bpy.ops.render.render(write_still=True)

out_mp4 = PROOF / "ep28_anim_preview_v2.mp4"
subprocess.run([
    "ffmpeg", "-y", "-framerate", "24",
    "-i", str(PREV_FRAMES / "f_%04d.png"),
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "23",
    str(out_mp4)
], check=True)
print("Preview MP4 v2 saved:", out_mp4)
