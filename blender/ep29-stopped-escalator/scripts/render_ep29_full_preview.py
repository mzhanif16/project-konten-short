"""
Renders ALL 9 animated shots (S01-S09 = 648 frames @ 24fps = 27.0s) for EP29 low-res preview (360x640, EEVEE):
- Uses ONLY eyesWide, jawDrop, eyesClosed (half-closed), and smirk/mouthSmile (ZERO browUp / browOneUp!).
- Continuous motion in every shot (no static image > 1s), including animated cutaway (blinking brain, racing spine signals,
  stepping X-ray silhouette, expanding shockwave rings) and REAL moving escalator steps in S09!
- Saves 1 mid-action verification frame per shot (S01..S09) for mandatory visual QA before sending.
"""

import math
from pathlib import Path

import bpy
from mathutils import Vector

PROJ = Path("/Users/mzhanif/hnf/project-konten/blender/ep29-stopped-escalator")
HOME_BLEND = str(PROJ / "ep29_storyboard.blend")
EP28_BLEND = str(PROJ.parent / "ep28-brain-freeze" / "ep28_home_anim.blend")
OUT_DIR = PROJ / "proof" / "ep29_full_preview_frames"
OUT_DIR.mkdir(parents=True, exist_ok=True)

def setup_eevee_360(scene):
    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x = 360
    scene.render.resolution_y = 640
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.fps = 24

def render_frames(scene, f_start, f_end, out_idx):
    for f in range(f_start, f_end + 1):
        out_fp = OUT_DIR / f"frame_{out_idx:04d}.png"
        if out_fp.exists() and out_fp.stat().st_size > 1000:
            out_idx += 1
            continue
        scene.frame_set(f)
        scene.render.filepath = str(out_fp)
        bpy.ops.render.render(write_still=True)
        out_idx += 1
    return out_idx

# ==============================================================================
# 1. SHOT 1 (0.0-2.0s, 48f): RENDER DIRECTLY FROM LOCKED ep29_storyboard.blend!
# ==============================================================================
bpy.ops.wm.open_mainfile(filepath=HOME_BLEND)
scene = bpy.context.scene
setup_eevee_360(scene)
scene.camera = bpy.data.objects["MainCam"]
print("=== RENDERING S01 (LOCKED, 48f) ===")
idx = render_frames(scene, 1, 48, 0)

# Prepare shared references for S02, S03, S08, S09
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
led_box = bpy.data.objects["EscStatusLED"]
def ensure_led(name, col):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*col, 1.0)
    bsdf.inputs["Emission Color"].default_value = (*col, 1.0)
    bsdf.inputs["Emission Strength"].default_value = 6.0
    return m

mat_stop_led = ensure_led("StopLED", (1.0, 0.08, 0.05))
mat_go_led = ensure_led("GoLED", (0.06, 0.95, 0.25))
hat_arm_mod = next((m for m in hat_obj.modifiers if m.type == 'ARMATURE'), None)
right_side_nms = ("EscSkirt_R", "EscGlass_R", "EscRail_R", "EscNewelBase_R", "EscNewelRail_R", "EscApron_R", "EscStatusLED")
esc_step_objs = [o for o in bpy.data.objects if o.name.startswith("EscStep")]
esc_step_base = {o.name: o.location.copy() for o in esc_step_objs}

l_ankle_local = pb["LeftFoot"].bone.head_local.copy()
r_ankle_local = pb["RightFoot"].bone.head_local.copy()
# Compute exact standing foot_min_z in rest pose
for o in (arm, hat_obj, ik_lf, ik_rf, pole_lk, pole_rk, cam):
    o.animation_data_clear()
cam.data.animation_data_clear()
arm.location = (0, 0, 0); arm.rotation_euler = (0, 0, 0)
for b in pb: b.rotation_euler = (0, 0, 0)
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
fwe = bpy.data.objects["Wolf3D_Outfit_Footwear"].evaluated_get(dg)
bm_fw = fwe.to_mesh()
foot_min_z = min((fwe.matrix_world @ v.co).z for v in bm_fw.vertices)
fwe.to_mesh_clear()

def clear_all_anim():
    for o in (arm, hat_obj, ik_lf, ik_rf, pole_lk, pole_rk, cam, *esc_step_objs):
        o.animation_data_clear()
    cam.data.animation_data_clear()
    for o in (head_obj, beard_obj, teeth_obj):
        if o.data.shape_keys:
            o.data.shape_keys.animation_data_clear()
    for o in esc_step_objs:
        o.location = esc_step_base[o.name].copy()
    for b in pb:
        b.rotation_euler = (0, 0, 0)
    # Re-attach hat cleanly to Armature
    hat_obj.parent = arm
    hat_obj.matrix_parent_inverse.identity()
    hat_obj.location = (0, 0, 0)
    hat_obj.rotation_euler = (0, 0, 0)
    if hat_arm_mod:
        hat_arm_mod.show_viewport = True
        hat_arm_mod.show_render = True

def show_right_side(vis: bool):
    for nm in right_side_nms:
        if nm in bpy.data.objects:
            bpy.data.objects[nm].hide_render = not vis
            bpy.data.objects[nm].hide_viewport = not vis

def set_sk(f, eyesWide=0.0, jawDrop=0.0, eyesClosed=0.0, smirk=0.0, mouthSmile=0.0):
    """Strictly ONLY allowed expressions: eyesWide, jawDrop, eyesClosed (half-closed), smirk/mouthSmile. ZERO browUp/browOneUp!"""
    vals = {"eyesWide": eyesWide, "jawDrop": jawDrop, "eyesClosed": eyesClosed, "smirk": smirk, "mouthSmile": mouthSmile}
    for o in (head_obj, beard_obj, teeth_obj):
        for kb in o.data.shape_keys.key_blocks:
            if kb.name == "Basis": continue
            kb.value = vals.get(kb.name, 0.0)
            kb.keyframe_insert("value", frame=f)

def key_cam(f, loc, tgt, lens):
    cam.location = Vector(loc)
    cam.data.lens = lens
    cam.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    cam.keyframe_insert("location", frame=f)
    cam.keyframe_insert("rotation_euler", frame=f)
    cam.data.keyframe_insert("lens", frame=f)

def key_char(f, loc, rot_z, spine=(0,0,0), spine2=(0,0,0), neck=(0,0,0), head=(0,0,0),
             lsh=(0,0,0), rsh=(0,0,0), larm=(0.08,0,-0.16), rarm=(0.08,0,0.16),
             lfore=(0.22,0,0), rfore=(0.22,0,0), lf_fwd=0.0, lf_z=0.0, rf_fwd=0.0, rf_z=0.0):
    scene.frame_set(f)
    arm.location = Vector((loc[0], loc[1], loc[2] - foot_min_z))
    arm.rotation_euler = (0.0, 0.0, rot_z)
    arm.keyframe_insert("location", frame=f)
    arm.keyframe_insert("rotation_euler", frame=f)
    for bn, val in [("Spine", spine), ("Spine2", spine2), ("Neck", neck), ("Head", head),
                    ("LeftShoulder", lsh), ("RightShoulder", rsh),
                    ("LeftArm", larm), ("RightArm", rarm),
                    ("LeftForeArm", lfore), ("RightForeArm", rfore)]:
        pb[bn].rotation_euler = val
        pb[bn].keyframe_insert("rotation_euler", frame=f)
    bpy.context.view_layer.update()
    ik_lf.location = arm.matrix_world @ (l_ankle_local + Vector((0.0, -lf_fwd, lf_z)))
    ik_rf.location = arm.matrix_world @ (r_ankle_local + Vector((0.0, -rf_fwd, rf_z)))
    pole_lk.location = arm.matrix_world @ (l_ankle_local + Vector((0.0, -0.62, 0.38)))
    pole_rk.location = arm.matrix_world @ (r_ankle_local + Vector((0.0, -0.62, 0.38)))
    for e in (ik_lf, ik_rf, pole_lk, pole_rk):
        e.keyframe_insert("location", frame=f)

# ==============================================================================
# 2. SHOT 2 (2.0-5.5s, 84f): FLASHBACK SMUG (chin up, half-closed eyes, head tilt, lively motion!)
# ==============================================================================
clear_all_anim()
show_right_side(True)
led_box.data.materials[0] = mat_stop_led

# Walks in smoothly (f1..24), plants hands on hips, looks up at stopped escalator, then cocky smug look toward camera!
key_char(1,  (-0.32, -0.58, 0.0), 0.35, larm=(0.18,0,-0.16), rarm=(-0.15,0,0.16), lf_fwd=0.14, rf_fwd=-0.14)
set_sk(1, eyesClosed=0.25, smirk=0.35)
key_char(14, (-0.24, -0.38, 0.01), 0.40, larm=(-0.12,0,-0.16), rarm=(0.14,0,0.16), lf_fwd=-0.08, rf_fwd=0.12, rf_z=0.06)
set_sk(14, eyesClosed=0.35, smirk=0.55)
# f28: Hands on hips, chin lifted, head tilted, smug half-closed eyes!
key_char(28, (-0.18, -0.25, 0.0), 0.45, head=(-0.14, 0.14, -0.22),
         lsh=(0,0,0.05), rsh=(0,0,-0.05), larm=(0.14,0.15,-0.28), rarm=(0.14,-0.15,0.28),
         lfore=(0.78,0,0.50), rfore=(0.78,0,-0.50))
set_sk(28, eyesClosed=0.45, smirk=0.80, mouthSmile=0.25)
# f52: Glances slightly up at stopped escalator steps with cocky head nod
key_char(52, (-0.18, -0.25, 0.0), 0.45, spine=(0.02,0,-0.03), head=(-0.22, 0.10, 0.12),
         lsh=(0,0,0.05), rsh=(0,0,-0.05), larm=(0.14,0.15,-0.28), rarm=(0.14,-0.15,0.28),
         lfore=(0.78,0,0.50), rfore=(0.78,0,-0.50))
set_sk(52, eyesClosed=0.42, smirk=0.85, mouthSmile=0.30)
# f84: Turns back to camera with lifted chin & smug half-closed eyes!
key_char(84, (-0.18, -0.25, 0.0), 0.45, spine=(-0.02,0,0.02), head=(-0.14, 0.15, -0.24),
         lsh=(0,0,0.05), rsh=(0,0,-0.05), larm=(0.14,0.15,-0.28), rarm=(0.14,-0.15,0.28),
         lfore=(0.78,0,0.50), rfore=(0.78,0,-0.50))
set_sk(84, eyesClosed=0.48, smirk=0.90, mouthSmile=0.35)

key_cam(1,  (0.62, -2.68, 1.20), (-0.06, 0.35, 1.00), 34.0)
key_cam(84, (0.50, -2.42, 1.24), (-0.08, 0.35, 1.02), 38.0)
print("=== RENDERING S02 (FLASHBACK SMUG, 84f) ===")
idx = render_frames(scene, 1, 84, idx)

# ==============================================================================
# 3. SHOT 3 (5.5-9.0s, 84f): SLOW-MO SIDE REPLAY (unobstructed side profile, continuous slow-mo!)
# ==============================================================================
clear_all_anim()
show_right_side(False)

key_char(1,  (0.0, 0.48, 0.02), math.pi, spine=(0.10,0,0),
         lsh=(-0.03,0,0.05), rsh=(-0.03,0,-0.02),
         larm=(-0.06,0,0.16), rarm=(-0.06,0,-0.08),
         lfore=(0.10,0,0.48), rfore=(0.10,0,-0.48), lf_fwd=-0.14, rf_fwd=0.26, rf_z=0.20)
set_sk(1, eyesWide=0.3, jawDrop=0.2)
key_char(24, (0.0, 0.58, 0.04), math.pi, spine=(0.36,0,0), spine2=(0.24,0,-0.06), head=(-0.22,0,0),
         lsh=(-0.38,0,0.22), rsh=(-0.26,0,-0.16),
         larm=(-0.77,0,0.68), rarm=(-0.54,0,-0.48),
         lfore=(0.10,0,0.92), rfore=(0.10,0,-0.85),
         lf_fwd=-0.20, lf_z=0.14, rf_fwd=0.28, rf_z=0.20)
set_sk(24, eyesWide=1.0, jawDrop=0.85)
key_char(52, (0.0, 0.62, 0.05), math.pi, spine=(0.48,0,0), spine2=(0.30,0,0.08), head=(-0.28,0,0),
         lsh=(-0.16,0,0.05), rsh=(-0.38,0,-0.22),
         larm=(-0.32,0,0.16), rarm=(-0.77,0,-0.65),
         lfore=(0.10,0,0.88), rfore=(0.10,0,-0.96),
         lf_fwd=-0.26, lf_z=0.28, rf_fwd=0.28, rf_z=0.20)
set_sk(52, eyesWide=1.0, jawDrop=1.0)
key_char(84, (0.0, 0.65, 0.04), math.pi, spine=(0.54,0,0), spine2=(0.32,0,-0.10), head=(-0.32,0,0.06),
         lsh=(-0.36,0,0.24), rsh=(-0.22,0,-0.12),
         larm=(-0.74,0,0.72), rarm=(-0.44,0,-0.36),
         lfore=(0.10,0,1.02), rfore=(0.10,0,-0.90),
         lf_fwd=-0.22, lf_z=0.20, rf_fwd=0.28, rf_z=0.20)
set_sk(84, eyesWide=1.0, jawDrop=1.0)

key_cam(1,  (2.75, 0.80, 1.05), (0.0, 0.68, 0.96), 36.0)
key_cam(84, (2.45, 0.92, 1.10), (0.0, 0.72, 1.02), 40.0)
print("=== RENDERING S03 (SLOW-MO SIDE, 84f) ===")
idx = render_frames(scene, 1, 84, idx)

# ==============================================================================
# 8. SHOT 8 (20.5-24.0s, 84f): CAREFUL RETRY -> PROUD SMILE (we'll render S08 & S09 now, then S04-S07 cutaway,
#    putting frames at their EXACT timeline indices!)
# ==============================================================================
idx_cut_start = idx  # 216 (S04-S07 will fill frames 216..491 = 276 frames!)
idx_s08 = 492

clear_all_anim()
show_right_side(True)
led_box.data.materials[0] = mat_stop_led

# Careful Step 1 -> Step 2 (f1..52), then proud straighten-up & big proud smile (f52..84)!
key_char(1,  (0.0, 0.65, 0.08), math.pi, spine=(0.18,0,0), head=(0.22,0,0),
         larm=(-0.20,0,-0.28), rarm=(-0.20,0,0.28), lfore=(0.45,0,0), rfore=(0.45,0,0),
         lf_fwd=-0.10, lf_z=0.0, rf_fwd=0.22, rf_z=0.20)
set_sk(1, eyesClosed=0.25)
key_char(26, (0.0, 0.88, 0.22), math.pi, spine=(0.15,0,0.04), head=(0.18,0,0),
         larm=(-0.18,0,-0.32), rarm=(-0.22,0,0.32), lfore=(0.48,0,0), rfore=(0.48,0,0),
         lf_fwd=0.16, lf_z=0.16, rf_fwd=-0.04, rf_z=0.04)
set_sk(26, eyesClosed=0.20)
key_char(50, (0.0, 1.08, 0.36), math.pi, spine=(0.06,0,0), head=(0.04,0,0),
         larm=(0.10,0,-0.22), rarm=(0.10,0,0.22), lfore=(0.55,0,0), rfore=(0.55,0,0),
         lf_fwd=-0.16, lf_z=-0.12, rf_fwd=0.16, rf_z=0.06)
set_sk(50, mouthSmile=0.55)
# Proud confident posture + big smile + subtle nod (f66..84)!
key_char(66, (0.0, 1.08, 0.36), math.pi, spine2=(-0.06,0,0), head=(-0.10,0,-0.08),
         lsh=(0,0,0.04), rsh=(0,0,-0.04), larm=(0.12,0.10,-0.24), rarm=(-0.26,0,0.16),
         lfore=(0.82,0,0.42), rfore=(1.02,0,-0.22), lf_fwd=-0.16, lf_z=-0.12, rf_fwd=0.16, rf_z=0.06)
set_sk(66, mouthSmile=1.0, smirk=0.35)
key_char(84, (0.0, 1.08, 0.36), math.pi, spine2=(-0.08,0,0), head=(-0.04,0,-0.05),
         lsh=(0,0,0.04), rsh=(0,0,-0.04), larm=(0.12,0.10,-0.24), rarm=(-0.24,0,0.16),
         lfore=(0.82,0,0.42), rfore=(1.00,0,-0.22), lf_fwd=-0.16, lf_z=-0.12, rf_fwd=0.16, rf_z=0.06)
set_sk(84, mouthSmile=1.0, smirk=0.30)

key_cam(1,  (0.32, 3.10, 2.55), (0.0, 0.95, 1.32), 30.0)
key_cam(84, (0.30, 3.35, 2.68), (0.0, 1.08, 1.42), 30.0)
print("=== RENDERING S08 (CAREFUL -> PROUD, 84f) ===")
idx_s09 = render_frames(scene, 1, 84, idx_s08)

# ==============================================================================
# 9. SHOT 9 (24.0-27.0s, 72f): ESCALATOR ACTUALLY TURNS ON & CARRIES HIM BACKWARD -> LOOP!
# ==============================================================================
clear_all_anim()
show_right_side(True)

# Keyframe ALL 15 escalator steps moving smoothly UPWARD/BACKWARD along 27.7 deg slope from f=15..72!
move_dy = 0.76
move_dz = 0.40
for o in esc_step_objs:
    b_loc = esc_step_base[o.name]
    o.location = b_loc.copy()
    o.keyframe_insert("location", frame=1)
    o.keyframe_insert("location", frame=14)
    o.location = b_loc + Vector((0.0, move_dy, move_dz))
    o.keyframe_insert("location", frame=72)

# Character faces camera (-Y, rot_z=0.0) on Step 2 -> jolts at f=16 when escalator starts -> glides backward staring at camera!
key_char(1,  (0.0, 1.18, 0.38), 0.0, head=(-0.04,0,0), larm=(0.10,0,-0.20), rarm=(0.10,0,0.20), lfore=(0.55,0,0), rfore=(0.55,0,0))
set_sk(1, mouthSmile=0.85)
key_char(14, (0.0, 1.18, 0.38), 0.0, head=(-0.04,0,0), larm=(0.10,0,-0.20), rarm=(0.10,0,0.20), lfore=(0.55,0,0), rfore=(0.55,0,0))
set_sk(14, mouthSmile=0.80)
# f18: SUDDEN STARTUP JOLT! Body rocks slightly back, arms pop out, eyesWide=1 + jawDrop=0.85!
key_char(18, (0.0, 1.18 + move_dy*0.07, 0.38 + move_dz*0.07), 0.0, spine=(-0.18,0,0), head=(0.06,0,0),
         lsh=(0,0,-0.08), rsh=(0,0,0.08), larm=(-0.35,0,-0.20), rarm=(-0.35,0,0.20), lfore=(0.68,0,-0.15), rfore=(0.68,0,0.15))
set_sk(18, eyesWide=1.0, jawDrop=0.85)
# f45: Gliding backward/upward WITH the moving escalator steps, staring deadpan-shocked at camera!
key_char(45, (0.0, 1.18 + move_dy*0.53, 0.38 + move_dz*0.53), 0.0, spine=(-0.10,0,0.03), head=(0.04,0,0),
         lsh=(0,0,-0.06), rsh=(0,0,0.06), larm=(-0.28,0,-0.18), rarm=(-0.28,0,0.18), lfore=(0.62,0,-0.12), rfore=(0.62,0,0.12))
set_sk(45, eyesWide=1.0, jawDrop=0.90)
# f72: Carried further up/back into distance, still staring straight into camera -> loops back to S01!
key_char(72, (0.0, 1.18 + move_dy, 0.38 + move_dz), 0.0, spine=(-0.08,0,-0.02), head=(0.03,0,0),
         lsh=(0,0,-0.06), rsh=(0,0,0.06), larm=(-0.26,0,-0.18), rarm=(-0.26,0,0.18), lfore=(0.60,0,-0.12), rfore=(0.60,0,0.12))
set_sk(72, eyesWide=1.0, jawDrop=0.95)

key_cam(1,  (0.10, -1.68, 1.52), (0.0, 1.25, 1.38), 34.0)
key_cam(72, (0.10, -1.68, 1.56), (0.0, 1.65, 1.55), 34.0)

print("=== RENDERING S09 (MOVING ESCALATOR TWIST, 72f) ===")
for f in range(1, 73):
    led_box.data.materials[0] = mat_stop_led if f < 15 else mat_go_led
    scene.frame_set(f)
    scene.render.filepath = str(OUT_DIR / f"frame_{idx_s09:04d}.png")
    bpy.ops.render.render(write_still=True)
    idx_s09 += 1

# ==============================================================================
# 4-7. ANIMATED CUTAWAY SHOTS (S04-S07 = 276 frames: frames 216..491!)
# ==============================================================================
bpy.ops.wm.read_homefile(use_empty=True)
sc = bpy.context.scene
setup_eevee_360(sc)
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Medium High Contrast'
w2 = bpy.data.worlds.new("CutW29"); sc.world = w2
w2.node_tree.nodes.get("Background").inputs["Color"].default_value = (0.015, 0.024, 0.048, 1.0)

def make_xray(name, rim_col, rim_str=1.35, base_a=0.07):
    m = bpy.data.materials.new(name)
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial"); mix = nt.nodes.new("ShaderNodeMixShader")
    tr = nt.nodes.new("ShaderNodeBsdfTransparent"); em = nt.nodes.new("ShaderNodeEmission")
    lw = nt.nodes.new("ShaderNodeLayerWeight"); pw = nt.nodes.new("ShaderNodeMath")
    pw.operation = 'POWER'; pw.inputs[1].default_value = 2.2
    ad = nt.nodes.new("ShaderNodeMath"); ad.operation = 'ADD'; ad.inputs[1].default_value = base_a; ad.use_clamp = True
    lw.inputs["Blend"].default_value = 0.42
    em.inputs["Color"].default_value = (*rim_col, 1.0); em.inputs["Strength"].default_value = rim_str
    nt.links.new(lw.outputs["Facing"], pw.inputs[0]); nt.links.new(pw.outputs[0], ad.inputs[0])
    nt.links.new(ad.outputs[0], mix.inputs["Fac"]); nt.links.new(tr.outputs["BSDF"], mix.inputs[1])
    nt.links.new(em.outputs["Emission"], mix.inputs["Emission" if False else 2])
    nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])
    return m, em

def make_em(name, col, strength=4.0):
    m = bpy.data.materials.new(name)
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*col, 1.0)
    bsdf.inputs["Emission Color"].default_value = (*col, 1.0)
    bsdf.inputs["Emission Strength"].default_value = strength
    return m, bsdf

def add_cyl(name, p1, p2, r, mat):
    v1, v2 = Vector(p1), Vector(p2)
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=(v2 - v1).length, location=(v1 + v2) * 0.5)
    o = bpy.context.active_object; o.name = name
    o.rotation_euler = (v2 - v1).to_track_quat('Z', 'Y').to_euler()
    o.data.materials.append(mat)
    return o

def add_arrow_group(name, p1, p2, r, mat):
    v1, v2 = Vector(p1), Vector(p2); d = v2 - v1
    sh = add_cyl(name + "_s", v1, v2 - d.normalized() * (r * 3.5), r, mat)
    bpy.ops.mesh.primitive_cone_add(radius1=r * 2.4, depth=r * 3.8, location=v2 - d.normalized() * (r * 1.8))
    hd = bpy.context.active_object; hd.name = name + "_h"
    hd.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); hd.data.materials.append(mat)
    return sh, hd

# S04 & S05: X-Ray Head + Blinking Brain + Racing Signal Beads!
with bpy.data.libraries.load(EP28_BLEND, link=False) as (df, dt):
    dt.objects = ["Wolf3D_Head"]
h_xray = dt.objects[0]; sc.collection.objects.link(h_xray)
h_xray.parent = None; h_xray.matrix_parent_inverse.identity(); h_xray.modifiers.clear(); h_xray.shape_key_clear()
bb = [Vector(c) for c in h_xray.bound_box]
ctr = Vector((0.5*(min(v.x for v in bb)+max(v.x for v in bb)), 0.5*(min(v.y for v in bb)+max(v.y for v in bb)), 0.5*(min(v.z for v in bb)+max(v.z for v in bb))))
for v in h_xray.data.vertices: v.co -= ctr
h_xray.rotation_mode = 'XYZ'; h_xray.rotation_euler = (0, 0, math.pi / 2.0)
h_xray.scale = (3.8, 3.8, 3.8); h_xray.location = (0, 0, 0.06)
h_xray.data.materials.clear()
mat_hx, _ = make_xray("HX29", (0.48, 0.78, 1.0), 1.35, 0.06)
h_xray.data.materials.append(mat_hx)

mat_red, _    = make_em("Red29", (1.0, 0.12, 0.08), 4.2)
mat_cyan, _   = make_em("Cyan29", (0.08, 0.85, 1.0), 4.5)
mat_amber, _  = make_em("Amber29", (1.0, 0.65, 0.08), 4.5)
mat_br_r, br_r_em = make_xray("BrainR29", (1.0, 0.20, 0.16), 2.0, 0.22)
mat_br_c, _       = make_xray("BrainC29", (0.15, 0.85, 1.0), 1.8, 0.18)

bpy.ops.mesh.primitive_uv_sphere_add(radius=1.0, location=(-0.06, 0.02, 0.28))
brain_s = bpy.context.active_object; brain_s.scale = (0.31, 0.22, 0.24); brain_s.data.materials.append(mat_br_r)
bpy.ops.object.shade_smooth()

cd2 = bpy.data.cameras.new("CutCam29"); cd2.lens = 48
cam2 = bpy.data.objects.new("CutCam29", cd2); sc.collection.objects.link(cam2); sc.camera = cam2

# S04 (72f, out 216..287): Eyes see stopped -> pulsing cyan bead -> RED BRAIN BLINKS!
add_arrow_group("EyeRay", (0.58, -0.05, 0.11), (0.32, -0.05, 0.11), 0.011, mat_cyan)
add_arrow_group("ToBrain", (0.28, -0.05, 0.12), (0.05, -0.05, 0.28), 0.011, mat_red)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.024, location=(0.58, -0.06, 0.11))
eye_bead = bpy.context.active_object; eye_bead.data.materials.append(mat_cyan); bpy.ops.object.shade_smooth()

print("=== RENDERING S04 (ANIMATED CUTAWAY BRAIN STOP, 72f) ===")
c_idx = idx_cut_start
for f in range(1, 73):
    t = (f - 1) / 72.0
    # Blinking red brain alert every ~0.4s!
    blink = 1.2 + 2.2 * (0.5 + 0.5 * math.sin(f * 0.65))
    br_r_em.inputs["Strength"].default_value = blink
    brain_s.scale = Vector((0.31, 0.22, 0.24)) * (1.0 + 0.03 * math.sin(f * 0.65))
    # Moving sight pulse bead from front -> eye -> brain!
    ph = (f * 0.07) % 1.0
    if ph < 0.5:
        eye_bead.location = Vector((0.58, -0.06, 0.11)).lerp(Vector((0.28, -0.06, 0.12)), ph * 2.0)
    else:
        eye_bead.location = Vector((0.28, -0.06, 0.12)).lerp(Vector((0.02, -0.06, 0.28)), (ph - 0.5) * 2.0)
    cam2.location = Vector((0.06, -2.42 + 0.14 * t, 0.05))
    cam2.rotation_euler = (Vector((0.04, 0.0, 0.05)) - cam2.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = str(OUT_DIR / f"frame_{c_idx:04d}.png")
    bpy.ops.render.render(write_still=True)
    c_idx += 1

# S05 (72f, out 288..359): Cerebellum pulses amber + 3 glowing beads race continuously down spine!
brain_s.data.materials[0] = mat_br_c
brain_s.scale = Vector((0.31, 0.22, 0.24))
eye_bead.scale = (0, 0, 0)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.11, location=(-0.18, -0.04, 0.06))
cereb = bpy.context.active_object; cereb.data.materials.append(mat_amber); bpy.ops.object.shade_smooth()
add_arrow_group("Sp1", (-0.18, -0.05, 0.04), (-0.15, -0.05, -0.25), 0.015, mat_amber)
add_arrow_group("Sp2", (-0.15, -0.05, -0.25), (-0.12, -0.05, -0.52), 0.015, mat_amber)
spine_beads = []
for k in range(3):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.032, location=(-0.18, -0.07, 0.04))
    b = bpy.context.active_object; b.data.materials.append(mat_amber); bpy.ops.object.shade_smooth()
    spine_beads.append(b)

print("=== RENDERING S05 (ANIMATED CUTAWAY AUTOPILOT, 72f) ===")
for f in range(1, 73):
    t = (f - 1) / 72.0
    cereb.scale = Vector((1, 1, 1)) * (1.0 + 0.12 * math.sin(f * 0.55))
    for k, b in enumerate(spine_beads):
        ph = ((f * 0.065) + k / 3.0) % 1.0
        b.location = Vector((-0.18, -0.07, 0.05)).lerp(Vector((-0.12, -0.07, -0.54)), ph)
    cam2.location = Vector((0.04, -2.30 - 0.10 * t, 0.02 - 0.05 * t))
    cam2.rotation_euler = (Vector((0.02, 0.0, 0.02 - 0.04 * t)) - cam2.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = str(OUT_DIR / f"frame_{c_idx:04d}.png")
    bpy.ops.render.render(write_still=True)
    c_idx += 1

# S06 & S07 (72f + 60f = 132f, out 360..491): REAL ANIMATED FULL-BODY X-RAY SILHOUETTE STEPPING ON ESCALATOR!
for o in list(bpy.data.objects):
    if o.name != "CutCam29":
        bpy.data.objects.remove(o, do_unlink=True)

with bpy.data.libraries.load(HOME_BLEND, link=False) as (df, dt):
    keep = ["Armature", "IK_LeftFoot", "IK_RightFoot", "Pole_LeftKnee", "Pole_RightKnee",
            "Wolf3D_Body", "Wolf3D_Head", "Wolf3D_Outfit_Top", "Wolf3D_Outfit_Bottom", "Wolf3D_Outfit_Footwear",
            "EscalatorLanding", "EscStep_00", "EscStep_01", "EscStep_02", "EscStep_03"]
    dt.objects = [n for n in keep if n in df.objects]
for o in dt.objects:
    sc.collection.objects.link(o)

mat_step_x, _ = make_xray("StepX29", (0.60, 0.72, 0.85), 1.0, 0.10)
for o in dt.objects:
    if o.type == 'MESH':
        o.data.materials.clear()
        o.data.materials.append(mat_step_x if o.name.startswith("Esc") else mat_hx)

# Note: Armature ALREADY carries the clean S01 walk->stumble animation (f1..20) from HOME_BLEND!
# We drive S06 (f=4..16 slow-mo lean forward!) and S07 (f=8..14 fast step impact + expanding red shockwave rings!)
lean_s, lean_h = add_arrow_group("LeanArr", (0.20, 0.65, 1.32), (0.20, 1.25, 1.40), 0.030, mat_amber)

print("=== RENDERING S06 (ANIMATED X-RAY LEAN FORWARD, 72f) ===")
for f in range(1, 73):
    t = (f - 1) / 71.0
    # Smoothly step from upright walk (f=4) -> full forward lean (f=15)!
    sc.frame_set(int(round(4 + 11 * t)))
    sc.view_layers[0].update()
    pulse = 0.85 + 0.25 * math.sin(f * 0.45)
    lean_s.scale = Vector((1.0, 1.0, pulse))
    lean_h.location.y = 1.18 + 0.12 * math.sin(f * 0.45)
    cam2.location = Vector((3.40 - 0.18 * t, 0.72 + 0.08 * t, 0.96))
    cam2.data.lens = 42.0
    cam2.rotation_euler = (Vector((0.0, 0.72 + 0.06 * t, 0.96)) - cam2.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = str(OUT_DIR / f"frame_{c_idx:04d}.png")
    bpy.ops.render.render(write_still=True)
    c_idx += 1

# S07 (60f, out 432..491): X-ray leg steps fast onto Step 1 -> cyan speed arrow -> expanding red shockwave rings!
lean_s.scale = (0, 0, 0); lean_h.scale = (0, 0, 0)
spd_s, spd_h = add_arrow_group("SpdArr", (0.20, 0.30, 0.35), (0.20, 0.78, 0.35), 0.024, mat_cyan)
bpy.ops.mesh.primitive_torus_add(major_radius=0.16, minor_radius=0.016, location=(0.20, 0.84, 0.22), rotation=(0, math.pi/2, 0))
ring1 = bpy.context.active_object; ring1.data.materials.append(mat_red)
bpy.ops.mesh.primitive_torus_add(major_radius=0.28, minor_radius=0.012, location=(0.20, 0.84, 0.22), rotation=(0, math.pi/2, 0))
ring2 = bpy.context.active_object; ring2.data.materials.append(mat_red)

print("=== RENDERING S07 (ANIMATED X-RAY SPEED MISMATCH, 60f) ===")
for f in range(1, 61):
    t = (f - 1) / 59.0
    sc.frame_set(int(round(7 + 7 * min(1.0, t * 1.4))))
    sc.view_layers[0].update()
    # Expanding shockwave rings pulsing repeatedly!
    r_ph1 = (f * 0.08) % 1.0
    r_ph2 = ((f * 0.08) + 0.5) % 1.0
    ring1.scale = Vector((1, 1, 1)) * (0.35 + 1.15 * r_ph1)
    ring2.scale = Vector((1, 1, 1)) * (0.35 + 1.15 * r_ph2)
    spd_h.location.y = 0.72 + 0.08 * math.sin(f * 0.5)
    cam2.location = Vector((2.18 - 0.12 * t, 0.68, 0.42))
    cam2.data.lens = 44.0
    cam2.rotation_euler = (Vector((0.0, 0.72, 0.40)) - cam2.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = str(OUT_DIR / f"frame_{c_idx:04d}.png")
    bpy.ops.render.render(write_still=True)
    c_idx += 1

print(f"ALL 9 SHOTS RENDERED! Total frames = {idx_s09} (expected 648)")
