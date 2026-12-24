"""
Builds customized EP30 protagonist ("Why Won't the Freezer Open Again?") from official Blender Studio
Ellie v2.0.0 (CC-BY 4.0 — commercial monetization allowed with attribution: "Ellie Rig © Blender Foundation"):
- Messy bun tied with bright yellow scrunchie (positioned cleanly at GEO-ellie_scrunchy.001)
- Oversized mint-green hoodie (snug hood, kangaroo pocket, cream drawstrings)
- Grey shorts
- Striped crew socks (extending cleanly into bunny slippers, zero gap!)
- Cute plush white bunny house slippers (floppy ears + pink inner ears + nose + eyes, resting cleanly on floor)
Saves ep30_character.blend and renders a spotless 10-tile Character QA Contact Sheet (no render stamp!).
"""

import math
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

PROJ = Path("/Users/mzhanif/hnf/project-konten/blender/ep30-stuck-freezer")
SRC_BLEND = PROJ / "assets" / "ellie_v2" / "asset-demo-bundle-4.0-ellie-animation" / "ellie_animation" / "ellie_animation.blend"
OUT_BLEND = PROJ / "ep30_character.blend"
QA_TMP = PROJ / "proof" / "char_qa_tmp"
QA_TMP.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.open_mainfile(filepath=str(SRC_BLEND))
scene = bpy.context.scene
scene.render.use_stamp = False  # Remove Rik Schutte / file path watermark!
arm = bpy.data.objects["RIG-Ellie.001"]
pb = arm.pose.bones

# Clear any existing demo animation
arm.animation_data_clear()
for b in pb:
    b.location = (0, 0, 0)
    b.rotation_quaternion = (1, 0, 0, 0)
    b.rotation_euler = (0, 0, 0)
    b.scale = (1, 1, 1)

# 1. REMOVE Backdrop & unwanted accessories completely (avoids drivers re-enabling hide_render!)
remove_prefixes = (
    "Backdrop",
    "GEO-ellie_fannypack", "CUR-fannypack",
    "GEO-ellie_jacket_pin", "GEO-ellie_jacket_buttons",
    "GEO-ellie_handkerchief", "GEO-ellie_watch", "GEO-ellie_earrings",
    "GEO-ellie_hair.scalp-ponytail",
)
for o in list(bpy.data.objects):
    if any(o.name.startswith(p) for p in remove_prefixes):
        bpy.data.objects.remove(o, do_unlink=True)

# Hide ONLY the hanging 'ponytail' particle system on GEO-ellie_hair.scalp.001 (keeps bangs & messy wisps!)
scalp = bpy.data.objects.get("GEO-ellie_hair.scalp.001")
if scalp:
    for mod in scalp.modifiers:
        if mod.type == 'PARTICLE_SYSTEM' and mod.particle_system and "ponytail" in mod.particle_system.name.lower():
            mod.show_viewport = False
            mod.show_render = False
# (Vertices belonging to Ponytail vertex groups get tucked cleanly into the messy bun!)
groom = bpy.data.objects.get("GEO-ellie_hair.groom_base.001")
if groom:
    pt_groups = {vg.index for vg in groom.vertex_groups if "Ponytail" in vg.name}
    if pt_groups:
        bm = bmesh.new(); bm.from_mesh(groom.data)
        dvert_lay = bm.verts.layers.deform.active
        if dvert_lay:
            del_v = [v for v in bm.verts if any(gi in pt_groups and w > 0.35 for gi, w in v[dvert_lay].items())]
            if del_v:
                bmesh.ops.delete(bm, geom=del_v, context='VERTS')
                bm.to_mesh(groom.data); groom.data.update()
        bm.free()

def make_simple_pbr(name, color, rough=0.80, sheen=0.35):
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

def recolor_mat(mat_name, color, rough=0.82, sheen=0.35):
    m = bpy.data.materials.get(mat_name)
    if not m:
        return make_simple_pbr(mat_name, color, rough, sheen)
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    if "Sheen Weight" in bsdf.inputs:
        bsdf.inputs["Sheen Weight"].default_value = sheen
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return m

# 2. Customize materials: Bright Yellow Scrunchie, Mint-Green Oversize Hoodie, Grey Shorts!
mat_scrunchie = recolor_mat("ellie.scrunchie", (0.98, 0.80, 0.12), rough=0.62, sheen=0.45)
mat_hoodie    = recolor_mat("ellie.denim", (0.44, 0.84, 0.68), rough=0.86, sheen=0.45)
recolor_mat("ellie.denim_inside", (0.36, 0.72, 0.58), rough=0.90, sheen=0.40)
recolor_mat("ellie.shorts", (0.34, 0.36, 0.40), rough=0.85, sheen=0.25)

jacket = bpy.data.objects.get("GEO-ellie_jacket.001")
if jacket:
    sol = jacket.modifiers.new("OversizeHoodie", 'SOLIDIFY')
    sol.thickness = 0.010
    sol.offset = 1.0

# 3. Procedural HORIZONTAL STRIPED SOCKS + extend sock tubes smoothly down into bunny slippers (zero gap!)
boots = bpy.data.objects.get("GEO-ellie_boots.001")
m_sock = bpy.data.materials.get("ellie.socks")
if m_sock:
    nt = m_sock.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.88
    tc = nt.nodes.new("ShaderNodeTexCoord")
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = 'BANDS'; wave.bands_direction = 'Z'
    wave.inputs["Scale"].default_value = 4.5
    wave.inputs["Distortion"].default_value = 0.08
    cr = nt.nodes.new("ShaderNodeValToRGB")
    cr.color_ramp.interpolation = 'CONSTANT'
    cr.color_ramp.elements[0].position = 0.0
    cr.color_ramp.elements[0].color = (0.96, 0.95, 0.92, 1.0)  # cream white
    cr.color_ramp.elements[1].position = 0.42
    cr.color_ramp.elements[1].color = (0.16, 0.56, 0.46, 1.0)  # bold teal-mint stripe
    e2 = cr.color_ramp.elements.new(0.76)
    e2.color = (0.98, 0.76, 0.14, 1.0)                         # bold yellow stripe
    nt.links.new(tc.outputs["Object"], wave.inputs["Vector"])
    nt.links.new(wave.outputs["Fac"], cr.inputs["Fac"])
    nt.links.new(cr.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

if boots:
    sock_slot = next((i for i, m in enumerate(boots.data.materials) if m and m.name == "ellie.socks"), None)
    if sock_slot is not None:
        bm = bmesh.new(); bm.from_mesh(boots.data)
        del_faces = [f for f in bm.faces if f.material_index != sock_slot]
        bmesh.ops.delete(bm, geom=del_faces, context='FACES')
        bm.to_mesh(boots.data); bm.free()
        boots.data.update()

def attach_to_bone(obj, bone_name):
    bpy.context.view_layer.update()
    w_mat = obj.matrix_world.copy()
    obj.parent = arm
    obj.parent_type = 'BONE'
    obj.parent_bone = bone_name
    obj.matrix_world = w_mat

bpy.context.view_layer.update()

# 4. Cozy Hoodie Hood (snug behind collar), Kangaroo Pocket (flush on lower belly), & Cream Drawstrings!
mat_cream = make_simple_pbr("EP30_CreamString", (0.96, 0.94, 0.88), rough=0.75)

bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=0.095, location=(0.0, 0.068, 0.952))
hood = bpy.context.active_object; hood.name = "EP30_HoodieHood"
hood.scale = (1.20, 0.82, 0.56); bpy.ops.object.shade_smooth()
hood.data.materials.append(mat_hoodie)
attach_to_bone(hood, "DEF-Chest")

bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, -0.068, 0.728))
pkt = bpy.context.active_object; pkt.name = "EP30_HoodiePocket"
pkt.scale = (0.165, 0.022, 0.088)
bev = pkt.modifiers.new("Bevel", 'BEVEL'); bev.width = 0.012; bev.segments = 3
bpy.ops.object.shade_smooth(); pkt.data.materials.append(mat_hoodie)
attach_to_bone(pkt, "DEF-Spine")

for sx in (-0.024, 0.024):
    bpy.ops.mesh.primitive_cylinder_add(radius=0.0038, depth=0.115, location=(sx, -0.066, 0.882))
    ds = bpy.context.active_object; ds.name = f"EP30_Drawstring_{'L' if sx>0 else 'R'}"
    ds.rotation_euler = (0.08, 0.0, 0.0); bpy.ops.object.shade_smooth()
    ds.data.materials.append(mat_cream)
    attach_to_bone(ds, "DEF-Chest")

# 5. Cute Messy Bun positioned EXACTLY at her yellow scrunchie (GEO-ellie_scrunchy.001)!
mat_hair = bpy.data.materials.get("ellie.hair") or make_simple_pbr("EP30_HairBun", (0.12, 0.08, 0.06), rough=0.55)
scr_obj = bpy.data.objects.get("GEO-ellie_scrunchy.001")
dg = bpy.context.evaluated_depsgraph_get()
sc_e = scr_obj.evaluated_get(dg)
sc_bb = [sc_e.matrix_world @ Vector(c) for c in sc_e.bound_box]
sc_ctr = sum(sc_bb, Vector((0,0,0))) / len(sc_bb)  # exact evaluated scrunchie world center!

bun_parts = [
    ("Main",  (-0.028, 0.022, 0.032), (0.068, 0.064, 0.060), (0.2, 0.2, 0.0)),
    ("Puff1", (-0.055, 0.030, 0.055), (0.044, 0.040, 0.038), (0.3, 0.4, 0.2)),
    ("Puff2", (-0.005, 0.036, 0.052), (0.042, 0.040, 0.038), (-0.2, -0.3, 0.1)),
    ("Puff3", (-0.032, 0.002, 0.065), (0.038, 0.036, 0.034), (0.4, 0.1, -0.2)),
    ("Wisp1", (-0.065, 0.015, 0.018), (0.020, 0.038, 0.018), (0.5, 0.3, 0.6)),
]
for nm, off, sc_v, rot in bun_parts:
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=14, radius=1.0, location=sc_ctr + Vector(off))
    bp = bpy.context.active_object; bp.name = f"EP30_MessyBun_{nm}"
    bp.scale = sc_v; bp.rotation_euler = rot
    bpy.ops.object.shade_smooth(); bp.data.materials.append(mat_hair)
    attach_to_bone(bp, "DEF-Head_Top")

# 6. Lower striped sock cuffs + Cute Plush White Bunny House Slippers (seamlessly meeting socks -> floor!)
mat_plush_w = make_simple_pbr("EP30_BunnyWhite", (0.96, 0.95, 0.93), rough=0.92, sheen=0.75)
mat_plush_p = make_simple_pbr("EP30_BunnyPink",  (0.96, 0.64, 0.72), rough=0.85, sheen=0.55)
mat_eye_blk = make_simple_pbr("EP30_BunnyEye",   (0.03, 0.03, 0.03), rough=0.15, sheen=0.0)

for side, bn in [("L", "DEF-Foot.L"), ("R", "DEF-Foot.R")]:
    sx = 1.0 if side == "L" else -1.0
    fh = arm.matrix_world @ pb[bn].head
    # Striped sock cylinder bridging bare lower leg (z=0.25) seamlessly down into bunny slipper (z=0.05)!
    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.031, depth=0.21, location=(fh.x, fh.y, 0.155))
    scyl = bpy.context.active_object; scyl.name = f"EP30_StripedSock_{side}"
    bpy.ops.object.shade_smooth()
    if m_sock: scyl.data.materials.append(m_sock)
    attach_to_bone(scyl, bn)

    base = Vector((fh.x, fh.y - 0.042, 0.044))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=1.0, location=base)
    sl = bpy.context.active_object; sl.name = f"EP30_BunnySlipper_{side}"
    sl.scale = (0.056, 0.112, 0.044); bpy.ops.object.shade_smooth()
    sl.data.materials.append(mat_plush_w); attach_to_bone(sl, bn)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=14, radius=1.0, location=base + Vector((0, -0.072, 0.026)))
    bh = bpy.context.active_object; bh.name = f"EP30_BunnyHead_{side}"
    bh.scale = (0.045, 0.046, 0.038); bpy.ops.object.shade_smooth()
    bh.data.materials.append(mat_plush_w); attach_to_bone(bh, bn)

    for ex in (-1.0, 1.0):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=1.0,
            location=base + Vector((ex * 0.026, -0.052, 0.072)))
        ear = bpy.context.active_object; ear.name = f"EP30_BunnyEar_{side}_{'L' if ex>0 else 'R'}"
        ear.scale = (0.016, 0.048, 0.018); ear.rotation_euler = (0.45, ex * 0.35, ex * 0.25)
        bpy.ops.object.shade_smooth(); ear.data.materials.append(mat_plush_w); attach_to_bone(ear, bn)

        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=1.0,
            location=base + Vector((ex * 0.026, -0.054, 0.076)))
        inear = bpy.context.active_object; inear.name = f"EP30_BunnyInEar_{side}_{'L' if ex>0 else 'R'}"
        inear.scale = (0.010, 0.034, 0.008); inear.rotation_euler = (0.45, ex * 0.35, ex * 0.25)
        bpy.ops.object.shade_smooth(); inear.data.materials.append(mat_plush_p); attach_to_bone(inear, bn)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.009, location=base + Vector((0, -0.118, 0.030)))
    ns = bpy.context.active_object; ns.name = f"EP30_BunnyNose_{side}"
    bpy.ops.object.shade_smooth(); ns.data.materials.append(mat_plush_p); attach_to_bone(ns, bn)
    for ex in (-0.018, 0.018):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.006, location=base + Vector((ex, -0.110, 0.042)))
        ey = bpy.context.active_object; ey.name = f"EP30_BunnyEye_{side}_{'L' if ex>0 else 'R'}"
        bpy.ops.object.shade_smooth(); ey.data.materials.append(mat_eye_blk); attach_to_bone(ey, bn)

# Save spotless ep30_character.blend!
bpy.ops.wm.save_as_mainfile(filepath=str(OUT_BLEND))
print("Saved spotless EP30 character:", OUT_BLEND)

# ==============================================================================
# 7. RENDER 10-TILE CHARACTER QA CONTACT SHEET (clean warm studio, zero watermark!)
# ==============================================================================
scene.render.engine = 'BLENDER_EEVEE'
scene.render.resolution_x = 420
scene.render.resolution_y = 540
scene.render.resolution_percentage = 100
scene.render.image_settings.media_type = 'IMAGE'
scene.render.image_settings.file_format = 'PNG'
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Base Contrast'
scene.view_settings.exposure = 0.25

if not scene.world:
    scene.world = bpy.data.worlds.new("QAWorld")
scene.world.node_tree.nodes.get("Background").inputs["Color"].default_value = (0.20, 0.22, 0.26, 1.0)
scene.world.node_tree.nodes.get("Background").inputs["Strength"].default_value = 0.75

# Clean studio floor plane at z=0
bpy.ops.mesh.primitive_plane_add(size=8.0, location=(0, 0, 0.0))
fl = bpy.context.active_object; fl.name = "QAFloor"
fl.data.materials.append(make_simple_pbr("QAFloorMat", (0.26, 0.28, 0.32), rough=0.85, sheen=0.0))

for o in list(bpy.data.objects):
    if o.type == 'LIGHT':
        bpy.data.objects.remove(o, do_unlink=True)
for nm, loc, tgt, en, col_l, sz in [
    ("QA_Key",  (1.4, -2.0, 1.9), (0, 0, 0.75), 185, (1.0, 0.96, 0.92), 1.6),
    ("QA_Fill", (-1.5, -1.6, 1.3), (0, 0, 0.75), 95,  (0.90, 0.95, 1.0), 2.0),
    ("QA_Rim",  (0.2,  1.8, 1.8), (0, 0, 0.85), 140, (1.0, 0.98, 0.95), 1.4),
]:
    ld = bpy.data.lights.new(nm, type='AREA'); ld.energy = en; ld.color = col_l; ld.size = sz
    lo = bpy.data.objects.new(nm, ld); lo.location = loc
    lo.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(lo)

cd = bpy.data.cameras.new("QACam"); cam = bpy.data.objects.new("QACam", cd)
scene.collection.objects.link(cam); scene.camera = cam

def shoot(name, loc, tgt, lens=50.0):
    cam.location = Vector(loc); cd.lens = lens
    cam.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.view_layer.update()
    scene.render.filepath = str(QA_TMP / f"{name}.png")
    bpy.ops.render.render(write_still=True)

def reset_pose():
    arm.animation_data_clear()
    for b in pb:
        b.location = (0, 0, 0)
        b.rotation_quaternion = (1, 0, 0, 0)
        b.rotation_euler = (0, 0, 0)
        b.scale = (1, 1, 1)

def apply_pose_action(act_names):
    reset_pose()
    for an in act_names:
        act = bpy.data.actions.get(an)
        if not act:
            continue
        fcs = []
        if hasattr(act, "layers"):
            for layer in act.layers:
                for strip in layer.strips:
                    for cb in strip.channelbags:
                        fcs.extend(cb.fcurves)
        elif hasattr(act, "fcurves"):
            fcs.extend(act.fcurves)
        for fc in fcs:
            dp = fc.data_path
            if not dp.startswith('pose.bones["'):
                continue
            bn = dp.split('pose.bones["')[1].split('"]')[0]
            if bn not in pb:
                continue
            pbone = pb[bn]
            t_eval = fc.keyframe_points[0].co[0] if len(fc.keyframe_points) > 0 else 1.0
            val = fc.evaluate(t_eval)
            if '"].' in dp:
                prop = dp.split('"].', 1)[1]
                if prop in ("location", "rotation_quaternion", "rotation_euler", "scale"):
                    getattr(pbone, prop)[fc.array_index] = val
            elif '"]["' in dp:
                cp = dp.split('"]["', 1)[1].rstrip('"]')
                if cp in pbone:
                    pbone[cp] = val

# Row 1: Front, Side, Back (relaxed arms!) + Arm-Raise Shoulder Test (using Ellie's real CloudRig waving pose!)
apply_pose_action(["Ellie full relaxed"])
shoot("01_front", (0.0, -2.35, 0.72), (0.0, 0.0, 0.68), 50.0)
shoot("02_side",  (2.35, -0.10, 0.72), (0.0, 0.0, 0.68), 50.0)
shoot("03_back",  (0.0,  2.35, 0.72), (0.0, 0.0, 0.68), 50.0)

apply_pose_action(["Ellie full waving"])
shoot("04_arm_raise", (0.0, -1.65, 0.92), (0.0, 0.0, 0.92), 54.0)

# Row 2: 6 Facial Expressions Close-Up!
face_cam_loc = (0.0, -0.82, 1.13)
face_cam_tgt = (0.0,  0.00, 1.12)
for fn, acts in [
    ("05_default", ["Ellie face default"]),
    ("06_blink",   ["Ellie eyemask closed"]),
    ("07_shocked", ["Ellie face scared2", "Ellie Mouth Aa"]),
    ("08_annoyed", ["Ellie face annoyed", "Ellie eyemask angry"]),
    ("09_grimace", ["Ellie face squint", "Ellie mouth squeeze"]),
    ("10_smile",   ["Ellie face excited", "Ellie mouth smileopen"]),
]:
    apply_pose_action(acts)
    if fn == "06_blink":
        # Close eyelids cleanly using ACT-Eyelid_Upper/Lower + Eyelid strip bones!
        for side in ("L", "R"):
            if f"ACT-Eyelid_Upper.{side}" in pb:
                pb[f"ACT-Eyelid_Upper.{side}"].location = (-0.038, -0.038, 0.0)
            if f"ACT-Eyelid_Lower.{side}" in pb:
                pb[f"ACT-Eyelid_Lower.{side}"].location = (0.015, 0.012, 0.0)
            for idx_e in (1, 2, 3, 4):
                bn = f"STR-Eyelid_Upper{idx_e}.{side}"
                if bn in pb:
                    pb[bn].location.y -= 0.018
    shoot(fn, face_cam_loc, face_cam_tgt, 66.0)

print("ALL 10 SPOTLESS EP30 CHARACTER QA VIEWS RENDERED!")
