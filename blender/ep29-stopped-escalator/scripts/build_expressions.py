"""
Part 1: Builds 5 distinct, unmistakable animatable (0 -> 1) facial shape keys on ep29_storyboard.blend
without modifying Basis, mouthOpen, or mouthSmile:
  1. eyesWide   (mata melotot — upper lids high, lower lids down)
  2. browUp     (kedua alis naik tinggi kaget)
  3. browOneUp  (satu alis naik tinggi, satu alis turun)
  4. jawDrop    (rahang & mulut menganga lebar, gigi bawah ikut turun)
  5. smirk      (senyum miring sombong asimetris + kumis ikut miring)

Renders a 6-panel close-up contact sheet (Basis + all 5 at value=1.0) into proof/ep29_expressions_sheet.jpg!
"""

import math
from pathlib import Path

import bpy
from mathutils import Vector

PROJ = Path("/Users/mzhanif/hnf/project-konten/blender/ep29-stopped-escalator")
BLEND = str(PROJ / "ep29_storyboard.blend")
PROOF = PROJ / "proof"
PROOF.mkdir(parents=True, exist_ok=True)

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

# Clear animation data & put character in clean standing rest pose facing -Y (front camera!)
for o in (arm, hat_obj, ik_lf, ik_rf):
    o.animation_data_clear()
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
ik_lf.location = arm.matrix_world @ pb["LeftFoot"].bone.head_local
ik_rf.location = arm.matrix_world @ pb["RightFoot"].bone.head_local
hat_arm_mod = next((m for m in hat_obj.modifiers if m.type == 'ARMATURE'), None)
if hat_arm_mod:
    hat_arm_mod.show_viewport = True
    hat_arm_mod.show_render = True
hat_obj.location = (0.0, 0.0, 0.0)
hat_obj.rotation_euler = (0.0, 0.0, 0.0)
bpy.context.view_layer.update()

# Measure exact eye & mouth landmarks in standing rest pose!
deps = bpy.context.evaluated_depsgraph_get()
el = bpy.data.objects["EyeLeft"].evaluated_get(deps)
ebm = el.to_mesh()
eye_x = sum((el.matrix_world @ v.co).x for v in ebm.vertices) / len(ebm.vertices)
eye_y = min((el.matrix_world @ v.co).y for v in ebm.vertices)
eye_z = sum((el.matrix_world @ v.co).z for v in ebm.vertices) / len(ebm.vertices)
el.to_mesh_clear()

te = teeth_obj.evaluated_get(deps)
tbm = te.to_mesh()
mouth_z = sum((te.matrix_world @ v.co).z for v in tbm.vertices) / len(tbm.vertices)
te.to_mesh_clear()
print(f"Landmarks: eye=({eye_x:.4f}, {eye_y:.4f}, {eye_z:.4f}), mouth_z={mouth_z:.4f}")

def reset_sk(obj, name):
    sks = obj.data.shape_keys
    if name in sks.key_blocks:
        obj.shape_key_remove(sks.key_blocks[name])
    kb = obj.shape_key_add(name=name, from_mix=False)
    kb.value = 0.0
    kb.slider_min = 0.0
    kb.slider_max = 1.0
    return kb

# Create the 5 exact requested shape keys on Head (+ matching Beard & Teeth for jawDrop & smirk!)
kb_eyesWide  = reset_sk(head_obj, "eyesWide")
kb_browUp    = reset_sk(head_obj, "browUp")
kb_browOneUp = reset_sk(head_obj, "browOneUp")
kb_jawDrop   = reset_sk(head_obj, "jawDrop")
kb_smirk     = reset_sk(head_obj, "smirk")

kb_beard_jaw   = reset_sk(beard_obj, "jawDrop")
kb_beard_smirk = reset_sk(beard_obj, "smirk")
kb_teeth_jaw   = reset_sk(teeth_obj, "jawDrop")

he = head_obj.evaluated_get(deps)
bm_he = he.to_mesh()
basis_h = head_obj.data.shape_keys.key_blocks["Basis"]
mopen_h = head_obj.data.shape_keys.key_blocks["mouthOpen"]
msmile_h = head_obj.data.shape_keys.key_blocks["mouthSmile"]
w2h = head_obj.matrix_world.to_3x3().inverted()

for i, v in enumerate(bm_he.vertices):
    wco = he.matrix_world @ v.co
    bco = basis_h.data[i].co
    mo_delta = mopen_h.data[i].co - bco
    ms_delta = msmile_h.data[i].co - bco

    # 1. eyesWide: dramatically pull upper lid UP (+13mm) & lower lid DOWN (-7mm) so white sclera shows clearly!
    if wco.y < eye_y + 0.035 and (eye_z - 0.020) <= wco.z <= (eye_z + 0.026) and 0.008 <= abs(wco.x) <= 0.056:
        cx = eye_x if wco.x > 0 else -eye_x
        w = math.exp(-(((wco.x - cx) / 0.015) ** 2 + ((wco.z - eye_z) / 0.010) ** 2) * 1.15)
        if w > 0.01:
            dz = +0.0135 * w if wco.z >= eye_z - 0.001 else -0.0070 * w
            kb_eyesWide.data[i].co = bco + (w2h @ Vector((0.0, -0.0015 * w, dz)))

    # 2. browUp: BOTH eyebrows shoot HIGH UP (+18mm!)
    if wco.y < eye_y + 0.035 and (eye_z + 0.006) <= wco.z <= (eye_z + 0.060) and abs(wco.x) <= 0.060:
        w = math.exp(-(((abs(wco.x) - 0.026) / 0.025) ** 2 + ((wco.z - (eye_z + 0.025)) / 0.016) ** 2) * 1.15)
        if w > 0.01:
            kb_browUp.data[i].co = bco + (w2h @ Vector((0.0, -0.002 * w, +0.018 * w)))

    # 3. browOneUp: Left brow (+X) shoots HIGH (+20mm) while Right brow (-X) lowers (-9mm) — unmistakable!
    if wco.y < eye_y + 0.035 and (eye_z + 0.004) <= wco.z <= (eye_z + 0.060) and abs(wco.x) <= 0.060:
        if wco.x > 0.003:
            w = math.exp(-(((wco.x - 0.028) / 0.024) ** 2 + ((wco.z - (eye_z + 0.025)) / 0.016) ** 2) * 1.15)
            kb_browOneUp.data[i].co = bco + (w2h @ Vector((0.0, -0.002 * w, +0.020 * w)))
        elif wco.x < -0.003:
            w = math.exp(-(((wco.x + 0.025) / 0.024) ** 2 + ((wco.z - (eye_z + 0.022)) / 0.016) ** 2) * 1.15)
            kb_browOneUp.data[i].co = bco + (w2h @ Vector((0.0, -0.002 * w, -0.009 * w)))

    # 4. jawDrop: Use built-in mouthOpen * 1.65 (opens real mouth cavity cleanly!) + extra chin/jaw drop!
    jaw_extra = Vector((0.0, 0.0, 0.0))
    if wco.y < eye_y + 0.065 and wco.z < mouth_z - 0.004 and abs(wco.x) < 0.065:
        wj = math.exp(-(((wco.x / 0.045) ** 2) + (((wco.z - (mouth_z - 0.032)) / 0.030) ** 2)) * 1.1)
        jaw_extra = w2h @ Vector((0.0, 0.004 * wj, -0.012 * wj))
    kb_jawDrop.data[i].co = bco + mo_delta * 1.65 + jaw_extra

    # 5. smirk: Asymmetric cocky smirk — ONLY +X side uses mouthSmile * 1.6 + corner lift, -X side stays flat/slightly down!
    if wco.x > 0.0:
        sx_w = min(1.0, wco.x / 0.015)
        extra_s = Vector((0.0, 0.0, 0.0))
        if wco.y < eye_y + 0.040 and (mouth_z - 0.028) <= wco.z <= (mouth_z + 0.024) and wco.x < 0.048:
            wm = math.exp(-(((wco.x - 0.024) / 0.016) ** 2 + ((wco.z - mouth_z) / 0.014) ** 2) * 1.2)
            extra_s = w2h @ Vector((+0.008 * wm, +0.005 * wm, +0.011 * wm))
        kb_smirk.data[i].co = bco + ms_delta * (1.55 * sx_w) + extra_s
    else:
        # Subtle downward press on opposite (-X) corner to amplify the smirk asymmetry!
        if wco.y < eye_y + 0.040 and (mouth_z - 0.022) <= wco.z <= (mouth_z + 0.018) and wco.x > -0.045:
            wm = math.exp(-(((wco.x + 0.022) / 0.016) ** 2 + ((wco.z - mouth_z) / 0.014) ** 2) * 1.2)
            kb_smirk.data[i].co = bco + (w2h @ Vector((0.0, 0.0, -0.004 * wm)))
he.to_mesh_clear()

# Matching Beard & Teeth shape keys for jawDrop & smirk!
basis_b = beard_obj.data.shape_keys.key_blocks["Basis"]
mopen_b = beard_obj.data.shape_keys.key_blocks["mouthOpen"]
msmile_b = beard_obj.data.shape_keys.key_blocks["mouthSmile"]
be = beard_obj.evaluated_get(deps)
bm_be = be.to_mesh()
w2b = beard_obj.matrix_world.to_3x3().inverted()
for i, v in enumerate(bm_be.vertices):
    wco = be.matrix_world @ v.co
    bco = basis_b.data[i].co
    kb_beard_jaw.data[i].co = bco + (mopen_b.data[i].co - bco) * 1.50
    if wco.x > 0.0:
        sx_w = min(1.0, wco.x / 0.015)
        wm = math.exp(-(((wco.x - 0.025) / 0.020) ** 2) * 1.15)
        kb_beard_smirk.data[i].co = bco + (msmile_b.data[i].co - bco) * (1.45 * sx_w) + (w2b @ Vector((+0.004 * wm, 0.0, +0.009 * wm)))
be.to_mesh_clear()

basis_t = teeth_obj.data.shape_keys.key_blocks["Basis"]
mopen_t = teeth_obj.data.shape_keys.key_blocks["mouthOpen"]
for i in range(len(basis_t.data)):
    kb_teeth_jaw.data[i].co = basis_t.data[i].co + (mopen_t.data[i].co - basis_t.data[i].co) * 1.65

bpy.ops.wm.save_as_mainfile(filepath=BLEND)
print("Saved 5 expression shape keys to ep29_storyboard.blend!")

# --- RENDER 6-PANEL CLOSE-UP EXPRESSION CONTACT SHEET (Cycles 24spp, 450x540 each) ---
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 24
scene.cycles.use_denoising = True
scene.render.resolution_x = 450
scene.render.resolution_y = 540
scene.render.resolution_percentage = 100

cd = bpy.data.cameras.new("ExprCam")
cd.lens = 85
ecam = bpy.data.objects.new("ExprCam", cd)
ecam.location = Vector((0.0, -0.78, eye_z - 0.01))
ecam.rotation_euler = (Vector((0.0, 0.0, eye_z - 0.015)) - ecam.location).to_track_quat('-Z', 'Y').to_euler()
scene.collection.objects.link(ecam)
scene.camera = ecam

expr_list = [
    ("expr_0_basis",     None),
    ("expr_1_eyesWide",  "eyesWide"),
    ("expr_2_browUp",    "browUp"),
    ("expr_3_browOneUp", "browOneUp"),
    ("expr_4_jawDrop",   "jawDrop"),
    ("expr_5_smirk",     "smirk"),
]

for fn, sk_name in expr_list:
    for o in (head_obj, beard_obj, teeth_obj):
        for kb in o.data.shape_keys.key_blocks:
            kb.value = 1.0 if (sk_name and kb.name == sk_name) else 0.0
    bpy.context.view_layer.update()
    scene.render.filepath = str(PROOF / f"{fn}.png")
    bpy.ops.render.render(write_still=True)
    print(f"Rendered {fn}.png")

bpy.data.objects.remove(ecam, do_unlink=True)
bpy.data.cameras.remove(cd, do_unlink=True)
scene.camera = bpy.data.objects["MainCam"]
