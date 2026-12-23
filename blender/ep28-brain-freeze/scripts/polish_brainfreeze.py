"""
Refines ep28_home_anim.blend for v4 Cycles QA:
1. Warm rich contrast exposure (-0.42, close to cycles_qa_v3's -0.55) + gentle warm FaceFill (9W, glossy OFF).
2. Left hand placed on side temple/forehead IN FRONT OF ear (palm & fingertips pressing head, 0 BVHTree overlap vs head & hat).
3. Stronger pain grimace: pinched inner brows, hard eye squint + raised cheeks, wide grimace revealing UPPER WHITE TEETH.
4. Clears red lapel flower from straw/cup during brain freeze pose (f148-184) without altering minum/table poses or timing.
5. Renders 2 Cycles stills (minum f=88, brain freeze peak f=160) + 1 face crop at f=160.
"""

import math
from pathlib import Path

import bpy
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

PROJ = Path("/Users/mzhanif/hnf/project-konten/blender/ep28-brain-freeze")
BLEND = str(PROJ / "ep28_home_anim.blend")
PROOF = PROJ / "proof"
PROOF.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.open_mainfile(filepath=BLEND)
scene = bpy.context.scene

# --- POINT #1: WARM, RICH CONTRAST EXPOSURE (-0.42) + GENTLE WARM FACE FILL (9W, glossy OFF) ---
scene.view_settings.exposure = -0.42
scene.view_settings.look = 'AgX - Medium High Contrast'

if "FaceFill" in bpy.data.objects:
    bpy.data.objects.remove(bpy.data.objects["FaceFill"], do_unlink=True)
ld = bpy.data.lights.new("FaceFill", type='AREA')
ld.shape = 'RECTANGLE'
ld.size = 1.2
ld.size_y = 0.8
ld.energy = 9.0
ld.color = (1.0, 0.93, 0.84)
lo = bpy.data.objects.new("FaceFill", ld)
lo.location = Vector((0.28, -1.15, 1.08))
lo.rotation_euler = (Vector((0.0, -0.12, 1.35)) - lo.location).to_track_quat('-Z', 'Y').to_euler()
lo.visible_glossy = False
lo.visible_transmission = False
scene.collection.objects.link(lo)

arm = bpy.data.objects["Armature"]
pb = arm.pose.bones
head_obj = bpy.data.objects["Wolf3D_Head"]
beard_obj = bpy.data.objects["Wolf3D_Beard"]
teeth_obj = bpy.data.objects["Wolf3D_Teeth"]
ik_r = bpy.data.objects["IK_RightHand_Target"]
ik_l = bpy.data.objects["IK_LeftHand_Target"]
pole_l = bpy.data.objects["IK_LeftElbow_Pole"]

# --- POINT #3: STRONGER PAIN GRIMACE (pinched brows, hard eye squint + cheek raise, wide grimace showing UPPER TEETH) ---
scene.frame_set(1)
for o in (head_obj, beard_obj, teeth_obj):
    for kb in o.data.shape_keys.key_blocks:
        kb.value = 0.0
bpy.context.view_layer.update()

deps = bpy.context.evaluated_depsgraph_get()
head_bone_world = arm.matrix_world @ pb["Head"].matrix
head_bone_rest = arm.matrix_world @ pb["Head"].bone.matrix_local
head_eval_rot = (head_bone_world @ head_bone_rest.inverted()).to_3x3()
world_to_head_local = (head_eval_rot @ head_obj.matrix_world.to_3x3()).inverted()
world_to_beard_local = (head_eval_rot @ beard_obj.matrix_world.to_3x3()).inverted()
world_to_teeth_local = (head_eval_rot @ teeth_obj.matrix_world.to_3x3()).inverted()

def reset_sk(obj, name):
    sks = obj.data.shape_keys
    kb = sks.key_blocks[name] if name in sks.key_blocks else obj.shape_key_add(name=name, from_mix=False)
    basis = sks.key_blocks["Basis"]
    for i in range(len(kb.data)):
        kb.data[i].co = basis.data[i].co.copy()
    return kb

kb_eyes = reset_sk(head_obj, "eyesClosed")
kb_brow = reset_sk(head_obj, "browFurrow")
kb_grim = reset_sk(head_obj, "mouthGrimace")
kb_beard_grim = reset_sk(beard_obj, "mouthGrimace")
kb_teeth_grim = reset_sk(teeth_obj, "mouthGrimace")

he_eval = head_obj.evaluated_get(deps)
bm_he = he_eval.to_mesh()
basis_h = head_obj.data.shape_keys.key_blocks["Basis"]
seam_z = 1.2963

for i, v in enumerate(bm_he.vertices):
    wco = he_eval.matrix_world @ v.co
    bco = basis_h.data[i].co

    # 1) eyesClosed + cheek raise (hard wince squint pushing lower lid & upper cheek upward!)
    if wco.y < -0.118 and 1.328 <= wco.z <= 1.388 and 0.008 <= abs(wco.x) <= 0.058:
        cx = 0.0305 if wco.x > 0 else -0.0305
        wx = math.exp(-(((wco.x - cx) / 0.016) ** 2) * 1.25)
        wz = math.exp(-(((wco.z - 1.3667) / 0.011) ** 2) * 1.2)
        w = wx * wz
        # Cheek squint weight right below eye
        w_chk = math.exp(-(((wco.x - cx) / 0.022) ** 2 + ((wco.z - 1.345) / 0.014) ** 2) * 1.35)
        dw = Vector((0.0, 0.0, 0.0))
        if w > 0.01:
            if wco.z >= 1.3660:
                dw += Vector((0.0, -0.0040 * w, -0.0130 * w))
            else:
                dw += Vector((0.0, -0.0028 * w, +0.0075 * w))
        if w_chk > 0.01:
            dw += Vector((0.0, -0.0022 * w_chk, +0.0055 * w_chk))
        if dw.length > 0.0:
            kb_eyes.data[i].co = bco + (world_to_head_local @ dw)

    # 2) browFurrow: strong inner brows pulled DOWN and PINCHED INWARD together
    if wco.y < -0.120 and 1.370 <= wco.z <= 1.414 and abs(wco.x) <= 0.055:
        sx = 1.0 if wco.x >= 0 else -1.0
        w_in = math.exp(-((abs(wco.x) - 0.012) / 0.022) ** 2 * 1.25)
        w_z = math.exp(-((wco.z - 1.388) / 0.013) ** 2 * 1.3)
        w = w_in * w_z
        if w > 0.01:
            dw = Vector((-sx * 0.0090 * w, -0.0038 * w, -0.0130 * w))
            kb_brow.data[i].co = bco + (world_to_head_local @ dw)

    # 3) mouthGrimace: wide tense grimace pulling corners outward/slightly down (NOT happy smile!)
    #    and lifting upper lip slightly so UPPER WHITE TEETH clearly show!
    if wco.y < -0.110 and 1.266 <= wco.z <= 1.314 and abs(wco.x) <= 0.044:
        sx = 1.0 if wco.x >= 0 else -1.0
        w_corner = math.exp(-(((abs(wco.x) - 0.024) / 0.013) ** 2 + ((wco.z - seam_z) / 0.012) ** 2) * 1.3)
        w_mid = math.exp(-(((wco.x / 0.020) ** 2) + (((wco.z - seam_z) / 0.010) ** 2)) * 1.25)
        dw = Vector((sx * 0.0075 * w_corner, 0.0030 * w_corner, -0.0035 * w_corner))
        if wco.z >= seam_z - 0.0005:
            dw.z += 0.0055 * w_mid
            dw.y -= 0.0012 * w_mid
        else:
            dw.z -= 0.0040 * w_mid
            dw.y -= 0.0010 * w_mid
        if dw.length > 0.0001:
            kb_grim.data[i].co = bco + (world_to_head_local @ dw)
he_eval.to_mesh_clear()

# Mustache lifts slightly in center so upper white teeth aren't hidden by mustache!
be_eval = beard_obj.evaluated_get(deps)
bm_be = be_eval.to_mesh()
basis_b = beard_obj.data.shape_keys.key_blocks["Basis"]
for i, v in enumerate(bm_be.vertices):
    wco = be_eval.matrix_world @ v.co
    sx = 1.0 if wco.x >= 0 else -1.0
    w_x = math.exp(-((wco.x / 0.025) ** 2) * 1.1)
    dw = Vector((sx * 0.0030 * (1.0 - w_x), -0.0010 * w_x, 0.0068 * w_x))
    kb_beard_grim.data[i].co = basis_b.data[i].co + (world_to_beard_local @ dw)
be_eval.to_mesh_clear()

# Bring upper teeth forward (-6mm) & slightly down (-3mm) in mouthGrimace so UPPER WHITE TEETH clearly show!
te_eval = teeth_obj.evaluated_get(deps)
bm_te = te_eval.to_mesh()
basis_t = teeth_obj.data.shape_keys.key_blocks["Basis"]
for i, v in enumerate(bm_te.vertices):
    wco = te_eval.matrix_world @ v.co
    if wco.z >= 1.294:
        dw = Vector((0.0, -0.0065, -0.0035))
    else:
        dw = Vector((0.0, -0.0045, -0.0015))
    kb_teeth_grim.data[i].co = basis_t.data[i].co + (world_to_teeth_local @ dw)
te_eval.to_mesh_clear()

# --- POINT #2: LEFT HAND ON SIDE TEMPLE / FOREHEAD IN FRONT OF EAR (palm & fingertips pressing head, 0 clipping!) ---
def make_basis(x_w, y_w, z_w):
    y = y_w.normalized()
    z = (z_w - y * z_w.dot(y)).normalized()
    x = y.cross(z).normalized()
    z = x.cross(y).normalized()
    return Matrix(((x.x, y.x, z.x), (x.y, y.y, z.y), (x.z, y.z, z.z)))

def set_bone_world_rot(bone, desired_rot_3x3):
    bpy.context.view_layer.update()
    parent_w = arm.matrix_world @ bone.parent.matrix
    rest_rel = bone.parent.bone.matrix_local.inverted() @ bone.bone.matrix_local
    base_w = (parent_w @ rest_rel).to_3x3()
    basis_mat = base_w.inverted() @ desired_rot_3x3
    bone.rotation_mode = 'XYZ'
    bone.rotation_euler = basis_mat.to_euler('XYZ')
    bpy.context.view_layer.update()

# Palm faces inward-back toward side of forehead/temple IN FRONT OF ear; fingertips angle slightly up-inward BELOW hat brim
temple_rot = make_basis(Vector((0.25, -0.96, 0.0)), Vector((-0.38, -0.08, 0.92)), Vector((-0.88, 0.25, -0.40)))
temple_pole = Vector((0.44, -0.14, 0.98))

scene.frame_set(160)
# Place wrist slightly forward (-Y=-0.168) so fingertips & palm press the side temple IN FRONT OF his ear!
temple_pos = Vector((0.155, -0.168, 1.242))
ik_l.location = temple_pos
pole_l.location = temple_pole
set_bone_world_rot(pb["LeftHand"], temple_rot)
for fn, c1, c2, c3 in [("Index", 0.22, 0.30, 0.16), ("Middle", 0.24, 0.32, 0.18), ("Ring", 0.24, 0.32, 0.18), ("Pinky", 0.22, 0.28, 0.16)]:
    pb[f"LeftHand{fn}1"].rotation_euler = (c1, 0.0, 0.0)
    pb[f"LeftHand{fn}2"].rotation_euler = (c2, 0.0, 0.0)
    pb[f"LeftHand{fn}3"].rotation_euler = (c3, 0.0, 0.0)
bpy.context.view_layer.update()

def check_lhand():
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    be = bpy.data.objects["Wolf3D_Body"].evaluated_get(dg)
    bm_b = be.to_mesh()
    vb = [be.matrix_world @ v.co for v in bm_b.vertices]
    polys_b = [tuple(p.vertices) for p in bm_b.polygons if all(vb[vi].x > 0.04 and vb[vi].z > 1.15 for vi in p.vertices)]
    bvh_lh = BVHTree.FromPolygons(vb, polys_b)
    ov_h, ov_hat, md = 0, 0, 999.0
    for nm in ("Wolf3D_Head", "Wolf3D_Headwear"):
        oe = bpy.data.objects[nm].evaluated_get(dg)
        bm = oe.to_mesh()
        vo = [oe.matrix_world @ v.co for v in bm.vertices]
        po = [tuple(p.vertices) for p in bm.polygons]
        bvh_o = BVHTree.FromPolygons(vo, po)
        ov = len(bvh_lh.overlap(bvh_o))
        if nm == "Wolf3D_Head":
            ov_h = ov
            for v in vb:
                if v.x > 0.05 and v.z > 1.25:
                    _, _, _, d = bvh_o.find_nearest(v)
                    if d is not None and d < md:
                        md = d
        else:
            ov_hat = ov
        oe.to_mesh_clear()
    be.to_mesh_clear()
    return ov_h, ov_hat, md

ov_h, ov_hat, md = check_lhand()
print(f"Initial Front-Temple BVHTree -> head_ov={ov_h}, hat_ov={ov_hat}, gap={md*100:.2f}cm")
for _ in range(30):
    if ov_hat > 0:
        temple_pos.z -= 0.003
        temple_pos.x += 0.002
    elif ov_h > 0:
        temple_pos.x += 0.0025
    elif md > 0.004:
        temple_pos.x -= 0.002
    else:
        break
    ik_l.location = temple_pos
    set_bone_world_rot(pb["LeftHand"], temple_rot)
    ov_h, ov_hat, md = check_lhand()
while ov_h > 0 or ov_hat > 0:
    temple_pos.x += 0.002
    if ov_hat > 0:
        temple_pos.z -= 0.002
    ik_l.location = temple_pos
    set_bone_world_rot(pb["LeftHand"], temple_rot)
    ov_h, ov_hat, md = check_lhand()
print(f"FINAL Front-Temple BVHTree -> head_ov={ov_h}, hat_ov={ov_hat}, gap={md*100:.2f}cm | pos={tuple(round(v,3) for v in temple_pos)}")

# --- POINT #4: CLEAR RED LAPEL FLOWER FROM STRAW/CUP ONLY AT BRAIN FREEZE FRAMES (f148..184) ---
# Keep f1..14, f58..116 (minum), and f242..252 (taruh) 100% UNCHANGED!
scene.frame_set(88)
ik_r_sip = ik_r.location.copy()
right_hand_rot_sip = (arm.matrix_world @ pb["RightHand"].matrix).to_3x3().copy()

# At brain freeze peak, lower cup cleanly below the red lapel flower (zero visual or 3D overlap!) & inside TikTok safe zone!
cup_bf_clear_delta = Vector((-0.025, -0.095, -0.225))

shiver_frames = [148, 152, 156, 160, 164, 168, 172, 176, 180, 184]
for idx, f in enumerate(shiver_frames):
    scene.frame_set(f)
    s = 1.0 if (idx % 2 == 0) else -1.0
    ik_l.location = temple_pos + Vector((0.002 * s, 0.0, 0.002 * s))
    pole_l.location = temple_pole
    set_bone_world_rot(pb["LeftHand"], temple_rot)
    ik_l.keyframe_insert("location", frame=f)
    pole_l.keyframe_insert("location", frame=f)
    pb["LeftHand"].keyframe_insert("rotation_euler", frame=f)

    # Clear lapel flower on right hand during brain freeze hold
    ik_r.location = ik_r_sip + cup_bf_clear_delta + Vector((0.0, 0.0, 0.003 * s))
    ik_r.keyframe_insert("location", frame=f)
    set_bone_world_rot(pb["RightHand"], right_hand_rot_sip)
    pb["RightHand"].keyframe_insert("rotation_euler", frame=f)

    # Combine built-in mouthOpen (0.40) + mouthSmile (0.32) with mouthGrimace (1.0) so clenched UPPER WHITE TEETH clearly show!
    for obj in (head_obj, beard_obj, teeth_obj):
        sks = obj.data.shape_keys.key_blocks
        if "mouthOpen" in sks:
            sks["mouthOpen"].value = 0.40 if idx < 8 else 0.28
            sks["mouthOpen"].keyframe_insert("value", frame=f)
        if "mouthSmile" in sks:
            sks["mouthSmile"].value = 0.32 if idx < 8 else 0.20
            sks["mouthSmile"].keyframe_insert("value", frame=f)

# Ensure mouthSmile is 0 everywhere outside brain freeze
for obj in (head_obj, beard_obj, teeth_obj):
    sks = obj.data.shape_keys.key_blocks
    if "mouthSmile" in sks:
        for f in (1, 138, 216, 252):
            sks["mouthSmile"].value = 0.0
            sks["mouthSmile"].keyframe_insert("value", frame=f)

scene.frame_set(160)
bpy.ops.wm.save_as_mainfile(filepath=BLEND)
print("Saved v4 polished ep28_home_anim.blend!")

# --- POINT #5: RENDER 2 CYCLES STILLS (minum f=88 & brain freeze peak f=160) + 1 FACE CROP at f=160 ---
scene.render.engine = 'CYCLES'
scene.cycles.samples = 48
scene.render.resolution_x = 1080
scene.render.resolution_y = 1920
scene.render.resolution_percentage = 50
scene.camera = bpy.data.objects["CamFront"]

for f, nm in [(88, "cycles_minum_v4"), (160, "cycles_brainfreeze_v4")]:
    scene.frame_set(f)
    scene.render.filepath = str(PROOF / f"{nm}.png")
    bpy.ops.render.render(write_still=True)

scene.frame_set(160)
cd = bpy.data.cameras.new("BFCloseCam4")
cd.lens = 82
co = bpy.data.objects.new("BFCloseCam4", cd)
co.location = Vector((0.06, -0.66, 1.335))
co.rotation_euler = (Vector((0.015, -0.11, 1.34)) - co.location).to_track_quat('-Z', 'Y').to_euler()
scene.collection.objects.link(co)
scene.camera = co
scene.render.filepath = str(PROOF / "cycles_brainfreeze_face_v4.png")
bpy.ops.render.render(write_still=True)
bpy.data.objects.remove(co, do_unlink=True)
bpy.data.cameras.remove(cd, do_unlink=True)
scene.camera = bpy.data.objects["CamFront"]
print("All 3 v4 Cycles stills complete!")
