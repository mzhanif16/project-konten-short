"""
EP28 Brain Freeze — Photorealistic Cycles Lookdev (All 4 Upgraded Areas)
1. Procedural PBR Materials & Imperfections (Walnut Wave+Noise Roughness 0.25-0.55 + Bump + Bevel,
   Plaster micro-bump, Wood Parquet Floor + Baseboard, Glass Cup Transmission/IOR 1.49 + Ice Cubes + Droplets)
2. Natural Window Light (Low world ambient, 5500K narrow-spread Area Key Light, Venetian Blinds Gobo stripes,
   Rim Light separation, warm dim background Table Lamp practical, AgX - Medium High Contrast)
3. Set Dressing (Window frame/sill/venetian blinds, background side table/shelf, books, ceramics, warm lamp)
4. Camera DoF (f/3.0 locked to hero eyes) & Staged Realistic Sip (shoulder lead, cup tilt, straw-to-lip contact,
   liquid drain, mouthOpen suction pulse)
"""

import math
import random
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector

PROJ = Path("/Users/mzhanif/hnf/project-konten/blender/ep28-brain-freeze")
GLB_PATH = "/Users/mzhanif/hnf/project-konten/kartun-3d/assets/hero_rpm.glb"
BLEND_PATH = str(PROJ / "ep28_home_cycles.blend")
PROOF_DIR = PROJ / "proof"
PROOF_DIR.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.read_homefile(use_empty=True)
scene = bpy.context.scene

# --- CYCLES PATH-TRACING + DENOISING ---
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 48
scene.cycles.use_denoising = True
scene.cycles.denoiser = 'OPENIMAGEDENOISE'
scene.cycles.max_bounces = 8
scene.cycles.diffuse_bounces = 4
scene.cycles.glossy_bounces = 4
scene.cycles.transmission_bounces = 8
scene.cycles.transparent_max_bounces = 8

scene.render.resolution_x = 1080
scene.render.resolution_y = 1920
scene.render.resolution_percentage = 50  # 540x960 fast crisp Cycles proof first!
scene.render.fps = 30

# AgX Medium High Contrast + rich cinematic exposure
scene.view_settings.view_transform = 'AgX'
scene.view_settings.exposure = -0.55
try:
    scene.view_settings.look = 'AgX - Medium High Contrast'
except Exception:
    pass

# Controlled low home world ambient (0.14) so directional window shadows & dimensionality pop!
world = bpy.data.worlds.new("CyclesHomeWorld")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
bg.inputs["Color"].default_value = (0.55, 0.50, 0.44, 1.0)
bg.inputs["Strength"].default_value = 0.14

def new_mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    return m, m.node_tree, m.node_tree.nodes.get("Principled BSDF")

def make_wood_pbr(name, c1, c2, scale=(1.0, 10.0, 1.0), r_lo=0.25, r_hi=0.52, bump_str=0.09, coat=0.22, distortion=2.6):
    m, nt, b = new_mat(name)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = scale
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])

    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 2.4
    noise.inputs["Detail"].default_value = 7.0
    noise.inputs["Roughness"].default_value = 0.55
    nt.links.new(mp.outputs["Vector"], noise.inputs["Vector"])

    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = 'BANDS'
    wave.bands_direction = 'X'
    wave.inputs["Scale"].default_value = 2.6
    wave.inputs["Distortion"].default_value = distortion
    wave.inputs["Detail"].default_value = 4.0
    nt.links.new(mp.outputs["Vector"], wave.inputs["Vector"])

    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = 'FLOAT'
    mix.inputs["Factor"].default_value = 0.48
    nt.links.new(wave.outputs["Fac"], mix.inputs["A"])
    nt.links.new(noise.outputs["Fac"], mix.inputs["B"])

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (*c1, 1.0)
    ramp.color_ramp.elements[1].color = (*c2, 1.0)
    nt.links.new(mix.outputs["Result"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])

    rramp = nt.nodes.new("ShaderNodeMapRange")
    rramp.inputs["To Min"].default_value = r_lo
    rramp.inputs["To Max"].default_value = r_hi
    nt.links.new(mix.outputs["Result"], rramp.inputs["Value"])
    nt.links.new(rramp.outputs["Result"], b.inputs["Roughness"])

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = bump_str
    bump.inputs["Distance"].default_value = 0.004
    nt.links.new(mix.outputs["Result"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])

    if "Coat Weight" in b.inputs:
        b.inputs["Coat Weight"].default_value = coat
        b.inputs["Coat Roughness"].default_value = 0.16
    return m

def make_plaster_pbr(name, c1, c2, scale=8.0, bump_str=0.09):
    m, nt, b = new_mat(name)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = 10.0
    noise.inputs["Roughness"].default_value = 0.68
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (*c1, 1.0)
    ramp.color_ramp.elements[1].color = (*c2, 1.0)
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])

    rramp = nt.nodes.new("ShaderNodeMapRange")
    rramp.inputs["To Min"].default_value = 0.78
    rramp.inputs["To Max"].default_value = 0.94
    nt.links.new(noise.outputs["Fac"], rramp.inputs["Value"])
    nt.links.new(rramp.outputs["Result"], b.inputs["Roughness"])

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
    noise.inputs["Scale"].default_value = 110.0
    noise.inputs["Detail"].default_value = 10.0
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (*c1, 1.0)
    ramp.color_ramp.elements[1].color = (*c2, 1.0)
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.92
    if "Sheen Weight" in b.inputs:
        b.inputs["Sheen Weight"].default_value = 0.70
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.16
    bump.inputs["Distance"].default_value = 0.002
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    return m

def make_simple_mat(name, color, roughness=0.5, metallic=0.0, transmission=0.0, ior=1.45, emission=None, em_str=0.0):
    m, nt, b = new_mat(name)
    b.inputs["Base Color"].default_value = (*color, 1.0)
    b.inputs["Roughness"].default_value = roughness
    b.inputs["Metallic"].default_value = metallic
    if "Transmission Weight" in b.inputs:
        b.inputs["Transmission Weight"].default_value = transmission
    b.inputs["IOR"].default_value = ior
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

# --- 1. PBR MATERIALS ---
# Rich warm walnut wood grain (straight directional X:1 Y:10 Z:1, clear grain & bump!)
mat_walnut = make_wood_pbr("WalnutTablePBR", (0.085, 0.040, 0.016), (0.24, 0.132, 0.056), scale=(1.0, 10.0, 1.0), r_lo=0.24, r_hi=0.50, bump_str=0.16, coat=0.26, distortion=2.4)
mat_oak = make_wood_pbr("OakParquetPBR", (0.14, 0.082, 0.038), (0.28, 0.175, 0.088), scale=(1.0, 9.0, 1.0), r_lo=0.30, r_hi=0.52, bump_str=0.14, coat=0.15, distortion=2.5)
mat_plaster = make_plaster_pbr("CreamPlasterPBR", (0.48, 0.42, 0.35), (0.62, 0.55, 0.47), scale=8.5, bump_str=0.09)
mat_trim = make_wood_pbr("TrimWoodPBR", (0.13, 0.072, 0.036), (0.22, 0.125, 0.064), scale=(4.0, 12.0, 4.0), r_lo=0.30, r_hi=0.48, bump_str=0.09, coat=0.18)
mat_fabric = make_fabric_pbr("SageBouclePBR", (0.14, 0.23, 0.19), (0.23, 0.33, 0.28))
mat_placemat = make_fabric_pbr("WovenPlacematPBR", (0.46, 0.37, 0.26), (0.60, 0.50, 0.37))
# Granular speckled cork coaster with strong procedural noise + bump!
mat_coaster = make_plaster_pbr("CorkCoasterPBR", (0.24, 0.14, 0.065), (0.50, 0.33, 0.17), scale=95.0, bump_str=0.38)
mat_glass = make_simple_mat("GlassCupCycles", (0.94, 0.98, 1.0), roughness=0.04, transmission=1.0, ior=1.49)
mat_drop = make_simple_mat("CondensationDrop", (0.96, 0.99, 1.0), roughness=0.02, transmission=1.0, ior=1.333)
mat_ice = make_simple_mat("IceCubeCycles", (0.92, 0.98, 1.0), roughness=0.09, transmission=0.96, ior=1.31)
mat_slush = make_simple_mat("IcyBlueDrink", (0.04, 0.54, 0.95), roughness=0.12, transmission=0.65, ior=1.333)
mat_lid = make_simple_mat("DomeLidMat", (0.95, 0.98, 1.0), roughness=0.08, transmission=0.94, ior=1.49)
mat_straw = make_simple_mat("StrawOrange", (0.95, 0.34, 0.10), roughness=0.28)
mat_brass = make_simple_mat("BrushedBrass", (0.84, 0.64, 0.30), roughness=0.26, metallic=0.94)
mat_lamp_shade = make_simple_mat("WarmLampShade", (1.0, 0.80, 0.54), roughness=0.65, emission=(1.0, 0.72, 0.38), em_str=5.5)
mat_ceramic = make_simple_mat("CreamCeramic", (0.84, 0.79, 0.71), roughness=0.34)
mat_terra = make_simple_mat("Terracotta", (0.56, 0.25, 0.14), roughness=0.72)
mat_leaf = make_simple_mat("PlantLeaf", (0.10, 0.28, 0.12), roughness=0.40)

# --- 3. HOME ROOM & SET DRESSING ---
bpy.ops.mesh.primitive_plane_add(size=8.0, location=(0, 0, 0))
fl = bpy.context.active_object; fl.data.materials.append(mat_oak); link_only(fl, col_home)

bpy.ops.mesh.primitive_plane_add(size=8.0, location=(0, 1.95, 2.2), rotation=(math.pi / 2, 0, 0))
bw = bpy.context.active_object; bw.data.materials.append(mat_plaster); link_only(bw, col_home)

bpy.ops.mesh.primitive_plane_add(size=8.0, location=(-1.85, 0.0, 2.2), rotation=(math.pi / 2, 0, math.pi / 2))
lw = bpy.context.active_object; lw.data.materials.append(mat_plaster); link_only(lw, col_home)

# Baseboard / plint trim along back & side walls
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 1.92, 0.07))
bp1 = bpy.context.active_object; bp1.scale = (8.0, 0.04, 0.14); bp1.data.materials.append(mat_trim); link_only(bp1, col_home)
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(-1.82, 0.0, 0.07))
bp2 = bpy.context.active_object; bp2.scale = (0.04, 8.0, 0.14); bp2.data.materials.append(mat_trim); link_only(bp2, col_home)

# Window frame, deep sill, & SLATTED VENETIAN BLINDS (casts gorgeous gobo shadow stripes!)
win_y, win_z = 0.35, 1.48
bpy.ops.mesh.primitive_plane_add(size=1.0, location=(-1.83, win_y, win_z), rotation=(math.pi / 2, 0, math.pi / 2))
wp = bpy.context.active_object; wp.scale = (1.35, 1.65, 1.0)
wp.data.materials.append(make_simple_mat("WinSky", (1.0, 0.96, 0.90), emission=(1.0, 0.95, 0.88), em_str=3.5))
link_only(wp, col_home)

# Outer wooden window frame & deep sill
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(-1.74, win_y, win_z - 0.84))
sill = bpy.context.active_object; sill.scale = (0.20, 1.52, 0.045); sill.data.materials.append(mat_trim); smooth_mesh(sill); link_only(sill, col_home)
for wy in (win_y - 0.68, win_y + 0.68):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(-1.77, wy, win_z))
    wf = bpy.context.active_object; wf.scale = (0.08, 0.06, 1.72); wf.data.materials.append(mat_trim); link_only(wf, col_home)

# Venetian blind slats (angled slightly to cast soft diagonal gobo stripes across table & wall!)
for i in range(14):
    sz = (win_z - 0.72) + i * 0.11
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(-1.74, win_y, sz), rotation=(0.0, 0.36, 0.0))
    sl = bpy.context.active_object; sl.scale = (0.045, 1.32, 0.008); sl.data.materials.append(mat_trim); link_only(sl, col_home)

# Background side table + warm glowing TABLE LAMP + books + ceramic vase!
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.68, 1.56, 0.56))
st = bpy.context.active_object; st.scale = (0.72, 0.42, 0.04); st.data.materials.append(mat_walnut)
stb = st.modifiers.new("Bevel", 'BEVEL'); stb.width = 0.008; stb.segments = 3; smooth_mesh(st); link_only(st, col_home)
for lx in (0.38, 0.98):
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.02, depth=0.54, location=(lx, 1.56, 0.27))
    slg = bpy.context.active_object; slg.data.materials.append(mat_trim); smooth_mesh(slg); link_only(slg, col_home)

# Warm dim background table lamp
bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=0.055, depth=0.22, location=(0.56, 1.55, 0.69))
lbase = bpy.context.active_object; lbase.data.materials.append(mat_brass); smooth_mesh(lbase); link_only(lbase, col_home)
bpy.ops.mesh.primitive_cone_add(vertices=36, radius1=0.145, radius2=0.095, depth=0.20, location=(0.56, 1.55, 0.88))
lshade = bpy.context.active_object; lshade.data.materials.append(mat_lamp_shade); smooth_mesh(lshade); link_only(lshade, col_home)

# Floating shelf above side table + books + vase
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.64, 1.80, 1.44))
sh = bpy.context.active_object; sh.scale = (1.12, 0.24, 0.036); sh.data.materials.append(mat_walnut)
shb = sh.modifiers.new("Bevel", 'BEVEL'); shb.width = 0.008; shb.segments = 3; smooth_mesh(sh); link_only(sh, col_home)
bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=0.072, location=(0.42, 1.79, 1.55))
vv = bpy.context.active_object; vv.scale = (0.9, 0.9, 1.42); vv.data.materials.append(mat_ceramic); smooth_mesh(vv); link_only(vv, col_home)
for bi, (bc, bx) in enumerate([((0.18, 0.28, 0.36), 0.72), ((0.58, 0.24, 0.16), 0.76), ((0.22, 0.34, 0.26), 0.80)]):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(bx, 1.79, 1.55))
    bk = bpy.context.active_object; bk.scale = (0.032, 0.16, 0.20); bk.data.materials.append(make_simple_mat(f"ShelfBook{bi}", bc, roughness=0.72))
    smooth_mesh(bk); link_only(bk, col_home)

# Framed minimal art print
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(-0.38, 1.91, 1.62))
af = bpy.context.active_object; af.scale = (0.58, 0.04, 0.76); af.data.materials.append(mat_trim)
afb = af.modifiers.new("Bevel", 'BEVEL'); afb.width = 0.01; afb.segments = 3; smooth_mesh(af); link_only(af, col_home)
bpy.ops.mesh.primitive_plane_add(size=1.0, location=(-0.38, 1.885, 1.62), rotation=(math.pi / 2, 0, 0))
art = bpy.context.active_object; art.scale = (0.48, 0.66, 1.0); art.data.materials.append(make_simple_mat("ArtWarm", (0.72, 0.44, 0.28), roughness=0.78)); link_only(art, col_home)

# Potted indoor plant bokeh (back-left)
bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=0.14, radius2=0.19, depth=0.34, location=(-1.02, 1.32, 0.17))
pot = bpy.context.active_object; pot.data.materials.append(mat_terra); smooth_mesh(pot); link_only(pot, col_home)
for i in range(11):
    ang = i * (math.tau / 11.0)
    tilt = 0.38 + (i % 3) * 0.22
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=0.19,
                                        location=(-1.02 + math.cos(ang)*0.16, 1.32 + math.sin(ang)*0.16, 0.56 + (i%3)*0.13))
    lf = bpy.context.active_object; lf.scale = (0.44, 1.22, 0.09); lf.rotation_euler = (tilt, 0.08, ang)
    lf.data.materials.append(mat_leaf); smooth_mesh(lf); link_only(lf, col_home)

# --- ROUND WALNUT DINING TABLE (with smooth specular bevel!) ---
tbl_y, tbl_z = -0.56, 0.80
bpy.ops.mesh.primitive_cylinder_add(vertices=72, radius=0.48, depth=0.038, location=(0.0, tbl_y, tbl_z))
tbl = bpy.context.active_object; tbl.name = "DiningTable"
tb = tbl.modifiers.new("Bevel", 'BEVEL'); tb.width = 0.016; tb.segments = 6
tbl.data.materials.append(mat_walnut); smooth_mesh(tbl); link_only(tbl, col_home)
bpy.ops.mesh.primitive_cylinder_add(vertices=36, radius=0.04, depth=tbl_z - 0.02, location=(0.0, tbl_y, (tbl_z - 0.02) * 0.5))
stem = bpy.context.active_object; stem.data.materials.append(mat_trim); smooth_mesh(stem); link_only(stem, col_home)

# Small table books (NO white placemat — only 1 slim cork coaster directly on walnut wood!)
for bi, (cb, ang, bz) in enumerate([((0.20, 0.28, 0.36), 0.22, tbl_z + 0.032), ((0.64, 0.32, 0.22), 0.08, tbl_z + 0.056)]):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(-0.27, -0.58, bz), rotation=(0, 0, ang))
    bk = bpy.context.active_object; bk.scale = (0.16, 0.22, 0.024); bk.data.materials.append(make_simple_mat(f"TblBook{bi}", cb, roughness=0.72))
    bkv = bk.modifiers.new("Bevel", 'BEVEL'); bkv.width = 0.004; bkv.segments = 2; smooth_mesh(bk); link_only(bk, col_home)

# Boucle dining chair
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

# --- GLASS CUP + LIQUID + ICE CUBES + CONDENSATION DROPLETS ---
cup_x, cup_y, cup_z = 0.14, -0.45, tbl_z + 0.019
# 1 slim proportional cork coaster directly on walnut tabletop (radius 0.056, height 0.006)
bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.056, depth=0.006, location=(cup_x, cup_y, cup_z + 0.003))
coaster = bpy.context.active_object; coaster.name = "Coaster"
cb = coaster.modifiers.new("Bevel", 'BEVEL'); cb.width = 0.0018; cb.segments = 3
coaster.data.materials.append(mat_coaster); smooth_mesh(coaster); link_only(coaster, col_prop)

rig = bpy.data.objects.new("CupRig", None)
rig.location = (cup_x, cup_y, cup_z + 0.088)
col_prop.objects.link(rig)

bpy.ops.mesh.primitive_cone_add(vertices=56, radius1=0.038, radius2=0.049, depth=0.145, location=(0, 0, 0))
cup = bpy.context.active_object; cup.name = "IcedCup"; cup.data.materials.append(mat_glass); smooth_mesh(cup); cup.parent = rig; link_only(cup, col_prop)

bpy.ops.mesh.primitive_cone_add(vertices=56, radius1=0.035, radius2=0.045, depth=0.112, location=(0, 0, -0.011))
slush = bpy.context.active_object; slush.name = "SlushieCore"; slush.data.materials.append(mat_slush); smooth_mesh(slush); slush.parent = rig; link_only(slush, col_prop)

# Chamfered Ice Cubes floating inside drink!
rng = random.Random(28)
for i in range(6):
    ang = i * (math.tau / 6.0) + rng.uniform(-0.2, 0.2)
    r = rng.uniform(0.008, 0.022)
    iz = rng.uniform(0.012, 0.038)
    bpy.ops.mesh.primitive_cube_add(size=0.022, location=(math.cos(ang)*r, math.sin(ang)*r, iz),
                                    rotation=(rng.uniform(0, 1.5), rng.uniform(0, 1.5), rng.uniform(0, 1.5)))
    ic = bpy.context.active_object; ic.data.materials.append(mat_ice)
    ib = ic.modifiers.new("Bevel", 'BEVEL'); ib.width = 0.004; ib.segments = 2
    smooth_mesh(ic); ic.parent = rig; link_only(ic, col_prop)

# Condensation droplets clinging to outer glass wall!
for i in range(30):
    ang = rng.uniform(0, math.tau)
    h = rng.uniform(-0.052, 0.055)
    r = 0.038 + ((h + 0.072) / 0.145) * 0.0112
    bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=6, radius=rng.uniform(0.0018, 0.0038),
                                        location=(math.cos(ang)*r, math.sin(ang)*r, h))
    dr = bpy.context.active_object; dr.scale = (1.0, 1.0, 1.45); dr.data.materials.append(mat_drop)
    smooth_mesh(dr); dr.parent = rig; link_only(dr, col_prop)

bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=20, radius=0.050, location=(0, 0, 0.070))
lid = bpy.context.active_object; lid.name = "DomeLid"; lid.scale = (1.0, 1.0, 0.68)
bm = bmesh.new(); bm.from_mesh(lid.data)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -0.002], context='VERTS')
bm.to_mesh(lid.data); bm.free()
lid.data.materials.append(mat_lid); smooth_mesh(lid); lid.parent = rig; link_only(lid, col_prop)

sc = bpy.data.curves.new("StrawCurve", 'CURVE')
sc.dimensions = '3D'; sc.bevel_depth = 0.0048; sc.bevel_resolution = 8
spl = sc.splines.new('BEZIER'); spl.bezier_points.add(2)
for bp, co in zip(spl.bezier_points, [(0.0, 0.0, -0.03), (0.0, 0.008, 0.114), (-0.010, 0.052, 0.160)]):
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

# Add warm Subsurface Scattering (SSS) to skin materials on face & hands (never chalky!)
for skin_obj_name in ("Wolf3D_Head", "Wolf3D_Body"):
    so = bpy.data.objects.get(skin_obj_name)
    if so and so.data and so.data.materials:
        for sm in so.data.materials:
            if sm and sm.use_nodes:
                sb = next((n for n in sm.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
                if sb:
                    if "Subsurface Weight" in sb.inputs:
                        sb.inputs["Subsurface Weight"].default_value = 0.22
                    if "Subsurface Scale" in sb.inputs:
                        sb.inputs["Subsurface Scale"].default_value = 0.015
                    if "Subsurface Radius" in sb.inputs:
                        sb.inputs["Subsurface Radius"].default_value = (1.0, 0.35, 0.18)
                    if "Roughness" in sb.inputs and not sb.inputs["Roughness"].is_linked:
                        sb.inputs["Roughness"].default_value = 0.42

# Seated legs cleanly under walnut table
pose_b("LeftUpLeg", 1.48, -0.05, 0.06)
pose_b("RightUpLeg", 1.48, 0.05, -0.06)
pose_b("LeftLeg", -1.48, 0.0, 0.0)
pose_b("RightLeg", -1.48, 0.0, 0.0)

# Natural relaxed right arm (elbow open/lower to side, NOT crossed far across chest!) + centered glass!
pose_b("Spine", 0.15, 0.0, 0.0)
pose_b("Head", 0.18, 0.0, 0.0)
pose_b("RightShoulder", 0.0, 0.0, -0.08)
pose_b("LeftArm", 0.35, -0.25, 0.42)
pose_b("LeftForeArm", 1.05, 0.0, 0.0)
# More open relaxed elbow bringing hand cleanly to front-center of mouth/chest
pose_b("RightArm", 0.26, 0.56, -0.68)
pose_b("RightForeArm", 1.62, 0.0, 0.0)
pose_b("RightHand", 0.08, 0.22, -0.18)
# Cylinder-wrap curl on all 3 joints of 4 fingers + opposing thumb!
for fn, s1, s2, s3 in [
    ("Index", 0.78, 0.92, 0.62),
    ("Middle", 0.84, 0.98, 0.68),
    ("Ring", 0.86, 1.00, 0.70),
    ("Pinky", 0.80, 0.94, 0.64),
]:
    pose_b(f"RightHand{fn}1", s1, 0, 0)
    pose_b(f"RightHand{fn}2", s2, 0, 0)
    pose_b(f"RightHand{fn}3", s3, 0, 0)
pose_b("RightHandThumb1", 0.38, -0.45, -0.28)
pose_b("RightHandThumb2", 0.50, 0, 0)
pose_b("RightHandThumb3", 0.35, 0, 0)
set_mouth(0.50)
bpy.context.view_layer.update()

# 1. Measure EXACT evaluated world-space mouth/lips center from Wolf3D_Teeth!
deps = bpy.context.evaluated_depsgraph_get()
teeth_eval = bpy.data.objects["Wolf3D_Teeth"].evaluated_get(deps)
t_verts = [teeth_eval.matrix_world @ v.co for v in teeth_eval.data.vertices]
mouth_min_y = min(v.y for v in t_verts)
mouth_center = Vector((
    sum(v.x for v in t_verts) / len(t_verts),
    mouth_min_y,
    sum(v.z for v in t_verts) / len(t_verts) + 0.004,
))
straw_target_world = mouth_center + Vector((0.0, 0.013, 0.0))

# Seat cup snugly inside curled cylinder-wrap fingers (touching outer glass wall — zero gap, zero clip!)
hp = arm.matrix_world @ pb["RightHand"].head
fp = arm.matrix_world @ pb["RightHandMiddle2"].head
tp = arm.matrix_world @ pb["RightHandThumb2"].head
grip_center = (hp + fp + tp) / 3.0
rig.location = Vector((grip_center.x - 0.036, grip_center.y - 0.010, grip_center.z + 0.025))
rig.rotation_euler = (-0.12, 0.0, 0.02)
slush.scale.z = 0.80
bpy.context.view_layer.update()

# Re-solve exact upper orange straw spline INTO straw_target_world (1.3 cm inside lips!)
rig_inv = rig.matrix_world.inverted()
tip_local = rig_inv @ straw_target_world
bend_local = Vector((tip_local.x * 0.25, tip_local.y * 0.25, 0.118))
sc.splines.clear()
spl = sc.splines.new('BEZIER')
spl.bezier_points.add(2)
for bp, co in zip(spl.bezier_points, [Vector((0.0, 0.0, -0.045)), bend_local, tip_local]):
    bp.co = co
    bp.handle_left_type = 'AUTO'
    bp.handle_right_type = 'AUTO'
print("Exact mouth_center:", tuple(round(x, 4) for x in mouth_center), "-> cup:", tuple(round(x, 4) for x in rig.location))

# --- 2. BALANCED CINEMA DAYTIME LIGHTING (Key dominates, soft non-glossy Fill!) ---
def add_area(name, loc, target, energy, color, size, spread_deg=180, glossy=True):
    ld = bpy.data.lights.new(name, 'AREA')
    ld.energy = energy; ld.color = color; ld.size = size
    if hasattr(ld, "spread"):
        ld.spread = math.radians(spread_deg)
    lo = bpy.data.objects.new(name, ld); lo.location = loc
    lo.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    if not glossy and hasattr(lo, "visible_glossy"):
        lo.visible_glossy = False
    col_cam.objects.link(lo)
    return lo

# Strong natural Window Key Light (5500K, narrow 72° spread through venetian blinds!)
add_area("WindowKey5500K", (-2.15, win_y, win_z + 0.18), (0.05, -0.30, 1.02), 340, (1.0, 0.95, 0.88), 1.10, spread_deg=72, glossy=True)
# Gentle Soft Fill (55% lower, visible_glossy=False so NO harsh white square reflects on the cup!)
add_area("DaytimeSoftFill", (1.85, -1.70, 1.55), (0.0, -0.10, 1.15), 58, (1.0, 0.96, 0.91), 2.6, spread_deg=140, glossy=False)
# Thin Rim Light separating hair/hat from background
add_area("WindowRim", (-1.15, 0.88, 1.68), (0.0, 0.02, 1.24), 52, (0.94, 0.97, 1.0), 0.70, spread_deg=65, glossy=True)
# Warm practical bounce from background table lamp
lp = bpy.data.lights.new("LampWarmPoint", 'POINT')
lp.energy = 24; lp.color = (1.0, 0.68, 0.34); lp.shadow_soft_size = 0.18
lpo = bpy.data.objects.new("LampWarmPoint", lp); lpo.location = (0.56, 1.52, 0.90)
col_cam.objects.link(lpo)

# --- 4. CAMERAS WITH CINEMATIC DoF (f/3.0 locked on hero eyes & straw!) ---
def add_cam(name, loc, target, lens=46, fstop=3.0):
    cd = bpy.data.cameras.new(name)
    cd.lens = lens; cd.dof.use_dof = True
    cd.dof.focus_distance = (Vector(target) - Vector(loc)).length
    cd.dof.aperture_fstop = fstop
    co = bpy.data.objects.new(name, cd); co.location = loc
    co.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    col_cam.objects.link(co)
    return co

cam_front = add_cam("CamFront", (0.28, -1.56, 1.25), (0.0, -0.06, 1.16), lens=46, fstop=3.0)
cam_close = add_cam("CamClose", (0.22, -0.82, 1.28), (0.01, -0.16, 1.22), lens=54, fstop=3.2)

bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
print("Saved:", BLEND_PATH)

for name, cam in [("cycles_front_v3", cam_front), ("cycles_close_v3", cam_close)]:
    scene.camera = cam
    scene.render.filepath = str(PROOF_DIR / f"{name}.png")
    bpy.ops.render.render(write_still=True)

print("Cycles v3 lookdev proofs complete!")
