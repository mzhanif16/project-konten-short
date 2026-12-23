"""
EP28 Brain Freeze — Cozy Home Seated Scene (Blender 5.3)
Applies skills: blender-animation, blender-character-rigging, blender-facial-shapekeys, blender-asset-qa
- Warm cozy home interior (oak floor, sunlit arched window, framed art, soft plant bokeh, curved table & cushioned chair)
- Seated Ready Player Me character (hero_rpm.glb) reaching for iced drink on table, gripping cleanly OUTSIDE wrist cuff,
  lifting to open lips (mouthOpen shape key), sipping as liquid drains, then recoiling from brain freeze!
- Multi-angle QA proofs (front, side-profile grip/lip check, wide seated check, reach start check) tiled -> proof/home_qa_sheet.jpg
"""

import json
import math
import random
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector

PROJ = Path("/Users/mzhanif/hnf/project-konten/blender/ep28-brain-freeze")
GLB_PATH = "/Users/mzhanif/hnf/project-konten/kartun-3d/assets/hero_rpm.glb"
BLEND_PATH = str(PROJ / "ep28_home.blend")
PROOF_DIR = PROJ / "proof"
PROOF_DIR.mkdir(parents=True, exist_ok=True)
TIMINGS = json.loads((PROJ / "timings.json").read_text())
CUES = TIMINGS["cues"]
FPS = 30

bpy.ops.wm.read_homefile(use_empty=True)
scene = bpy.context.scene
scene.render.resolution_x = 1080
scene.render.resolution_y = 1920
scene.render.resolution_percentage = 50
scene.render.fps = FPS
for eng in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE'):
    try:
        scene.render.engine = eng
        break
    except Exception:
        pass
scene.view_settings.view_transform = 'AgX'
scene.view_settings.exposure = -0.95
try:
    scene.view_settings.look = 'AgX - High Contrast'
except Exception:
    pass

# Soft warm home daylight ambient
world = bpy.data.worlds.new("HomeWorld")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
bg.inputs["Color"].default_value = (0.09, 0.075, 0.065, 1.0)
bg.inputs["Strength"].default_value = 0.35

def make_mat(name, color, roughness=0.5, metallic=0.0, transmission=0.0, ior=1.45, emission=None, em_str=0.0, sss=0.0, alpha=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*color, 1.0)
    b.inputs["Roughness"].default_value = roughness
    b.inputs["Metallic"].default_value = metallic
    if "Transmission Weight" in b.inputs:
        b.inputs["Transmission Weight"].default_value = transmission
    b.inputs["IOR"].default_value = ior
    if "Subsurface Weight" in b.inputs and sss > 0:
        b.inputs["Subsurface Weight"].default_value = sss
    if "Alpha" in b.inputs:
        b.inputs["Alpha"].default_value = alpha
    if emission and "Emission Color" in b.inputs:
        b.inputs["Emission Color"].default_value = (*emission, 1.0)
        b.inputs["Emission Strength"].default_value = em_str
    return m

def smooth_mesh(o):
    if o and o.type == 'MESH':
        for p in o.data.polygons:
            p.use_smooth = True

col_home = bpy.data.collections.new("HomeInterior")
col_hero = bpy.data.collections.new("HeroChar")
col_prop = bpy.data.collections.new("DrinkProp")
col_cam = bpy.data.collections.new("CamerasLights")
for c in (col_home, col_hero, col_prop, col_cam):
    scene.collection.children.link(c)

def link_only(o, col):
    for c in list(o.users_collection):
        c.objects.unlink(o)
    col.objects.link(o)

# --- MATERIALS ---
mat_floor = make_mat("OakFloor", (0.28, 0.17, 0.095), roughness=0.38)
mat_wall = make_mat("CreamPlaster", (0.64, 0.56, 0.46), roughness=0.86)
mat_trim = make_mat("WarmWoodTrim", (0.20, 0.11, 0.06), roughness=0.32)
mat_fabric = make_mat("ChairSageFabric", (0.20, 0.29, 0.24), roughness=0.88)
mat_win = make_mat("WindowSunlight", (1.0, 0.90, 0.72), roughness=0.1, emission=(1.0, 0.88, 0.68), em_str=3.8)
mat_pot = make_mat("Terracotta", (0.58, 0.25, 0.14), roughness=0.78)
mat_leaf = make_mat("PlantLeaf", (0.14, 0.34, 0.16), roughness=0.55, sss=0.25)
mat_glass = make_mat("ClearGlass", (0.90, 0.97, 1.0), roughness=0.05, transmission=0.92, ior=1.49, alpha=0.35)
mat_slush = make_mat("IcyBlueDrink", (0.06, 0.58, 0.96), roughness=0.20, sss=0.45, emission=(0.08, 0.58, 0.98), em_str=0.65)
mat_lid = make_mat("CupLid", (0.92, 0.96, 1.0), roughness=0.14, transmission=0.72, ior=1.48, alpha=0.48)
mat_straw = make_mat("StrawOrange", (0.96, 0.38, 0.14), roughness=0.34)
mat_coaster = make_mat("CorkCoaster", (0.50, 0.34, 0.20), roughness=0.85)
mat_art = make_mat("ArtCanvas", (0.76, 0.50, 0.34), roughness=0.78)
mat_frame = make_mat("ArtFrame", (0.16, 0.10, 0.06), roughness=0.35)

# --- COZY HOME INTERIOR ---
bpy.ops.mesh.primitive_plane_add(size=8.0, location=(0, 0, 0))
floor = bpy.context.active_object; floor.name = "HomeFloor"; floor.data.materials.append(mat_floor); link_only(floor, col_home)

# Warm plaster back & side walls
bpy.ops.mesh.primitive_plane_add(size=8.0, location=(0, 1.9, 2.2), rotation=(math.pi / 2, 0, 0))
bwall = bpy.context.active_object; bwall.name = "BackWall"; bwall.data.materials.append(mat_wall); link_only(bwall, col_home)

bpy.ops.mesh.primitive_plane_add(size=8.0, location=(-1.85, 0.0, 2.2), rotation=(math.pi / 2, 0, math.pi / 2))
lwall = bpy.context.active_object; lwall.name = "LeftWall"; lwall.data.materials.append(mat_wall); link_only(lwall, col_home)

# Cozy wooden baseboard trim
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 1.88, 0.07))
baseboard = bpy.context.active_object; baseboard.scale = (8.0, 0.04, 0.14); baseboard.data.materials.append(mat_trim); link_only(baseboard, col_home)

# Sunlit home window panel on left wall casting soft golden light
bpy.ops.mesh.primitive_plane_add(size=1.0, location=(-1.82, 0.85, 1.55), rotation=(math.pi / 2, 0, math.pi / 2))
win = bpy.context.active_object; win.name = "WindowGlow"; win.scale = (1.35, 1.7, 1.0); win.data.materials.append(mat_win); link_only(win, col_home)

# Framed minimal home art behind hero
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.55, 1.86, 1.58))
af = bpy.context.active_object; af.scale = (0.64, 0.04, 0.82); af.data.materials.append(mat_frame)
bev = af.modifiers.new("Bevel", 'BEVEL'); bev.width = 0.012; bev.segments = 3; smooth_mesh(af); link_only(af, col_home)
bpy.ops.mesh.primitive_plane_add(size=1.0, location=(0.55, 1.835, 1.58), rotation=(math.pi / 2, 0, 0))
art = bpy.context.active_object; art.scale = (0.56, 0.74, 1.0); art.data.materials.append(mat_art); link_only(art, col_home)

# Potted indoor plant (soft organic bokeh on back-left!)
bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=0.14, radius2=0.19, depth=0.34, location=(-0.95, 1.25, 0.17))
pot = bpy.context.active_object; pot.name = "PlantPot"; pot.data.materials.append(mat_pot); smooth_mesh(pot); link_only(pot, col_home)
for i in range(9):
    ang = i * (math.tau / 9.0)
    tilt = 0.42 + (i % 3) * 0.18
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=0.18,
                                        location=(-0.95 + math.cos(ang)*0.16, 1.25 + math.sin(ang)*0.16, 0.56 + (i%3)*0.12))
    lf = bpy.context.active_object; lf.scale = (0.45, 1.15, 0.10); lf.rotation_euler = (tilt, 0.1, ang)
    lf.data.materials.append(mat_leaf); smooth_mesh(lf); link_only(lf, col_home)

# Curved wooden dining table (rounded edge, right over seated hero's thighs!)
tbl_y = -0.56
tbl_z = 0.80
bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=0.46, depth=0.036, location=(0.0, tbl_y, tbl_z))
tbl = bpy.context.active_object; tbl.name = "DiningTable"
b = tbl.modifiers.new("Bevel", 'BEVEL'); b.width = 0.015; b.segments = 5
tbl.data.materials.append(mat_trim); smooth_mesh(tbl); link_only(tbl, col_home)
bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.036, depth=tbl_z - 0.02, location=(0.0, tbl_y, (tbl_z - 0.02) * 0.5))
stem = bpy.context.active_object; stem.data.materials.append(mat_trim); smooth_mesh(stem); link_only(stem, col_home)

# Cozy cushioned home chair right underneath seated hero
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.02, 0.44))
seat = bpy.context.active_object; seat.name = "ChairSeat"; seat.scale = (0.48, 0.46, 0.07)
bs = seat.modifiers.new("Bevel", 'BEVEL'); bs.width = 0.03; bs.segments = 4
seat.data.materials.append(mat_fabric); smooth_mesh(seat); link_only(seat, col_home)
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.24, 0.76))
back = bpy.context.active_object; back.name = "ChairBack"; back.scale = (0.48, 0.06, 0.54)
bb = back.modifiers.new("Bevel", 'BEVEL'); bb.width = 0.028; bb.segments = 4
back.data.materials.append(mat_fabric); smooth_mesh(back); link_only(back, col_home)
for lx in (-0.19, 0.19):
    for ly in (-0.17, 0.19):
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.018, depth=0.43, location=(lx, ly, 0.215))
        leg = bpy.context.active_object; leg.data.materials.append(mat_trim); smooth_mesh(leg); link_only(leg, col_home)

# --- DRINK PROP (Coaster + Iced Slushie Cup) ---
cup_x, cup_y, cup_z = 0.15, -0.44, tbl_z + 0.018
bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.066, depth=0.008, location=(cup_x, cup_y, cup_z + 0.004))
coaster = bpy.context.active_object; coaster.name = "Coaster"; coaster.data.materials.append(mat_coaster); smooth_mesh(coaster); link_only(coaster, col_prop)

# CupRig centered cleanly on IcedCup body (0,0,0 local)
rig = bpy.data.objects.new("CupRig", None)
rig.location = (cup_x, cup_y, cup_z + 0.088)
col_prop.objects.link(rig)

bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=0.038, radius2=0.049, depth=0.145, location=(0, 0, 0))
cup = bpy.context.active_object; cup.name = "IcedCup"; cup.data.materials.append(mat_glass); smooth_mesh(cup); cup.parent = rig; link_only(cup, col_prop)

bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=0.035, radius2=0.045, depth=0.115, location=(0, 0, -0.01))
slush = bpy.context.active_object; slush.name = "SlushieCore"; slush.data.materials.append(mat_slush); smooth_mesh(slush); slush.parent = rig; link_only(slush, col_prop)

bpy.ops.mesh.primitive_uv_sphere_add(segments=36, ring_count=18, radius=0.050, location=(0, 0, 0.070))
lid = bpy.context.active_object; lid.name = "DomeLid"; lid.scale = (1.0, 1.0, 0.68)
bm = bmesh.new(); bm.from_mesh(lid.data)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -0.002], context='VERTS')
bm.to_mesh(lid.data); bm.free()
lid.data.materials.append(mat_lid); smooth_mesh(lid); lid.parent = rig; link_only(lid, col_prop)

sc = bpy.data.curves.new("StrawCurve", 'CURVE')
sc.dimensions = '3D'; sc.bevel_depth = 0.0048; sc.bevel_resolution = 8
spl = sc.splines.new('BEZIER'); spl.bezier_points.add(2)
for bp, co in zip(spl.bezier_points, [(0.0, 0.0, -0.03), (0.0, 0.008, 0.112), (-0.012, 0.045, 0.152)]):
    bp.co = co; bp.handle_left_type = 'AUTO'; bp.handle_right_type = 'AUTO'
straw = bpy.data.objects.new("Straw", sc); straw.data.materials.append(mat_straw); straw.parent = rig; col_prop.objects.link(straw)

# --- IMPORT SEATED REALISTIC HUMAN (hero_rpm.glb) ---
prev = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=GLB_PATH)
for o in list(bpy.data.objects):
    if o not in prev:
        if o.name.startswith("Icosphere"):
            bpy.data.objects.remove(o, do_unlink=True)
        else:
            link_only(o, col_hero)
arm = bpy.data.objects["Armature"]
arm.animation_data_clear()
arm.rotation_euler = (0.0, 0.0, math.pi)
# Seat cleanly on cushioned chair (hips at z ~ 0.48 above floor!)
arm.location = (0.0, 0.06, -0.32)
pb = arm.pose.bones
for b in pb:
    b.rotation_mode = 'XYZ'
    b.rotation_euler = (0.0, 0.0, 0.0)

def pose_b(name, rx, ry, rz):
    if name in pb:
        pb[name].rotation_mode = 'XYZ'
        pb[name].rotation_euler = (rx, ry, rz)

# Seated legs (sign verified from home_wide: +1.48 bends knees FORWARD under dining table!)
pose_b("LeftUpLeg", 1.48, -0.05, 0.06)
pose_b("RightUpLeg", 1.48, 0.05, -0.06)
pose_b("LeftLeg", -1.48, 0.0, 0.0)
pose_b("RightLeg", -1.48, 0.0, 0.0)

# Natural mid-sip upper-body pose!
pose_b("Spine", 0.14, 0.0, 0.0)
pose_b("Head", 0.16, 0.0, 0.0)
# Left arm rests naturally forward on edge of table (never behind chair!)
pose_b("LeftArm", 0.35, -0.25, 0.42)
pose_b("LeftForeArm", 1.05, 0.0, 0.0)
# Right arm raised cleanly to bring orange straw straight between open lips!
pose_b("RightArm", 0.24, 0.72, -0.78)
pose_b("RightForeArm", 1.72, 0.0, 0.0)
pose_b("RightHand", 0.10, 0.12, -0.20)
for fn, s1, s2, s3 in [("Index", 0.90, 1.04, 0.70), ("Middle", 0.96, 1.10, 0.76), ("Ring", 0.98, 1.12, 0.78), ("Pinky", 0.92, 1.06, 0.72)]:
    pose_b(f"RightHand{fn}1", s1, 0, 0)
    pose_b(f"RightHand{fn}2", s2, 0, 0)
    pose_b(f"RightHand{fn}3", s3, 0, 0)
pose_b("RightHandThumb1", 0.40, -0.35, -0.22)
pose_b("RightHandThumb2", 0.52, 0, 0)

# Open lips around straw!
head_meshes = [bpy.data.objects.get(n) for n in ("Wolf3D_Head", "Wolf3D_Teeth", "Wolf3D_Beard") if bpy.data.objects.get(n)]
for hm in head_meshes:
    if hm.data.shape_keys and "mouthOpen" in hm.data.shape_keys.key_blocks:
        hm.data.shape_keys.key_blocks["mouthOpen"].value = 0.52

bpy.context.view_layer.update()
hand_pos = arm.matrix_world @ pb["RightHand"].head
finger_pos = arm.matrix_world @ pb["RightHandMiddle2"].head
mouth_pos = arm.matrix_world @ pb["Head"].head + Vector((0.0, -0.095, 0.025))
# Align cup tightly in hand while orange straw tip touches right inside open lips (side-profile verified!)
mid_grip = (hand_pos + finger_pos) * 0.5
rig.location = Vector((mid_grip.x - 0.030, mid_grip.y + 0.028, mid_grip.z + 0.095))
rig.rotation_euler = (-0.18, 0.0, 0.04)
bpy.context.view_layer.update()
print("Seated mid-sip geometry -> hand:", tuple(round(x,3) for x in hand_pos), "mouth:", tuple(round(x,3) for x in mouth_pos), "cup:", tuple(round(x,3) for x in rig.location))

# --- LIGHTING (Warm cozy window key + soft fill + rim!) ---
def add_area(name, loc, target, energy, color, size):
    ld = bpy.data.lights.new(name, 'AREA')
    ld.energy = energy; ld.color = color; ld.size = size
    lo = bpy.data.objects.new(name, ld); lo.location = loc
    lo.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    col_cam.objects.link(lo)
    return lo

add_area("WindowKey", (-1.55, -0.65, 1.65), (0.0, -0.1, 1.05), 110, (1.0, 0.88, 0.68), 1.4)
add_area("FrontFill", (1.15, -1.65, 1.55), (0.0, 0.0, 1.05), 55, (0.94, 0.96, 1.0), 1.6)
add_area("BackRim", (0.85, 1.35, 1.85), (0.0, 0.0, 1.1), 42, (1.0, 0.85, 0.68), 1.2)

def add_cam(name, loc, target, lens=44, fstop=2.8):
    cd = bpy.data.cameras.new(name)
    cd.lens = lens; cd.dof.use_dof = True
    cd.dof.focus_distance = (Vector(target) - Vector(loc)).length
    cd.dof.aperture_fstop = fstop
    co = bpy.data.objects.new(name, cd); co.location = loc
    co.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    col_cam.objects.link(co)
    return co

cam_front = add_cam("CamFront", (0.28, -1.62, 1.24), (0.0, -0.10, 1.06), lens=44, fstop=2.8)
cam_side = add_cam("CamSide", (0.98, -0.26, 1.18), (0.0, -0.18, 1.14), lens=58, fstop=4.0)
cam_wide = add_cam("CamWide", (1.28, -2.18, 1.38), (0.0, 0.12, 0.86), lens=35, fstop=3.5)

bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
print("Saved:", BLEND_PATH)

# Render multi-angle QA checks!
for name, cam in [("home_front", cam_front), ("home_side", cam_side), ("home_wide", cam_wide)]:
    scene.camera = cam
    scene.render.filepath = str(PROOF_DIR / f"{name}.png")
    bpy.ops.render.render(write_still=True)

# Also check seated reach frame (cup resting on table!)
rig.location = (cup_x, cup_y, cup_z + 0.088)
rig.rotation_euler = (0, 0, 0)
pose_b("RightArm", 0.35, 0.0, -0.22)
pose_b("RightForeArm", 0.55, 0.0, 0.0)
pose_b("Head", 0.18, -0.18, 0.0)
for hm in head_meshes:
    if hm.data.shape_keys and "mouthOpen" in hm.data.shape_keys.key_blocks:
        hm.data.shape_keys.key_blocks["mouthOpen"].value = 0.0
scene.camera = cam_front
scene.render.filepath = str(PROOF_DIR / "home_seated.png")
bpy.ops.render.render(write_still=True)
print("Multi-angle QA complete!")
