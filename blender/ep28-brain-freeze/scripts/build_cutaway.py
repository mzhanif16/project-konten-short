"""
Builds clean, realistic 3D Medical Cutaway (ep28_cutaway.blend) using the character's REAL Wolf3D_Head
in sagittal side profile (translucent medical Fresnel glass shader) synced to timings.json (9.80s - 40.28s = 732f @ 24fps):
- f1..199   (coldShock):  Icy blue drink hits palate -> blood vessels constrict thin & icy blue.
- f199..372 (warmRush):   Warm blood rushes back -> vessels rapidly dilate thick & throb crimson red.
- f372..538 (painNerve):  Trigeminal nerve fires electric pulses from palate -> soft radial forehead pain glow.
- f538..732 (fixStart):   Warm pink tongue presses up to palate -> warm radial glow calms vessels & dissolves pain.
"""

import math
from pathlib import Path

import bpy
from mathutils import Vector

PROJ = Path("/Users/mzhanif/hnf/project-konten/blender/ep28-brain-freeze")
HOME_BLEND = str(PROJ / "ep28_home_anim.blend")
BLEND = str(PROJ / "ep28_cutaway.blend")
PROOF = PROJ / "proof"
PROOF.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.read_homefile(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'BLENDER_EEVEE'
scene.render.fps = 24
scene.frame_start = 1
scene.frame_end = 732
scene.render.resolution_x = 1080
scene.render.resolution_y = 1920
scene.render.resolution_percentage = 50
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.view_settings.exposure = 0.0

# Clean dark medical studio backdrop
world = bpy.data.worlds.new("CutawayWorld")
scene.world = world
bg = world.node_tree.nodes.get("Background")
bg.inputs["Color"].default_value = (0.015, 0.024, 0.048, 1.0)
bg.inputs["Strength"].default_value = 1.0

def make_mat(name, color, rough=0.4, alpha=1.0, emission=None, em_strength=0.0):
    m = bpy.data.materials.new(name)
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
    if emission is not None:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = em_strength
    return m

def make_fresnel_glass_mat(name, color, rim_color, rim_strength=1.2, base_alpha=0.10):
    """Crisp medical X-ray/glass Fresnel shader: clear in center so internal organs pop, bright crisp silhouette rim!"""
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    mix = nt.nodes.new("ShaderNodeMixShader")
    transp = nt.nodes.new("ShaderNodeBsdfTransparent")
    em = nt.nodes.new("ShaderNodeEmission")
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    mr = nt.nodes.new("ShaderNodeMath")
    mr.operation = 'POWER'
    mr.inputs[1].default_value = 2.2
    add_n = nt.nodes.new("ShaderNodeMath")
    add_n.operation = 'ADD'
    add_n.inputs[1].default_value = base_alpha
    add_n.use_clamp = True

    lw.inputs["Blend"].default_value = 0.42
    em.inputs["Color"].default_value = (*rim_color, 1.0)
    em.inputs["Strength"].default_value = rim_strength

    nt.links.new(lw.outputs["Facing"], mr.inputs[0])
    nt.links.new(mr.outputs[0], add_n.inputs[0])
    nt.links.new(add_n.outputs[0], mix.inputs["Fac"])
    nt.links.new(transp.outputs["BSDF"], mix.inputs[1])
    nt.links.new(em.outputs["Emission"], mix.inputs[2])
    nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])
    return m

def make_soft_radial_glow(name, color, strength=3.0):
    """Soft radial glow sphere: bright in center, fades smoothly to 0 at edges (no hard circle!)."""
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    mix = nt.nodes.new("ShaderNodeMixShader")
    transp = nt.nodes.new("ShaderNodeBsdfTransparent")
    em = nt.nodes.new("ShaderNodeEmission")
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    inv = nt.nodes.new("ShaderNodeMath")
    inv.operation = 'SUBTRACT'
    inv.inputs[0].default_value = 1.0
    pw = nt.nodes.new("ShaderNodeMath")
    pw.operation = 'POWER'
    pw.inputs[1].default_value = 2.8
    mul = nt.nodes.new("ShaderNodeMath")
    mul.name = "GlowIntensity"
    mul.operation = 'MULTIPLY'
    mul.inputs[1].default_value = 0.0  # animated 0..1!

    lw.inputs["Blend"].default_value = 0.5
    em.inputs["Color"].default_value = (*color, 1.0)
    em.inputs["Strength"].default_value = strength

    nt.links.new(lw.outputs["Facing"], inv.inputs[1])
    nt.links.new(inv.outputs[0], pw.inputs[0])
    nt.links.new(pw.outputs[0], mul.inputs[0])
    nt.links.new(mul.outputs[0], mix.inputs["Fac"])
    nt.links.new(transp.outputs["BSDF"], mix.inputs[1])
    nt.links.new(em.outputs["Emission"], mix.inputs[2])
    nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])
    return m, mul

def make_tube(name, pts, radius, mat, res_u=24, bevel_res=6):
    cd = bpy.data.curves.new(name, type='CURVE')
    cd.dimensions = '3D'
    cd.bevel_depth = radius
    cd.bevel_resolution = bevel_res
    cd.resolution_u = res_u
    spl = cd.splines.new('BEZIER')
    spl.bezier_points.add(len(pts) - 1)
    for bp, p in zip(spl.bezier_points, pts):
        bp.co = Vector(p)
        bp.handle_left_type = 'AUTO'
        bp.handle_right_type = 'AUTO'
    co = bpy.data.objects.new(name, cd)
    co.data.materials.append(mat)
    scene.collection.objects.link(co)
    return co

def add_sphere(name, loc, scale, mat):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, radius=1.0, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    bpy.ops.object.shade_smooth()
    o.data.materials.append(mat)
    return o

# --- 1. APPEND REAL Wolf3D_Head FROM ep28_home_anim.blend AS TRANSLUCENT SIDE-PROFILE SILHOUETTE! ---
with bpy.data.libraries.load(HOME_BLEND, link=False) as (data_from, data_to):
    data_to.objects = ["Wolf3D_Head"]
head_shell = data_to.objects[0]
head_shell.name = "AnatomicalHeadShell"
scene.collection.objects.link(head_shell)
# Clear modifiers/parent/shape keys so it stands cleanly at origin facing +X (right side profile!)
head_shell.parent = None
head_shell.matrix_parent_inverse.identity()
head_shell.modifiers.clear()
head_shell.shape_key_clear()
# Measure local bounds to center nicely at origin & scale to ~1.1m tall
bb = [Vector(c) for c in head_shell.bound_box]
cx = 0.5 * (min(v.x for v in bb) + max(v.x for v in bb))
cy = 0.5 * (min(v.y for v in bb) + max(v.y for v in bb))
cz = 0.5 * (min(v.z for v in bb) + max(v.z for v in bb))
for v in head_shell.data.vertices:
    v.co -= Vector((cx, cy, cz))
# Rotate +90 deg around Z: RPM rest face (+Y) -> +X (Wait: in Blender Z-up, rot_z(-pi/2) maps +Y -> +X!)
# Verify: if head was facing -Y when rot_z=-pi/2, then rest face was -X; rot_z(0) or rot_z(+pi/2):
# Let's orient directly by rotating +pi/2 around Z from its previous -Y facing -> faces +X!
head_shell.rotation_mode = 'XYZ'
head_shell.rotation_euler = (0.0, 0.0, math.pi / 2.0)
head_shell.scale = (3.8, 3.8, 3.8)
head_shell.location = (-0.02, 0.0, 0.06)
head_shell.data.materials.clear()
mat_head_xray = make_fresnel_glass_mat("HeadXRay", (0.4, 0.7, 1.0), (0.48, 0.78, 1.0), rim_strength=1.35, base_alpha=0.06)
head_shell.data.materials.append(mat_head_xray)
bpy.context.view_layer.update()

# Print centered head shell world bounds so all internal organs align with millimeter accuracy!
hbb = [head_shell.matrix_world @ Vector(c) for c in head_shell.bound_box]
print("AnatomicalHeadShell bounds: X=", round(min(v.x for v in hbb),3), round(max(v.x for v in hbb),3),
      "Z=", round(min(v.z for v in hbb),3), round(max(v.z for v in hbb),3))

# --- 2. LIGHTING ---
for nm, loc, target, energy, color, sz in [
    ("KeyLight",  (1.2, -2.6, 1.2), (0, 0, 0.05), 110.0, (0.95, 0.97, 1.0), 1.8),
    ("RimLight",  (-1.8, 1.2, 1.6), (0, 0, 0.15), 140.0, (0.55, 0.80, 1.0), 1.5),
    ("FillLight", (-1.4, -2.2, -0.6),(0, 0, 0.00), 40.0,  (1.0, 0.90, 0.85), 2.0),
]:
    ld = bpy.data.lights.new(nm, type='AREA')
    ld.energy = energy
    ld.color = color
    ld.size = sz
    lo = bpy.data.objects.new(nm, ld)
    lo.location = loc
    lo.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(lo)

# --- 3. INTERNAL ANATOMY (clean brain silhouette, palate arch, animated tongue) ---
mat_brain  = make_fresnel_glass_mat("BrainXRay", (0.9, 0.65, 0.7), (0.95, 0.65, 0.72), rim_strength=0.95, base_alpha=0.14)
mat_palate = make_mat("PalateMat", (0.76, 0.30, 0.34), rough=0.38)
mat_tongue = make_mat("TongueMat", (0.90, 0.38, 0.44), rough=0.32, emission=(1.0, 0.45, 0.10), em_strength=0.0)

brain_main = add_sphere("BrainMain", (-0.06, 0.03, 0.28), (0.31, 0.22, 0.24), mat_brain)
brain_back = add_sphere("BrainBack", (-0.22, 0.03, 0.22), (0.20, 0.18, 0.19), mat_brain)

# Roof of Mouth (Palate arch aligned inside real head mouth cavity!)
palate = make_tube("PalateRoof", [
    ( 0.28, -0.02, -0.15),
    ( 0.18, -0.02, -0.10),
    ( 0.04, -0.02, -0.11),
    (-0.07, -0.02, -0.18),
], 0.028, mat_palate)

# Animated Tongue (rests below -> presses UP flat against palate during fixStart!)
tongue = add_sphere("Tongue", (0.12, -0.02, -0.23), (0.14, 0.075, 0.042), mat_tongue)
tongue.rotation_euler = (0.0, 0.10, 0.0)

# --- 4. ICY BLUE LIQUID STREAM & DROPLETS (f1..195, scaled to 0 after f205!) ---
mat_ice = make_mat("IcyDrink", (0.10, 0.76, 1.0), rough=0.15, alpha=0.92, emission=(0.12, 0.82, 1.0), em_strength=2.2)
cold_stream = make_tube("ColdStream", [
    (0.54, -0.04, -0.19),
    (0.34, -0.04, -0.17),
    (0.19, -0.04, -0.13),
    (0.08, -0.04, -0.13),
], 0.020, mat_ice)

cold_drops = []
for idx, (dx, dz) in enumerate([(0.23, -0.14), (0.17, -0.12), (0.11, -0.12), (0.05, -0.14), (0.15, -0.15)]):
    cold_drops.append(add_sphere(f"ColdDrop_{idx}", (dx, -0.05, dz), (0.020, 0.020, 0.020), mat_ice))

# Soft localized warm glow ONLY at tongue-palate contact patch!
mat_warm_glow, warm_mul = make_soft_radial_glow("WarmGlow", (1.0, 0.50, 0.08), strength=3.0)
warm_glow = add_sphere("WarmPalateGlow", (0.15, -0.04, -0.112), (0.095, 0.055, 0.038), mat_warm_glow)

# --- 5. PALATINE & ANTERIOR CEREBRAL BLOOD VESSELS (Constrict -> Dilate & Throb -> Calm!) ---
mat_vessel = make_mat("BloodVessel", (0.85, 0.10, 0.12), rough=0.28, emission=(0.90, 0.08, 0.08), em_strength=0.45)
vessel_main = make_tube("BloodVesselMain", [
    (-0.08, -0.05, -0.32),
    ( 0.01, -0.05, -0.15),
    ( 0.13, -0.05, -0.06),
    ( 0.21, -0.05, -0.05),
    ( 0.14, -0.05,  0.10),
    ( 0.17, -0.05,  0.27),
    ( 0.08, -0.05,  0.39),
], 0.010, mat_vessel)

vessel_branch = make_tube("BloodVesselBranch", [
    (0.13, -0.05, -0.06),
    (0.24, -0.05, -0.09),
    (0.29, -0.05, -0.13),
], 0.0075, mat_vessel)

# --- 6. TRIGEMINAL NERVE + ELECTRIC PULSES + SOFT RADIAL FOREHEAD PAIN HALO ---
mat_nerve = make_mat("TrigeminalNerve", (1.0, 0.82, 0.16), rough=0.28, emission=(1.0, 0.78, 0.12), em_strength=0.55)
nerve_pts = [
    ( 0.20, -0.08, -0.08),  # palate receptor
    ( 0.09, -0.08, -0.03),  # maxillary branch
    (-0.02, -0.08,  0.06),  # trigeminal ganglion
    ( 0.08, -0.08,  0.19),  # ophthalmic branch
    ( 0.20, -0.08,  0.29),  # supraorbital
    ( 0.29, -0.08,  0.31),  # forehead pain center!
]
trigeminal_nerve = make_tube("TrigeminalNerve", nerve_pts, 0.007, mat_nerve)
ganglion = add_sphere("TrigeminalGanglion", (-0.02, -0.08, 0.06), (0.025, 0.020, 0.022), mat_nerve)

mat_pulse = make_mat("PainPulse", (1.0, 0.96, 0.50), rough=0.1, emission=(1.0, 0.90, 0.28), em_strength=8.0)
pulses = [add_sphere(f"PainPulse_{i}", nerve_pts[0], (0.001, 0.001, 0.001), mat_pulse) for i in range(6)]

mat_halo, halo_mul = make_soft_radial_glow("ForeheadPainHalo", (1.0, 0.18, 0.05), strength=5.0)
pain_halo = add_sphere("ForeheadPainHalo", (0.29, -0.08, 0.31), (0.20, 0.14, 0.18), mat_halo)

# --- 7. CAMERA (clean 9:16 vertical framing with gentle drift & room for bottom captions) ---
cd = bpy.data.cameras.new("CutawayCam")
cd.lens = 52
cam = bpy.data.objects.new("CutawayCam", cd)
scene.collection.objects.link(cam)
scene.camera = cam

def key_cam(f, loc, tgt):
    cam.location = Vector(loc)
    cam.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    cam.keyframe_insert("location", frame=f)
    cam.keyframe_insert("rotation_euler", frame=f)

key_cam(1,   (0.06, -2.45,  0.02), (0.04, 0.0,  0.00))
key_cam(180, (0.10, -2.05, -0.04), (0.08, 0.0, -0.06))
key_cam(370, (0.08, -2.18,  0.06), (0.06, 0.0,  0.05))
key_cam(510, (0.08, -2.22,  0.14), (0.08, 0.0,  0.12))
key_cam(640, (0.08, -2.15, -0.02), (0.06, 0.0, -0.02))
key_cam(732, (0.06, -2.40,  0.02), (0.04, 0.0,  0.00))

# --- 8. ANIMATE ALL 4 BEATS (f1..732) ---
def sample_polyline(pts, t):
    t = max(0.0, min(1.0, t))
    segs = len(pts) - 1
    u = t * segs
    i = min(int(u), segs - 1)
    return Vector(pts[i]).lerp(Vector(pts[i + 1]), u - i)

vessel_bsdf = mat_vessel.node_tree.nodes.get("Principled BSDF")
nerve_bsdf  = mat_nerve.node_tree.nodes.get("Principled BSDF")
tongue_bsdf = mat_tongue.node_tree.nodes.get("Principled BSDF")

def key_vessel(f, radius, color, em_str):
    vessel_main.data.bevel_depth = radius
    vessel_main.data.keyframe_insert("bevel_depth", frame=f)
    vessel_branch.data.bevel_depth = radius * 0.75
    vessel_branch.data.keyframe_insert("bevel_depth", frame=f)
    vessel_bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    vessel_bsdf.inputs["Base Color"].keyframe_insert("default_value", frame=f)
    vessel_bsdf.inputs["Emission Color"].default_value = (*color, 1.0)
    vessel_bsdf.inputs["Emission Color"].keyframe_insert("default_value", frame=f)
    vessel_bsdf.inputs["Emission Strength"].default_value = em_str
    vessel_bsdf.inputs["Emission Strength"].keyframe_insert("default_value", frame=f)

# Cold stream & droplets: completely hidden (scale=0) outside coldShock (f1..200)!
for f, s_rad, sc_v in [(1, 0.001, 0.0), (16, 0.020, 1.0), (175, 0.020, 1.0), (200, 0.0, 0.0), (732, 0.0, 0.0)]:
    cold_stream.data.bevel_depth = s_rad
    cold_stream.data.keyframe_insert("bevel_depth", frame=f)
    cold_stream.scale = Vector((sc_v, sc_v, sc_v))
    cold_stream.keyframe_insert("scale", frame=f)
for idx, d in enumerate(cold_drops):
    for f in range(1, 212, 12):
        vis = 1.0 if (15 <= f <= 185) else 0.0
        osc = 0.012 * math.sin(f * 0.35 + idx * 1.4)
        d.scale = Vector((0.020 * vis, 0.020 * vis, 0.020 * vis))
        d.keyframe_insert("scale", frame=f)
        d.location.z = (-0.130 + osc) if vis > 0.5 else -0.130
        d.keyframe_insert("location", frame=f)
    d.scale = Vector((0.0, 0.0, 0.0))
    d.keyframe_insert("scale", frame=732)

# Blood vessels: normal -> CONSTRICT icy thin -> RAPID DILATE crimson throb -> CALM!
key_vessel(1,   0.010, (0.85, 0.12, 0.14), 0.45)
key_vessel(38,  0.010, (0.85, 0.12, 0.14), 0.45)
key_vessel(88,  0.004, (0.25, 0.60, 0.98), 0.95)
key_vessel(185, 0.004, (0.25, 0.60, 0.98), 0.95)
for f in range(210, 545, 14):
    throb = 0.003 * (1.0 if ((f // 14) % 2 == 0) else -0.4)
    key_vessel(f, 0.0175 + throb, (1.0, 0.07, 0.09), 2.1 + 0.5 * (1 if throb > 0 else 0))
key_vessel(620, 0.010, (0.85, 0.14, 0.16), 0.45)
key_vessel(732, 0.010, (0.85, 0.14, 0.16), 0.40)

# Trigeminal nerve glow + electric pulses + soft radial forehead pain halo!
for f, em in [(1, 0.40), (355, 0.45), (385, 2.5), (545, 2.5), (610, 0.45), (732, 0.40)]:
    nerve_bsdf.inputs["Emission Strength"].default_value = em
    nerve_bsdf.inputs["Emission Strength"].keyframe_insert("default_value", frame=f)

for i, p in enumerate(pulses):
    p.scale = Vector((0.0, 0.0, 0.0))
    p.keyframe_insert("scale", frame=1)
    p.keyframe_insert("scale", frame=360)
    for f in range(365, 590, 4):
        phase = ((f - 365) / 28.0 + i / 6.0) % 1.0
        fade = 1.0 if f < 545 else max(0.0, (585 - f) / 40.0)
        p.location = sample_polyline(nerve_pts, phase)
        sz = 0.018 * fade if fade > 0.05 else 0.0
        p.scale = Vector((sz, sz, sz))
        p.keyframe_insert("location", frame=f)
        p.keyframe_insert("scale", frame=f)
    p.scale = Vector((0.0, 0.0, 0.0))
    p.keyframe_insert("scale", frame=732)

for f, inten, sc_v in [(1, 0.0, 0.08), (370, 0.0, 0.08), (400, 0.95, 0.21), (430, 0.55, 0.17),
                       (460, 1.00, 0.23), (490, 0.60, 0.18), (520, 0.95, 0.22), (555, 0.55, 0.17),
                       (620, 0.0, 0.08), (732, 0.0, 0.08)]:
    halo_mul.inputs[1].default_value = inten
    halo_mul.inputs[1].keyframe_insert("default_value", frame=f)
    pain_halo.scale = Vector((sc_v, sc_v * 0.7, sc_v))
    pain_halo.keyframe_insert("scale", frame=f)

# Tongue physically rises and presses FLUSH against roof of mouth (palate Z=-0.10) + small localized contact glow!
for f, loc, rot_y, em_t, wg_i in [
    (1,   (0.12, -0.02, -0.235),  0.10, 0.0, 0.0),
    (532, (0.12, -0.02, -0.235),  0.10, 0.0, 0.0),
    (565, (0.15, -0.02, -0.118), -0.16, 0.35, 0.85),  # pressed flush against underside of palate!
    (680, (0.15, -0.02, -0.118), -0.16, 0.35, 0.78),
    (732, (0.12, -0.02, -0.205),  0.04, 0.08, 0.10),
]:
    tongue.location = Vector(loc)
    tongue.rotation_euler = (0.0, rot_y, 0.0)
    tongue.keyframe_insert("location", frame=f)
    tongue.keyframe_insert("rotation_euler", frame=f)
    tongue_bsdf.inputs["Emission Strength"].default_value = em_t
    tongue_bsdf.inputs["Emission Strength"].keyframe_insert("default_value", frame=f)
    warm_mul.inputs[1].default_value = wg_i
    warm_mul.inputs[1].keyframe_insert("default_value", frame=f)

bpy.ops.wm.save_as_mainfile(filepath=BLEND)
print("Saved upgraded medical cutaway blend:", BLEND)

for f, nm in [(120, "cut_01_cold"), (290, "cut_02_dilate"), (460, "cut_03_nerve"), (620, "cut_04_tongue")]:
    scene.frame_set(f)
    scene.render.filepath = str(PROOF / f"{nm}.png")
    bpy.ops.render.render(write_still=True)
print("Upgraded cutaway 4 QA stills rendered!")
