"""
EP28 Brain Freeze — Photoreal PBR Home Interior + Natural Drinking Sequence (Blender 5.3)
Applies skills:
- blender-pbr-materials (procedural walnut grain, oak planks, plaster bump, boucle fabric sheen, clear glass + coat)
- blender-lighting-lookdev (window opening key light, cool opposite fill, hair separation rim, eye catchlight, shallow DOF)
- blender-character-rigging & blender-animation (clavicle/shoulder lead, locked hand-to-cup lift, seated posture under table)
- blender-facial-shapekeys (mouthOpen wrapped gently around straw during sip, recoil on freeze)
- blender-asset-qa (5-panel sequence + side profile proof before full render)
"""

import math
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector

PROJ = Path("/Users/mzhanif/hnf/project-konten/blender/ep28-brain-freeze")
GLB_PATH = "/Users/mzhanif/hnf/project-konten/kartun-3d/assets/hero_rpm.glb"
BLEND_PATH = str(PROJ / "ep28_home_pbr.blend")
PROOF_DIR = PROJ / "proof"
PROOF_DIR.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.read_homefile(use_empty=True)
scene = bpy.context.scene
scene.render.resolution_x = 1080
scene.render.resolution_y = 1920
scene.render.resolution_percentage = 50
scene.render.fps = 30
for eng in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE'):
    try:
        scene.render.engine = eng
        break
    except Exception:
        pass
scene.view_settings.view_transform = 'AgX'
scene.view_settings.exposure = -0.85
try:
    scene.view_settings.look = 'AgX - Medium High Contrast'
except Exception:
    pass

# Rich warm home world ambient
world = bpy.data.worlds.new("HomePBRWorld")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
bg.inputs["Color"].default_value = (0.08, 0.068, 0.058, 1.0)
bg.inputs["Strength"].default_value = 0.28

def new_mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    return m, m.node_tree, m.node_tree.nodes.get("Principled BSDF")

def make_wood_pbr(name, c1, c2, scale=(2.5, 16.0, 2.5), rough_lo=0.20, rough_hi=0.40, bump_str=0.14, coat=0.35):
    m, nt, b = new_mat(name)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = scale
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])

    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 3.2
    noise.inputs["Detail"].default_value = 8.0
    noise.inputs["Roughness"].default_value = 0.58
    nt.links.new(mp.outputs["Vector"], noise.inputs["Vector"])

    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = 'BANDS'
    wave.bands_direction = 'X'
    wave.inputs["Scale"].default_value = 3.8
    wave.inputs["Distortion"].default_value = 5.5
    wave.inputs["Detail"].default_value = 6.0
    nt.links.new(mp.outputs["Vector"], wave.inputs["Vector"])

    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = 'FLOAT'
    mix.inputs["Factor"].default_value = 0.45
    nt.links.new(wave.outputs["Fac"], mix.inputs["A"])
    nt.links.new(noise.outputs["Fac"], mix.inputs["B"])

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (*c1, 1.0)
    ramp.color_ramp.elements[1].color = (*c2, 1.0)
    nt.links.new(mix.outputs["Result"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])

    rramp = nt.nodes.new("ShaderNodeMapRange")
    rramp.inputs["To Min"].default_value = rough_lo
    rramp.inputs["To Max"].default_value = rough_hi
    nt.links.new(mix.outputs["Result"], rramp.inputs["Value"])
    nt.links.new(rramp.outputs["Result"], b.inputs["Roughness"])

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = bump_str
    bump.inputs["Distance"].default_value = 0.004
    nt.links.new(mix.outputs["Result"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])

    if "Coat Weight" in b.inputs:
        b.inputs["Coat Weight"].default_value = coat
        b.inputs["Coat Roughness"].default_value = 0.14
    return m

def make_plaster_pbr(name, c1, c2, scale=6.0, bump_str=0.08):
    m, nt, b = new_mat(name)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = 9.0
    noise.inputs["Roughness"].default_value = 0.65
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (*c1, 1.0)
    ramp.color_ramp.elements[1].color = (*c2, 1.0)
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.88

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = bump_str
    bump.inputs["Distance"].default_value = 0.003
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    return m

def make_fabric_pbr(name, c1, c2):
    m, nt, b = new_mat(name)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 95.0
    noise.inputs["Detail"].default_value = 10.0
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (*c1, 1.0)
    ramp.color_ramp.elements[1].color = (*c2, 1.0)
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.90
    if "Sheen Weight" in b.inputs:
        b.inputs["Sheen Weight"].default_value = 0.68
        b.inputs["Sheen Roughness"].default_value = 0.45

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.16
    bump.inputs["Distance"].default_value = 0.002
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    return m

def make_simple_mat(name, color, roughness=0.5, metallic=0.0, transmission=0.0, ior=1.45, emission=None, em_str=0.0, alpha=1.0):
    m, nt, b = new_mat(name)
    b.inputs["Base Color"].default_value = (*color, 1.0)
    b.inputs["Roughness"].default_value = roughness
    b.inputs["Metallic"].default_value = metallic
    if "Transmission Weight" in b.inputs:
        b.inputs["Transmission Weight"].default_value = transmission
    b.inputs["IOR"].default_value = ior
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

# --- PBR MATERIALS ---
mat_walnut = make_wood_pbr("WalnutTablePBR", (0.11, 0.055, 0.028), (0.24, 0.13, 0.068), scale=(2.2, 12.0, 2.2), rough_lo=0.18, rough_hi=0.34, bump_str=0.12, coat=0.45)
mat_oak = make_wood_pbr("OakFloorPBR", (0.18, 0.105, 0.052), (0.34, 0.21, 0.11), scale=(1.8, 10.0, 1.8), rough_lo=0.30, rough_hi=0.48, bump_str=0.15, coat=0.18)
mat_plaster = make_plaster_pbr("CreamPlasterPBR", (0.50, 0.43, 0.35), (0.64, 0.56, 0.47), scale=7.5, bump_str=0.07)
mat_trim = make_wood_pbr("WarmTrimPBR", (0.14, 0.08, 0.042), (0.24, 0.14, 0.075), scale=(4.0, 14.0, 4.0), rough_lo=0.28, rough_hi=0.42, bump_str=0.09, coat=0.22)
mat_fabric = make_fabric_pbr("SageBouclePBR", (0.15, 0.24, 0.20), (0.24, 0.34, 0.29))
mat_curtain = make_simple_mat("SheerCurtain", (0.98, 0.94, 0.88), roughness=0.75, transmission=0.48, alpha=0.72)
mat_win = make_simple_mat("WindowDaylight", (1.0, 0.91, 0.76), roughness=0.1, emission=(1.0, 0.89, 0.70), em_str=4.5)
mat_ceramic = make_simple_mat("MatteCeramic", (0.86, 0.80, 0.72), roughness=0.36)
mat_ceramic2 = make_simple_mat("TerracottaVase", (0.58, 0.26, 0.15), roughness=0.68)
mat_leaf = make_simple_mat("MonsteraLeaf", (0.11, 0.30, 0.13), roughness=0.42)
mat_placemat = make_fabric_pbr("WovenPlacemat", (0.48, 0.39, 0.28), (0.62, 0.52, 0.39))
mat_brass = make_simple_mat("BrushedBrass", (0.82, 0.62, 0.28), roughness=0.26, metallic=0.92)
mat_glass = make_simple_mat("ClearDrinkGlass", (0.90, 0.97, 1.0), roughness=0.05, transmission=0.92, ior=1.49, alpha=0.36)
mat_slush = make_simple_mat("IcyBlueSlush", (0.05, 0.56, 0.96), roughness=0.18, emission=(0.08, 0.56, 0.98), em_str=0.58)
mat_lid = make_simple_mat("DomeLidMat", (0.92, 0.96, 1.0), roughness=0.12, transmission=0.72, ior=1.48, alpha=0.48)
mat_straw = make_simple_mat("StrawOrange", (0.96, 0.38, 0.14), roughness=0.32)
mat_coaster = make_plaster_pbr("CorkCoasterPBR", (0.38, 0.25, 0.14), (0.54, 0.37, 0.22), scale=28.0, bump_str=0.18)

# --- REALISTIC HOME ROOM ARCHITECTURE ---
bpy.ops.mesh.primitive_plane_add(size=8.0, location=(0, 0, 0))
fl = bpy.context.active_object; fl.data.materials.append(mat_oak); link_only(fl, col_home)

bpy.ops.mesh.primitive_plane_add(size=8.0, location=(0, 1.95, 2.2), rotation=(math.pi / 2, 0, 0))
bw = bpy.context.active_object; bw.data.materials.append(mat_plaster); link_only(bw, col_home)

bpy.ops.mesh.primitive_plane_add(size=8.0, location=(-1.85, 0.0, 2.2), rotation=(math.pi / 2, 0, math.pi / 2))
lw = bpy.context.active_object; lw.data.materials.append(mat_plaster); link_only(lw, col_home)

# Baseboard & crown molding trim
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 1.92, 0.07))
bb = bpy.context.active_object; bb.scale = (8.0, 0.04, 0.14); bb.data.materials.append(mat_trim); link_only(bb, col_home)

# Real architectural window frame + wooden mullions + daylight pane + sheer curtain!
bpy.ops.mesh.primitive_plane_add(size=1.0, location=(-1.82, 0.72, 1.56), rotation=(math.pi / 2, 0, math.pi / 2))
win = bpy.context.active_object; win.scale = (1.35, 1.75, 1.0); win.data.materials.append(mat_win); link_only(win, col_home)

# Wooden window sill + vertical/horizontal cross mullions
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(-1.74, 0.72, 0.68))
sill = bpy.context.active_object; sill.scale = (0.18, 1.52, 0.045); sill.data.materials.append(mat_trim); smooth_mesh(sill); link_only(sill, col_home)
for my in (0.04, 0.72, 1.40):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(-1.78, my, 1.56))
    mul = bpy.context.active_object; mul.scale = (0.06, 0.055, 1.76); mul.data.materials.append(mat_trim); link_only(mul, col_home)
for mz in (1.14, 1.68):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(-1.78, 0.72, mz))
    mh = bpy.context.active_object; mh.scale = (0.06, 1.42, 0.05); mh.data.materials.append(mat_trim); link_only(mh, col_home)

# Soft wavy sheer curtain beside window
bpy.ops.mesh.primitive_plane_add(size=1.0, location=(-1.66, 1.38, 1.35), rotation=(math.pi / 2, 0, math.pi / 2))
curt = bpy.context.active_object; curt.scale = (0.58, 2.35, 1.0); curt.data.materials.append(mat_curtain)
sub = curt.modifiers.new("Sub", 'SUBSURF'); sub.levels = 2
bm = bmesh.new(); bm.from_mesh(curt.data)
bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=12, use_grid_fill=True)
for v in bm.verts:
    v.co.z += 0.045 * math.sin(v.co.x * 16.0)
bm.to_mesh(curt.data); bm.free()
smooth_mesh(curt); link_only(curt, col_home)

# Floating wooden wall shelf + 2 ceramic vases + framed art on back wall!
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.58, 1.80, 1.42))
shelf = bpy.context.active_object; shelf.scale = (1.15, 0.24, 0.036); shelf.data.materials.append(mat_walnut)
sb = shelf.modifiers.new("Bevel", 'BEVEL'); sb.width = 0.008; sb.segments = 3; smooth_mesh(shelf); link_only(shelf, col_home)

bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=0.075, location=(0.35, 1.79, 1.54))
v1 = bpy.context.active_object; v1.scale = (0.9, 0.9, 1.45); v1.data.materials.append(mat_ceramic); smooth_mesh(v1); link_only(v1, col_home)
bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=0.055, depth=0.18, location=(0.76, 1.80, 1.53))
v2 = bpy.context.active_object; v2.data.materials.append(mat_ceramic2); smooth_mesh(v2); link_only(v2, col_home)

# Framed art print above shelf
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(-0.38, 1.91, 1.62))
af = bpy.context.active_object; af.scale = (0.58, 0.04, 0.76); af.data.materials.append(mat_trim)
ab = af.modifiers.new("Bevel", 'BEVEL'); ab.width = 0.01; ab.segments = 3; smooth_mesh(af); link_only(af, col_home)
bpy.ops.mesh.primitive_plane_add(size=1.0, location=(-0.38, 1.885, 1.62), rotation=(math.pi / 2, 0, 0))
art = bpy.context.active_object; art.scale = (0.48, 0.66, 1.0); art.data.materials.append(make_simple_mat("ArtWarm", (0.72, 0.44, 0.28), roughness=0.78)); link_only(art, col_home)

# Potted indoor plant bokeh (back-left)
bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=0.14, radius2=0.19, depth=0.34, location=(-1.02, 1.32, 0.17))
pot = bpy.context.active_object; pot.data.materials.append(mat_ceramic2); smooth_mesh(pot); link_only(pot, col_home)
for i in range(11):
    ang = i * (math.tau / 11.0)
    tilt = 0.38 + (i % 3) * 0.22
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=0.19,
                                        location=(-1.02 + math.cos(ang)*0.16, 1.32 + math.sin(ang)*0.16, 0.56 + (i%3)*0.13))
    lf = bpy.context.active_object; lf.scale = (0.44, 1.22, 0.09); lf.rotation_euler = (tilt, 0.08, ang)
    lf.data.materials.append(mat_leaf); smooth_mesh(lf); link_only(lf, col_home)

# --- REALISTIC WALNUT DINING TABLE & STORYTELLING PROPS ---
tbl_y, tbl_z = -0.56, 0.80
bpy.ops.mesh.primitive_cylinder_add(vertices=72, radius=0.48, depth=0.038, location=(0.0, tbl_y, tbl_z))
tbl = bpy.context.active_object; tbl.name = "DiningTable"
tb = tbl.modifiers.new("Bevel", 'BEVEL'); tb.width = 0.016; tb.segments = 6
tbl.data.materials.append(mat_walnut); smooth_mesh(tbl); link_only(tbl, col_home)
bpy.ops.mesh.primitive_cylinder_add(vertices=36, radius=0.04, depth=tbl_z - 0.02, location=(0.0, tbl_y, (tbl_z - 0.02) * 0.5))
stem = bpy.context.active_object; stem.data.materials.append(mat_trim); smooth_mesh(stem); link_only(stem, col_home)

# Woven linen placemat + small decorative brass napkin ring on tabletop!
bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=0.18, depth=0.004, location=(0.14, -0.45, tbl_z + 0.021))
pm = bpy.context.active_object; pm.name = "Placemat"; pm.data.materials.append(mat_placemat); smooth_mesh(pm); link_only(pm, col_home)

# Cozy small stack of 2 books at left edge of table for real home life!
for bi, (col_b, ang, bz) in enumerate([((0.20, 0.28, 0.36), 0.22, tbl_z + 0.032), ((0.64, 0.32, 0.22), 0.08, tbl_z + 0.056)]):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(-0.27, -0.58, bz), rotation=(0, 0, ang))
    bk = bpy.context.active_object; bk.scale = (0.16, 0.22, 0.024); bk.data.materials.append(make_simple_mat(f"Book{bi}", col_b, roughness=0.72))
    bkv = bk.modifiers.new("Bevel", 'BEVEL'); bkv.width = 0.004; bkv.segments = 2; smooth_mesh(bk); link_only(bk, col_home)

# Cushioned boucle dining chair
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.02, 0.44))
seat = bpy.context.active_object; seat.scale = (0.48, 0.46, 0.07)
bs = seat.modifiers.new("Bevel", 'BEVEL'); bs.width = 0.032; bs.segments = 5
seat.data.materials.append(mat_fabric); smooth_mesh(seat); link_only(seat, col_home)
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.24, 0.76))
back = bpy.context.active_object; back.scale = (0.48, 0.06, 0.54)
bb2 = back.modifiers.new("Bevel", 'BEVEL'); bb2.width = 0.03; bb2.segments = 5
back.data.materials.append(mat_fabric); smooth_mesh(back); link_only(back, col_home)
for lx in (-0.19, 0.19):
    for ly in (-0.17, 0.19):
        bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=0.018, depth=0.43, location=(lx, ly, 0.215))
        leg = bpy.context.active_object; leg.data.materials.append(mat_trim); smooth_mesh(leg); link_only(leg, col_home)

# --- DRINK PROP (Coaster + Iced Drink Cup) ---
cup_x, cup_y, cup_z = 0.14, -0.45, tbl_z + 0.024
bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.064, depth=0.008, location=(cup_x, cup_y, cup_z + 0.004))
coaster = bpy.context.active_object; coaster.name = "Coaster"; coaster.data.materials.append(mat_coaster); smooth_mesh(coaster); link_only(coaster, col_prop)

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
for bp, co in zip(spl.bezier_points, [(0.0, 0.0, -0.03), (0.0, 0.008, 0.114), (-0.010, 0.048, 0.156)]):
    bp.co = co; bp.handle_left_type = 'AUTO'; bp.handle_right_type = 'AUTO'
straw = bpy.data.objects.new("Straw", sc); straw.data.materials.append(mat_straw); straw.parent = rig; col_prop.objects.link(straw)

# --- SEATED REALISTIC HUMAN (hero_rpm.glb) ---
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
arm.location = (0.0, 0.06, -0.32)
pb = arm.pose.bones
for b in pb:
    b.rotation_mode = 'XYZ'
    b.rotation_euler = (0.0, 0.0, 0.0)

def pose_b(name, rx, ry, rz):
    if name in pb:
        pb[name].rotation_mode = 'XYZ'
        pb[name].rotation_euler = (rx, ry, rz)

def set_mouth(val):
    for n in ("Wolf3D_Head", "Wolf3D_Teeth", "Wolf3D_Beard"):
        hm = bpy.data.objects.get(n)
        if hm and hm.data.shape_keys and "mouthOpen" in hm.data.shape_keys.key_blocks:
            hm.data.shape_keys.key_blocks["mouthOpen"].value = val

# Seated legs cleanly under walnut table
pose_b("LeftUpLeg", 1.48, -0.05, 0.06)
pose_b("RightUpLeg", 1.48, 0.05, -0.06)
pose_b("LeftLeg", -1.48, 0.0, 0.0)
pose_b("RightLeg", -1.48, 0.0, 0.0)

def apply_phase(k_sip):
    # Natural shoulder/clavicle lift + head tilt to meet straw!
    pose_b("Spine", 0.04 + k_sip * 0.12, -0.04 * (1 - k_sip), 0.0)
    pose_b("Head", 0.06 + k_sip * 0.12, -0.14 * (1 - k_sip), 0.0)
    pose_b("RightShoulder", 0.0, 0.0, -0.12 * k_sip)
    pose_b("LeftArm", 0.35, -0.25, 0.42)
    pose_b("LeftForeArm", 1.05, 0.0, 0.0)
    pose_b("RightArm", 0.36 - 0.12 * k_sip, 0.72 * k_sip, -0.22 - 0.56 * k_sip)
    pose_b("RightForeArm", 0.55 + 1.18 * k_sip, 0.0, 0.0)
    pose_b("RightHand", 0.10 * k_sip, 0.12 * k_sip, -0.20 * k_sip)
    g = 0.25 + 0.75 * k_sip
    for fn, s1, s2, s3 in [("Index", 0.90, 1.04, 0.70), ("Middle", 0.96, 1.10, 0.76), ("Ring", 0.98, 1.12, 0.78), ("Pinky", 0.92, 1.06, 0.72)]:
        pose_b(f"RightHand{fn}1", s1 * g, 0, 0)
        pose_b(f"RightHand{fn}2", s2 * g, 0, 0)
        pose_b(f"RightHand{fn}3", s3 * g, 0, 0)
    pose_b("RightHandThumb1", 0.40 * g, -0.35 * g, -0.22 * g)
    pose_b("RightHandThumb2", 0.52 * g, 0, 0)
    set_mouth(0.56 * k_sip)
    bpy.context.view_layer.update()
    hp = arm.matrix_world @ pb["RightHand"].head
    fp = arm.matrix_world @ pb["RightHandMiddle2"].head
    mid_grip = (hp + fp) * 0.5
    sip_pos = Vector((mid_grip.x - 0.030, mid_grip.y + 0.032, mid_grip.z + 0.098))
    start_pos = Vector((cup_x, cup_y, cup_z + 0.088))
    rig.location = start_pos.lerp(sip_pos, k_sip)
    rig.rotation_euler = (-0.20 * k_sip, 0.0, 0.04 * k_sip)
    slush.scale.z = 1.0 - 0.24 * k_sip

# --- CINEMA HOME LIGHTING (blender-lighting-lookdev!) ---
def add_area(name, loc, target, energy, color, size):
    ld = bpy.data.lights.new(name, 'AREA')
    ld.energy = energy; ld.color = color; ld.size = size
    lo = bpy.data.objects.new(name, ld); lo.location = loc
    lo.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    col_cam.objects.link(lo)
    return lo

add_area("WindowSunKey", (-1.58, 0.15, 1.72), (0.05, -0.25, 0.96), 145, (1.0, 0.88, 0.70), 1.35)
add_area("CoolRoomFill", (1.28, -1.65, 1.58), (0.0, -0.1, 1.05), 42, (0.86, 0.93, 1.0), 1.8)
add_area("HairRimLight", (0.75, 1.35, 1.92), (0.0, 0.05, 1.25), 55, (1.0, 0.86, 0.68), 1.1)
add_area("EyeCatchlight", (0.18, -1.45, 1.38), (0.0, -0.05, 1.28), 14, (1.0, 0.96, 0.90), 0.35)

def add_cam(name, loc, target, lens=44, fstop=2.4):
    cd = bpy.data.cameras.new(name)
    cd.lens = lens; cd.dof.use_dof = True
    cd.dof.focus_distance = (Vector(target) - Vector(loc)).length
    cd.dof.aperture_fstop = fstop
    co = bpy.data.objects.new(name, cd); co.location = loc
    co.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    col_cam.objects.link(co)
    return co

cam_front = add_cam("CamFront", (0.28, -1.58, 1.24), (0.0, -0.12, 1.06), lens=44, fstop=2.4)
cam_side = add_cam("CamSide", (0.94, -0.18, 1.22), (0.0, -0.14, 1.18), lens=62, fstop=3.5)

bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
print("Saved:", BLEND_PATH)

# Render 5-panel realism + sip sequence proof sheet!
for label, k, cam in [
    ("seq1_seated", 0.0, cam_front),
    ("seq2_reach", 0.38, cam_front),
    ("seq3_lift", 0.72, cam_front),
    ("seq4_sip_front", 1.0, cam_front),
    ("seq5_sip_side", 1.0, cam_side),
]:
    apply_phase(k)
    scene.camera = cam
    scene.render.filepath = str(PROOF_DIR / f"{label}.png")
    bpy.ops.render.render(write_still=True)

print("Photoreal home sequence proofs complete!")
