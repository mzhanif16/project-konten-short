"""
Part 2: Animates S01 (48 frames @ 24fps, 2.0s) from a clean 3/4 side camera following the exact 5 beats:
  - f1-10:  Confident relaxed walk approaching Step 1 (hat on head, smirk=0.6)
  - f11-14: Right foot lands on Step 1 -> VIOLENT FAST JOLT forward (3 frames!)
  - f15-24: Both arms windmill like propellers, back leg kicks up in air, hat launches in spinning parabolic arc
  - f25-34: Nearly falls face-first -> hand snatches the black rubber handrail to catch himself
  - f35-48: Freezes, turns head straight to camera (eyesWide=1, browUp=1, jawDrop=1) + FAST PUNCH-IN to face!

Renders 48 low-res frames (360x640 @ 24fps, EEVEE) -> proof/s01_preview_2s.mp4!
"""

import math
from pathlib import Path

import bpy
from mathutils import Vector

PROJ = Path("/Users/mzhanif/hnf/project-konten/blender/ep29-stopped-escalator")
BLEND = str(PROJ / "ep29_storyboard.blend")
PROOF = PROJ / "proof"
S01_DIR = PROOF / "s01_v2_frames"
S01_DIR.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.open_mainfile(filepath=BLEND)
scene = bpy.context.scene
scene.render.fps = 24
scene.frame_start = 1
scene.frame_end = 48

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
scene.camera = cam

# Hide near-side (+X) balustrade & apron ONLY so 3/4 side camera has 100% unobstructed view of legs, arms & handrail!
for nm in ("EscSkirt_R", "EscGlass_R", "EscRail_R", "EscNewelBase_R", "EscNewelRail_R", "EscApron_R", "EscStatusLED"):
    if nm in bpy.data.objects:
        bpy.data.objects[nm].hide_render = True
        bpy.data.objects[nm].hide_viewport = True

# Clear previous animation data
for o in (arm, hat_obj, ik_lf, ik_rf, pole_lk, pole_rk, cam):
    o.animation_data_clear()
cam.data.animation_data_clear()
for o in (head_obj, beard_obj, teeth_obj):
    if o.data.shape_keys:
        o.data.shape_keys.animation_data_clear()

# Measure exact standing foot_min_z & rest ankle local coords
arm.location = (0.0, 0.0, 0.0)
arm.rotation_euler = (0.0, 0.0, 0.0)
for b in pb:
    b.rotation_euler = (0.0, 0.0, 0.0)
    b.location = (0.0, 0.0, 0.0)
bpy.context.view_layer.update()

l_ankle_local = pb["LeftFoot"].bone.head_local.copy()
r_ankle_local = pb["RightFoot"].bone.head_local.copy()
fw = bpy.data.objects["Wolf3D_Outfit_Footwear"]
deps = bpy.context.evaluated_depsgraph_get()
fwe = fw.evaluated_get(deps)
bm_fw = fwe.to_mesh()
foot_min_z = min((fwe.matrix_world @ v.co).z for v in bm_fw.vertices)
fwe.to_mesh_clear()

# Detach FedoraHat from Armature so we can animate it cleanly riding on Head (f1-12) -> launching in spinning arc (f13-48)!
hat_arm_mod = next((m for m in hat_obj.modifiers if m.type == 'ARMATURE'), None)
if hat_arm_mod:
    hat_arm_mod.show_viewport = False
    hat_arm_mod.show_render = False
hat_obj.parent = None
hat_obj.matrix_parent_inverse.identity()
hat_obj.rotation_mode = 'XYZ'

# Compute hat rest offset relative to Head bone so f1-12 sits 100% glued to his head!
head_rest_mat = pb["Head"].bone.matrix_local.copy()
hat_to_head_rest = head_rest_mat.inverted()

# Character faces +Y (up the escalator: rot_z = math.pi)
arm.rotation_euler = (0.0, 0.0, math.pi)

def set_sk(f, eyesWide=0.0, browUp=0.0, browOneUp=0.0, jawDrop=0.0, smirk=0.0):
    vals = {"eyesWide": eyesWide, "browUp": browUp, "browOneUp": browOneUp, "jawDrop": jawDrop, "smirk": smirk}
    for o in (head_obj, beard_obj, teeth_obj):
        sks = o.data.shape_keys.key_blocks
        for kb in sks:
            if kb.name == "Basis":
                continue
            kb.value = vals.get(kb.name, 0.0)
            kb.keyframe_insert("value", frame=f)

def key_pose(f, char_y, char_z, spine=(0,0,0), spine2=(0,0,0), neck=(0,0,0), head=(0,0,0),
             lsh=(0,0,0), rsh=(0,0,0), larm=(0.08,0,-0.16), rarm=(0.08,0,0.16),
             lfore=(0.22,0,0), rfore=(0.22,0,0),
             lf_fwd=0.0, lf_z=0.0, rf_fwd=0.0, rf_z=0.0,
             hat_on_head=True, hat_world_offset=(0,0,0), hat_world_rot=(0,0,0)):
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
    head_cur_w = arm.matrix_world @ pb["Head"].matrix
    if hat_on_head:
        m = head_cur_w @ hat_to_head_rest
        hat_obj.location = m.translation
        hat_obj.rotation_euler = m.to_euler('XYZ')
    else:
        # Place hat relative to character head position at launch + spinning parabolic arc!
        m = head_cur_w @ hat_to_head_rest
        hat_obj.location = m.translation + Vector(hat_world_offset)
        hat_obj.rotation_euler = hat_world_rot
    hat_obj.keyframe_insert("location", frame=f)
    hat_obj.keyframe_insert("rotation_euler", frame=f)

# ==============================================================================
# BEAT 1 (f1-10): CONFIDENT RELAXED WALK APPROACHING STEP 1
# ==============================================================================
key_pose(1,  -0.12, 0.00, spine=(0.03,0,0), larm=(0.22,0,-0.16), rarm=(-0.18,0,0.16), lf_fwd=0.16, lf_z=0.0,  rf_fwd=-0.16, rf_z=0.02)
set_sk(1, smirk=0.65, browOneUp=0.35)

key_pose(5,   0.18, 0.02, spine=(0.04,0,0), larm=(-0.14,0,-0.16), rarm=(0.20,0,0.16), lf_fwd=-0.10, lf_z=0.0, rf_fwd=0.14,  rf_z=0.14)
set_sk(5, smirk=0.70, browOneUp=0.40)

key_pose(10,  0.44, 0.01, spine=(0.05,0,0), larm=(0.15,0,-0.16), rarm=(-0.15,0,0.16), lf_fwd=-0.14, lf_z=0.0, rf_fwd=0.24,  rf_z=0.22)
set_sk(10, smirk=0.60, browOneUp=0.30)

# ==============================================================================
# BEAT 2 (f11-14): FOOT LANDS ON STEP 1 -> VIOLENT FAST JOLT FORWARD!
# ==============================================================================
key_pose(11,  0.52, 0.03, spine=(0.12,0,0), spine2=(0.08,0,0), larm=(0.0,0,-0.18), rarm=(0.0,0,0.18),
         lf_fwd=-0.16, lf_z=0.02, rf_fwd=0.28, rf_z=0.20, hat_on_head=True)
set_sk(11, eyesWide=0.4, browUp=0.5, jawDrop=0.3)

# Snap violently forward in 3 frames (f14)! Hat launches off head!
key_pose(14,  0.60, 0.04, spine=(0.42,0,0), spine2=(0.28,0,-0.08), head=(-0.26,0,0.05),
         lsh=(0,0,-0.08), rsh=(0,0,0.08), larm=(-0.65,0,0.22), rarm=(-0.75,0,-0.22), lfore=(0.35,0,0), rfore=(0.35,0,0),
         lf_fwd=-0.20, lf_z=0.10, rf_fwd=0.28, rf_z=0.20,
         hat_on_head=False, hat_world_offset=(0.0, 0.05, 0.16), hat_world_rot=(0.35, 0.25, math.pi + 0.2))
set_sk(14, eyesWide=1.0, browUp=1.0, jawDrop=0.80)

# ==============================================================================
# BEAT 3 (f15-24): BOTH ARMS WINDMILL LIKE PROPELLERS + BACK LEG LIFTS + SPINNING HAT ARC!
# ==============================================================================
windmill_beats = [
    # (f, larm, rarm, lf_z, hat_off, hat_rot)
    (16, (-1.45, 0.0,  0.22), ( 0.45, 0.0, -0.22), 0.22, (0.04, 0.12, 0.34), (1.1, 0.45, math.pi + 0.6)),
    (19, ( 0.35, 0.0,  0.22), (-1.55, 0.0, -0.22), 0.30, (0.08, 0.22, 0.42), (2.2, 0.70, math.pi + 1.2)),
    (22, (-1.50, 0.0,  0.24), ( 0.50, 0.0, -0.24), 0.28, (0.12, 0.34, 0.34), (3.4, 0.85, math.pi + 1.9)),
    (24, ( 0.40, 0.0,  0.20), (-1.40, 0.0, -0.20), 0.24, (0.16, 0.44, 0.18), (4.5, 0.95, math.pi + 2.5)),
]
for f, la, ra, lfz, hoff, hrot in windmill_beats:
    key_pose(f, 0.62, 0.05, spine=(0.44,0,0), spine2=(0.28,0,0.06 if f%2==0 else -0.06), head=(-0.28,0,0),
             lsh=(0,0,-0.08), rsh=(0,0,0.08), larm=la, rarm=ra, lfore=(0.25,0,0), rfore=(0.25,0,0),
             lf_fwd=-0.26, lf_z=lfz, rf_fwd=0.28, rf_z=0.20,
             hat_on_head=False, hat_world_offset=hoff, hat_world_rot=hrot)
    set_sk(f, eyesWide=1.0, browUp=1.0, jawDrop=0.95)

# ==============================================================================
# BEAT 4 (f25-34): NEARLY FALLS -> HAND SNATCHES BLACK HANDRAIL TO CATCH HIMSELF!
# ==============================================================================
# f28: Deepest forward lurch (almost falls face-first!), hat drops down beside steps
key_pose(28, 0.66, 0.04, spine=(0.54,0,0), spine2=(0.34,0,-0.12), head=(-0.34,0,0.08),
         lsh=(0,0,-0.10), rsh=(0,0,0.10), larm=(-1.10,0,0.35), rarm=(-0.95,0,-0.25), lfore=(0.20,0,0), rfore=(0.30,0,0),
         lf_fwd=-0.22, lf_z=0.14, rf_fwd=0.28, rf_z=0.20,
         hat_on_head=False, hat_world_offset=(0.20, 0.56, -0.35), hat_world_rot=(5.5, 1.1, math.pi + 3.0))
set_sk(28, eyesWide=1.0, browUp=1.0, jawDrop=1.0)

# f34: Left hand SNATCHES the black rubber handrail cleanly on top of EscRail_L, back foot plants back down!
key_pose(34, 0.64, 0.04, spine=(0.30,0,-0.08), spine2=(0.16,0,-0.10), head=(-0.16,0,0.08),
         lsh=(0,0,-0.06), rsh=(0,0,0.06), larm=(-0.82,0,-0.32), rarm=(-0.22,0,0.20), lfore=(0.35,0,0), rfore=(0.65,0,0),
         lf_fwd=-0.18, lf_z=0.00, rf_fwd=0.28, rf_z=0.20,
         hat_on_head=False, hat_world_offset=(0.22, 0.64, -1.10), hat_world_rot=(6.2, 1.2, math.pi + 3.2))
set_sk(34, eyesWide=1.0, browUp=1.0, jawDrop=1.0)

# ==============================================================================
# BEAT 5 (f35-48): FREEZES, TURNS HEAD STRAIGHT TO CAMERA (eyesWide + browUp + jawDrop) + PUNCH-IN!
# ==============================================================================
key_pose(35, 0.64, 0.04, spine=(0.28,0,-0.08), spine2=(0.14,0,-0.10), neck=(0,0,0.05), head=(-0.12,0,0.10),
         lsh=(0,0,-0.06), rsh=(0,0,0.06), larm=(-0.82,0,-0.32), rarm=(-0.22,0,0.20), lfore=(0.35,0,0), rfore=(0.65,0,0),
         lf_fwd=-0.18, lf_z=0.00, rf_fwd=0.28, rf_z=0.20,
         hat_on_head=False, hat_world_offset=(0.22, 0.64, -1.10), hat_world_rot=(6.2, 1.2, math.pi + 3.2))
set_sk(35, eyesWide=1.0, browUp=1.0, jawDrop=1.0)

# f41..48: Turns head sharply TOWARD camera (+Z rotation turns face toward +X/+Y camera!) staring straight down the lens!
for f in (41, 48):
    key_pose(f, 0.64, 0.04, spine=(0.26,0,-0.06), spine2=(0.12,0,-0.06), neck=(0.02,0,0.34), head=(-0.08,0,0.58),
             lsh=(0,0,-0.06), rsh=(0,0,0.06), larm=(-0.82,0,-0.32), rarm=(-0.22,0,0.20), lfore=(0.35,0,0), rfore=(0.65,0,0),
             lf_fwd=-0.18, lf_z=0.00, rf_fwd=0.28, rf_z=0.20,
             hat_on_head=False, hat_world_offset=(0.22, 0.64, -1.10), hat_world_rot=(6.2, 1.2, math.pi + 3.2))
    set_sk(f, eyesWide=1.0, browUp=1.0, jawDrop=1.0)

# --- CAMERA ANIMATION: 3/4 SIDE WIDE (f1-35) -> FAST PUNCH-IN STRAIGHT ONTO SHOCKED FACE (f36-41, HOLD f41-48)! ---
scene.frame_set(42)
bpy.context.view_layer.update()
face_pos_f42 = (arm.matrix_world @ pb["Head"].head) + Vector((0.02, 0.04, 0.09))

wide_loc  = Vector((1.75, 2.05, 1.36))
wide_tgt  = Vector((0.00, 0.56, 1.05))
wide_rot  = (wide_tgt - wide_loc).to_track_quat('-Z', 'Y').to_euler()

punch_loc = face_pos_f42 + Vector((0.68, 0.56, 0.04))
punch_rot = (face_pos_f42 - punch_loc).to_track_quat('-Z', 'Y').to_euler()

def key_cam(f, loc, rot, lens):
    cam.location = loc
    cam.rotation_euler = rot
    cam.data.lens = lens
    cam.keyframe_insert("location", frame=f)
    cam.keyframe_insert("rotation_euler", frame=f)
    cam.data.keyframe_insert("lens", frame=f)

key_cam(1,  wide_loc,  wide_rot,  36.0)
key_cam(35, wide_loc,  wide_rot,  36.0)
key_cam(41, punch_loc, punch_rot, 74.0)  # fast 6-frame punch-in straight onto shocked face!
key_cam(48, punch_loc, punch_rot, 74.0)

bpy.ops.wm.save_as_mainfile(filepath=BLEND)
print("Saved S01 v2 48-frame animation to ep29_storyboard.blend!")

# Render fast 48-frame low-res preview (360x640 @ 24fps, EEVEE)
scene.render.engine = 'BLENDER_EEVEE'
scene.render.resolution_x = 360
scene.render.resolution_y = 640
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
for f in range(1, 49):
    scene.frame_set(f)
    scene.render.filepath = str(S01_DIR / f"f_{f:04d}.png")
    bpy.ops.render.render(write_still=True)

print("All 48 S01 v2 frames rendered!")
