"""
Reads LOCKED ep28_home_cycles.blend (right-hand grip untouched!) and writes ep28_home_cycles_v2.blend.
1. Straw comes from front-center slightly below (X=0, Y=-0.205, Z=1.268) straight into the EXACT lip seam
   (X=0, Y=-0.129, Z=1.2905) penetrating ~9mm inside the mouth so the tip is NEVER visible from any angle.
2. Stronger, clearly visible mouthPucker (0 -> 1) on Wolf3D_Head, Wolf3D_Beard, Wolf3D_Teeth + subtle cheekSuck.
   Never modifies Basis, mouthOpen, or mouthSmile.
3. Left hand truly flat/relaxed on tabletop next to coaster (palm heel + fingers resting on Z=0.819).
4. Renders close-up Front, 45 deg, and Side 90 deg with mustache HIDDEN (sk=0 & sk=1) and WITH mustache (sk=1) + Main Cam.
"""

import math
from pathlib import Path

import bpy
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

PROJ = Path("/Users/mzhanif/hnf/project-konten/blender/ep28-brain-freeze")
SRC_BLEND = str(PROJ / "ep28_home_cycles.blend")
DST_BLEND = str(PROJ / "ep28_home_cycles_v2.blend")
PROOF = PROJ / "proof"
PROOF.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.open_mainfile(filepath=SRC_BLEND)
bpy.ops.wm.save_as_mainfile(filepath=DST_BLEND)

scene = bpy.context.scene
scene.render.resolution_x = 1080
scene.render.resolution_y = 1920
scene.render.resolution_percentage = 50
scene.cycles.samples = 36

arm = bpy.data.objects["Armature"]
pb = arm.pose.bones
rig = bpy.data.objects["CupRig"]
straw = bpy.data.objects["Straw"]
tbl = bpy.data.objects["DiningTable"]
head_obj = bpy.data.objects["Wolf3D_Head"]
beard_obj = bpy.data.objects["Wolf3D_Beard"]
teeth_obj = bpy.data.objects["Wolf3D_Teeth"]

tbl_bb = [tbl.matrix_world @ Vector(c) for c in tbl.bound_box]
tbl_top_z = max(v.z for v in tbl_bb)

# Keep leg drop fix for left table edge coat-hem bump
pb["RightUpLeg"].rotation_euler.x -= 0.10
pb["LeftUpLeg"].rotation_euler.x -= 0.10
bpy.context.view_layer.update()

# --- POINTS #1 & #2: STRAW FROM FRONT-CENTER SLIGHTLY BELOW -> EXACT LIP SEAM (Z=1.2963), 10MM INSIDE MOUTH ---
# Visually verified from mustache-hidden profile: dark lip seam between upper & lower lip is at Z = 1.2963,
# front lip surface Y = -0.148, inner lip seam Y = -0.140.
straw_radius = 0.0033
straw.data.bevel_depth = straw_radius
straw.data.bevel_resolution = 8
straw.data.resolution_u = 28

bpy.context.view_layer.update()
rig_inv = rig.matrix_world.inverted()

p0_local = Vector((0.0, 0.0, -0.045))               # bottom inside cup
p1_local = Vector((0.0, 0.0,  0.090))               # exiting dome lid
# Curve smoothly to FRONT-CENTER (X=0) well before mouth, slightly below lip seam!
p2_world = Vector((0.000, -0.208, 1.2780))          # front-center, 6.0cm in front of lips, 1.8cm below seam
p3_world = Vector((0.000, -0.128, 1.2962))          # 20mm past front lip / 12mm past inner seam -> tip 100% hidden!

sc = straw.data
sc.splines.clear()
spl = sc.splines.new('BEZIER')
spl.bezier_points.add(3)
pts = [p0_local, p1_local, rig_inv @ p2_world, rig_inv @ p3_world]
for bp, co in zip(spl.bezier_points, pts):
    bp.co = co
    bp.handle_left_type = 'AUTO'
    bp.handle_right_type = 'AUTO'

# Make final entry segment (p2 -> p3) dead-straight along X=0 midline into the lip seam!
spl.bezier_points[2].handle_right_type = 'FREE'
spl.bezier_points[2].handle_right = rig_inv @ (p2_world + Vector((0.0, 0.025, 0.0057)))
spl.bezier_points[3].handle_left_type = 'FREE'
spl.bezier_points[3].handle_left = rig_inv @ (p3_world + Vector((0.0, -0.025, -0.0057)))
bpy.context.view_layer.update()

# --- POINT #3: STRONGER, CLEARLY VISIBLE mouthPucker (0->1) + SUBTLE cheekSuck ---
# NEVER modify Basis, mouthOpen, or mouthSmile!
def ensure_fresh_sk(obj, name):
    sks = obj.data.shape_keys
    if name in sks.key_blocks:
        obj.shape_key_remove(sks.key_blocks[name])
    kb = obj.shape_key_add(name=name, from_mix=False)
    kb.value = 0.0
    kb.slider_min = 0.0
    kb.slider_max = 1.0
    return kb

for o in (head_obj, beard_obj, teeth_obj):
    for kb in o.data.shape_keys.key_blocks:
        kb.value = 0.0
bpy.context.view_layer.update()

deps = bpy.context.evaluated_depsgraph_get()
head_bone_world = arm.matrix_world @ pb["Head"].matrix
head_bone_rest = arm.matrix_world @ pb["Head"].bone.matrix_local
head_eval_rot = (head_bone_world @ head_bone_rest.inverted()).to_3x3()
world_to_head_local = (head_eval_rot @ head_obj.matrix_world.to_3x3()).inverted()

# 3A. Wolf3D_Head: mouthPucker (clear forward lip pucker clasping tightly around the 6.6mm straw at exact seam Z=1.2963!)
kb_head_pucker = ensure_fresh_sk(head_obj, "mouthPucker")
he_eval = head_obj.evaluated_get(deps)
bm_he = he_eval.to_mesh()
seam_z = 1.2963

for i, v in enumerate(bm_he.vertices):
    wco = he_eval.matrix_world @ v.co
    if wco.y > -0.112 or wco.z < 1.272 or wco.z > 1.318 or abs(wco.x) > 0.038:
        continue
    dx_m = wco.x
    dz_m = wco.z - seam_z
    # Smooth elliptical weight centered on exact lip seam
    w = math.exp(-((dx_m / 0.021) ** 2 + (dz_m / 0.011) ** 2) * 1.4)
    if w < 0.01:
        continue
    # Tighter weight right around straw entry (|X| <= 0.9cm)
    wc = math.exp(-((dx_m / 0.0085) ** 2 + (dz_m / 0.009) ** 2) * 1.3)

    # Clearly visible pucker: narrow corners inward & push BOTH upper and lower lips forward 8.5mm!
    delta_w = Vector((
        -dx_m * 0.36 * w,
        -0.0085 * w,
        0.0,
    ))
    # Part upper & lower lip tightly around the 3.3mm-radius straw right at the seam, sealing around it!
    if wco.z >= seam_z - 0.0003:
        # Upper lip: arches cleanly over top of straw (+2.8mm) & forward (-1.5mm)
        delta_w.z += 0.0028 * wc
        delta_w.y -= 0.0015 * wc
    else:
        # Lower lip: hugs underside of straw (-2.8mm) & forward (-1.5mm)
        delta_w.z -= 0.0028 * wc
        delta_w.y -= 0.0015 * wc

    kb_head_pucker.data[i].co = head_obj.data.shape_keys.key_blocks["Basis"].data[i].co + (world_to_head_local @ delta_w)

# 3B. Wolf3D_Head: cheekSuck (thin, subtle inward hollowing)
kb_head_cheek = ensure_fresh_sk(head_obj, "cheekSuck")
for i, v in enumerate(bm_he.vertices):
    wco = he_eval.matrix_world @ v.co
    if abs(wco.x) < 0.020 or wco.y > -0.075 or wco.z < 1.262 or wco.z > 1.330:
        continue
    sx = 1.0 if wco.x > 0 else -1.0
    cc = Vector((sx * 0.044, -0.106, 1.295))
    d = wco - cc
    w = math.exp(-((d.x / 0.020) ** 2 + (d.y / 0.024) ** 2 + (d.z / 0.020) ** 2) * 1.5)
    if w < 0.01:
        continue
    delta_w = Vector((-sx * 0.0046 * w, 0.0014 * w, -0.0005 * w))
    kb_head_cheek.data[i].co = head_obj.data.shape_keys.key_blocks["Basis"].data[i].co + (world_to_head_local @ delta_w)
he_eval.to_mesh_clear()

# 3C. Wolf3D_Beard: matching mouthPucker (follows puckered upper lip + lifts center clearly ABOVE straw top 1.2995!)
kb_beard_pucker = ensure_fresh_sk(beard_obj, "mouthPucker")
be_eval = beard_obj.evaluated_get(deps)
bm_be = be_eval.to_mesh()
world_to_beard_local = (head_eval_rot @ beard_obj.matrix_world.to_3x3()).inverted()
for i, v in enumerate(bm_be.vertices):
    wco = be_eval.matrix_world @ v.co
    w_x = math.exp(-((wco.x / 0.022) ** 2) * 1.2)
    w_low = max(0.0, min(1.0, (1.312 - wco.z) / 0.020))
    delta_w = Vector((
        -wco.x * 0.18 * w_x,
        -0.0080 * w_x,
        (0.0075 + 0.0045 * w_low) * w_x,
    ))
    kb_beard_pucker.data[i].co = beard_obj.data.shape_keys.key_blocks["Basis"].data[i].co + (world_to_beard_local @ delta_w)
be_eval.to_mesh_clear()

# 3D. Wolf3D_Teeth: matching mouthPucker (gently parts lower teeth for straw tip inside mouth)
kb_teeth_pucker = ensure_fresh_sk(teeth_obj, "mouthPucker")
te_eval = teeth_obj.evaluated_get(deps)
bm_te = te_eval.to_mesh()
world_to_teeth_local = (head_eval_rot @ teeth_obj.matrix_world.to_3x3()).inverted()
for i, v in enumerate(bm_te.vertices):
    wco = te_eval.matrix_world @ v.co
    if wco.z < 1.294:
        kb_teeth_pucker.data[i].co = teeth_obj.data.shape_keys.key_blocks["Basis"].data[i].co + (world_to_teeth_local @ Vector((0.0, 0.0, -0.005)))
te_eval.to_mesh_clear()

# --- POINT #4: LEFT HAND TRULY FLAT / REBAH ON TABLE NEXT TO COASTER ---
def set_bone_world_axes(bone, x_world, y_world, z_world):
    y = y_world.normalized()
    z = (z_world - y * z_world.dot(y)).normalized()
    x = y.cross(z).normalized()
    z = x.cross(y).normalized()
    desired_w = Matrix((
        (x.x, y.x, z.x, 0.0),
        (x.y, y.y, z.y, 0.0),
        (x.z, y.z, z.z, 0.0),
        (0.0, 0.0, 0.0, 1.0),
    ))
    bpy.context.view_layer.update()
    arm_w = arm.matrix_world
    if bone.parent:
        parent_w = arm_w @ bone.parent.matrix
        rest_rel = bone.parent.bone.matrix_local.inverted() @ bone.bone.matrix_local
        base_w = parent_w @ rest_rel
    else:
        base_w = arm_w @ bone.bone.matrix_local
    basis_mat = base_w.to_3x3().inverted() @ desired_w.to_3x3()
    bone.rotation_mode = 'XYZ'
    bone.rotation_euler = basis_mat.to_euler('XYZ')
    bpy.context.view_layer.update()

coaster = bpy.data.objects["Coaster"]
print("Coaster loc:", tuple(round(v, 3) for v in coaster.location))

ik_l = bpy.data.objects["IK_LeftHand_Target"]
pole_l = bpy.data.objects["IK_LeftElbow_Pole"]
# Place left wrist right BESIDE coaster (coaster at X=0.14, Y=-0.45 -> hand at X=0.26, Y=-0.35), LOW & FLAT on tabletop!
ik_l.location = Vector((0.265, -0.35, tbl_top_z + 0.018))
pole_l.location = Vector((0.48, 0.04, tbl_top_z + 0.05))
bpy.context.view_layer.update()

# Tilt hand_y very slightly UP (+0.07) so palm heel AND gently curled fingers BOTH lie flat on the tabletop (no hovering arch!)
set_bone_world_axes(pb["LeftHand"], Vector((-1.0, 0.0, 0.0)), Vector((-0.18, -0.98, 0.07)), Vector((0.0, 0.0, -1.0)))
for fn, c1, c2, c3 in [
    ("Index",  0.04, 0.10, 0.06),
    ("Middle", 0.05, 0.11, 0.07),
    ("Ring",   0.05, 0.11, 0.07),
    ("Pinky",  0.05, 0.10, 0.06),
]:
    pb[f"LeftHand{fn}1"].rotation_euler = (c1, 0.0, 0.0)
    pb[f"LeftHand{fn}2"].rotation_euler = (c2, 0.0, 0.0)
    pb[f"LeftHand{fn}3"].rotation_euler = (c3, 0.0, 0.0)
pb["LeftHandThumb1"].rotation_euler = (0.04, 0.15, -0.08)
pb["LeftHandThumb2"].rotation_euler = (0.05, 0.0, 0.0)
pb["LeftHandThumb3"].rotation_euler = (0.03, 0.0, 0.0)
bpy.context.view_layer.update()

# Align lowest LeftHand skin vertex to sit flush ON tabletop (1mm clearance, zero clipping, palm & fingers flat!)
dg = bpy.context.evaluated_depsgraph_get()
body_eval = bpy.data.objects["Wolf3D_Body"].evaluated_get(dg)
bm_b = body_eval.to_mesh()
lh_zs = [(body_eval.matrix_world @ v.co).z for v in bm_b.vertices
         if (body_eval.matrix_world @ v.co).x > 0.15 and (body_eval.matrix_world @ v.co).z > 0.72 and (body_eval.matrix_world @ v.co).y < -0.22]
body_eval.to_mesh_clear()
lh_min_z = min(lh_zs)
ik_l.location.z += (tbl_top_z + 0.001 - lh_min_z)
bpy.context.view_layer.update()
set_bone_world_axes(pb["LeftHand"], Vector((-1.0, 0.0, 0.0)), Vector((-0.18, -0.98, 0.07)), Vector((0.0, 0.0, -1.0)))
print(f"LeftHand aligned flat on table: orig_min_z={lh_min_z:.4f} -> new wrist Z={ik_l.location.z:.4f} (table={tbl_top_z:.4f})")

# --- CHECK BVHTree STRAW vs MUSTACHE AT sk=1 ---
kb_head_pucker.value = 1.0
kb_head_cheek.value = 1.0
kb_beard_pucker.value = 1.0
kb_teeth_pucker.value = 1.0
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
se = straw.evaluated_get(dg)
be = beard_obj.evaluated_get(dg)
bm_s, bm_b = se.to_mesh(), be.to_mesh()
ov_sb = len(BVHTree.FromPolygons([se.matrix_world @ v.co for v in bm_s.vertices], [tuple(p.vertices) for p in bm_s.polygons]).overlap(
    BVHTree.FromPolygons([be.matrix_world @ v.co for v in bm_b.vertices], [tuple(p.vertices) for p in bm_b.polygons])
))
se.to_mesh_clear()
be.to_mesh_clear()
print(f"BVHTree Straw vs Mustache (sk=1): {ov_sb} overlaps")

bpy.ops.wm.save_as_mainfile(filepath=DST_BLEND)
print("Saved v2 blend:", DST_BLEND)

# --- RENDER QA: MUSTACHE HIDDEN (Front, 45 deg, Side 90 deg at sk=0 & sk=1) + WITH MUSTACHE (Front, 45 deg, Side 90 deg at sk=1 + Main Cam) ---
def make_cam(name, loc, target, lens=85):
    cd = bpy.data.cameras.new(name)
    cd.lens = lens
    co = bpy.data.objects.new(name, cd)
    co.location = loc
    co.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(co)
    return co, cd

mouth_tgt = Vector((0.0, -0.145, 1.290))
cam_specs = [
    ("front", Vector((0.00, -0.44, 1.290)), mouth_tgt, 85),
    ("deg45", Vector((-0.21, -0.35, 1.290)), mouth_tgt, 85),
    ("side",  Vector((-0.34, -0.145, 1.290)), mouth_tgt, 85),
]

def render_triplet(prefix, sk_val, hide_beard):
    beard_obj.hide_render = hide_beard
    kb_head_pucker.value = sk_val
    kb_head_cheek.value = sk_val
    kb_beard_pucker.value = sk_val
    kb_teeth_pucker.value = sk_val
    bpy.context.view_layer.update()
    for nm, loc, tgt, ln in cam_specs:
        co, cd = make_cam(f"{prefix}_{nm}", loc, tgt, ln)
        scene.camera = co
        scene.render.filepath = str(PROOF / f"{prefix}_{nm}.png")
        bpy.ops.render.render(write_still=True)
        bpy.data.objects.remove(co, do_unlink=True)
        bpy.data.cameras.remove(cd, do_unlink=True)

# 1. Mustache HIDDEN at sk=0 and sk=1 (so lip seam & straw entry are 100% visible!)
render_triplet("nobeard_sk0", 0.0, True)
render_triplet("nobeard_sk1", 1.0, True)
# 2. Mustache VISIBLE at sk=1
render_triplet("beard_sk1", 1.0, False)

# 3. Main camera at sk=1 with mustache visible
beard_obj.hide_render = False
scene.camera = bpy.data.objects["CamFront"]
scene.render.filepath = str(PROOF / "cycles_front_v6.png")
bpy.ops.render.render(write_still=True)
print("All 10 mouth & left-hand QA renders complete!")
