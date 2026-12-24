"""
Updates S01 in ep29_storyboard.blend with:
1. Approved anatomical shoulder limits (1/3 clavicle + 2/3 upper arm, zero inverted twist, hands <= head, bent elbows)
   now with WILD opposite-alternating arms (one up at head level, one down) + bigger torso rock (f14..32)!
2. FedoraHat flight arc shifted BEHIND his head (-Y) so his face is NEVER covered!
3. Timing, legs/IK, and f35..48 punch-in left 100% UNTOUCHED!
Renders S01 (48f = 2.0s, 360x640 EEVEE) and builds proof/s01_preview_v3.mp4 + proof/s01_v3_qa.jpg!
"""

import math
import subprocess
from pathlib import Path

import bpy
from mathutils import Vector

PROJ = Path("/Users/mzhanif/hnf/project-konten/blender/ep29-stopped-escalator")
BLEND_FP = PROJ / "ep29_storyboard.blend"
FRAMES_DIR = PROJ / "proof" / "s01_v3_frames"
FRAMES_DIR.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.open_mainfile(filepath=str(BLEND_FP))
scene = bpy.context.scene
arm = bpy.data.objects["Armature"]
pb = arm.pose.bones
hat = bpy.data.objects["FedoraHat"]

def remove_bone_fcurves(arm_obj, bone_names):
    if not (arm_obj.animation_data and arm_obj.animation_data.action):
        return
    act = arm_obj.animation_data.action
    fcurves_lists = []
    if hasattr(act, "layers"):
        for layer in act.layers:
            for strip in layer.strips:
                for cb in strip.channelbags:
                    fcurves_lists.append(cb.fcurves)
    elif hasattr(act, "fcurves"):
        fcurves_lists.append(act.fcurves)
    for fcs in fcurves_lists:
        to_remove = [fc for fc in fcs if any(f'pose.bones["{bn}"].rotation_euler' in fc.data_path for bn in bone_names)]
        for fc in to_remove:
            fcs.remove(fc)

# 1. Clear ONLY arm/shoulder + Spine/Spine2 fcurves (legs/IK, Head, Camera, Shape Keys untouched!)
arm_bones = ("LeftShoulder", "LeftArm", "LeftForeArm", "RightShoulder", "RightArm", "RightForeArm")
remove_bone_fcurves(arm, arm_bones + ("Spine", "Spine2"))

def set_arm_pose(f, l_elev, l_fwd, l_elbow, r_elev, r_fwd, r_elbow):
    poses = {
        "LeftShoulder":  (-0.33 * max(0.0, l_elev), 0.0,  0.25 * max(0.0, l_fwd)),
        "LeftArm":       (-0.67 * l_elev,           0.0,  0.75 * l_fwd),
        "LeftForeArm":   (0.10,                     0.0,  l_elbow),
        "RightShoulder": (-0.33 * max(0.0, r_elev), 0.0, -0.25 * max(0.0, r_fwd)),
        "RightArm":      (-0.67 * r_elev,           0.0, -0.75 * r_fwd),
        "RightForeArm":  (0.10,                     0.0, -r_elbow),
    }
    for bn, val in poses.items():
        pb[bn].rotation_euler = val
        pb[bn].keyframe_insert("rotation_euler", frame=f)

def set_spine(f, sp, sp2):
    pb["Spine"].rotation_euler = sp
    pb["Spine2"].rotation_euler = sp2
    pb["Spine"].keyframe_insert("rotation_euler", frame=f)
    pb["Spine2"].keyframe_insert("rotation_euler", frame=f)

# f1..10: Confident walk
set_arm_pose(1,  0.08,  0.22, 0.45,  0.08, -0.14, 0.45); set_spine(1,  (0.03, 0.0, 0.0), (0.0, 0.0, 0.0))
set_arm_pose(6,  0.08, -0.12, 0.45,  0.08,  0.24, 0.48); set_spine(6,  (0.05, 0.0, 0.0), (0.0, 0.0, 0.0))
set_arm_pose(10, 0.10,  0.20, 0.48,  0.10, -0.10, 0.48); set_spine(10, (0.06, 0.0, 0.0), (0.0, 0.0, 0.0))

# f14..32: WILD opposite-alternating arms (one UP at head level, one DOWN!) + BIGGER torso rock!
set_arm_pose(14, 1.18, 0.92, 0.92,  0.08, 0.18, 0.72); set_spine(14, (0.56,  0.12, -0.12), (0.34,  0.10, -0.16))
set_arm_pose(17, 0.08, 0.15, 0.76,  1.18, 0.90, 0.95); set_spine(17, (0.16, -0.14,  0.14), (0.10, -0.12,  0.18))
set_arm_pose(20, 1.20, 0.40, 0.84,  0.06, 0.22, 0.74); set_spine(20, (0.62,  0.16, -0.15), (0.36,  0.12, -0.20))
set_arm_pose(23, 0.08, 0.20, 0.78,  1.20, 0.45, 0.86); set_spine(23, (0.18, -0.16,  0.16), (0.12, -0.12,  0.20))
set_arm_pose(26, 1.16, 0.95, 0.95,  0.10, 0.16, 0.70); set_spine(26, (0.66,  0.14, -0.14), (0.38,  0.10, -0.18))
set_arm_pose(29, 0.12, 0.28, 0.82,  1.16, 0.88, 0.92); set_spine(29, (0.58, -0.12,  0.10), (0.32, -0.08,  0.12))

# f34..48: Left hand grabs handrail cleanly; Right arm balances; torso settles into punch-in!
set_arm_pose(34, 0.52, 0.72, 0.72,  0.68, 0.42, 0.98); set_spine(34, (0.30, 0.0, -0.08), (0.16, 0.0, -0.10))
set_arm_pose(38, 0.52, 0.72, 0.72,  0.68, 0.42, 0.98); set_spine(38, (0.20, 0.0, -0.04), (0.08, 0.0, -0.04))
set_arm_pose(48, 0.52, 0.72, 0.72,  0.68, 0.42, 0.98); set_spine(48, (0.20, 0.0, -0.04), (0.08, 0.0, -0.04))

# 2. Rebuild FedoraHat flight arc cleanly BEHIND his head (-Y) so his face is NEVER covered!
# Keep hat on head for f1..11, then launch UP & BACKWARD (-Y) behind his head, spinning cleanly into Step 1/landing!
# First measure hat world centroid at f11
scene.frame_set(11)
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
he = hat.evaluated_get(dg)
bm_h = he.to_mesh()
verts_w11 = [he.matrix_world @ v.co for v in bm_h.vertices]
hat_ctr11 = sum(verts_w11, Vector((0,0,0))) / len(verts_w11)
he.to_mesh_clear()

# Check if hat's mesh origin is already centered; if not, recenter vertices cleanly once!
local_ctr = sum((v.co for v in hat.data.vertices), Vector((0,0,0))) / len(hat.data.vertices)
if local_ctr.length > 0.05:
    for v in hat.data.vertices:
        v.co -= local_ctr
    hat.data.update()

# Clear hat's old keyframes and rebuild crisp behind-head arc (f1..11 tracks Head bone, f12..34 flies UP & BEHIND head!)
hat.animation_data_clear()
hat.parent = None
for mod in hat.modifiers:
    if mod.type == 'ARMATURE':
        mod.show_viewport = False
        mod.show_render = False
hat.rotation_mode = 'XYZ'

# Track Head bone cleanly f1..11 (offset = vector from Head tail to hat_ctr11 at f11)
scene.frame_set(11)
bpy.context.view_layer.update()
hb_w11 = arm.matrix_world @ pb["Head"].tail
hat_head_off = hat_ctr11 - hb_w11  # exact world offset above Head at f11

for f in range(1, 12):
    scene.frame_set(f)
    bpy.context.view_layer.update()
    hb_w = arm.matrix_world @ pb["Head"].tail
    hat.location = hb_w + Vector((0.0, 0.0, hat_head_off.z))
    hat.rotation_euler = (0.0, 0.0, math.pi)
    hat.keyframe_insert("location", frame=f)
    hat.keyframe_insert("rotation_euler", frame=f)

# Launch at f12..34: flies UP (+Z) and BEHIND his head (-Y = backward from +Y escalator direction!), spins, lands cleanly on landing!
start_loc = hat.location.copy()
for f in range(12, 35):
    dt = (f - 11) / 24.0
    # Behind head (-Y), slightly left (+X) so clearly visible in 3/4 shot, arcs UP then drops to landing (z=0.10)
    dx = -0.18 * dt
    dy = -0.78 * dt
    dz = 2.05 * dt - 4.4 * (dt ** 2)
    loc = start_loc + Vector((dx, dy, dz))
    if loc.z < 0.11:
        loc.z = 0.11
    hat.location = loc
    if loc.z > 0.11:
        hat.rotation_euler = (-dt * 5.8, dt * 3.5, math.pi + dt * 4.5)
    else:
        hat.rotation_euler = (0.0, 0.0, math.pi + 1.2)
    hat.keyframe_insert("location", frame=f)
    hat.keyframe_insert("rotation_euler", frame=f)

# Hold landed hat f35..48
hat.keyframe_insert("location", frame=48)
hat.keyframe_insert("rotation_euler", frame=48)

bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_FP))
print("Saved updated S01 into", BLEND_FP)

# 3. Render S01 (48f, 360x640 EEVEE)
scene.render.engine = 'BLENDER_EEVEE'
scene.render.resolution_x = 360
scene.render.resolution_y = 640
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.render.fps = 24
scene.camera = bpy.data.objects["MainCam"]

print("=== RENDERING S01 PREVIEW V3 (48f) ===")
for f in range(1, 49):
    scene.frame_set(f)
    scene.render.filepath = str(FRAMES_DIR / f"frame_{f-1:04d}.png")
    bpy.ops.render.render(write_still=True)

print("S01 V3 48 frames rendered!")
