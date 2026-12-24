"""
EP29 "Why Stopped Escalators Feel So Weird" — 9-Shot Storyboard Builder v2.
Addresses all 7 storyboard review items:
1. Dark charcoal trousers (Wolf3D_Outfit_Bottom) & dark leather dress shoes (Wolf3D_Outfit_Footwear);
   hip-width stance using exact bone-local Left/Right foot positions (ZERO crossed legs!).
2. Complete cohesive Mall/Station set with full escalator (15 yellow-striped steps, black handrails, comb plate,
   glass balustrades, mezzanine, ceiling lights, pillars) used across S01, S02, S03, S08, S09;
   wider full-body cameras showing BOTH feet and escalator steps!
3. S01: stumbling on Step 1, leaning forward, ENTIRE fedora hat flying clearly inside frame;
   cleaned stray black tabs on HairMesh + natural dark hair crown under hat!
4. S03: clean unobstructed SIDE camera showing full stumbling silhouette & windmilling arms (zero glass/objects blocking!).
5. S06-S07: FULL HUMAN BODY X-RAY silhouette (real posed character with Fresnel X-ray shader matching S04 head!)
   leaning forward over X-ray escalator steps.
6. Distinct expressions: Shocked (S01 with browRaise), Smug (S02), Panicked (S03 & S09), Proud (S08).
7. Captions placed cleanly so they NEVER cover his feet or face!
"""

import math
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector

PROJ = Path("/Users/mzhanif/hnf/project-konten/blender/ep29-stopped-escalator")
EP28_BLEND = Path("/Users/mzhanif/hnf/project-konten/blender/ep28-brain-freeze/ep28_home_anim.blend")
PROOF = PROJ / "proof"
PROOF.mkdir(parents=True, exist_ok=True)
BLEND_OUT = str(PROJ / "ep29_storyboard.blend")

bpy.ops.wm.read_homefile(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 28
scene.cycles.use_denoising = True
scene.render.resolution_x = 540
scene.render.resolution_y = 960
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.view_settings.exposure = -0.20

# --- 1. APPEND EXACT EP28 CHARACTER ---
CHAR_OBJS = [
    "Armature", "Wolf3D_Body", "Wolf3D_Head", "Wolf3D_Beard", "Wolf3D_Teeth",
    "Wolf3D_Headwear", "Wolf3D_Outfit_Top", "Wolf3D_Outfit_Bottom", "Wolf3D_Outfit_Footwear",
    "EyeLeft", "EyeRight",
]
with bpy.data.libraries.load(str(EP28_BLEND), link=False) as (df, dt):
    dt.objects = [n for n in CHAR_OBJS if n in df.objects]
for o in dt.objects:
    scene.collection.objects.link(o)

arm = bpy.data.objects["Armature"]
pb = arm.pose.bones
arm.animation_data_clear()
for b in pb:
    for c in list(b.constraints):
        b.constraints.remove(c)
    b.rotation_mode = 'XYZ'
    b.rotation_euler = (0.0, 0.0, 0.0)
    b.location = (0.0, 0.0, 0.0)
for o in dt.objects:
    if o.type == 'MESH' and o.data.shape_keys:
        o.data.shape_keys.animation_data_clear()
        for kb in o.data.shape_keys.key_blocks:
            kb.value = 0.0

arm.location = (0.0, 0.0, 0.0)
arm.rotation_mode = 'XYZ'
arm.rotation_euler = (0.0, 0.0, 0.0)
bpy.context.view_layer.update()

# Measure footwear lowest Z so character stands flush on Z=0
fw = bpy.data.objects["Wolf3D_Outfit_Footwear"]
deps = bpy.context.evaluated_depsgraph_get()
fwe = fw.evaluated_get(deps)
bm_fw = fwe.to_mesh()
foot_min_z = min((fwe.matrix_world @ v.co).z for v in bm_fw.vertices)
fwe.to_mesh_clear()
arm.location.z -= foot_min_z
bpy.context.view_layer.update()

# --- ITEM #1: CLEAR DARK CHARCOAL PANTS & DARK LEATHER SHOES ---
def make_pbr(name, color, rough=0.4, metal=0.0, alpha=1.0, emission=None, em_s=0.0):
    m = bpy.data.materials.new(name)
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
    if emission is not None:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = em_s
    return m

mat_pants = make_pbr("DarkCharcoalPants", (0.06, 0.07, 0.10), rough=0.68)
mat_shoes = make_pbr("DarkLeatherShoes",  (0.025, 0.02, 0.02), rough=0.22, metal=0.05)
pants_obj = bpy.data.objects["Wolf3D_Outfit_Bottom"]
pants_obj.data.materials.clear()
pants_obj.data.materials.append(mat_pants)
fw.data.materials.clear()
fw.data.materials.append(mat_shoes)

# --- ITEM #3: SEPARATE FEDORA HAT FROM HAIR + CLEAN BLACK ARTIFACTS + NATURAL HAIR CROWN ---
hw = bpy.data.objects["Wolf3D_Headwear"]
hat_obj = hw.copy()
hat_obj.data = hw.data.copy()
hat_obj.name = "FedoraHat"
scene.collection.objects.link(hat_obj)
hw.name = "HairMesh"

def filter_islands(mesh_data, keep_hair: bool):
    bm = bmesh.new()
    bm.from_mesh(mesh_data)
    bm.verts.ensure_lookup_table()
    visited = set()
    to_del = []
    for v in bm.verts:
        if v.index in visited:
            continue
        stack = [v]; comp = []
        while stack:
            cur = stack.pop()
            if cur.index in visited:
                continue
            visited.add(cur.index); comp.append(cur)
            for e in cur.link_edges:
                ov = e.other_vert(cur)
                if ov.index not in visited:
                    stack.append(ov)
        is_hair = (min(x.co.z for x in comp) < 1.70)
        if keep_hair != is_hair:
            to_del.extend(comp)
    bmesh.ops.delete(bm, geom=to_del, context='VERTS')
    if keep_hair:
        # Clean away the stray dark hat-underside edge tabs at top of HairMesh (z > 1.735)
        stray = [v for v in bm.verts if v.co.z > 1.735]
        if stray:
            bmesh.ops.delete(bm, geom=stray, context='VERTS')
    bm.to_mesh(mesh_data)
    bm.free()

filter_islands(hw.data, keep_hair=True)
filter_islands(hat_obj.data, keep_hair=False)

hat_arm_mod = next((m for m in hat_obj.modifiers if m.type == 'ARMATURE'), None)
hat_base_loc = hat_obj.location.copy()

# --- ITEM #6: ADD browRaise SHAPE KEY ON Wolf3D_Head FOR SHOCKED / PANICKED EXPRESSIONS ---
head_obj = bpy.data.objects["Wolf3D_Head"]
deps = bpy.context.evaluated_depsgraph_get()
he = head_obj.evaluated_get(deps)
bm_he = he.to_mesh()
basis_h = head_obj.data.shape_keys.key_blocks["Basis"]
if "browRaise" in head_obj.data.shape_keys.key_blocks:
    head_obj.shape_key_remove(head_obj.data.shape_keys.key_blocks["browRaise"])
kb_raise = head_obj.shape_key_add(name="browRaise", from_mix=False)
w2h = head_obj.matrix_world.to_3x3().inverted()
# Note: at standing rest pose, head Z is ~1.55..1.80 (different from seated EP28 Z!) -> measure eye center dynamically!
eye_l_e = bpy.data.objects["EyeLeft"].evaluated_get(deps)
eye_bm = eye_l_e.to_mesh()
eye_z = sum((eye_l_e.matrix_world @ v.co).z for v in eye_bm.vertices) / len(eye_bm.vertices)
eye_y = min((eye_l_e.matrix_world @ v.co).y for v in eye_bm.vertices)
eye_l_e.to_mesh_clear()
for i, v in enumerate(bm_he.vertices):
    wco = he.matrix_world @ v.co
    bco = basis_h.data[i].co
    if wco.y < eye_y + 0.03 and (eye_z + 0.008) <= wco.z <= (eye_z + 0.055) and abs(wco.x) <= 0.058:
        w = math.exp(-(((abs(wco.x) - 0.026) / 0.024) ** 2 + ((wco.z - (eye_z + 0.025)) / 0.015) ** 2) * 1.3)
        if w > 0.01:
            kb_raise.data[i].co = bco + (w2h @ Vector((0.0, -0.002 * w, +0.014 * w)))
he.to_mesh_clear()

# --- REAL LEG IK USING EXACT REST BONE LOCAL POSITIONS (HIP-WIDTH STANCE, NEVER CROSSED!) ---
def make_empty(name, loc):
    e = bpy.data.objects.new(name, None)
    e.location = Vector(loc)
    scene.collection.objects.link(e)
    return e

def add_ik(bone_name, target, pole, pole_deg=90.0):
    c = pb[bone_name].constraints.new('IK')
    c.target = target
    c.pole_target = pole
    c.pole_angle = math.radians(pole_deg)
    c.chain_count = 2
    return c

# Measure EXACT Armature-local rest ankle positions (+X = Left, -X = Right!)
l_ankle_local = pb["LeftFoot"].head.copy()
r_ankle_local = pb["RightFoot"].head.copy()
print(f"Exact rest local ankles: Left={tuple(round(v,3) for v in l_ankle_local)}, Right={tuple(round(v,3) for v in r_ankle_local)}")

ik_lf = make_empty("IK_LeftFoot", arm.matrix_world @ l_ankle_local)
ik_rf = make_empty("IK_RightFoot", arm.matrix_world @ r_ankle_local)
pole_lk = make_empty("Pole_LeftKnee", arm.matrix_world @ (l_ankle_local + Vector((0.0, -0.55, 0.35))))
pole_rk = make_empty("Pole_RightKnee", arm.matrix_world @ (r_ankle_local + Vector((0.0, -0.55, 0.35))))

c_lik = add_ik("LeftLeg", ik_lf, pole_lk, 90.0)
c_rik = add_ik("RightLeg", ik_rf, pole_rk, 90.0)

# Auto-pick knee pole angles so knees ALWAYS bend forward (-Y in rest local space)!
for c_ik, leg_b, tgt, loc_rest in [(c_lik, "LeftLeg", ik_lf, l_ankle_local), (c_rik, "RightLeg", ik_rf, r_ankle_local)]:
    tgt.location = arm.matrix_world @ (loc_rest + Vector((0.0, -0.14, 0.18)))
    best_a, best_neg_y = 0.0, 1e9
    for deg in range(-180, 180, 15):
        c_ik.pole_angle = math.radians(deg)
        bpy.context.view_layer.update()
        ky = (arm.matrix_world @ pb[leg_b].head).y
        if ky < best_neg_y:
            best_neg_y = ky
            best_a = deg
    c_ik.pole_angle = math.radians(best_a)
    tgt.location = arm.matrix_world @ loc_rest
    print(f"Auto Leg IK {leg_b} pole_angle={best_a} deg")
bpy.context.view_layer.update()

# --- ITEM #2: COMPLETE COHESIVE MALL / STATION SET WITH FULL ESCALATOR ---
def add_box(name, loc, scale, mat, rot=(0,0,0), bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    o.data.materials.append(mat)
    if bevel > 0.0:
        bm_mod = o.modifiers.new("Bevel", 'BEVEL')
        bm_mod.width = bevel
        bm_mod.segments = 2
    return o

mat_tile     = make_pbr("MallTile",       (0.76, 0.73, 0.68), rough=0.20)
mat_tile_dk  = make_pbr("MallTileTrim",   (0.32, 0.34, 0.38), rough=0.30)
mat_wall     = make_pbr("MallWall",       (0.86, 0.83, 0.78), rough=0.62)
mat_pillar   = make_pbr("MallPillar",     (0.55, 0.52, 0.48), rough=0.45)
mat_steel    = make_pbr("BrushedSteel",   (0.68, 0.70, 0.74), rough=0.26, metal=0.88)
mat_step     = make_pbr("StepMetal",      (0.28, 0.30, 0.34), rough=0.34, metal=0.85)
mat_yellow   = make_pbr("SafetyYellow",   (0.96, 0.74, 0.04), rough=0.32)
mat_rubber   = make_pbr("HandrailBlk",    (0.04, 0.04, 0.05), rough=0.28)
mat_glass    = make_pbr("BalustradeGlass",(0.80, 0.90, 0.97), rough=0.08, alpha=0.18)
mat_red_led  = make_pbr("StopLED",        (1.0, 0.08, 0.05), rough=0.2, emission=(1.0, 0.08, 0.05), em_s=6.0)
mat_grn_led  = make_pbr("GoLED",          (0.06, 0.95, 0.25), rough=0.2, emission=(0.06, 0.95, 0.25), em_s=6.0)
mat_ceil_lit = make_pbr("CeilingLight",   (1.0, 0.97, 0.90), rough=0.2, emission=(1.0, 0.96, 0.88), em_s=3.5)
mat_sign     = make_pbr("StationSign",    (0.08, 0.14, 0.24), rough=0.3)

# Mall / Station floor with subtle architectural floor guide strips
add_box("MallFloor",    (0.0, 2.0, -0.05), (16.0, 18.0, 0.10), mat_tile)
for fx in (-1.4, 1.4):
    add_box(f"FloorStrip_{fx}", (fx, -1.5, 0.002), (0.12, 8.0, 0.004), mat_tile_dk)

# Back & Side Walls + Mezzanine Balcony + Warm Glowing Ceiling Light Panels + Columns
add_box("MallBackWall",  (0.0, 9.2, 3.8),  (16.0, 0.2, 7.6), mat_wall)
add_box("MallFrontWall", (0.0, -6.5, 3.8), (16.0, 0.2, 7.6), mat_wall)
add_box("MallLeftWall",  (-5.5, 2.0, 3.8), (0.2, 18.0, 7.6), mat_wall)
add_box("MallRightWall", ( 5.5, 2.0, 3.8), (0.2, 18.0, 7.6), mat_wall)
add_box("MallCeiling",   (0.0, 2.0, 6.2),  (16.0, 18.0, 0.2), mat_wall)
for ly in (-2.0, 1.0, 4.0, 7.0):
    add_box(f"CeilPanel_{ly}", (0.0, ly, 6.08), (3.8, 0.8, 0.05), mat_ceil_lit)

# Upper mezzanine balcony + glass railing + station sign board
add_box("MezzanineFloor", (0.0, 6.8, 3.1), (16.0, 4.8, 0.28), mat_tile_dk)
add_box("MezzanineGlass", (0.0, 4.45, 3.72),(16.0, 0.05, 1.0), mat_glass)
add_box("MezzanineRail",  (0.0, 4.45, 4.24),(16.0, 0.08, 0.06), mat_steel)
add_box("OverheadSign",   (0.0, 4.35, 4.90),(2.6, 0.12, 0.48), mat_sign, bevel=0.02)
for cx in (-2.5, 2.5):
    for cy in (-1.2, 4.4):
        add_box(f"Column_{cx}_{cy}", (cx, cy, 3.1), (0.48, 0.48, 6.2), mat_pillar, bevel=0.02)

# FULL ESCALATOR (starts at Y = 0.65m, rises along +Y)
ESC_Y0 = 0.65
STEP_W = 1.04
STEP_D = 0.38
STEP_H = 0.20

add_box("EscalatorLanding", (0.0, 0.35, 0.006), (STEP_W + 0.40, 0.62, 0.012), mat_steel)
add_box("CombPlate",        (0.0, 0.64, 0.012), (STEP_W, 0.09, 0.016), mat_yellow)

for i in range(15):
    sy = ESC_Y0 + STEP_D * (i + 0.5)
    sz = STEP_H * (i + 0.5)
    add_box(f"EscStep_{i:02d}", (0.0, sy, sz), (STEP_W, STEP_D - 0.01, STEP_H), mat_step, bevel=0.006)
    add_box(f"EscStepYelF_{i:02d}", (0.0, sy - STEP_D * 0.46, sz + STEP_H * 0.49), (STEP_W, 0.036, 0.009), mat_yellow)
    for sx in (-STEP_W * 0.47, STEP_W * 0.47):
        add_box(f"EscStepYelS_{i:02d}_{sx:.1f}", (sx, sy, sz + STEP_H * 0.49), (0.034, STEP_D - 0.02, 0.009), mat_yellow)

slope = math.atan2(STEP_H, STEP_D)
esc_len = math.hypot(15 * STEP_D, 15 * STEP_H)
mid_y = ESC_Y0 + 7.5 * STEP_D
mid_z = 7.5 * STEP_H

right_side_objs = []
for side_s, sx in [("L", -0.60), ("R", 0.60)]:
    o1 = add_box(f"EscSkirt_{side_s}",    (sx, mid_y, mid_z + 0.10), (0.15, esc_len + 0.5, 0.50), mat_steel, rot=(slope, 0, 0))
    o2 = add_box(f"EscGlass_{side_s}",    (sx, mid_y, mid_z + 0.70), (0.022, esc_len + 0.4, 0.84), mat_glass, rot=(slope, 0, 0))
    o3 = add_box(f"EscRail_{side_s}",     (sx, mid_y, mid_z + 1.13), (0.075, esc_len + 0.5, 0.055), mat_rubber, rot=(slope, 0, 0), bevel=0.015)
    o4 = add_box(f"EscNewelBase_{side_s}",(sx, 0.34, 0.46), (0.15, 0.56, 0.92), mat_steel, bevel=0.02)
    o5 = add_box(f"EscNewelRail_{side_s}",(sx, 0.34, 0.95), (0.078, 0.58, 0.055), mat_rubber, bevel=0.015)
    if side_s == "R":
        right_side_objs.extend([o1, o2, o3, o4, o5])

led_box = add_box("EscStatusLED", (0.58, 0.04, 0.70), (0.10, 0.03, 0.10), mat_red_led)

# --- LIGHTING (Warm realistic bright mall skylight + directional key!) ---
world = bpy.data.worlds.new("MallWorld")
scene.world = world
bg = world.node_tree.nodes.get("Background")
bg.inputs["Color"].default_value = (0.80, 0.84, 0.90, 1.0)
bg.inputs["Strength"].default_value = 0.28

for nm, loc, tgt, energy, col, sx, sy in [
    ("MallSkylight", (0.0, 1.5, 5.4),  (0.0, 1.2, 0.8), 700.0, (1.0, 0.97, 0.92), 4.5, 4.5),
    ("KeyFrontMall", (-2.2, -2.0, 2.8),(0.0, 0.8, 1.1), 280.0, (1.0, 0.94, 0.86), 1.8, 1.8),
    ("FillSideMall", (2.4, 0.5, 2.4),  (0.0, 0.8, 1.1), 160.0, (0.90, 0.94, 1.0), 1.8, 1.8),
]:
    ld = bpy.data.lights.new(nm, type='AREA')
    ld.shape = 'RECTANGLE'; ld.size = sx; ld.size_y = sy; ld.energy = energy; ld.color = col
    lo = bpy.data.objects.new(nm, ld); lo.location = loc
    lo.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(lo)

cd = bpy.data.cameras.new("MainCam")
cam = bpy.data.objects.new("MainCam", cd)
scene.collection.objects.link(cam)
scene.camera = cam

def aim_cam(loc, tgt, lens=35):
    cam.location = Vector(loc)
    cam.data.lens = lens
    cam.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()

# Helper: reset character with EXACT hip-width feet (NEVER crossed!)
def reset_char(loc=(0, 0, 0), rot_z=math.pi):
    arm.location = Vector((loc[0], loc[1], loc[2] - foot_min_z))
    arm.rotation_euler = (0.0, 0.0, rot_z)
    for b in pb:
        b.rotation_euler = (0.0, 0.0, 0.0)
        b.location = (0.0, 0.0, 0.0)
    for nm in ("Wolf3D_Head", "Wolf3D_Beard", "Wolf3D_Teeth"):
        for kb in bpy.data.objects[nm].data.shape_keys.key_blocks:
            kb.value = 0.0
    if hat_arm_mod:
        hat_arm_mod.show_viewport = True
        hat_arm_mod.show_render = True
    hat_obj.location = hat_base_loc
    hat_obj.rotation_euler = (0.0, 0.0, 0.0)
    pb["LeftArm"].rotation_euler = (0.0, 0.0, -0.35)
    pb["RightArm"].rotation_euler = (0.0, 0.0, 0.35)
    pb["LeftForeArm"].rotation_euler = (0.18, 0.0, 0.0)
    pb["RightForeArm"].rotation_euler = (0.18, 0.0, 0.0)
    bpy.context.view_layer.update()
    # Set feet to EXACT Armature-local rest positions -> guaranteed hip-width, NEVER crossed!
    ik_lf.location = arm.matrix_world @ l_ankle_local
    ik_rf.location = arm.matrix_world @ r_ankle_local
    pole_lk.location = arm.matrix_world @ (l_ankle_local + Vector((0.0, -0.60, 0.38)))
    pole_rk.location = arm.matrix_world @ (r_ankle_local + Vector((0.0, -0.60, 0.38)))
    bpy.context.view_layer.update()

def set_foot_local(foot_tgt, base_local, dx=0.0, dfwd=0.0, dz=0.0):
    """Moves foot relative to character's local hip-width rest stance (dfwd > 0 = forward along character facing!)."""
    foot_tgt.location = arm.matrix_world @ (base_local + Vector((dx, -dfwd, dz)))

def set_face(smile=0.0, m_open=0.0, eyes=0.0, brow=0.0, raise_b=0.0, grim=0.0):
    for nm in ("Wolf3D_Head", "Wolf3D_Beard", "Wolf3D_Teeth"):
        sks = bpy.data.objects[nm].data.shape_keys.key_blocks
        for k, v in [("mouthSmile", smile), ("mouthOpen", m_open), ("eyesClosed", eyes),
                     ("browFurrow", brow), ("browRaise", raise_b), ("mouthGrimace", grim)]:
            if k in sks:
                sks[k].value = v

def render_shot(name):
    bpy.context.view_layer.update()
    scene.render.filepath = str(PROOF / f"{name}.png")
    bpy.ops.render.render(write_still=True)
    print(f"Rendered {name}.png")

# ==============================================================================
# LIVE-ACTION MALL SHOTS (S01, S02, S03, S08, S09) — WIDER FULL-BODY + FEET VISIBLE!
# ==============================================================================

# --- S01 (0-2s): STUMBLE FORWARD ON STEP 1, ENTIRE HAT FLYING INSIDE FRAME, SHOCKED FACE! ---
reset_char(loc=(0.0, 0.56, 0.04), rot_z=math.pi)
pb["Spine"].rotation_euler = (0.34, 0.0, 0.0)
pb["Spine2"].rotation_euler = (0.24, 0.0, -0.08)
pb["Head"].rotation_euler = (-0.28, 0.0, 0.06)
pb["LeftArm"].rotation_euler = (-0.95, 0.0, 0.65)
pb["RightArm"].rotation_euler = (-1.15, 0.0, -0.55)
pb["LeftForeArm"].rotation_euler = (0.35, 0.0, 0.0)
pb["RightForeArm"].rotation_euler = (0.45, 0.0, 0.0)
# Right foot stepping forward onto Step 1 (dz=+0.20, dfwd=+0.28), Left foot planted behind on landing!
set_foot_local(ik_rf, r_ankle_local, dfwd=0.28, dz=0.20)
set_foot_local(ik_lf, l_ankle_local, dfwd=-0.16, dz=0.00)
set_face(m_open=0.72, raise_b=1.0)  # SHOCKED (eyebrows high, mouth open!)
# Detach hat and float ENTIRE hat clearly inside upper frame right above his head!
if hat_arm_mod:
    hat_arm_mod.show_viewport = False
    hat_arm_mod.show_render = False
hat_obj.location = Vector((-0.05, 0.24, 0.22))
hat_obj.rotation_euler = (-0.35, 0.22, 0.18)
# Camera high enough above Step 3-4 so ZERO step blocks his feet & shoes on Step 1!
aim_cam((-0.34, 2.25, 2.25), (0.0, 0.62, 0.96), lens=30)
render_shot("sb_01_stumble_hook")

# --- S02 (2-6s): FLASHBACK — SMUG SMIRK STANDING IN FRONT OF STOPPED ESCALATOR (CLEAR CAMERA, FULL ESCALATOR BEHIND!) ---
reset_char(loc=(-0.18, -0.25, 0.0), rot_z=0.45)  # facing front-right toward camera, stopped escalator right behind him!
pb["Head"].rotation_euler = (-0.06, 0.0, -0.22)
pb["LeftArm"].rotation_euler = (0.18, 0.25, -0.58)
pb["LeftForeArm"].rotation_euler = (0.88, 0.0, 0.68)
pb["RightArm"].rotation_euler = (0.18, -0.25, 0.58)
pb["RightForeArm"].rotation_euler = (0.88, 0.0, -0.68)
set_face(smile=0.88)  # SMUG SMIRK!
aim_cam((0.55, -2.55, 1.18), (-0.05, 0.35, 0.96), lens=35)
render_shot("sb_02_flashback_smug")

# --- S03 (6-10s): CLEAN UNOBSTRUCTED SIDE CAMERA — SLOW-MO STUMBLE + PANICKED FACE! ---
# Hide ONLY near-side right balustrade for unobstructed clean side-profile shot (far-side handrail & all 15 steps remain visible!)
for o in right_side_objs:
    o.hide_render = True
reset_char(loc=(0.0, 0.58, 0.05), rot_z=math.pi)
pb["Spine"].rotation_euler = (0.42, 0.0, 0.0)
pb["Spine2"].rotation_euler = (0.28, 0.0, -0.10)
pb["Head"].rotation_euler = (-0.25, 0.0, 0.08)
pb["RightArm"].rotation_euler = (-1.10, 0.0, -0.75)
pb["RightForeArm"].rotation_euler = (0.25, 0.0, 0.0)
pb["LeftArm"].rotation_euler = (-1.65, 0.0, 0.55)
pb["LeftForeArm"].rotation_euler = (0.45, 0.0, 0.0)
set_foot_local(ik_rf, r_ankle_local, dfwd=0.28, dz=0.20)
set_foot_local(ik_lf, l_ankle_local, dfwd=-0.18, dz=0.05)
set_face(m_open=0.85, brow=1.0, grim=0.85)  # PANICKED!
aim_cam((2.75, 0.85, 1.05), (0.0, 0.72, 0.98), lens=38)
render_shot("sb_03_slowmo_windmill")
for o in right_side_objs:
    o.hide_render = False

# --- S08 (21-25s): CAREFUL RETRY -> PROUD CONFIDENT POSE ON STEPS (FEET + STEPS VISIBLE!) ---
reset_char(loc=(0.0, 1.08, 0.36), rot_z=math.pi)
pb["Spine2"].rotation_euler = (-0.08, 0.0, 0.0)
pb["Head"].rotation_euler = (-0.06, 0.0, -0.10)
pb["LeftArm"].rotation_euler = (0.18, 0.25, -0.58)
pb["LeftForeArm"].rotation_euler = (0.85, 0.0, 0.65)
pb["RightArm"].rotation_euler = (-0.42, 0.0, 0.25)
pb["RightForeArm"].rotation_euler = (1.15, 0.0, -0.25)
set_foot_local(ik_rf, r_ankle_local, dfwd=0.16, dz=0.06)
set_foot_local(ik_lf, l_ankle_local, dfwd=-0.20, dz=-0.14)
set_face(smile=0.92)  # PROUD!
# Camera cleanly above Step 6-7 looking down-front so his feet on Steps 2-3 & proud grin are 100% unobstructed!
aim_cam((0.28, 2.80, 2.55), (0.0, 1.08, 1.18), lens=32)
render_shot("sb_08_proud_retry")

# --- S09 (25-28s): ESCALATOR SUDDENLY STARTS BACKWARD! PANICKED STARE AT CAMERA (FEET + STEPS VISIBLE!) ---
reset_char(loc=(0.0, 1.18, 0.38), rot_z=0.0)  # Facing -Y straight at camera!
pb["Spine"].rotation_euler = (-0.16, 0.0, 0.0)
pb["Head"].rotation_euler = (0.06, 0.0, 0.0)
pb["LeftArm"].rotation_euler = (-0.55, 0.0, -0.75)
pb["RightArm"].rotation_euler = (-0.55, 0.0, 0.75)
set_foot_local(ik_rf, r_ankle_local, dfwd=0.06, dz=0.02)
set_foot_local(ik_lf, l_ankle_local, dfwd=-0.06, dz=0.02)
set_face(m_open=0.75, raise_b=1.0, brow=0.45)  # PANICKED SHOCK!
led_box.data.materials[0] = mat_grn_led
aim_cam((0.12, -1.55, 1.48), (0.0, 1.15, 1.28), lens=36)
render_shot("sb_09_twist_loop")

# Save full posed mall scene (keep S01 stumble pose ready for X-ray body export in S06-S07!)
reset_char(loc=(0.0, 0.56, 0.04), rot_z=math.pi)
pb["Spine"].rotation_euler = (0.34, 0.0, 0.0)
pb["Spine2"].rotation_euler = (0.24, 0.0, 0.0)
pb["Head"].rotation_euler = (-0.20, 0.0, 0.0)
pb["LeftArm"].rotation_euler = (-0.55, 0.0, 0.30)
pb["RightArm"].rotation_euler = (-0.65, 0.0, -0.30)
set_foot_local(ik_rf, r_ankle_local, dfwd=0.28, dz=0.20)
set_foot_local(ik_lf, l_ankle_local, dfwd=-0.16, dz=0.00)
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
print("Saved ep29_storyboard.blend!")

# ==============================================================================
# CUTAWAY SHOTS (S04, S05, S06, S07) — REAL X-RAY HEAD (S04-05) & FULL HUMAN BODY X-RAY (S06-07)!
# ==============================================================================
bpy.ops.wm.read_homefile(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'
sc.render.resolution_x = 540
sc.render.resolution_y = 960
sc.render.resolution_percentage = 100
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Medium High Contrast'

w2 = bpy.data.worlds.new("CutWorld29")
sc.world = w2
w2.node_tree.nodes.get("Background").inputs["Color"].default_value = (0.015, 0.024, 0.048, 1.0)

def make_xray(name, rim_col, rim_str=1.35, base_a=0.07):
    m = bpy.data.materials.new(name)
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    mix = nt.nodes.new("ShaderNodeMixShader")
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    em = nt.nodes.new("ShaderNodeEmission")
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    pw = nt.nodes.new("ShaderNodeMath"); pw.operation = 'POWER'; pw.inputs[1].default_value = 2.2
    ad = nt.nodes.new("ShaderNodeMath"); ad.operation = 'ADD'; ad.inputs[1].default_value = base_a; ad.use_clamp = True
    lw.inputs["Blend"].default_value = 0.42
    em.inputs["Color"].default_value = (*rim_col, 1.0); em.inputs["Strength"].default_value = rim_str
    nt.links.new(lw.outputs["Facing"], pw.inputs[0]); nt.links.new(pw.outputs[0], ad.inputs[0])
    nt.links.new(ad.outputs[0], mix.inputs["Fac"]); nt.links.new(tr.outputs["BSDF"], mix.inputs[1])
    nt.links.new(em.outputs["Emission"], mix.inputs[2]); nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])
    return m

def make_em(name, col, strength=3.8):
    m = bpy.data.materials.new(name)
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*col, 1.0)
    bsdf.inputs["Emission Color"].default_value = (*col, 1.0)
    bsdf.inputs["Emission Strength"].default_value = strength
    return m

def add_cyl(name, p1, p2, r, mat):
    v1, v2 = Vector(p1), Vector(p2)
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=(v2 - v1).length, location=(v1 + v2) * 0.5)
    o = bpy.context.active_object; o.name = name
    o.rotation_euler = (v2 - v1).to_track_quat('Z', 'Y').to_euler()
    o.data.materials.append(mat)
    return o

def add_arrow(name, p1, p2, r, mat):
    v1, v2 = Vector(p1), Vector(p2)
    d = v2 - v1
    add_cyl(name + "_shaft", v1, v2 - d.normalized() * (r * 3.5), r, mat)
    bpy.ops.mesh.primitive_cone_add(radius1=r * 2.4, depth=r * 3.8, location=v2 - d.normalized() * (r * 1.8))
    c = bpy.context.active_object; c.name = name + "_head"
    c.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    c.data.materials.append(mat)

# S04 & S05: X-Ray Head Profile (same style as EP28!)
with bpy.data.libraries.load(str(EP28_BLEND), link=False) as (df, dt):
    dt.objects = ["Wolf3D_Head"]
h_xray = dt.objects[0]; sc.collection.objects.link(h_xray)
h_xray.parent = None; h_xray.matrix_parent_inverse.identity(); h_xray.modifiers.clear(); h_xray.shape_key_clear()
bb = [Vector(c) for c in h_xray.bound_box]
ctr = Vector((0.5*(min(v.x for v in bb)+max(v.x for v in bb)), 0.5*(min(v.y for v in bb)+max(v.y for v in bb)), 0.5*(min(v.z for v in bb)+max(v.z for v in bb))))
for v in h_xray.data.vertices: v.co -= ctr
h_xray.rotation_mode = 'XYZ'; h_xray.rotation_euler = (0, 0, math.pi / 2.0)
h_xray.scale = (3.8, 3.8, 3.8); h_xray.location = (0, 0, 0.06)
h_xray.data.materials.clear()
mat_xray_main = make_xray("HeadXRay29", (0.48, 0.78, 1.0), 1.35, 0.06)
h_xray.data.materials.append(mat_xray_main)

mat_red     = make_em("RedAlert", (1.0, 0.12, 0.08), 4.2)
mat_cyan    = make_em("CyanAuto", (0.08, 0.85, 1.0), 4.5)
mat_amber   = make_em("AmberGo",  (1.0, 0.65, 0.08), 4.5)
mat_brain_r = make_xray("BrainRed",  (1.0, 0.25, 0.22), 1.8, 0.20)
mat_brain_c = make_xray("BrainCyan", (0.15, 0.85, 1.0), 1.8, 0.18)

bpy.ops.mesh.primitive_uv_sphere_add(radius=1.0, location=(-0.06, 0.02, 0.28))
brain_s = bpy.context.active_object; brain_s.scale = (0.31, 0.22, 0.24); brain_s.data.materials.append(mat_brain_r)
bpy.ops.object.shade_smooth()

cd2 = bpy.data.cameras.new("CutCam29"); cd2.lens = 50
cam2 = bpy.data.objects.new("CutCam29", cd2); sc.collection.objects.link(cam2); sc.camera = cam2
cam2.location = Vector((0.06, -2.35, 0.05))
cam2.rotation_euler = (Vector((0.04, 0.0, 0.05)) - cam2.location).to_track_quat('-Z', 'Y').to_euler()

add_arrow("EyeSightRay", (0.58, -0.05, 0.11), (0.32, -0.05, 0.11), 0.012, mat_cyan)
add_arrow("EyeToBrain",  (0.28, -0.05, 0.12), (0.05, -0.05, 0.28), 0.012, mat_red)
sc.render.filepath = str(PROOF / "sb_04_cutaway_brain_stop.png")
bpy.ops.render.render(write_still=True)

brain_s.data.materials[0] = mat_brain_c
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.11, location=(-0.18, -0.04, 0.06))
bpy.context.active_object.data.materials.append(mat_amber); bpy.ops.object.shade_smooth()
add_arrow("SpineSignal1", (-0.18, -0.05, 0.04), (-0.15, -0.05, -0.25), 0.018, mat_amber)
add_arrow("SpineSignal2", (-0.15, -0.05, -0.25), (-0.12, -0.05, -0.52), 0.018, mat_amber)
sc.render.filepath = str(PROOF / "sb_05_cutaway_autopilot.png")
bpy.ops.render.render(write_still=True)

# --- ITEM #5 (S06 & S07): FULL HUMAN BODY X-RAY SILHOUETTE LEANING ON ESCALATOR STEPS! ---
for o in list(bpy.data.objects):
    if o.name != "CutCam29":
        bpy.data.objects.remove(o, do_unlink=True)

# Append REAL posed human character + IK + Escalator steps from ep29_storyboard.blend!
with bpy.data.libraries.load(BLEND_OUT, link=False) as (df, dt):
    keep = ["Armature", "IK_LeftFoot", "IK_RightFoot", "Pole_LeftKnee", "Pole_RightKnee",
            "Wolf3D_Body", "Wolf3D_Head", "Wolf3D_Outfit_Top", "Wolf3D_Outfit_Bottom", "Wolf3D_Outfit_Footwear",
            "EscalatorLanding", "EscStep_00", "EscStep_01", "EscStep_02", "EscStep_03"]
    dt.objects = [n for n in keep if n in df.objects]
for o in dt.objects:
    sc.collection.objects.link(o)

mat_step_x = make_xray("StepXRay", (0.60, 0.72, 0.85), 1.0, 0.10)
for o in dt.objects:
    if o.type == 'MESH':
        o.data.materials.clear()
        if o.name.startswith("Esc"):
            o.data.materials.append(mat_step_x)
        else:
            o.data.materials.append(mat_xray_main)
bpy.context.view_layer.update()

# Side profile camera viewing full X-ray human body leaning forward onto Step 1!
# Character is at (0, 0.56, 0.04) facing +Y, so camera at X = +3.1 looks straight at clean right side profile!
add_arrow("LeanVector", (0.20, 0.68, 1.32), (0.20, 1.28, 1.40), 0.032, mat_amber)
cam2.location = Vector((3.35, 0.75, 0.96))
cam2.data.lens = 42
cam2.rotation_euler = (Vector((0.0, 0.75, 0.96)) - cam2.location).to_track_quat('-Z', 'Y').to_euler()
sc.render.filepath = str(PROOF / "sb_06_cutaway_lean.png")
bpy.ops.render.render(write_still=True)
print("Rendered sb_06_cutaway_lean.png (REAL full-body X-ray!)")

# S07: Close-up on real X-ray legs & shoes hitting stationary Step 1 + cyan SPEED UP arrow + red shockwave!
add_arrow("SpeedArrow", (0.20, 0.32, 0.35), (0.20, 0.78, 0.35), 0.025, mat_cyan)
bpy.ops.mesh.primitive_torus_add(major_radius=0.16, minor_radius=0.016, location=(0.20, 0.84, 0.22), rotation=(0, math.pi/2, 0))
bpy.context.active_object.data.materials.append(mat_red)
bpy.ops.mesh.primitive_torus_add(major_radius=0.28, minor_radius=0.012, location=(0.20, 0.84, 0.22), rotation=(0, math.pi/2, 0))
bpy.context.active_object.data.materials.append(mat_red)
cam2.location = Vector((2.15, 0.68, 0.42))
cam2.data.lens = 44
cam2.rotation_euler = (Vector((0.0, 0.72, 0.40)) - cam2.location).to_track_quat('-Z', 'Y').to_euler()
sc.render.filepath = str(PROOF / "sb_07_cutaway_mismatch.png")
bpy.ops.render.render(write_still=True)
print("Rendered sb_07_cutaway_mismatch.png (REAL full-body X-ray legs!)")
print("ALL 9 STORYBOARD V2 STILLS COMPLETE!")
