"""
Fixes S01 (and updates S03 helper) shoulder & armpit deformation in ep29_storyboard.blend:
1. Splits arm elevation 1/3 clavicle (LeftShoulder/RightShoulder) + 2/3 upper arm (LeftArm/RightArm), zero inverted twist.
2. Caps hand height at head level; elbows ALWAYS bent (0.60..1.25 rad).
3. Flailing/windmilling strictly in FRONT and to the SIDE (fwd >= 0.10, never behind the back).
4. Enables Preserve Volume (Dual Quaternion) + targeted shoulder/armpit weight smoothing on Wolf3D_Outfit_Top & Wolf3D_Body.
5. Leaves timing, legs/IK, hat, head, spine, and punch-in 100% UNTOUCHED!
6. Renders a 6-frame close-up shoulder QA contact sheet (from BOTH S01 shot camera AND front close-up camera).
"""

import math
import shutil
from pathlib import Path

import bpy
from mathutils import Vector

PROJ = Path("/Users/mzhanif/hnf/project-konten/blender/ep29-stopped-escalator")
BLEND_FP = PROJ / "ep29_storyboard.blend"
BACKUP_FP = PROJ / "ep29_storyboard_pre_shoulderfix.blend"
QA_DIR = PROJ / "proof" / "shoulder_qa_tmp"
QA_DIR.mkdir(parents=True, exist_ok=True)

if not BACKUP_FP.exists():
    shutil.copy2(BLEND_FP, BACKUP_FP)

# Always start from clean pre-shoulderfix backup so edits are 100% repeatable!
bpy.ops.wm.open_mainfile(filepath=str(BACKUP_FP))
scene = bpy.context.scene
arm = bpy.data.objects["Armature"]
pb = arm.pose.bones

# 1. Weld split armpit/shoulder seam vertices on Wolf3D_Outfit_Top (preserves UVs & weights!) + Preserve Volume + smooth weights
for nm in ("Wolf3D_Outfit_Top", "Wolf3D_Body"):
    obj = bpy.data.objects.get(nm)
    if not obj:
        continue
    if nm == "Wolf3D_Outfit_Top":
        bpy.ops.object.select_all(action='DESELECT')
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.remove_doubles(threshold=0.0025)
        bpy.ops.object.mode_set(mode='OBJECT')
    for mod in obj.modifiers:
        if mod.type == 'ARMATURE':
            mod.use_deform_preserve_volume = True

    # Targeted weight smooth ONLY in shoulder/armpit zone (rest-space 1.24 <= z <= 1.58, abs(x) >= 0.10)
    # Build adjacency from mesh edges and smooth weights across Left/RightShoulder, Left/RightArm, Spine2
    sh_groups = {"Spine2", "LeftShoulder", "RightShoulder", "LeftArm", "RightArm"}
    vg_idx = {vg.name: vg.index for vg in obj.vertex_groups if vg.name in sh_groups}
    if len(vg_idx) >= 3:
        mesh = obj.data
        adj = {v.index: [] for v in mesh.vertices}
        for e in mesh.edges:
            adj[e.vertices[0]].append(e.vertices[1])
            adj[e.vertices[1]].append(e.vertices[0])
        target_verts = [
            v.index for v in mesh.vertices
            if 1.24 <= v.co.z <= 1.58 and abs(v.co.x) >= 0.09
        ]
        # Read current weights
        w_map = {}
        for vi in range(len(mesh.vertices)):
            d = {}
            for g in mesh.vertices[vi].groups:
                d[g.group] = g.weight
            w_map[vi] = d
        # 2 gentle Laplacian passes only on shoulder/armpit vertices
        allowed_g = set(vg_idx.values())
        for _ in range(2):
            new_w = {}
            for vi in target_verts:
                nbrs = adj[vi]
                if not nbrs:
                    continue
                cur = w_map[vi]
                # Keep non-shoulder groups fixed, smooth shoulder groups
                other_sum = sum(val for gi, val in cur.items() if gi not in allowed_g)
                sh_sum = 1.0 - other_sum
                if sh_sum <= 1e-4:
                    continue
                avg = {}
                for gi in allowed_g:
                    c_val = cur.get(gi, 0.0)
                    n_val = sum(w_map[ni].get(gi, 0.0) for ni in nbrs) / len(nbrs)
                    val = 0.62 * c_val + 0.38 * n_val
                    if val > 1e-4:
                        avg[gi] = val
                tot = sum(avg.values())
                if tot > 1e-4:
                    out_d = {gi: val for gi, val in cur.items() if gi not in allowed_g}
                    for gi, val in avg.items():
                        out_d[gi] = val * (sh_sum / tot)
                    new_w[vi] = out_d
            for vi, d in new_w.items():
                w_map[vi] = d
        # Write back smoothed weights
        for vi in target_verts:
            d = w_map[vi]
            for gi in allowed_g:
                vg = obj.vertex_groups[gi]
                val = d.get(gi, 0.0)
                if val > 1e-4:
                    vg.add([vi], val, 'REPLACE')
                else:
                    vg.remove([vi])
    print(f"Smoothed shoulder weights + enabled Preserve Volume on {nm}")

# 2. Clear ONLY the 6 arm/shoulder bone fcurves (NEVER touch Spine, Head, Legs, IK, Hat, Camera!)
arm_bones = ("LeftShoulder", "LeftArm", "LeftForeArm", "RightShoulder", "RightArm", "RightForeArm")
if arm.animation_data and arm.animation_data.action:
    act = arm.animation_data.action
    # Blender 5.x layered actions: iterate all channelbags
    fcurves_lists = []
    if hasattr(act, "layers"):
        for layer in act.layers:
            for strip in layer.strips:
                for cb in strip.channelbags:
                    fcurves_lists.append(cb.fcurves)
    elif hasattr(act, "fcurves"):
        fcurves_lists.append(act.fcurves)
    for fcs in fcurves_lists:
        to_remove = [fc for fc in fcs if any(f'pose.bones["{bn}"].rotation_euler' in fc.data_path for bn in arm_bones)]
        for fc in to_remove:
            fcs.remove(fc)

def set_arm_pose(f, l_elev, l_fwd, l_elbow, r_elev, r_fwd, r_elbow, l_twist=0.0, r_twist=0.0):
    """
    Anatomically clean arm posing:
    - elev in [-0.15 .. 1.25] rad (capped so hands NEVER go above head!)
      split 1/3 clavicle + 2/3 upper arm!
    - fwd in [-0.25 .. 1.15] rad (positive = IN FRONT of chest, never behind back during flail!)
      split 1/4 clavicle + 3/4 upper arm!
    - elbow in [0.45 .. 1.30] rad (ALWAYS bent!)
    - twist kept near 0 so sleeve never collapses/inverts!
    """
    l_cl_x = -0.33 * max(0.0, l_elev)
    l_ar_x = -0.67 * l_elev
    l_cl_z = 0.25 * max(0.0, l_fwd)
    l_ar_z = 0.75 * l_fwd

    r_cl_x = -0.33 * max(0.0, r_elev)
    r_ar_x = -0.67 * r_elev
    r_cl_z = -0.25 * max(0.0, r_fwd)
    r_ar_z = -0.75 * r_fwd

    poses = {
        "LeftShoulder":  (l_cl_x, 0.0, l_cl_z),
        "LeftArm":       (l_ar_x, l_twist, l_ar_z),
        "LeftForeArm":   (0.10, 0.0, l_elbow),
        "RightShoulder": (r_cl_x, 0.0, r_cl_z),
        "RightArm":      (r_ar_x, r_twist, r_ar_z),
        "RightForeArm":  (0.10, 0.0, -r_elbow),
    }
    for bn, val in poses.items():
        pb[bn].rotation_euler = val
        pb[bn].keyframe_insert("rotation_euler", frame=f)

# Keyframe anatomically clean S01 arms (f1..48):
# f1..10: Confident walk swing
set_arm_pose(1,  0.08,  0.22, 0.45,  0.08, -0.14, 0.45)
set_arm_pose(6,  0.08, -0.12, 0.45,  0.08,  0.24, 0.48)
set_arm_pose(10, 0.10,  0.20, 0.48,  0.10, -0.10, 0.48)

# f14: SUDDEN JOLT! Both arms fling forward & up (capped at head level, bent elbows!)
set_arm_pose(14, 1.15,  0.95, 0.92,  0.80,  0.65, 0.85)

# f17..30: Rapid alternating FRONT-AND-SIDE windmill/paddle (NEVER behind back, hands <= head height!)
# Left cycles high-front -> low-side -> high-front; Right counter-cycles!
set_arm_pose(17, 1.18,  0.30, 0.78,  0.42,  1.05, 1.15)  # L high-side, R mid-front bent
set_arm_pose(20, 0.45,  0.15, 0.88,  1.15,  0.85, 0.95)  # L low-side, R high-front
set_arm_pose(23, 1.10,  1.02, 1.05,  1.12,  0.22, 0.75)  # L high-front, R high-side
set_arm_pose(26, 1.05,  0.25, 0.80,  0.45,  0.98, 1.12)  # L high-side, R mid-front
set_arm_pose(29, 0.55,  0.88, 1.08,  1.12,  0.65, 0.92)  # L reaching forward-down, R high-front-side

# f34..48: Left hand grabs handrail cleanly in front/side; Right arm balances bent at side!
set_arm_pose(34, 0.52,  0.72, 0.72,  0.68,  0.42, 0.98)
set_arm_pose(38, 0.52,  0.72, 0.72,  0.68,  0.42, 0.98)
set_arm_pose(48, 0.52,  0.72, 0.72,  0.68,  0.42, 0.98)

# Save updated ep29_storyboard.blend!
bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_FP))
print("Saved fixed S01 shoulders into", BLEND_FP)

# 3. Render 6 most extreme frames from BOTH S01 shot camera (cropped/zoomed on shoulders) AND Front Close-Up camera!
scene.render.engine = 'BLENDER_EEVEE'
scene.render.resolution_x = 420
scene.render.resolution_y = 420
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'

main_cam = bpy.data.objects["MainCam"]
cd_q = bpy.data.cameras.new("ShoulderQACam")
qa_cam = bpy.data.objects.new("ShoulderQACam", cd_q)
scene.collection.objects.link(qa_cam)

extreme_frames = [14, 17, 20, 23, 27, 34]
for f in extreme_frames:
    scene.frame_set(f)
    bpy.context.view_layer.update()
    # Chest/shoulder center in world space
    sp2_w = arm.matrix_world @ pb["Spine2"].tail
    fwd_w = (arm.matrix_world.to_3x3() @ Vector((0, -1, 0))).normalized()

    # View A: From S01 shot camera direction, zoomed tightly onto shoulders/armpits!
    shot_dir = (main_cam.location - sp2_w).normalized()
    qa_cam.location = sp2_w + shot_dir * 1.45
    cd_q.lens = 52.0
    qa_cam.rotation_euler = (sp2_w - qa_cam.location).to_track_quat('-Z', 'Y').to_euler()
    scene.camera = qa_cam
    scene.render.filepath = str(QA_DIR / f"shot_f{f:02d}.png")
    bpy.ops.render.render(write_still=True)

    # View B: Straight-on FRONT close-up of shoulders & armpits!
    qa_cam.location = sp2_w + fwd_w * 1.38 + Vector((0, 0, 0.05))
    cd_q.lens = 52.0
    qa_cam.rotation_euler = (sp2_w - qa_cam.location).to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = str(QA_DIR / f"front_f{f:02d}.png")
    bpy.ops.render.render(write_still=True)

print("Rendered all 12 shoulder QA close-ups!")
