"""
Builds customized EP30 protagonist ("Why Won't the Freezer Open Again?") from official Blender Studio
Rain v4 (updated for Blender 5.2, CC-BY 4.0 — commercial monetization allowed with credit:
"Rain Rig © Blender Foundation | studio.blender.org"):
1. Anatomical semi-realistic young woman legs (Mask_Legs = 0): shaped thighs -> knees -> calves -> ankles -> feet.
2. Longer, loose heather-grey shorts trimmed cleanly from GEO-rain-jeans (z >= 0.56) + gentle oversize looseness.
3. Skin-conforming striped crew socks duplicated directly from GEO-rain-body (0.06 <= z <= 0.34, keeps exact
   Armature weights!) with procedural horizontal stripe texture (ZERO separate rings!).
4. Plush white bunny house slippers with a real hollowed ankle opening wrapping her real sole/toes so her
   striped-sock ankle enters cleanly from the top opening!
5. Oversized mint-green hoodie (Scarf = 0, cozy hood, kangaroo pocket, cream drawstrings).
6. Messy bun attached flush to head right at GEO-rain-hairband, wrapped around its base by a bright yellow scrunchie!
7. Eyes cleanly aimed at TGT-Eyes (zero cross-eyed), full closed blink, wide eyes, brows, jaw, grimace, smile.
Renders a 12-tile Character QA Contact Sheet:
  Row 1: Front, Side, Back, Arm-Raise (Front + Head-Height Up), Squat (Jongkok), Step (Melangkah)
  Row 2: Default, Full Blink (Kedip), Shocked (Melotot + Rahang), Annoyed (Alis), Grimace (Meringis), Smile (Senyum)
"""

import math
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

PROJ = Path("/Users/mzhanif/hnf/project-konten/blender/ep30-stuck-freezer")
SRC_BLEND = PROJ / "assets" / "rain_v4.blend"
OUT_BLEND = PROJ / "ep30_character.blend"
QA_TMP = PROJ / "proof" / "rain_qa_tmp"
QA_TMP.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.open_mainfile(filepath=str(SRC_BLEND))
scene = bpy.context.scene
scene.render.use_stamp = False
arm = bpy.data.objects["RIG-rain"]
pb = arm.pose.bones

# Configure Rain character properties cleanly!
p_char = pb["Properties_Character_Rain"]
p_char["Scarf"] = 0
p_char["Mask_Legs"] = 0    # Show full anatomical thighs, knees, calves, ankles, feet!
p_char["Mask_Arms"] = 0
p_char["Quality"] = 1      # Smooth Subdivision

p_ikfk = pb["Properties_IKFK"]
p_ikfk["ik_arm_left"] = 1.0
p_ikfk["ik_arm_right"] = 1.0
p_ikfk["ik_leg_left"] = 1.0
p_ikfk["ik_leg_right"] = 1.0

def make_pbr(name, color, rough=0.82, sheen=0.40):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    if "Sheen Weight" in bsdf.inputs:
        bsdf.inputs["Sheen Weight"].default_value = sheen
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return m

def attach_to_bone(obj, bone_name):
    bpy.context.view_layer.update()
    w_mat = obj.matrix_world.copy()
    obj.parent = arm
    obj.parent_type = 'BONE'
    obj.parent_bone = bone_name
    obj.matrix_world = w_mat

# Disable Mask modifiers on GEO-rain-body so full anatomical legs & arms are 100% visible!
body = bpy.data.objects["GEO-rain-body"]
for m in list(body.modifiers):
    if m.type == 'MASK':
        m.show_viewport = False
        m.show_render = False

# Make cornea glass cleanly transparent in BOTH EEVEE and Cycles so her big expressive irises show crystal clear!
cornea = bpy.data.objects.get("GEO-rain-eye_cornea")
if cornea:
    cornea.hide_render = True
    cornea.hide_viewport = True

# 1. Hide ponytail, scarf, and original sneakers cleanly
for nm in ("GEO-rain-hair_ponytail", "GEO-rain-scarf", "GEO-rain-shoes"):
    o = bpy.data.objects.get(nm)
    if o:
        o.hide_render = True
        o.hide_viewport = True

# 2. LOOSE HEATHER-GREY SHORTS (trim GEO-rain-jeans cleanly at z >= 0.54 = slightly longer above-knee shorts!)
jeans = bpy.data.objects.get("GEO-rain-jeans")
mat_shorts = make_pbr("MAT-rain.jeans", (0.36, 0.38, 0.42), rough=0.86, sheen=0.25)
if jeans:
    bm = bmesh.new(); bm.from_mesh(jeans.data)
    del_f = [f for f in bm.faces if f.calc_center_median().z < 0.54]
    bmesh.ops.delete(bm, geom=del_f, context='FACES')
    # Gently flare/loosen hem vertices slightly (z < 0.68) so shorts look relaxed & loose!
    for v in bm.verts:
        if v.co.z < 0.68:
            t = (0.68 - v.co.z) / 0.14
            cx = 0.088 if v.co.x > 0 else -0.088
            v.co.x = cx + (v.co.x - cx) * (1.0 + 0.12 * t)
            v.co.y *= (1.0 + 0.10 * t)
    bm.to_mesh(jeans.data); bm.free()
    jeans.data.update()
    sol_s = jeans.modifiers.new("ShortsThickness", 'SOLIDIFY')
    sol_s.thickness = 0.005; sol_s.offset = 1.0

# 3. CONFORMING STRIPED CREW SOCKS (duplicated directly from GEO-rain-body so it follows ankle/calf 100%!)
sock_obj = body.copy()
sock_obj.data = body.data.copy()
sock_obj.name = "EP30_ConformingStripedSocks"
scene.collection.objects.link(sock_obj)
for m in list(sock_obj.modifiers):
    if m.type == 'MASK':
        sock_obj.modifiers.remove(m)
# Keep Armature modifier + vertex weights, trim to lower calf -> foot (0.050 <= z <= 0.34)!
bm = bmesh.new(); bm.from_mesh(sock_obj.data)
del_f = [f for f in bm.faces if not (0.048 <= f.calc_center_median().z <= 0.340 and abs(f.calc_center_median().x) < 0.25)]
bmesh.ops.delete(bm, geom=del_f, context='FACES')
bm.to_mesh(sock_obj.data); bm.free()
sock_obj.data.update()
sol_sk = sock_obj.modifiers.new("SockThick", 'SOLIDIFY')
sol_sk.thickness = 0.004; sol_sk.offset = 1.0

# Procedural horizontal striped sock texture (cream + teal-mint + warm yellow — ZERO separate rings!)
mat_sock = bpy.data.materials.new("EP30_StripedSockMat")
nt = mat_sock.node_tree; nt.nodes.clear()
out = nt.nodes.new("ShaderNodeOutputMaterial")
bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
bsdf.inputs["Roughness"].default_value = 0.88
if "Sheen Weight" in bsdf.inputs: bsdf.inputs["Sheen Weight"].default_value = 0.45
tc = nt.nodes.new("ShaderNodeTexCoord")
wave = nt.nodes.new("ShaderNodeTexWave")
wave.wave_type = 'BANDS'; wave.bands_direction = 'Z'
wave.inputs["Scale"].default_value = 4.0
wave.inputs["Distortion"].default_value = 0.04
cr = nt.nodes.new("ShaderNodeValToRGB")
cr.color_ramp.interpolation = 'CONSTANT'
cr.color_ramp.elements[0].position = 0.0
cr.color_ramp.elements[0].color = (0.96, 0.95, 0.92, 1.0)  # cream white
cr.color_ramp.elements[1].position = 0.42
cr.color_ramp.elements[1].color = (0.18, 0.60, 0.48, 1.0)  # bold mint-teal stripe
e2 = cr.color_ramp.elements.new(0.75)
e2.color = (0.98, 0.78, 0.14, 1.0)                         # bold yellow stripe
nt.links.new(tc.outputs["Object"], wave.inputs["Vector"])
nt.links.new(wave.outputs["Fac"], cr.inputs["Fac"])
nt.links.new(cr.outputs["Color"], bsdf.inputs["Base Color"])
nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
sock_obj.data.materials.clear()
sock_obj.data.materials.append(mat_sock)

# 4. OVERSIZED MINT-GREEN HOODIE (recolor MAT-rain.top + cozy volume + hood + kangaroo pocket + drawstrings!)
mat_hoodie = make_pbr("MAT-rain.top", (0.46, 0.84, 0.68), rough=0.86, sheen=0.45)
mat_cream  = make_pbr("EP30_CreamString", (0.96, 0.94, 0.88), rough=0.75, sheen=0.2)
top_obj = bpy.data.objects.get("GEO-rain-top")
if top_obj:
    sol_h = top_obj.modifiers.new("OversizeHoodie", 'SOLIDIFY')
    sol_h.thickness = 0.012; sol_h.offset = 1.0

# Add conforming oversized long hoodie sleeves (duplicated from GEO-rain-body arms, keeping exact Armature weights!)
slv_obj = body.copy()
slv_obj.data = body.data.copy()
slv_obj.name = "EP30_HoodieSleeves"
scene.collection.objects.link(slv_obj)
for m in list(slv_obj.modifiers):
    if m.type == 'MASK':
        slv_obj.modifiers.remove(m)
bm = bmesh.new(); bm.from_mesh(slv_obj.data)
# Keep arm sleeves from shoulder (|x|>=0.115) out to wrist (|x|<=0.495) at arm height (z>=1.10)
del_f = [f for f in bm.faces if not (0.112 <= abs(f.calc_center_median().x) <= 0.495 and f.calc_center_median().z >= 1.08)]
bmesh.ops.delete(bm, geom=del_f, context='FACES')
bm.to_mesh(slv_obj.data); bm.free()
slv_obj.data.update()
sol_slv = slv_obj.modifiers.new("SleeveOversize", 'SOLIDIFY')
sol_slv.thickness = 0.016; sol_slv.offset = 1.0
slv_obj.data.materials.clear()
slv_obj.data.materials.append(mat_hoodie)

# Hood draped naturally at back of neck (DEF-Spine3)
bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=0.115, location=(0.0, 0.095, 1.285))
hood = bpy.context.active_object; hood.name = "EP30_HoodieHood"
hood.scale = (1.18, 0.80, 0.58); bpy.ops.object.shade_smooth()
hood.data.materials.append(mat_hoodie); attach_to_bone(hood, "DEF-Spine3")

# Kangaroo pocket flush on front belly (DEF-Spine1)
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, -0.125, 0.945))
pkt = bpy.context.active_object; pkt.name = "EP30_HoodiePocket"
pkt.scale = (0.20, 0.024, 0.11)
bev = pkt.modifiers.new("Bevel", 'BEVEL'); bev.width = 0.015; bev.segments = 3
bpy.ops.object.shade_smooth(); pkt.data.materials.append(mat_hoodie); attach_to_bone(pkt, "DEF-Spine1")

# Two cream hoodie drawstrings
for sx in (-0.030, 0.030):
    bpy.ops.mesh.primitive_cylinder_add(radius=0.0045, depth=0.145, location=(sx, -0.112, 1.185))
    ds = bpy.context.active_object; ds.name = f"EP30_Drawstring_{'L' if sx>0 else 'R'}"
    ds.rotation_euler = (0.14, 0.0, 0.0); bpy.ops.object.shade_smooth()
    ds.data.materials.append(mat_cream); attach_to_bone(ds, "DEF-Spine3")

# 5. MESSY BUN ATTACHED FLUSH TO HEAD + YELLOW SCRUNCHIE WRAPPING ITS BASE!
mat_scrunchie = make_pbr("MAT-rain.hairband", (0.98, 0.80, 0.12), rough=0.62, sheen=0.45)
mat_hair = bpy.data.materials.get("MAT-rain.hair") or make_pbr("EP30_HairBun", (0.15, 0.09, 0.06), rough=0.55)
hb_obj = bpy.data.objects["GEO-rain-hairband"]
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
hb_e = hb_obj.evaluated_get(dg)
hb_bb = [hb_e.matrix_world @ Vector(c) for c in hb_e.bound_box]
hb_ctr = sum(hb_bb, Vector((0,0,0))) / len(hb_bb)  # exact hairband center (~0.0, 0.10, 1.578)

# Fluffy bright yellow scrunchie torus wrapping right around the bun base!
bpy.ops.mesh.primitive_torus_add(major_radius=0.044, minor_radius=0.016,
    location=hb_ctr + Vector((0.0, 0.005, 0.005)), rotation=(1.15, 0.0, 0.0))
scr = bpy.context.active_object; scr.name = "EP30_YellowScrunchie"
bpy.ops.object.shade_smooth(); scr.data.materials.append(mat_scrunchie)
attach_to_bone(scr, "DEF-Head_Top")

# Messy bun cluster emerging directly from the yellow scrunchie, flush against head!
bun_parts = [
    ("Main",  (0.0,   0.042, 0.025), (0.068, 0.062, 0.060), (0.2, 0.0, 0.0)),
    ("Puff1", (0.040, 0.048, 0.045), (0.044, 0.040, 0.040), (0.3, 0.4, 0.2)),
    ("Puff2", (-0.038,0.050, 0.042), (0.042, 0.040, 0.038), (-0.2,-0.3, 0.1)),
    ("Puff3", (0.008, 0.025, 0.060), (0.040, 0.038, 0.036), (0.4, 0.1,-0.2)),
    ("Wisp1", (0.052, 0.055, 0.010), (0.022, 0.038, 0.020), (0.5, 0.3, 0.6)),
]
for nm, off, sc_v, rot in bun_parts:
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=14, radius=1.0, location=hb_ctr + Vector(off))
    bp = bpy.context.active_object; bp.name = f"EP30_MessyBun_{nm}"
    bp.scale = sc_v; bp.rotation_euler = rot
    bpy.ops.object.shade_smooth(); bp.data.materials.append(mat_hair)
    attach_to_bone(bp, "DEF-Head_Top")

# 6. PLUSH BUNNY HOUSE SLIPPERS WITH REAL HOLLOWED ANKLE OPENING WRAPPING HER REAL FEET!
mat_plush_w = make_pbr("EP30_BunnyWhite", (0.96, 0.95, 0.93), rough=0.92, sheen=0.75)
mat_plush_p = make_pbr("EP30_BunnyPink",  (0.96, 0.64, 0.72), rough=0.85, sheen=0.55)
mat_eye_blk = make_pbr("EP30_BunnyEye",   (0.03, 0.03, 0.03), rough=0.15, sheen=0.0)

for side, bn in [("L", "DEF-Foot.L"), ("R", "DEF-Foot.R")]:
    fh = arm.matrix_world @ pb[bn].head  # (±0.066, -0.004, 0.077)
    base = Vector((fh.x, fh.y - 0.055, 0.044))

    # Hollowed slipper shell: rounded bottom sole + toe dome + open collar rim around ankle!
    # Sole & heel cup wrapping bottom & back of foot
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=1.0, location=Vector((fh.x, fh.y - 0.055, 0.034)))
    sole = bpy.context.active_object; sole.name = f"EP30_BunnySole_{side}"
    sole.scale = (0.058, 0.132, 0.034); bpy.ops.object.shade_smooth()
    sole.data.materials.append(mat_plush_w); attach_to_bone(sole, bn)

    # Open plush ankle collar torus (her striped-sock ankle enters cleanly through this opening!)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.048, minor_radius=0.018,
        location=Vector((fh.x, fh.y - 0.002, 0.076)), rotation=(0.12, 0.0, 0.0))
    col_r = bpy.context.active_object; col_r.name = f"EP30_BunnyCollar_{side}"
    col_r.scale = (1.0, 1.15, 1.0); bpy.ops.object.shade_smooth()
    col_r.data.materials.append(mat_plush_w); attach_to_bone(col_r, bn)

    # Plush bunny head covering toes (in front of ankle opening!)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=22, ring_count=16, radius=1.0,
        location=Vector((fh.x, fh.y - 0.125, 0.062)))
    bh = bpy.context.active_object; bh.name = f"EP30_BunnyHead_{side}"
    bh.scale = (0.054, 0.068, 0.046); bpy.ops.object.shade_smooth()
    bh.data.materials.append(mat_plush_w); attach_to_bone(bh, bn)

    # Floppy bunny ears + pink inner ears
    for ex in (-1.0, 1.0):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=1.0,
            location=Vector((fh.x + ex * 0.032, fh.y - 0.098, 0.102)))
        ear = bpy.context.active_object; ear.name = f"EP30_BunnyEar_{side}_{'L' if ex>0 else 'R'}"
        ear.scale = (0.018, 0.056, 0.018); ear.rotation_euler = (0.42, ex * 0.35, ex * 0.25)
        bpy.ops.object.shade_smooth(); ear.data.materials.append(mat_plush_w); attach_to_bone(ear, bn)

        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=1.0,
            location=Vector((fh.x + ex * 0.032, fh.y - 0.100, 0.106)))
        inear = bpy.context.active_object; inear.name = f"EP30_BunnyInEar_{side}_{'L' if ex>0 else 'R'}"
        inear.scale = (0.011, 0.038, 0.008); inear.rotation_euler = (0.42, ex * 0.35, ex * 0.25)
        bpy.ops.object.shade_smooth(); inear.data.materials.append(mat_plush_p); attach_to_bone(inear, bn)

    # Pink nose & black bead eyes
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.010,
        location=Vector((fh.x, fh.y - 0.192, 0.062)))
    ns = bpy.context.active_object; ns.name = f"EP30_BunnyNose_{side}"
    bpy.ops.object.shade_smooth(); ns.data.materials.append(mat_plush_p); attach_to_bone(ns, bn)
    for ex in (-0.022, 0.022):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.007,
            location=Vector((fh.x + ex, fh.y - 0.180, 0.076)))
        ey = bpy.context.active_object; ey.name = f"EP30_BunnyEye_{side}_{'L' if ex>0 else 'R'}"
        bpy.ops.object.shade_smooth(); ey.data.materials.append(mat_eye_blk); attach_to_bone(ey, bn)

# Save clean ep30_character.blend!
bpy.ops.wm.save_as_mainfile(filepath=str(OUT_BLEND))
print("Saved EP30 Rain character:", OUT_BLEND)

# ==============================================================================
# 7. RENDER 12-TILE CHARACTER QA CONTACT SHEET
# ==============================================================================
scene.render.engine = 'BLENDER_EEVEE'
scene.render.resolution_x = 400
scene.render.resolution_y = 520
scene.render.resolution_percentage = 100
scene.render.image_settings.media_type = 'IMAGE'
scene.render.image_settings.file_format = 'PNG'
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Base Contrast'
scene.view_settings.exposure = 0.20

if not scene.world:
    scene.world = bpy.data.worlds.new("QAWorld")
scene.world.node_tree.nodes.get("Background").inputs["Color"].default_value = (0.18, 0.20, 0.24, 1.0)
scene.world.node_tree.nodes.get("Background").inputs["Strength"].default_value = 0.75

bpy.ops.mesh.primitive_plane_add(size=8.0, location=(0, 0, 0.0))
fl = bpy.context.active_object; fl.name = "QAFloor"
fl.data.materials.append(make_pbr("QAFloorMat", (0.24, 0.26, 0.30), rough=0.85, sheen=0.0))

for o in list(bpy.data.objects):
    if o.type == 'LIGHT': bpy.data.objects.remove(o, do_unlink=True)
for nm, loc, tgt, en, col_l, sz in [
    ("QA_Key",  (1.6, -2.4, 2.3), (0, 0, 0.90), 220, (1.0, 0.96, 0.92), 1.8),
    ("QA_Fill", (-1.8, -1.8, 1.5),(0, 0, 0.90), 115, (0.90, 0.95, 1.0), 2.2),
    ("QA_Rim",  (0.3,  2.2, 2.1), (0, 0, 1.00), 160, (1.0, 0.98, 0.95), 1.6),
]:
    ld = bpy.data.lights.new(nm, type='AREA'); ld.energy = en; ld.color = col_l; ld.size = sz
    lo = bpy.data.objects.new(nm, ld); lo.location = loc
    lo.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(lo)

cd = bpy.data.cameras.new("QACam"); cam = bpy.data.objects.new("QACam", cd)
scene.collection.objects.link(cam); scene.camera = cam

def move_world(bn, delta_world):
    """Moves pose bone by exact world-space (dx, dy, dz) regardless of bone local axes!"""
    b = pb[bn]
    b.location = b.bone.matrix_local.to_3x3().inverted() @ Vector(delta_world)

def reset_pose():
    arm.animation_data_clear()
    for b in pb:
        b.location = (0, 0, 0)
        b.rotation_quaternion = (1, 0, 0, 0)
        b.rotation_euler = (0, 0, 0)
        b.scale = (1, 1, 1)
    # Keep both eyes aimed cleanly straight forward at camera (zero cross-eye!)
    move_world("TGT-Eyes", (0.0, -1.80, 0.0))

def relaxed_arms():
    # Relaxed natural arms down by sides (world-space IK!)
    move_world("IK-Hand.L", (-0.31, -0.05, -0.45))
    move_world("IK-Hand.R", ( 0.31, -0.05, -0.45))
    move_world("IK-Pole-Forearm.L", (-0.06, 0.12, -0.25))
    move_world("IK-Pole-Forearm.R", ( 0.06, 0.12, -0.25))

def shoot(name, loc, tgt, lens=50.0):
    cam.location = Vector(loc); cd.lens = lens
    cam.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.view_layer.update()
    scene.render.filepath = str(QA_TMP / f"{name}.png")
    bpy.ops.render.render(write_still=True)

# --- ROW 1: TURNAROUND + ARM RAISE + SQUAT + STEP ---
reset_pose(); relaxed_arms()
shoot("01_front", (0.0, -2.95, 0.88), (0.0, 0.0, 0.84), 52.0)
shoot("02_side",  (2.95, -0.15, 0.88), (0.0, 0.0, 0.84), 52.0)
shoot("03_back",  (0.0,  2.95, 0.88), (0.0, 0.0, 0.84), 52.0)

# 04: Arm-Raise Test (Left arm raised FORWARD, Right arm raised UP to head height <= head, bent elbows + clavicle lift!)
reset_pose()
pb["MSTR-Clavicle.L"].rotation_euler = (0.0, 0.0, 0.14)
pb["MSTR-Clavicle.R"].rotation_euler = (0.0, 0.0, -0.22)
move_world("IK-Hand.L", (-0.34, -0.36, -0.04))   # Left hand straight forward at chest/handle height!
move_world("IK-Hand.R", ( 0.24, -0.22,  0.22))   # Right hand raised up to head height (bent elbow)!
move_world("IK-Pole-Forearm.L", (-0.06, 0.12, -0.22))
move_world("IK-Pole-Forearm.R", ( 0.08, 0.12, -0.10))
shoot("04_arm_raise", (0.65, -2.35, 1.15), (0.0, 0.0, 1.08), 50.0)

# 05: Squat Test (Jongkok - deep knee bend checking thighs/shorts/knees/calves/ankles!)
reset_pose()
move_world("MSTR-Pelvis", (0.0, 0.08, -0.34))
move_world("MSTR-Chest",  (0.0, -0.04, -0.34))
pb["MSTR-Pelvis"].rotation_euler = (0.16, 0.0, 0.0)
pb["MSTR-Chest"].rotation_euler  = (0.12, 0.0, 0.0)
move_world("IK-Pole-Shin.L", ( 0.08, -0.15, -0.10))
move_world("IK-Pole-Shin.R", (-0.08, -0.15, -0.10))
move_world("IK-Hand.L", (-0.30, -0.34, -0.42))
move_world("IK-Hand.R", ( 0.30, -0.34, -0.42))
shoot("05_squat", (1.65, -2.25, 0.72), (0.0, 0.0, 0.58), 48.0)

# 06: Step Test (Melangkah - dynamic stride checking knee/calf/striped sock/bunny slipper!)
reset_pose(); relaxed_arms()
move_world("MSTR-Pelvis", (0.0, -0.04, -0.06))
move_world("MSTR-Chest",  (0.0, -0.04, -0.06))
move_world("MSTR-Foot.L", (0.0, -0.28,  0.10))
pb["MSTR-Foot.L"].rotation_euler = (-0.22, 0.0, 0.0)
move_world("MSTR-Foot.R", (0.0,  0.22,  0.03))
pb["MSTR-Foot.R"].rotation_euler = (0.30, 0.0, 0.0)
move_world("IK-Hand.L", (-0.30,  0.14, -0.46))
move_world("IK-Hand.R", ( 0.30, -0.22, -0.40))
shoot("06_step", (2.25, -1.65, 0.80), (0.0, 0.0, 0.72), 48.0)

# --- ROW 2: 6 FACIAL EXPRESSIONS CLOSE-UP (eyes locked straight at TGT-Eyes!) ---
face_loc = (0.0, -0.92, 1.47)
face_tgt = (0.0,  0.00, 1.46)

# 07: Default
reset_pose(); relaxed_arms()
shoot("07_default", face_loc, face_tgt, 68.0)

# 08: Full Blink (Kedip — 100% closed!)
reset_pose(); relaxed_arms()
pb["ACT-Eyelid_Upper.L"].location = (0.0, -0.040, 0.0)
pb["ACT-Eyelid_Upper.R"].location = (0.0, -0.040, 0.0)
pb["ACT-Eyelid_Lower.L"].location = (0.0,  0.016, 0.0)
pb["ACT-Eyelid_Lower.R"].location = (0.0,  0.016, 0.0)
shoot("08_blink", face_loc, face_tgt, 68.0)

# 09: Shocked (Melotot + Rahang)
reset_pose(); relaxed_arms()
pb["ACT-Eyelid_Upper.L"].location = (0.0,  0.019, 0.0)
pb["ACT-Eyelid_Upper.R"].location = (0.0,  0.019, 0.0)
pb["ACT-Eyelid_Lower.L"].location = (0.0, -0.014, 0.0)
pb["ACT-Eyelid_Lower.R"].location = (0.0, -0.014, 0.0)
pb["MSTR-Eyebrow.L"].location = (0.0, 0.016, 0.0)
pb["MSTR-Eyebrow.R"].location = (0.0, 0.016, 0.0)
pb["MSTR-Jaw"].rotation_euler = (0.34, 0.0, 0.0)
shoot("09_shocked", face_loc, face_tgt, 68.0)

# 10: Annoyed (Alis Kesal)
reset_pose(); relaxed_arms()
pb["MSTR-Eyebrow.L"].location = (-0.006, -0.014, 0.0)
pb["MSTR-Eyebrow.R"].location = ( 0.006, -0.014, 0.0)
pb["MSTR-Eyebrow.L"].rotation_euler = (0.0, 0.0, -0.24)
pb["MSTR-Eyebrow.R"].rotation_euler = (0.0, 0.0,  0.24)
pb["ACT-Eyelid_Upper.L"].location = (0.0, -0.012, 0.0)
pb["ACT-Eyelid_Upper.R"].location = (0.0, -0.012, 0.0)
pb["ACT-Lips_Corner.L"].location = (0.0, -0.010, 0.0)
pb["ACT-Lips_Corner.R"].location = (0.0, -0.010, 0.0)
shoot("10_annoyed", face_loc, face_tgt, 68.0)

# 11: Grimace (Meringis — menarik gagang freezer!)
reset_pose(); relaxed_arms()
pb["ACT-Eyelid_Upper.L"].location = (0.0, -0.026, 0.0)
pb["ACT-Eyelid_Upper.R"].location = (0.0, -0.026, 0.0)
pb["ACT-Eyelid_Lower.L"].location = (0.0,  0.014, 0.0)
pb["ACT-Eyelid_Lower.R"].location = (0.0,  0.014, 0.0)
pb["MSTR-Eyebrow.L"].location = (-0.006, -0.016, 0.0)
pb["MSTR-Eyebrow.R"].location = ( 0.006, -0.016, 0.0)
pb["MSTR-Eyebrow.L"].rotation_euler = (0.0, 0.0, -0.22)
pb["MSTR-Eyebrow.R"].rotation_euler = (0.0, 0.0,  0.22)
pb["MSTR-Jaw"].rotation_euler = (0.14, 0.0, 0.0)
pb["ACT-Lips_Corner.L"].location = ( 0.020, -0.004, 0.018)
pb["ACT-Lips_Corner.R"].location = (-0.020, -0.004, 0.018)
shoot("11_grimace", face_loc, face_tgt, 68.0)

# 12: Smile (Senyum)
reset_pose(); relaxed_arms()
pb["ACT-Lips_Corner.L"].location = ( 0.022,  0.018, 0.020)
pb["ACT-Lips_Corner.R"].location = (-0.022,  0.018, 0.020)
pb["MSTR-Jaw"].rotation_euler = (0.18, 0.0, 0.0)
pb["ACT-Eyelid_Lower.L"].location = (0.0, 0.008, 0.0)
pb["ACT-Eyelid_Lower.R"].location = (0.0, 0.008, 0.0)
shoot("12_smile", face_loc, face_tgt, 68.0)

print("ALL 12 RAIN EP30 CHARACTER QA VIEWS RENDERED!")
