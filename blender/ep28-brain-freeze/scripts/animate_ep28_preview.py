"""
Creates ep28_home_anim.blend from ep28_home_cycles_v2.blend:
- Smoothes straw bend near mouth (no sharp kink) while keeping exact lip-seam entry (Z=1.2962, 12mm inside mouth).
- Locks approved "minum" pose (RightHand + 20 fingers + CupRig CHILD_OF) as keyframes.
- Animates full 9.0s (216 frames @ 24fps) arc:
    f1-14:   Cup rests on coaster (right side of table)
    f14-44:  Ambil gelas -> pre-entry hover 3.8cm in front of lips
    f44-58:  Sedotan masuk (straight along entry axis) + mouthPucker 0->1
    f58-116: LOCKED "minum" pose + cheekSuck pulse + SlushieCore & ice cubes drop ONLY during sip (f62-112)
    f112-120: mouthPucker & cheekSuck drop to 0 BEFORE straw exits
    f118-132: Sedotan lepas cleanly forward-down (0 clipping on lips, mustache, or jacket)
    f132-172: Brain freeze recoil (head wince, mouthOpen gasp, cup pulled forward-down clear of body)
    f172-204: Taruh gelas cleanly back onto coaster, hold to f216.
- Runs BVHTree checks on exit/recoil frames.
- Renders 6 Cycles transition QA frames + smooth straw close-up, plus fast low-res EEVEE preview MP4 (360x640 @ 24fps).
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
PREV_FRAMES = PROOF / "preview_frames"
PROOF.mkdir(parents=True, exist_ok=True)
PREV_FRAMES.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.open_mainfile(filepath=SRC_BLEND)
bpy.ops.wm.save_as_mainfile(filepath=DST_BLEND)

scene = bpy.context.scene
scene.render.fps = 24
scene.frame_start = 1
scene.frame_end = 216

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
ik_r = bpy.data.objects["IK_RightHand_Target"]
pole_r = bpy.data.objects["IK_RightElbow_Pole"]
ik_l = bpy.data.objects["IK_LeftHand_Target"]

# Clear any existing animation data so keyframes are 100% clean
for obj in (arm, ik_r, pole_r, ik_l, slush, *ice_cubes):
    obj.animation_data_clear()
for obj in (head_obj, beard_obj, teeth_obj):
    if obj.data.shape_keys:
        obj.data.shape_keys.animation_data_clear()

# Record exact approved "minum" pose values BEFORE animating!
bpy.context.view_layer.update()
ik_r_sip = ik_r.location.copy()
pole_r_sip = pole_r.location.copy()
ik_l_base = ik_l.location.copy()
cup_sip_world = (rig.matrix_world.translation).copy()
right_hand_world_rot_sip = (arm.matrix_world @ pb["RightHand"].matrix).to_3x3().copy()
head_rot_base = pb["Head"].rotation_euler.copy()
neck_rot_base = pb["Neck"].rotation_euler.copy()
spine2_rot_base = pb["Spine2"].rotation_euler.copy()
slush_loc_base = slush.location.copy()
slush_scale_base = slush.scale.copy()
ice_locs_base = {ic.name: ic.location.copy() for ic in ice_cubes}

print(f"Locked SIP pose: cup={tuple(round(v,3) for v in cup_sip_world)}, ik_r={tuple(round(v,3) for v in ik_r_sip)}")

# --- 1. SMOOTH STRAW BEND NEAR MOUTH (C1 continuous AUTO handles, NO sharp kink!) ---
rig_inv = rig.matrix_world.inverted()
p0_local = Vector((0.0, 0.0, -0.045))
p1_local = Vector((0.0, 0.0,  0.090))
# Wider, silky-smooth arc curving gradually from lid (-0.068, -0.255, 1.23) -> front-center -> lip seam!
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

# Place Coaster cleanly under the right-hand table rest position (-0.115, -0.34, 0.822)
tbl_bb = [tbl.matrix_world @ Vector(c) for c in tbl.bound_box]
tbl_top_z = max(v.z for v in tbl_bb)
coaster.location = Vector((-0.115, -0.34, tbl_top_z + 0.003))
cup_rest_world = Vector((-0.115, -0.34, tbl_top_z + 0.006 + 0.075))  # cup bottom rests flush on coaster top!
delta_rest = cup_rest_world - cup_sip_world

# Helper: keep RightHand world rotation locked to desired matrix so CupRig stays upright/controlled throughout!
def set_right_hand_world_rot(desired_rot_3x3):
    bpy.context.view_layer.update()
    bone = pb["RightHand"]
    parent_w = arm.matrix_world @ bone.parent.matrix
    rest_rel = bone.parent.bone.matrix_local.inverted() @ bone.bone.matrix_local
    base_w = (parent_w @ rest_rel).to_3x3()
    basis_mat = base_w.inverted() @ desired_rot_3x3
    bone.rotation_mode = 'XYZ'
    bone.rotation_euler = basis_mat.to_euler('XYZ')
    bpy.context.view_layer.update()

def set_sk(frame, pucker=0.0, cheek=0.0, m_open=0.0):
    for obj in (head_obj, beard_obj, teeth_obj):
        sks = obj.data.shape_keys.key_blocks
        if "mouthPucker" in sks:
            sks["mouthPucker"].value = pucker
            sks["mouthPucker"].keyframe_insert("value", frame=frame)
        if "cheekSuck" in sks:
            sks["cheekSuck"].value = cheek
            sks["cheekSuck"].keyframe_insert("value", frame=frame)
        if "mouthOpen" in sks:
            sks["mouthOpen"].value = m_open
            sks["mouthOpen"].keyframe_insert("value", frame=frame)

def set_liquid(frame, level_frac):
    """level_frac: 1.0 = full, 0.58 = post-sip. Bottom stays anchored inside cup; ice cubes float down with top!"""
    slush.scale = Vector((slush_scale_base.x, slush_scale_base.y, slush_scale_base.z * level_frac))
    drop = 0.047 * (1.0 - level_frac)
    slush.location = Vector((slush_loc_base.x, slush_loc_base.y, slush_loc_base.z - drop))
    slush.keyframe_insert("scale", frame=frame)
    slush.keyframe_insert("location", frame=frame)
    for ic in ice_cubes:
        base = ice_locs_base[ic.name]
        ic.location = Vector((base.x, base.y, base.z - drop * 1.65))
        ic.keyframe_insert("location", frame=frame)

def key_pose(frame, cup_delta, pole_delta=Vector((0,0,0)), head_d=(0,0,0), neck_d=(0,0,0), spine_d=(0,0,0), lhand_d=(0,0,0)):
    scene.frame_set(frame)
    ik_r.location = ik_r_sip + cup_delta
    pole_r.location = pole_r_sip + pole_delta
    ik_l.location = ik_l_base + Vector(lhand_d)
    ik_r.keyframe_insert("location", frame=frame)
    pole_r.keyframe_insert("location", frame=frame)
    ik_l.keyframe_insert("location", frame=frame)

    pb["Head"].rotation_euler = Vector(head_rot_base) + Vector(head_d)
    pb["Neck"].rotation_euler = Vector(neck_rot_base) + Vector(neck_d)
    pb["Spine2"].rotation_euler = Vector(spine2_rot_base) + Vector(spine_d)
    pb["Head"].keyframe_insert("rotation_euler", frame=frame)
    pb["Neck"].keyframe_insert("rotation_euler", frame=frame)
    pb["Spine2"].keyframe_insert("rotation_euler", frame=frame)

    # Solve exact RightHand local rotation so CupRig stays upright/locked at every keyframe!
    set_right_hand_world_rot(right_hand_world_rot_sip)
    pb["RightHand"].keyframe_insert("rotation_euler", frame=frame)

# --- 2. KEYFRAME THE FULL 216-FRAME ANIMATION ---
# A. Rest on coaster (f1..14)
for f in (1, 14):
    key_pose(f, delta_rest, pole_delta=Vector((-0.02, 0.02, -0.05)))
    set_sk(f, pucker=0.0, cheek=0.0, m_open=0.0)
    set_liquid(f, 1.0)

# B. Ambil gelas -> Mid-lift (f28) -> Pre-entry hover 4.2cm in front of lips (f44)
key_pose(28, delta_rest * 0.45 + Vector((-0.02, -0.03, 0.02)), pole_delta=Vector((-0.01, 0.01, -0.02)))
key_pose(44, Vector((0.0, -0.044, -0.008)), head_d=(0.03, 0.0, 0.0))
set_sk(44, pucker=0.0, cheek=0.0, m_open=0.0)
set_liquid(44, 1.0)

# C. Sedotan masuk (f44..58) -> LOCKED "minum" pose at f58!
set_sk(46, pucker=0.0, cheek=0.0, m_open=0.0)
key_pose(58, Vector((0.0, 0.0, 0.0)))  # EXACT LOCKED "minum" POSE!
set_sk(58, pucker=1.0, cheek=0.0, m_open=0.0)
set_liquid(58, 1.0)

# D. Sipping (f58..116): pose LOCKED, cheekSuck pulses, liquid drops ONLY during f62..112!
set_liquid(62, 1.0)
key_pose(76, Vector((0.0, 0.0, 0.001)))
set_sk(76, pucker=1.0, cheek=1.0, m_open=0.0)
set_liquid(86, 0.78)
key_pose(92, Vector((0.0, 0.0, 0.0)))
set_sk(92, pucker=1.0, cheek=0.55, m_open=0.0)
key_pose(106, Vector((0.0, 0.0, 0.001)))
set_sk(106, pucker=1.0, cheek=1.0, m_open=0.0)
set_liquid(112, 0.58)
key_pose(116, Vector((0.0, 0.0, 0.0)))

# E. mouthPucker & cheekSuck drop to 0.0 BEFORE straw exits (f112..119)!
set_sk(112, pucker=1.0, cheek=0.85, m_open=0.0)
set_sk(119, pucker=0.0, cheek=0.0, m_open=0.0)

# F. Sedotan lepas (f118..132): cup pulls STRAIGHT forward (-Y) & slightly down (-Z) cleanly out of mouth!
key_pose(118, Vector((0.0, 0.0, 0.0)))
key_pose(125, Vector((0.0, -0.042, -0.012)))
key_pose(132, Vector((-0.025, -0.085, -0.045)))
set_sk(132, pucker=0.0, cheek=0.0, m_open=0.05)

# G. Brain freeze recoil! (f132..172)
# Sudden sharp head recoil back-sideways + grimace mouthOpen + cup pulled forward-down clear of body!
key_pose(148,
         cup_delta=Vector((-0.065, -0.105, -0.155)),
         pole_delta=Vector((-0.04, 0.02, -0.06)),
         head_d=(-0.22, 0.08, -0.12),
         neck_d=(-0.08, 0.0, -0.05),
         spine_d=(-0.05, 0.0, 0.0),
         lhand_d=(0.0, 0.01, 0.025))
set_sk(148, pucker=0.0, cheek=0.0, m_open=0.45)

key_pose(160,
         cup_delta=Vector((-0.065, -0.100, -0.165)),
         pole_delta=Vector((-0.04, 0.02, -0.06)),
         head_d=(-0.18, -0.05, 0.06),
         neck_d=(-0.06, 0.0, 0.02),
         spine_d=(-0.03, 0.0, 0.0),
         lhand_d=(0.0, 0.005, 0.012))
set_sk(160, pucker=0.0, cheek=0.0, m_open=0.28)

key_pose(174,
         cup_delta=Vector((-0.055, -0.090, -0.175)),
         pole_delta=Vector((-0.03, 0.02, -0.05)),
         head_d=(-0.04, 0.0, 0.0),
         neck_d=(0.0, 0.0, 0.0),
         spine_d=(0.0, 0.0, 0.0),
         lhand_d=(0.0, 0.0, 0.0))
set_sk(174, pucker=0.0, cheek=0.0, m_open=0.0)

# H. Taruh gelas cleanly back onto coaster (f174..204), hold to f216!
key_pose(190, delta_rest * 0.85 + Vector((-0.01, -0.02, 0.04)), pole_delta=Vector((-0.02, 0.02, -0.05)))
for f in (204, 216):
    key_pose(f, delta_rest, pole_delta=Vector((-0.02, 0.02, -0.05)))
    set_sk(f, pucker=0.0, cheek=0.0, m_open=0.0)
    set_liquid(f, 0.58)

# --- 3. AUTOMATED BVHTree CHECK ON EXIT & RECOIL FRAMES (Straw vs Mustache / Jacket / Head) ---
def check_straw_collisions(frame):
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

print("=== BVHTree STRAW COLLISION AUDIT ===")
for f in (28, 44, 88, 125, 132, 148, 204):
    print(f"  f={f:3d}: {check_straw_collisions(f)}")

# Save animated .blend
scene.frame_set(88)
bpy.ops.wm.save_as_mainfile(filepath=DST_BLEND)
print("Saved animated blend:", DST_BLEND)

# --- 4. RENDER 6 CYCLES TRANSITION QA FRAMES + SMOOTH STRAW CLOSE-UP ---
scene.render.engine = 'CYCLES'
scene.cycles.samples = 28
scene.render.resolution_x = 1080
scene.render.resolution_y = 1920
scene.render.resolution_percentage = 40
scene.camera = bpy.data.objects["CamFront"]

trans_frames = [
    (28,  "tr_01_ambil"),
    (52,  "tr_02_masuk"),
    (88,  "tr_03_minum"),
    (125, "tr_04_lepas"),
    (148, "tr_05_recoil"),
    (204, "tr_06_taruh"),
]
for f, nm in trans_frames:
    scene.frame_set(f)
    scene.render.filepath = str(PROOF / f"{nm}.png")
    bpy.ops.render.render(write_still=True)

# Close-up check of smoothed straw bend at locked sip frame f=88
scene.frame_set(88)
cd = bpy.data.cameras.new("StrawSmoothCam")
cd.lens = 85
co = bpy.data.objects.new("StrawSmoothCam", cd)
co.location = Vector((-0.05, -0.46, 1.285))
co.rotation_euler = (Vector((-0.01, -0.16, 1.288)) - co.location).to_track_quat('-Z', 'Y').to_euler()
scene.collection.objects.link(co)
scene.camera = co
scene.render.filepath = str(PROOF / "straw_smooth_check.png")
bpy.ops.render.render(write_still=True)
bpy.data.objects.remove(co, do_unlink=True)
bpy.data.cameras.remove(cd, do_unlink=True)
scene.camera = bpy.data.objects["CamFront"]

# --- 5. RENDER FAST LOW-RES PREVIEW MP4 (360x640 @ 24fps, BLENDER_EEVEE) ---
scene.render.engine = 'BLENDER_EEVEE'
scene.render.resolution_x = 360
scene.render.resolution_y = 640
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
for f in range(scene.frame_start, scene.frame_end + 1):
    scene.frame_set(f)
    scene.render.filepath = str(PREV_FRAMES / f"f_{f:04d}.png")
    bpy.ops.render.render(write_still=True)

out_mp4 = PROOF / "ep28_anim_preview.mp4"
subprocess.run([
    "ffmpeg", "-y", "-framerate", "24",
    "-i", str(PREV_FRAMES / "f_%04d.png"),
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "23",
    str(out_mp4)
], check=True)
print("Preview MP4 saved:", out_mp4)
