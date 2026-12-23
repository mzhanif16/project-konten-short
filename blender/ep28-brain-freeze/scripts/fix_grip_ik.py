"""
Rebuilds hand & arm pose from scratch on ep28_home_cycles.blend WITHOUT modifying lighting, materials, camera, or face.
1. Cup placed in front of chest, slightly to character's RIGHT side (-X), rim at collarbone height, shortened straw inside lips.
2. Real IK (chain_count=2) on RightForeArm with relaxed elbow down at character's right side.
3. Exact palm-flush alignment + per-finger BVHTree cylinder-wrap solver (each finger & thumb curls right up to the glass with 0 overlap!).
4. Left hand relaxed on top of dining table (+X side), clearly separated.
5. Child Of constraint from CupRig -> Armature / RightHand.
"""

import math
from pathlib import Path

import bpy
from mathutils import Vector, Euler, Matrix
from mathutils.bvhtree import BVHTree

PROJ = Path("/Users/mzhanif/hnf/project-konten/blender/ep28-brain-freeze")
BLEND = str(PROJ / "ep28_home_cycles.blend")
PROOF = PROJ / "proof"
PROOF.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.open_mainfile(filepath=BLEND)
scene = bpy.context.scene
scene.render.resolution_x = 1080
scene.render.resolution_y = 1920
scene.render.resolution_percentage = 50
scene.cycles.samples = 36

arm = bpy.data.objects["Armature"]
pb = arm.pose.bones
rig = bpy.data.objects["CupRig"]
cup = bpy.data.objects["IcedCup"]
straw = bpy.data.objects["Straw"]
tbl = bpy.data.objects["DiningTable"]

# Clear previous constraints on arm bones & CupRig
for b in pb:
    for c in list(b.constraints):
        b.constraints.remove(c)
for c in list(rig.constraints):
    rig.constraints.remove(c)
for nm in ("IK_RightHand_Target", "IK_RightElbow_Pole", "IK_LeftHand_Target", "IK_LeftElbow_Pole"):
    if nm in bpy.data.objects:
        bpy.data.objects.remove(bpy.data.objects[nm], do_unlink=True)

# Reset ONLY arm/hand bones (keep seated legs, spine, head, lighting, materials, camera, face untouched!)
for b in pb:
    if any(k in b.name for k in ("Shoulder", "Arm", "ForeArm", "Hand")):
        b.rotation_mode = 'XYZ'
        b.rotation_euler = (0.0, 0.0, 0.0)
bpy.context.view_layer.update()

# 1. Measure collarbone, table top, and exact mouth center
r_sh_pos = arm.matrix_world @ pb["RightShoulder"].head
tbl_bb = [tbl.matrix_world @ Vector(c) for c in tbl.bound_box]
tbl_top_z = max(v.z for v in tbl_bb)

deps = bpy.context.evaluated_depsgraph_get()
teeth_eval = bpy.data.objects["Wolf3D_Teeth"].evaluated_get(deps)
t_verts = [teeth_eval.matrix_world @ v.co for v in teeth_eval.data.vertices]
mouth_center = Vector((
    sum(v.x for v in t_verts) / len(t_verts),
    min(v.y for v in t_verts),
    sum(v.z for v in t_verts) / len(t_verts) + 0.003,
))
print(f"Collarbone Z={r_sh_pos.z:.3f} | TableTop Z={tbl_top_z:.3f} | Mouth={tuple(round(v,3) for v in mouth_center)}")

# Place cup FIRST: in front of chest, slightly to character's RIGHT side (-X), rim at collarbone height
cup_center_z = r_sh_pos.z - 0.052
cup_world_pos = Vector((-0.068, -0.255, cup_center_z))
rig.location = cup_world_pos
rig.rotation_euler = (-0.06, 0.0, 0.0)
bpy.context.view_layer.update()

# Shorten & curve straw cleanly from dome lid 1.3 cm INSIDE lips
straw_target_world = mouth_center + Vector((0.0, 0.013, 0.0))
tip_local = rig.matrix_world.inverted() @ straw_target_world
bend_local = Vector((tip_local.x * 0.22, tip_local.y * 0.20, 0.102))
sc = straw.data
sc.splines.clear()
spl = sc.splines.new('BEZIER')
spl.bezier_points.add(2)
for bp, co in zip(spl.bezier_points, [Vector((0.0, 0.0, -0.045)), bend_local, tip_local]):
    bp.co = co
    bp.handle_left_type = 'AUTO'
    bp.handle_right_type = 'AUTO'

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

# Build Cup BVHTree once (cup is stationary during grip solve)
bpy.context.view_layer.update()
dg0 = bpy.context.evaluated_depsgraph_get()
cup_eval0 = cup.evaluated_get(dg0)
bm_cup0 = cup_eval0.to_mesh()
verts_c = [cup_eval0.matrix_world @ v.co for v in bm_cup0.vertices]
polys_c = [tuple(p.vertices) for p in bm_cup0.polygons]
bvh_cup = BVHTree.FromPolygons(verts_c, polys_c)
cup_eval0.to_mesh_clear()

def measure_bvh():
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    total_ov = 0
    min_skin_gap = 999.0
    for obj_name in ("Wolf3D_Body", "Wolf3D_Outfit_Top"):
        if obj_name not in bpy.data.objects:
            continue
        oe = bpy.data.objects[obj_name].evaluated_get(dg)
        bm = oe.to_mesh()
        vb = [oe.matrix_world @ v.co for v in bm.vertices]
        pb_polys = [tuple(p.vertices) for p in bm.polygons]
        bvh_b = BVHTree.FromPolygons(vb, pb_polys)
        total_ov += len(bvh_b.overlap(bvh_cup))
        if obj_name == "Wolf3D_Body":
            for v in vb:
                if v.x < 0.02 and v.z > 0.98 and v.y < -0.10:
                    _, _, _, d = bvh_cup.find_nearest(v)
                    if d is not None and d < min_skin_gap:
                        min_skin_gap = d
        oe.to_mesh_clear()
    return total_ov, min_skin_gap

# 2. REAL IK ON RIGHT ARM (chain_count=2 on RightForeArm)
ik_r = bpy.data.objects.new("IK_RightHand_Target", None)
# Start wrist close to right-rear wall of cup so palm sits flush against the -X side of the glass!
ik_r.location = cup_world_pos + Vector((-0.072, 0.055, -0.018))
scene.collection.objects.link(ik_r)

pole_r = bpy.data.objects.new("IK_RightElbow_Pole", None)
pole_r.location = Vector((-0.42, 0.14, cup_center_z - 0.30))
scene.collection.objects.link(pole_r)

c_ik_r = pb["RightForeArm"].constraints.new('IK')
c_ik_r.target = ik_r
c_ik_r.pole_target = pole_r
c_ik_r.chain_count = 2

best_ang, best_score = 0.0, -1e9
for deg in range(-180, 180, 10):
    c_ik_r.pole_angle = math.radians(deg)
    bpy.context.view_layer.update()
    elb = arm.matrix_world @ pb["RightForeArm"].head
    score = (-elb.x * 2.0) + (-elb.z * 2.5) + (elb.y * 0.8)
    if score > best_score:
        best_score = score
        best_ang = deg
c_ik_r.pole_angle = math.radians(best_ang)
bpy.context.view_layer.update()
elb_r = arm.matrix_world @ pb["RightForeArm"].head
print(f"Right IK pole_angle={best_ang} deg -> elbow={tuple(round(v,3) for v in elb_r)}")

def align_right_wrist():
    bpy.context.view_layer.update()
    wrist_w = arm.matrix_world @ pb["RightHand"].head
    forearm_dir = (wrist_w - (arm.matrix_world @ pb["RightForeArm"].head)).normalized()
    # Palm (+Z) faces inward (+X) straight toward cup wall; hand +Y points forward (-Y) along tangent of right wall!
    hand_y = Vector((0.20, -0.97, 0.06)).normalized()
    hand_y = (hand_y * 0.78 + forearm_dir * 0.22).normalized()
    palm_z = Vector((0.96, 0.28, 0.0)).normalized()
    thumb_x = Vector((0.0, 0.0, 1.0))
    set_bone_world_axes(pb["RightHand"], thumb_x, hand_y, palm_z)

def set_all_fingers_open():
    for fn in ("Index", "Middle", "Ring", "Pinky"):
        pb[f"RightHand{fn}1"].rotation_euler = (-0.15, 0.0, 0.0)
        pb[f"RightHand{fn}2"].rotation_euler = (0.0, 0.0, 0.0)
        pb[f"RightHand{fn}3"].rotation_euler = (0.0, 0.0, 0.0)
    # Open thumb slightly outward so palm positioning doesn't hit thumb first
    pb["RightHandThumb1"].rotation_euler = (-0.15, -0.30, 0.15)
    pb["RightHandThumb2"].rotation_euler = (-0.10, 0.0, 0.0)
    pb["RightHandThumb3"].rotation_euler = (0.0, 0.0, 0.0)

# STEP A: Fit PALM flush against right side of cup with fingers OPEN!
align_right_wrist()
set_all_fingers_open()
ov, gap = measure_bvh()
print(f"Step A (open hand) initial -> overlaps={ov}, gap={gap*100:.2f}cm")

# Move wrist inward/outward until palm clears cup with ~1-2 mm gap
for _ in range(40):
    if ov > 0:
        ik_r.location.x -= 0.0025
    elif gap > 0.003:
        ik_r.location.x += 0.0020
    else:
        break
    align_right_wrist()
    ov, gap = measure_bvh()
while ov > 0:
    ik_r.location.x -= 0.002
    align_right_wrist()
    ov, gap = measure_bvh()
print(f"Step A (palm flush) -> overlaps={ov}, gap={gap*100:.2f}cm | ik_r={tuple(round(v,3) for v in ik_r.location)}")

# STEP B: Wrap EACH finger (Index, Middle, Ring, Pinky) smoothly around the 4.4cm glass cylinder!
# Gradually increase curl t in [0..1] for each finger individually until right before overlap!
finger_targets = {
    "Index":  (0.32, 0.62, 0.50,  0.04),
    "Middle": (0.36, 0.68, 0.55,  0.00),
    "Ring":   (0.38, 0.70, 0.55, -0.02),
    "Pinky":  (0.36, 0.65, 0.50, -0.05),
}
for fn, (t1, t2, t3, tz) in finger_targets.items():
    last_good = (-0.10, 0.0, 0.0)
    for k in range(1, 25):
        frac = k / 24.0
        a1 = -0.10 + (t1 + 0.10) * frac
        a2 = t2 * frac
        a3 = t3 * frac
        pb[f"RightHand{fn}1"].rotation_euler = (a1, 0.0, tz * frac)
        pb[f"RightHand{fn}2"].rotation_euler = (a2, 0.0, 0.0)
        pb[f"RightHand{fn}3"].rotation_euler = (a3, 0.0, 0.0)
        ov_f, _ = measure_bvh()
        if ov_f > 0:
            # Back off to last_good!
            pb[f"RightHand{fn}1"].rotation_euler = (last_good[0], 0.0, tz * (k - 1) / 24.0)
            pb[f"RightHand{fn}2"].rotation_euler = (last_good[1], 0.0, 0.0)
            pb[f"RightHand{fn}3"].rotation_euler = (last_good[2], 0.0, 0.0)
            print(f"  {fn:6s} wrapped to frac={(k-1)/24.0:.2f} (a1={last_good[0]:.2f}, a2={last_good[1]:.2f}, a3={last_good[2]:.2f})")
            break
        last_good = (a1, a2, a3)
    else:
        print(f"  {fn:6s} wrapped to full 1.00 (a1={t1:.2f}, a2={t2:.2f}, a3={t3:.2f})")

# STEP C: Wrap THUMB smoothly onto the upper-inner/front-right side of glass until right before overlap!
last_thumb = ((-0.15, -0.30, 0.15), (-0.10, 0.0, 0.0), (0.0, 0.0, 0.0))
for k in range(1, 25):
    frac = k / 24.0
    th1 = (-0.15 + 0.55 * frac, -0.30 + 0.20 * frac, 0.15 + 0.25 * frac)
    th2 = (-0.10 + 0.52 * frac, 0.0, 0.0)
    th3 = (0.35 * frac, 0.0, 0.0)
    pb["RightHandThumb1"].rotation_euler = th1
    pb["RightHandThumb2"].rotation_euler = th2
    pb["RightHandThumb3"].rotation_euler = th3
    ov_t, _ = measure_bvh()
    if ov_t > 0:
        pb["RightHandThumb1"].rotation_euler = last_thumb[0]
        pb["RightHandThumb2"].rotation_euler = last_thumb[1]
        pb["RightHandThumb3"].rotation_euler = last_thumb[2]
        print(f"  Thumb  wrapped to frac={(k-1)/24.0:.2f}")
        break
    last_thumb = (th1, th2, th3)
else:
    print("  Thumb  wrapped to full 1.00")

ov_final, gap_final = measure_bvh()
print(f"FINAL RIGHT HAND BVHTree -> overlaps={ov_final}, min_skin_gap={gap_final*100:.2f}cm")

# 4. LEFT ARM IK — resting relaxed ON TOP OF dining table (+X side), clearly separated!
ik_l = bpy.data.objects.new("IK_LeftHand_Target", None)
ik_l.location = Vector((0.23, -0.26, tbl_top_z + 0.032))
scene.collection.objects.link(ik_l)

pole_l = bpy.data.objects.new("IK_LeftElbow_Pole", None)
pole_l.location = Vector((0.46, 0.06, tbl_top_z + 0.04))
scene.collection.objects.link(pole_l)

c_ik_l = pb["LeftForeArm"].constraints.new('IK')
c_ik_l.target = ik_l
c_ik_l.pole_target = pole_l
c_ik_l.chain_count = 2

best_ang_l, best_score_l = 0.0, -1e9
for deg in range(-180, 180, 10):
    c_ik_l.pole_angle = math.radians(deg)
    bpy.context.view_layer.update()
    elb = arm.matrix_world @ pb["LeftForeArm"].head
    score = (elb.x * 2.0) + (-elb.z * 2.0) + (elb.y * 0.8)
    if score > best_score_l:
        best_score_l = score
        best_ang_l = deg
c_ik_l.pole_angle = math.radians(best_ang_l)
bpy.context.view_layer.update()

# Align LeftHand palm FLAT DOWN (-Z world) resting gently on table
set_bone_world_axes(pb["LeftHand"], Vector((-1.0, 0.0, 0.0)), Vector((-0.25, -0.97, -0.02)), Vector((0.0, 0.0, -1.0)))
for fn in ("Index", "Middle", "Ring", "Pinky"):
    pb[f"LeftHand{fn}1"].rotation_euler = (0.18, 0.0, 0.0)
    pb[f"LeftHand{fn}2"].rotation_euler = (0.15, 0.0, 0.0)
    pb[f"LeftHand{fn}3"].rotation_euler = (0.08, 0.0, 0.0)
pb["LeftHandThumb1"].rotation_euler = (0.12, 0.20, -0.15)
pb["LeftHandThumb2"].rotation_euler = (0.10, 0.0, 0.0)
bpy.context.view_layer.update()

# Verify LeftHand bone heights against TableTop Z (ONLY left-hand bones, NOT feet!)
lh_min_z = min((arm.matrix_world @ pb[bn].tail).z for bn in ("LeftHand", "LeftHandIndex3", "LeftHandMiddle3", "LeftHandRing3", "LeftHandPinky3", "LeftHandThumb3"))
print(f"LeftHand bone min Z={lh_min_z:.3f} vs TableTop Z={tbl_top_z:.3f}")
if lh_min_z < tbl_top_z + 0.008:
    ik_l.location.z += (tbl_top_z + 0.012 - lh_min_z)
    bpy.context.view_layer.update()
    set_bone_world_axes(pb["LeftHand"], Vector((-1.0, 0.0, 0.0)), Vector((-0.25, -0.97, -0.02)), Vector((0.0, 0.0, -1.0)))

# 5. Add Child Of constraint from CupRig -> Armature / RightHand
co_con = rig.constraints.new('CHILD_OF')
co_con.target = arm
co_con.subtarget = "RightHand"
bpy.context.view_layer.update()
bone_mat = arm.matrix_world @ pb["RightHand"].matrix
co_con.inverse_matrix = bone_mat.inverted()
bpy.context.view_layer.update()

bpy.ops.wm.save_as_mainfile(filepath=BLEND)
print("Saved IK-rigged blend:", BLEND)

# 6. Render 3 close-up QA angles (Front, Side, Top) + Main Front shot!
def make_qa_cam(name, loc, target, lens=65):
    cd = bpy.data.cameras.new(name)
    cd.lens = lens
    co = bpy.data.objects.new(name, cd)
    co.location = loc
    co.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(co)
    return co, cd

target_pt = cup_world_pos + Vector((-0.02, 0.0, 0.00))
qa_cams = [
    ("grip_front", cup_world_pos + Vector((0.02, -0.42, 0.01)), target_pt, 65),
    ("grip_side",  cup_world_pos + Vector((-0.42, -0.05, 0.01)), target_pt, 65),
    ("grip_top",   cup_world_pos + Vector((-0.03, -0.10, 0.42)), target_pt, 65),
]
for nm, loc, tgt, ln in qa_cams:
    co, cd = make_qa_cam(nm, loc, tgt, ln)
    scene.camera = co
    scene.render.filepath = str(PROOF / f"{nm}.png")
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(co, do_unlink=True)
    bpy.data.cameras.remove(cd, do_unlink=True)

scene.camera = bpy.data.objects["CamFront"]
scene.render.filepath = str(PROOF / "cycles_front_v4.png")
bpy.ops.render.render(write_still=True)
print("All 4 grip QA renders complete!")
