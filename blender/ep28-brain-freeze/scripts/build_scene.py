import math
import random
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector

PROJ = Path("/Users/mzhanif/hnf/project-konten/blender/ep28-brain-freeze")
GLB_PATH = "/Users/mzhanif/hnf/project-konten/kartun-3d/assets/hero_rpm.glb"
BLEND_PATH = str(PROJ / "ep28_brain_freeze.blend")
PROOF_DIR = PROJ / "proof"
PROOF_DIR.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.read_homefile(use_empty=True)
scene = bpy.context.scene
scene.render.resolution_x = 1080
scene.render.resolution_y = 1920
scene.render.resolution_percentage = 50  # crisp 540x960 proof first
scene.render.fps = 30
for eng in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE'):
    try:
        scene.render.engine = eng
        break
    except Exception:
        pass
scene.view_settings.view_transform = 'AgX'
scene.view_settings.exposure = -1.15
try:
    scene.view_settings.look = 'AgX - High Contrast'
except Exception:
    pass

# World: rich moody dark espresso ambient (makes warm cafe + cyan cup + glowing anatomy POP!)
world = bpy.data.worlds.new("CafeWorld")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
bg.inputs["Color"].default_value = (0.04, 0.03, 0.035, 1.0)
bg.inputs["Strength"].default_value = 0.25

def make_mat(name, base_color, roughness=0.5, metallic=0.0, transmission=0.0, ior=1.45, emission=None, emission_strength=0.0, sss=0.0, alpha=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Transmission Weight" in bsdf.inputs:
        bsdf.inputs["Transmission Weight"].default_value = transmission
    bsdf.inputs["IOR"].default_value = ior
    if "Subsurface Weight" in bsdf.inputs and sss > 0:
        bsdf.inputs["Subsurface Weight"].default_value = sss
    if "Alpha" in bsdf.inputs:
        bsdf.inputs["Alpha"].default_value = alpha
    if emission is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return m

def shade_smooth(obj):
    if obj and obj.type == 'MESH':
        for p in obj.data.polygons:
            p.use_smooth = True

col_cafe = bpy.data.collections.new("CafeSet")
col_hero = bpy.data.collections.new("HeroChar")
col_anat = bpy.data.collections.new("AnatomyCutaway")
col_cam = bpy.data.collections.new("CamerasLights")
for c in (col_cafe, col_hero, col_anat, col_cam):
    scene.collection.children.link(c)

def link_only(obj, col):
    if not obj: return
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)

# --- MATERIALS ---
mat_wood = make_mat("WalnutWood", (0.20, 0.105, 0.055), roughness=0.30)
mat_wall = make_mat("CafePlaster", (0.56, 0.44, 0.34), roughness=0.80)
mat_brass = make_mat("BrushedBrass", (0.82, 0.62, 0.28), roughness=0.26, metallic=0.92)
mat_glass = make_mat("ClearCupGlass", (0.88, 0.96, 1.0), roughness=0.06, transmission=0.92, ior=1.49, alpha=0.36)
mat_slush = make_mat("IcySlushie", (0.06, 0.58, 0.95), roughness=0.20, sss=0.45, emission=(0.08, 0.58, 0.98), emission_strength=0.72)
mat_lid = make_mat("CupLid", (0.92, 0.96, 1.0), roughness=0.14, transmission=0.72, ior=1.48, alpha=0.50)
mat_straw = make_mat("StrawOrange", (0.96, 0.38, 0.14), roughness=0.34)
mat_drop = make_mat("WaterDrop", (0.9, 0.97, 1.0), roughness=0.04, transmission=0.95, ior=1.33, alpha=0.65)
mat_coaster = make_mat("CorkCoaster", (0.48, 0.32, 0.19), roughness=0.85)

# --- ROUND ORGANIC CAFE TABLE ---
bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=0.48, depth=0.038, location=(0, 0.42, 0.74))
table_top = bpy.context.active_object; table_top.name = "CafeTableTop"
bev = table_top.modifiers.new("Bevel", 'BEVEL'); bev.width = 0.015; bev.segments = 5
table_top.data.materials.append(mat_wood); shade_smooth(table_top); link_only(table_top, col_cafe)

bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.038, depth=0.72, location=(0, 0.42, 0.36))
stem = bpy.context.active_object; stem.name = "TableStem"; stem.data.materials.append(mat_brass); shade_smooth(stem); link_only(stem, col_cafe)

bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=0.26, depth=0.025, location=(0, 0.42, 0.012))
tbase = bpy.context.active_object; tbase.name = "TableBase"; tbase.data.materials.append(mat_brass)
b2 = tbase.modifiers.new("Bevel", 'BEVEL'); b2.width = 0.01; b2.segments = 4
shade_smooth(tbase); link_only(tbase, col_cafe)

bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=2.6, depth=3.6, location=(0, 0.2, 1.8))
wall = bpy.context.active_object; wall.name = "CafeWall"
bm = bmesh.new(); bm.from_mesh(wall.data)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if abs(f.normal.z) > 0.5 or f.calc_center_median().y > 0.6], context='FACES')
bmesh.ops.reverse_faces(bm, faces=bm.faces)
bm.to_mesh(wall.data); bm.free()
wall.data.materials.append(mat_wall); shade_smooth(wall); link_only(wall, col_cafe)

cup_x, cup_y, cup_z = 0.16, 0.30, 0.76
bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.068, depth=0.008, location=(cup_x, cup_y, cup_z + 0.004))
coaster = bpy.context.active_object; coaster.name = "Coaster"; coaster.data.materials.append(mat_coaster); shade_smooth(coaster); link_only(coaster, col_cafe)

bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=0.042, radius2=0.056, depth=0.165, location=(cup_x, cup_y, cup_z + 0.092))
cup = bpy.context.active_object; cup.name = "IcedCup"; cup.data.materials.append(mat_glass); shade_smooth(cup); link_only(cup, col_cafe)

bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=0.039, radius2=0.051, depth=0.135, location=(cup_x, cup_y, cup_z + 0.082))
slush = bpy.context.active_object; slush.name = "SlushieCore"; slush.data.materials.append(mat_slush); shade_smooth(slush); link_only(slush, col_cafe)

bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=20, radius=0.057, location=(cup_x, cup_y, cup_z + 0.172))
lid = bpy.context.active_object; lid.name = "DomeLid"; lid.scale = (1.0, 1.0, 0.72)
bm = bmesh.new(); bm.from_mesh(lid.data)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -0.002], context='VERTS')
bm.to_mesh(lid.data); bm.free()
lid.data.materials.append(mat_lid); shade_smooth(lid); link_only(lid, col_cafe)

sc_data = bpy.data.curves.new("StrawCurve", 'CURVE')
sc_data.dimensions = '3D'; sc_data.bevel_depth = 0.0055; sc_data.bevel_resolution = 8
spl = sc_data.splines.new('BEZIER'); spl.bezier_points.add(2)
for bp, co in zip(spl.bezier_points, [(cup_x, cup_y, cup_z + 0.05), (cup_x - 0.005, cup_y + 0.004, cup_z + 0.215), (cup_x - 0.032, cup_y - 0.015, cup_z + 0.265)]):
    bp.co = co; bp.handle_left_type = 'AUTO'; bp.handle_right_type = 'AUTO'
straw = bpy.data.objects.new("Straw", sc_data); straw.data.materials.append(mat_straw); col_cafe.objects.link(straw)

rng = random.Random(28)
for i in range(22):
    ang = rng.uniform(0, math.tau)
    h = rng.uniform(0.025, 0.145)
    r = 0.042 + (h / 0.165) * 0.0145
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=rng.uniform(0.0025, 0.0048),
                                        location=(cup_x + math.cos(ang)*r, cup_y + math.sin(ang)*r, cup_z + 0.01 + h))
    d = bpy.context.active_object; d.scale = (1.0, 1.0, 1.35); d.data.materials.append(mat_drop); shade_smooth(d); link_only(d, col_cafe)

bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=0.14, location=(0.0, 0.25, 2.02))
pendant = bpy.context.active_object; pendant.name = "PendantGlobe"
pendant.data.materials.append(make_mat("WarmGlobe", (1.0, 0.85, 0.62), roughness=0.25, emission=(1.0, 0.78, 0.45), emission_strength=3.2))
shade_smooth(pendant); link_only(pendant, col_cafe)

# --- IMPORT REALISTIC RIGGED HUMAN (hero.glb) ---
prev_objs = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=GLB_PATH)
imported = [o for o in bpy.data.objects if o not in prev_objs]
arm = next((o for o in imported if o.type == 'ARMATURE'), None)
for o in imported:
    link_only(o, col_hero)
# Remove glTF importer's giant bone-shape Icosphere placeholder!
for obj in list(bpy.data.objects):
    if obj.name.startswith("Icosphere"):
        bpy.data.objects.remove(obj, do_unlink=True)
if arm:
    arm.location = (0.0, 0.0, 0.0)
    arm.rotation_euler = (0.0, 0.0, math.pi)
    pb = arm.pose.bones
    def rot_bone(name, rx, ry, rz):
        if name in pb:
            pb[name].rotation_mode = 'XYZ'
            pb[name].rotation_euler = (rx, ry, rz)
    rot_bone("mixamorig:LeftArm", 0.0, 0.0, -0.95)
    rot_bone("mixamorig:RightArm", 0.0, 0.0, 0.95)
    rot_bone("mixamorig:LeftForeArm", 0.45, 0.0, 0.0)
    rot_bone("mixamorig:RightForeArm", 0.65, 0.0, 0.0)
    rot_bone("mixamorig:Head", 0.06, 0.04, 0.0)
    print("Imported hero:", arm.name, "bones:", len(pb))

# --- ORGANIC MEDICAL ANATOMY CUTAWAY (offset at X=4.0, dark navy studio backdrop!) ---
ax, ay, az = 4.0, 0.0, 1.35
bpy.ops.mesh.primitive_plane_add(size=3.2, location=(ax - 0.9, ay, az), rotation=(0.0, math.pi / 2, 0.0))
anat_bg = bpy.context.active_object; anat_bg.name = "AnatBackdrop"
anat_bg.data.materials.append(make_mat("AnatNavy", (0.02, 0.035, 0.075), roughness=0.92))
link_only(anat_bg, col_anat)

mat_skull_xray = make_mat("SkullXray", (0.45, 0.72, 1.0), roughness=0.22, transmission=0.72, alpha=0.22, ior=1.40)
mat_brain = make_mat("BrainTissue", (0.72, 0.28, 0.28), roughness=0.42, sss=0.55)
mat_artery = make_mat("ArteryRed", (0.98, 0.05, 0.08), roughness=0.22, emission=(1.0, 0.06, 0.08), emission_strength=4.5)
mat_nerve = make_mat("NerveAmber", (1.0, 0.52, 0.04), roughness=0.20, emission=(1.0, 0.56, 0.08), emission_strength=6.5)
mat_tongue = make_mat("TongueWarm", (0.88, 0.24, 0.18), roughness=0.38, sss=0.5, emission=(0.95, 0.30, 0.12), emission_strength=1.4)
mat_cold = make_mat("ColdLiquid", (0.04, 0.72, 1.0), roughness=0.16, emission=(0.05, 0.80, 1.0), emission_strength=5.5)

bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=32, radius=0.19, location=(ax, ay, az))
head_shell = bpy.context.active_object; head_shell.name = "AnatHeadShell"; head_shell.scale = (0.88, 1.05, 1.18)
head_shell.data.materials.append(mat_skull_xray); shade_smooth(head_shell); link_only(head_shell, col_anat)

bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=40, radius=0.125, location=(ax, ay - 0.015, az + 0.065))
brain = bpy.context.active_object; brain.name = "AnatBrain"; brain.scale = (0.86, 1.08, 0.85)
bm = bmesh.new(); bm.from_mesh(brain.data)
for v in bm.verts:
    n = 0.014 * math.sin(v.co.x * 58) * math.cos(v.co.y * 52) * math.sin(v.co.z * 48)
    v.co += v.normal * n
bm.to_mesh(brain.data); bm.free()
brain.data.materials.append(mat_brain); shade_smooth(brain); link_only(brain, col_anat)

# Curved palate arch separating mouth cavity from sinus/brain
bpy.ops.mesh.primitive_uv_sphere_add(segments=36, ring_count=18, radius=0.072, location=(ax, ay + 0.070, az - 0.058))
palate = bpy.context.active_object; palate.name = "AnatPalate"; palate.scale = (0.72, 1.25, 0.16)
palate.data.materials.append(make_mat("PalateMat", (0.58, 0.22, 0.24), roughness=0.48))
shade_smooth(palate); link_only(palate, col_anat)

bpy.ops.mesh.primitive_uv_sphere_add(segments=36, ring_count=20, radius=0.068, location=(ax, ay + 0.075, az - 0.115))
tongue = bpy.context.active_object; tongue.name = "AnatTongue"; tongue.scale = (0.65, 1.15, 0.34)
tongue.data.materials.append(mat_tongue); shade_smooth(tongue); link_only(tongue, col_anat)

bpy.ops.mesh.primitive_uv_sphere_add(segments=28, ring_count=16, radius=0.036, location=(ax, ay + 0.065, az - 0.072))
cold_spot = bpy.context.active_object; cold_spot.name = "ColdSpot"; cold_spot.scale = (1.15, 1.25, 0.42)
cold_spot.data.materials.append(mat_cold); shade_smooth(cold_spot); link_only(cold_spot, col_anat)

def make_curve_tube(name, pts, radius, mat):
    cd = bpy.data.curves.new(name + "Data", 'CURVE')
    cd.dimensions = '3D'; cd.bevel_depth = radius; cd.bevel_resolution = 8
    sp = cd.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1)
    for bp, co in zip(sp.bezier_points, pts):
        bp.co = co; bp.handle_left_type = 'AUTO'; bp.handle_right_type = 'AUTO'
    ob = bpy.data.objects.new(name, cd); ob.data.materials.append(mat)
    col_anat.objects.link(ob)
    return ob

make_curve_tube("PalateArtery", [
    (ax + 0.012, ay - 0.02, az - 0.19),
    (ax + 0.012, ay + 0.035, az - 0.085),
    (ax + 0.012, ay + 0.055, az - 0.035),
    (ax + 0.012, ay + 0.03, az + 0.015),
], 0.013, mat_artery)

make_curve_tube("TrigeminalNerve", [
    (ax + 0.025, ay + 0.055, az - 0.045),
    (ax + 0.035, ay + 0.095, az + 0.015),
    (ax + 0.028, ay + 0.145, az + 0.095),
    (ax + 0.018, ay + 0.165, az + 0.145),
], 0.009, mat_nerve)

def add_area(name, loc, target, energy, color, size):
    ld = bpy.data.lights.new(name, 'AREA')
    ld.energy = energy; ld.color = color; ld.size = size
    lo = bpy.data.objects.new(name, ld); lo.location = loc
    lo.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    col_cam.objects.link(lo)
    return lo

add_area("KeyGolden", (1.65, 1.35, 1.95), (0, 0.1, 1.2), 55, (1.0, 0.80, 0.56), 1.4)
add_area("RimCyanCup", (-0.95, 1.15, 1.35), (0, 0.1, 1.15), 28, (0.35, 0.80, 1.0), 1.0)
add_area("FillWarm", (-1.1, -0.7, 1.6), (0, 0.0, 1.2), 14, (1.0, 0.88, 0.72), 1.8)
add_area("AnatKey", (ax + 0.9, ay + 0.8, az + 0.7), (ax, ay, az), 22, (0.78, 0.92, 1.0), 0.9)
add_area("AnatRim", (ax - 0.6, ay - 0.5, az + 0.5), (ax, ay, az), 18, (0.25, 0.75, 1.0), 0.7)

def add_cam(name, loc, target, lens=50, fstop=2.8):
    cd = bpy.data.cameras.new(name)
    cd.lens = lens; cd.dof.use_dof = True
    cd.dof.focus_distance = (Vector(target) - Vector(loc)).length
    cd.dof.aperture_fstop = fstop
    co = bpy.data.objects.new(name, cd); co.location = loc
    co.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    col_cam.objects.link(co)
    return co

# Put cafe table + iced cup directly between hero and CamCafe (at y=-0.42 vs hero y=0.0)
table_top.location = (0.0, -0.42, 0.74)
stem.location = (0.0, -0.42, 0.36)
tbase.location = (0.0, -0.42, 0.012)
cup_offset_y = -0.72
for o in bpy.data.objects:
    if o.name in ("Coaster", "IcedCup", "SlushieCore", "DomeLid", "Straw") or o.name.startswith("Sphere"):
        o.location.y += cup_offset_y
cam_cafe = add_cam("CamCafe", (0.28, -1.78, 1.42), (0.02, -0.10, 1.16), lens=44, fstop=2.8)
add_area("KeyFrontCafe", (1.35, -1.65, 1.95), (0, -0.1, 1.2), 62, (1.0, 0.84, 0.64), 1.4)
add_area("RimBackCafe", (-1.1, 1.2, 1.75), (0, 0.0, 1.3), 38, (0.45, 0.82, 1.0), 1.2)
cam_anat = add_cam("CamAnat", (ax + 0.85, ay + 0.12, az + 0.01), (ax, ay + 0.03, az + 0.01), lens=54, fstop=4.0)

bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
print("Saved blend:", BLEND_PATH)

# Render 2 fast proof stills!
scene.camera = cam_cafe
scene.render.filepath = str(PROOF_DIR / "shot_cafe.png")
bpy.ops.render.render(write_still=True)

scene.camera = cam_anat
scene.render.filepath = str(PROOF_DIR / "shot_anat.png")
bpy.ops.render.render(write_still=True)
print("Proof frames complete!")
