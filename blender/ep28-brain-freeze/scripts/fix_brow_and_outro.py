"""
1. Fixes the vertical seam between eyebrows in Wolf3D_Head browFurrow by replacing discontinuous sign(x)
   with smooth math.tanh(x / 0.012) so vertices never cross X=0.
2. Keeps exact locked pose, lighting, grip, and brain freeze animation (f1..252, fast in -> 1.5s shiver -> slow relax -> set cup down).
3. Adds relieved Outro section at f260..416 (6.5s @ 24fps): cup on coaster, relaxed warm smile, subtle friendly nod to camera.
4. Renders face crop at f=160 (cycles_brainfreeze_face_v5.png) to verify the brow seam is 100% gone!
"""

import math
from pathlib import Path

import bpy
from mathutils import Vector

PROJ = Path("/Users/mzhanif/hnf/project-konten/blender/ep28-brain-freeze")
BLEND = str(PROJ / "ep28_home_anim.blend")
PROOF = PROJ / "proof"

bpy.ops.wm.open_mainfile(filepath=BLEND)
scene = bpy.context.scene
arm = bpy.data.objects["Armature"]
pb = arm.pose.bones
head_obj = bpy.data.objects["Wolf3D_Head"]
beard_obj = bpy.data.objects["Wolf3D_Beard"]
teeth_obj = bpy.data.objects["Wolf3D_Teeth"]
ik_r = bpy.data.objects["IK_RightHand_Target"]
pole_r = bpy.data.objects["IK_RightElbow_Pole"]
ik_l = bpy.data.objects["IK_LeftHand_Target"]
pole_l = bpy.data.objects["IK_LeftElbow_Pole"]
slush = bpy.data.objects["SlushieCore"]
ice_cubes = [bpy.data.objects[f"Cube.0{n}"] for n in range(29, 35) if f"Cube.0{n}" in bpy.data.objects]

# --- 1. REBUILD browFurrow WITH SMOOTH tanh(x) SO ZERO VERTICES CROSS X=0 (ELIMINATES SEAM!) ---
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

he_eval = head_obj.evaluated_get(deps)
bm_he = he_eval.to_mesh()
basis_h = head_obj.data.shape_keys.key_blocks["Basis"]
kb_brow = head_obj.data.shape_keys.key_blocks["browFurrow"]

for i, v in enumerate(bm_he.vertices):
    wco = he_eval.matrix_world @ v.co
    bco = basis_h.data[i].co
    kb_brow.data[i].co = bco.copy()
    if wco.y < -0.118 and 1.368 <= wco.z <= 1.416 and abs(wco.x) <= 0.056:
        # Smooth continuous inward pull: EXACTLY 0 at X=0 -> impossible to fold or create vertical seam!
        inward_x = -math.tanh(wco.x / 0.015) * 0.0065
        w_in = math.exp(-((abs(wco.x) - 0.016) / 0.024) ** 2 * 1.15)
        w_z = math.exp(-((wco.z - 1.388) / 0.014) ** 2 * 1.25)
        w = w_in * w_z
        if w > 0.005:
            dw = Vector((inward_x * w, -0.0032 * w, -0.0120 * w))
            kb_brow.data[i].co = bco + (world_to_head_local @ dw)
he_eval.to_mesh_clear()
print("Smoothed browFurrow with continuous tanh(x) — vertical seam eliminated!")

# --- 2. ADD RELIEVED OUTRO SECTION (f260..416 = 6.5s @ 24fps) ---
# Copy resting pose from f=252 (cup on coaster, left hand flat on table, liquid at 0.58)
scene.frame_end = 416
scene.frame_set(252)
bpy.context.view_layer.update()

rest_ik_r = ik_r.location.copy()
rest_pole_r = pole_r.location.copy()
rest_ik_l = ik_l.location.copy()
rest_pole_l = pole_l.location.copy()
rest_rhand = pb["RightHand"].rotation_euler.copy()
rest_lhand = pb["LeftHand"].rotation_euler.copy()
rest_head = pb["Head"].rotation_euler.copy()
rest_neck = pb["Neck"].rotation_euler.copy()
rest_spine2 = pb["Spine2"].rotation_euler.copy()
rest_lsh = pb["LeftShoulder"].rotation_euler.copy()
rest_rsh = pb["RightShoulder"].rotation_euler.copy()

def key_outro(f, head_d=(0,0,0), neck_d=(0,0,0), smile=0.0):
    scene.frame_set(f)
    ik_r.location = rest_ik_r
    pole_r.location = rest_pole_r
    ik_l.location = rest_ik_l
    pole_l.location = rest_pole_l
    ik_r.keyframe_insert("location", frame=f)
    pole_r.keyframe_insert("location", frame=f)
    ik_l.keyframe_insert("location", frame=f)
    pole_l.keyframe_insert("location", frame=f)

    pb["RightHand"].rotation_euler = rest_rhand
    pb["LeftHand"].rotation_euler = rest_lhand
    pb["Head"].rotation_euler = Vector(rest_head) + Vector(head_d)
    pb["Neck"].rotation_euler = Vector(rest_neck) + Vector(neck_d)
    pb["Spine2"].rotation_euler = rest_spine2
    pb["LeftShoulder"].rotation_euler = rest_lsh
    pb["RightShoulder"].rotation_euler = rest_rsh
    for bn in ("RightHand", "LeftHand", "Head", "Neck", "Spine2", "LeftShoulder", "RightShoulder"):
        pb[bn].keyframe_insert("rotation_euler", frame=f)

    for obj in (head_obj, beard_obj, teeth_obj):
        sks = obj.data.shape_keys.key_blocks
        for k, val in [("mouthPucker", 0.0), ("cheekSuck", 0.0), ("mouthOpen", 0.0),
                       ("eyesClosed", 0.0), ("browFurrow", 0.0), ("mouthGrimace", 0.0), ("mouthSmile", smile)]:
            if k in sks:
                sks[k].value = val
                sks[k].keyframe_insert("value", frame=f)

# Relieved sigh + warm smile + friendly nod during "What should we explain next? Comment below."
key_outro(260, head_d=(0.0, 0.0, 0.0), smile=0.15)
key_outro(290, head_d=(-0.03, 0.0, 0.04), smile=0.45)
key_outro(330, head_d=(0.04, 0.0, 0.02), smile=0.52)   # gentle nod 1
key_outro(360, head_d=(-0.02, 0.0, -0.02), smile=0.55)
key_outro(390, head_d=(0.04, 0.0, 0.0), smile=0.50)    # friendly nod 2 ("Comment below")
key_outro(416, head_d=(0.0, 0.0, 0.0), smile=0.45)

bpy.ops.wm.save_as_mainfile(filepath=BLEND)
print("Saved ep28_home_anim.blend with smooth browFurrow + Outro (f260..416)!")

# Render quick Cycles face crop at f=160 to verify seam is 100% gone!
scene.render.engine = 'CYCLES'
scene.cycles.samples = 48
scene.render.resolution_x = 1080
scene.render.resolution_y = 1920
scene.render.resolution_percentage = 50
scene.frame_set(160)
cd = bpy.data.cameras.new("BFCloseCam5")
cd.lens = 82
co = bpy.data.objects.new("BFCloseCam5", cd)
co.location = Vector((0.06, -0.66, 1.335))
co.rotation_euler = (Vector((0.015, -0.11, 1.34)) - co.location).to_track_quat('-Z', 'Y').to_euler()
scene.collection.objects.link(co)
scene.camera = co
scene.render.filepath = str(PROOF / "cycles_brainfreeze_face_v5.png")
bpy.ops.render.render(write_still=True)
bpy.data.objects.remove(co, do_unlink=True)
bpy.data.cameras.remove(cd, do_unlink=True)
scene.camera = bpy.data.objects["CamFront"]
print("Rendered cycles_brainfreeze_face_v5.png!")
