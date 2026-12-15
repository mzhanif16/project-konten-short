import bpy
import math
from mathutils import Matrix

bpy.ops.wm.read_homefile(use_empty=True)
scene = bpy.context.scene

engines = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items]
engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in engines else "BLENDER_EEVEE"
scene.render.engine = engine
scene.render.resolution_x = 1080
scene.render.resolution_y = 1920
scene.render.resolution_percentage = 100
scene.render.fps = 60
scene.frame_start = 1
scene.frame_end = 3000
scene.frame_current = 1

if hasattr(scene, "eevee"):
    eevee = scene.eevee
    for attr, val in [("use_raytracing", True), ("use_shadows", True), ("use_gtao", True), ("taa_render_samples", 24)]:
        if hasattr(eevee, attr):
            setattr(eevee, attr, val)

scene.view_settings.view_transform = 'AgX'
try:
    scene.view_settings.look = 'AgX - Medium Contrast'
except Exception:
    scene.view_settings.look = 'None'
scene.view_settings.exposure = 0.55

def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

def hex_rgba(h, a=1.0):
    h = h.lstrip('#')
    r, g, b = (int(h[i:i+2], 16) / 255.0 for i in (0, 2, 4))
    return (srgb_to_linear(r), srgb_to_linear(g), srgb_to_linear(b), a)

def make_mat(name, hex_col, roughness=0.70, specular=0.35, metallic=0.0, emission=0.0, alpha=1.0, blended=False):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    rgba = hex_rgba(hex_col, 1.0)
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular
    if emission > 0.0 and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = rgba
        bsdf.inputs["Emission Strength"].default_value = emission
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
    if blended and hasattr(mat, "surface_render_method"):
        mat.surface_render_method = 'BLENDED'
    return mat

# Procedural Wood Material (#D4A373 + soft wave streaks #C28D5B)
mat_wood = bpy.data.materials.new("Mat_ClayWood")
mat_wood.use_nodes = True
wn_m = mat_wood.node_tree.nodes
wl_m = mat_wood.node_tree.links
wn_m.clear()
w_out_m = wn_m.new("ShaderNodeOutputMaterial")
w_bsdf = wn_m.new("ShaderNodeBsdfPrincipled")
w_bsdf.inputs["Roughness"].default_value = 0.78
w_tc_m = wn_m.new("ShaderNodeTexCoord")
w_wave = wn_m.new("ShaderNodeTexWave")
w_wave.wave_type = 'BANDS'
w_wave.bands_direction = 'X'
w_wave.inputs["Scale"].default_value = 4.5
w_wave.inputs["Distortion"].default_value = 3.2
w_wave.inputs["Detail"].default_value = 2.0
w_mix_m = wn_m.new("ShaderNodeMix")
w_mix_m.data_type = 'RGBA'
w_mix_m.inputs["A"].default_value = hex_rgba("#D4A373")
w_mix_m.inputs["B"].default_value = hex_rgba("#C28D5B")
wl_m.new(w_tc_m.outputs["Object"], w_wave.inputs["Vector"])
wl_m.new(w_wave.outputs["Fac"], w_mix_m.inputs["Factor"])
wl_m.new(w_mix_m.outputs["Result"], w_bsdf.inputs["Base Color"])
wl_m.new(w_bsdf.outputs["BSDF"], w_out_m.inputs["Surface"])

mat_metal = make_mat("Mat_BrushedMetal", "#1E293B", roughness=0.28, specular=0.75, metallic=0.92)
mat_cream = make_mat("Mat_ClayCream", "#FAF8F5", roughness=0.70, specular=0.30)
mat_cream_glow = make_mat("Mat_CreamGlow", "#FAF8F5", roughness=0.40, emission=0.70)
mat_orange = make_mat("Mat_AccentOrange", "#E86A33", roughness=0.45, emission=1.10)
mat_orange_soft = make_mat("Mat_AccentOrange_Soft", "#E86A33", roughness=0.50, emission=0.65, alpha=0.55, blended=True)
mat_cool = make_mat("Mat_CoolSlate", "#94A3B8", roughness=0.45, emission=0.55)
mat_glass = make_mat("Mat_GlassTube", "#DCE8FF", roughness=0.06, specular=0.75, alpha=0.20, blended=True)
mat_peach = make_mat("Mat_PeachStudio", "#F7DFD0", roughness=0.88, specular=0.10)

# Animated Heat Orb material (shifts from warm #E86A33 -> cool #94A3B8 in Scene 4B)
mat_orb_coolable = make_mat("Mat_BodyHeatOrb_Coolable", "#FAF8F5", roughness=0.40, emission=1.15)
orb_bsdf = mat_orb_coolable.node_tree.nodes.get("Principled BSDF")
orb_bsdf.inputs["Base Color"].default_value = hex_rgba("#FAF8F5")
orb_bsdf.inputs["Emission Color"].default_value = hex_rgba("#E86A33")
orb_bsdf.inputs["Emission Color"].keyframe_insert("default_value", frame=1920)
orb_bsdf.inputs["Emission Color"].default_value = hex_rgba("#94A3B8")
orb_bsdf.inputs["Emission Color"].keyframe_insert("default_value", frame=2350)
orb_bsdf.inputs["Emission Strength"].default_value = 1.2
orb_bsdf.inputs["Emission Strength"].keyframe_insert("default_value", frame=1920)
orb_bsdf.inputs["Emission Strength"].default_value = 0.45
orb_bsdf.inputs["Emission Strength"].keyframe_insert("default_value", frame=2350)

mat_orb_warm = make_mat("Mat_BodyHeatOrb", "#FAF8F5", roughness=0.40, emission=1.15)
mat_orb_warm.node_tree.nodes.get("Principled BSDF").inputs["Emission Color"].default_value = hex_rgba("#E86A33")

# World Shader with Light Path (Is Camera Ray): Peach (#F7DFD0, 1..840) -> Navy (#0B132B, 920..3000)
world = bpy.data.worlds.new("MetalCold_World")
scene.world = world
world.use_nodes = True
wn = world.node_tree.nodes
wl = world.node_tree.links
wn.clear()

w_out = wn.new("ShaderNodeOutputWorld")
w_lp = wn.new("ShaderNodeLightPath")
w_mix_cam = wn.new("ShaderNodeMixShader")
w_bg_light = wn.new("ShaderNodeBackground")
w_mix_light_col = wn.new("ShaderNodeMix")
w_mix_light_col.data_type = 'RGBA'
w_mix_light_col.inputs["A"].default_value = hex_rgba("#F7DFD0")
w_mix_light_col.inputs["B"].default_value = hex_rgba("#162347")
w_bg_light.inputs["Strength"].default_value = 0.65

w_tc = wn.new("ShaderNodeTexCoord")
w_map = wn.new("ShaderNodeMapping")
w_map.inputs["Scale"].default_value = (1.6, 1.6, 1.6)
w_grad = wn.new("ShaderNodeTexGradient")
w_grad.gradient_type = 'SPHERICAL'
w_navy_grad = wn.new("ShaderNodeMix")
w_navy_grad.data_type = 'RGBA'
w_navy_grad.inputs["A"].default_value = hex_rgba("#0B132B")
w_navy_grad.inputs["B"].default_value = hex_rgba("#162852")

w_mix_cam_col = wn.new("ShaderNodeMix")
w_mix_cam_col.data_type = 'RGBA'
w_mix_cam_col.inputs["A"].default_value = hex_rgba("#F7DFD0")
w_bg_cam = wn.new("ShaderNodeBackground")
w_bg_cam.inputs["Strength"].default_value = 1.0

wl.new(w_tc.outputs["Camera"], w_map.inputs["Vector"])
wl.new(w_map.outputs["Vector"], w_grad.inputs["Vector"])
wl.new(w_grad.outputs["Fac"], w_navy_grad.inputs["Factor"])
wl.new(w_navy_grad.outputs["Result"], w_mix_cam_col.inputs["B"])
wl.new(w_mix_cam_col.outputs["Result"], w_bg_cam.inputs["Color"])
wl.new(w_mix_light_col.outputs["Result"], w_bg_light.inputs["Color"])
wl.new(w_lp.outputs["Is Camera Ray"], w_mix_cam.inputs["Fac"])
wl.new(w_bg_light.outputs["Background"], w_mix_cam.inputs[1])
wl.new(w_bg_cam.outputs["Background"], w_mix_cam.inputs[2])
wl.new(w_mix_cam.outputs["Shader"], w_out.inputs["Surface"])

for node in (w_mix_cam_col, w_mix_light_col):
    node.inputs["Factor"].default_value = 0.0
    node.inputs["Factor"].keyframe_insert("default_value", frame=1)
    node.inputs["Factor"].keyframe_insert("default_value", frame=840)
    node.inputs["Factor"].default_value = 1.0
    node.inputs["Factor"].keyframe_insert("default_value", frame=920)
    node.inputs["Factor"].keyframe_insert("default_value", frame=3000)

# Collections
cols = {}
for cname in ["00_Studio_Lighting", "00_Camera_Rig", "01_Touch_Blocks", "02_Thermometers", "03_Heat_Orb_Navy", "04_Conductivity_Split", "05_Reframe"]:
    c = bpy.data.collections.new(cname)
    scene.collection.children.link(c)
    cols[cname] = c

def link_only(obj, col):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)

def smooth_obj(obj):
    for p in obj.data.polygons:
        p.use_smooth = True

def add_bevel(obj, w=0.018, segs=3):
    b = obj.modifiers.new("Bevel", 'BEVEL')
    b.width = w
    b.segments = segs
    b.limit_method = 'ANGLE'
    smooth_obj(obj)

def key_vis(obj, show_f, hide_f=None):
    if show_f > 1:
        obj.hide_viewport = True; obj.hide_render = True
        obj.keyframe_insert("hide_viewport", frame=1); obj.keyframe_insert("hide_render", frame=1)
        obj.keyframe_insert("hide_viewport", frame=show_f - 1); obj.keyframe_insert("hide_render", frame=show_f - 1)
    obj.hide_viewport = False; obj.hide_render = False
    obj.keyframe_insert("hide_viewport", frame=show_f); obj.keyframe_insert("hide_render", frame=show_f)
    if hide_f is not None:
        obj.hide_viewport = True; obj.hide_render = True
        obj.keyframe_insert("hide_viewport", frame=hide_f); obj.keyframe_insert("hide_render", frame=hide_f)

# Lighting
def add_area(name, loc, rot_deg, energy, size, hex_c):
    ld = bpy.data.lights.new(name, 'AREA')
    ld.energy = energy; ld.size = size; ld.color = hex_rgba(hex_c)[:3]
    lo = bpy.data.objects.new(name, ld)
    lo.location = loc; lo.rotation_euler = tuple(math.radians(a) for a in rot_deg)
    cols["00_Studio_Lighting"].objects.link(lo)
    return lo

key_l = add_area("Key_Light", (4.5, -4.5, 6.0), (50, 0, 45), 1100, 6.5, "#FFF5EA")
fill_l = add_area("Fill_Light", (-5.0, -3.5, 3.8), (65, 0, -55), 520, 8.0, "#EBF2FF")
rim_l = add_area("Rim_Light", (0.5, 5.5, 4.2), (-60, 0, 180), 240, 4.5, "#FFF0E0")

for f, ke, fe, re in [
    (1, 1100, 520, 240), (840, 1100, 520, 240),
    (920, 750, 280, 950), (2730, 750, 280, 950),
    (2880, 140, 60, 280), (3000, 50, 20, 100),
]:
    key_l.data.energy = ke; key_l.data.keyframe_insert("energy", frame=f)
    fill_l.data.energy = fe; fill_l.data.keyframe_insert("energy", frame=f)
    rim_l.data.energy = re; rim_l.data.keyframe_insert("energy", frame=f)

# Shadow Catcher Floor (1..895)
bpy.ops.mesh.primitive_plane_add(size=24.0, location=(0, 0, 0))
floor = bpy.context.view_layer.objects.active
floor.name = "Studio_Floor_Peach"
floor.data.materials.append(mat_peach)
floor.is_shadow_catcher = True
link_only(floor, cols["01_Touch_Blocks"])
key_vis(floor, 1, 895)

# ==========================================================
# SCENE 1: TOUCH BLOCKS + THERMAL ORB + RIPPLES (Frames 1..900)
# ==========================================================
c1 = cols["01_Touch_Blocks"]
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.06))
plinth = bpy.context.view_layer.objects.active
plinth.name = "Touch_Plinth"
plinth.scale = (2.1, 1.05, 0.12)
bpy.ops.object.transform_apply(scale=True)
add_bevel(plinth, 0.02, 3)
plinth.data.materials.append(mat_cream)
link_only(plinth, c1)
key_vis(plinth, 1, 901)

# Left Wood Block & Right Metal Block
for nm, x_pos, mat in [("Block_Wood", -0.52, mat_wood), ("Block_Metal", 0.52, mat_metal)]:
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(x_pos, 0, 0.34))
    b = bpy.context.view_layer.objects.active
    b.name = nm
    b.scale = (0.68, 0.58, 0.44)
    bpy.ops.object.transform_apply(scale=True)
    add_bevel(b, 0.025, 4)
    b.data.materials.append(mat)
    link_only(b, c1)
    key_vis(b, 1, 901)

# Thermal Probe Orb tapping Metal (1..210) -> Wood (210..360) -> Hover center (360..420)
bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, radius=0.17, location=(0, 0, 0))
orb = bpy.context.view_layer.objects.active
orb.name = "Touch_Thermal_Orb"
smooth_obj(orb)
orb.data.materials.append(mat_orb_warm)
link_only(orb, c1)
for f, loc in [
    (1,   (0.52, 0, 1.15)),
    (80,  (0.52, 0, 0.72)),   # taps Metal
    (180, (0.52, 0, 0.72)),
    (225, (0.0,  0, 1.05)),   # lifts
    (270, (-0.52, 0, 0.72)),  # taps Wood
    (350, (-0.52, 0, 0.72)),
    (420, (0.0,  0, 1.25)),
]:
    orb.location = loc; orb.keyframe_insert("location", frame=f)
key_vis(orb, 1, 421)

# Cool ripple on Metal (80..185) & Soft warm ripple on Wood (270..360)
for nm, x_pos, mat, f_s, f_e in [
    ("Ripple_Metal_1", 0.52, mat_cool, 80, 185),
    ("Ripple_Metal_2", 0.52, mat_cool, 105, 195),
    ("Ripple_Wood_1", -0.52, mat_orange_soft, 270, 360),
]:
    bpy.ops.mesh.primitive_torus_add(major_radius=0.34, minor_radius=0.015, major_segments=48, minor_segments=12, location=(x_pos, 0, 0.57))
    r = bpy.context.view_layer.objects.active
    r.name = nm
    r.data.materials.append(mat)
    link_only(r, c1)
    r.scale = (0.15, 0.15, 0.15); r.keyframe_insert("scale", frame=f_s)
    r.scale = (1.15, 1.15, 1.0); r.keyframe_insert("scale", frame=f_e - 10)
    key_vis(r, f_s, f_e)

# ==========================================================
# SCENE 2: IDENTICAL THERMOMETERS (Frames 421..900)
# ==========================================================
c2 = cols["02_Thermometers"]
for nm, x_pos in [("Thermo_Wood", -0.52), ("Thermo_Metal", 0.52)]:
    # Glass tube
    bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=0.075, depth=0.95, location=(x_pos, 0.18, 1.08))
    tube = bpy.context.view_layer.objects.active
    tube.name = nm + "_Tube"
    smooth_obj(tube)
    tube.data.materials.append(mat_glass)
    link_only(tube, c2)
    tube.scale = (1, 1, 0.01); tube.keyframe_insert("scale", frame=421)
    tube.scale = (1, 1, 1.0); tube.keyframe_insert("scale", frame=490)
    key_vis(tube, 421, 901)

    # Top & Bottom Cream Caps
    for cap_n, cz in [("TopCap", 1.56), ("BotCap", 0.60)]:
        bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=0.085, depth=0.05, location=(x_pos, 0.18, cz))
        cap = bpy.context.view_layer.objects.active
        cap.name = f"{nm}_{cap_n}"
        add_bevel(cap, 0.01, 2)
        cap.data.materials.append(mat_cream)
        link_only(cap, c2)
        key_vis(cap, 440, 901)

    # Glowing #E86A33 Liquid Column rising in unison to 60% height (z=0.62 -> 1.18)
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.048, depth=0.56, location=(0, 0, 0.28))
    liq = bpy.context.view_layer.objects.active
    liq.name = nm + "_Liquid"
    # Shift vertices so origin is at bottom (z=0)
    for v in liq.data.vertices:
        pass  # created at z=0.28 so bottom is at z=0!
    smooth_obj(liq)
    liq.data.materials.append(mat_orange)
    liq.location = (x_pos, 0.18, 0.62)
    link_only(liq, c2)
    liq.scale = (1, 1, 0.08); liq.keyframe_insert("scale", frame=460)
    liq.scale = (1, 1, 1.0); liq.keyframe_insert("scale", frame=610)
    key_vis(liq, 460, 901)

# Horizontal alignment bar connecting both liquid levels at z=0.90
bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.010, depth=1.12, location=(0, 0.18, 0.90), rotation=(0, math.radians(90), 0))
align_bar = bpy.context.view_layer.objects.active
align_bar.name = "Thermo_Align_Bar"
align_bar.data.materials.append(mat_cream_glow)
link_only(align_bar, c2)
align_bar.scale = (1, 1, 0.001); align_bar.keyframe_insert("scale", frame=590)
align_bar.scale = (1, 1, 1.0); align_bar.keyframe_insert("scale", frame=625)
key_vis(align_bar, 590, 901)

# ==========================================================
# SCENE 3: NAVY HEAT RADIATION (Frames 901..1500)
# ==========================================================
c3 = cols["03_Heat_Orb_Navy"]
bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=24, radius=0.32, location=(0, 0, 1.0))
solo_orb = bpy.context.view_layer.objects.active
solo_orb.name = "Heat_Orb_Solo"
smooth_obj(solo_orb)
solo_orb.data.materials.append(mat_orb_warm)
link_only(solo_orb, c3)
solo_orb.scale = (1.0, 1.0, 1.0); solo_orb.keyframe_insert("scale", frame=901)
solo_orb.scale = (1.08, 1.08, 1.08); solo_orb.keyframe_insert("scale", frame=1200)
solo_orb.scale = (1.0, 1.0, 1.0); solo_orb.keyframe_insert("scale", frame=1500)
key_vis(solo_orb, 901, 1501)

# 4 concentric translucent warm thermal rings expanding outward
for idx in range(4):
    bpy.ops.mesh.primitive_torus_add(major_radius=0.45, minor_radius=0.014, major_segments=48, minor_segments=12, location=(0, 0, 1.0), rotation=(math.radians(90), 0, 0))
    ring = bpy.context.view_layer.objects.active
    ring.name = f"Heat_Wave_Ring_{idx+1}"
    ring.data.materials.append(mat_orange_soft)
    link_only(ring, c3)
    for f0 in range(910 + idx * 45, 1460, 180):
        ring.scale = (0.75, 0.75, 0.75); ring.keyframe_insert("scale", frame=f0)
        ring.scale = (2.6, 2.6, 2.6); ring.keyframe_insert("scale", frame=f0 + 140)
    key_vis(ring, 910, 1501)

# ==========================================================
# SCENE 4 & 5: CONDUCTIVITY SPLIT (Frames 1501..2880)
# ==========================================================
c4 = cols["04_Conductivity_Split"]

# Vertical cream divider bar
bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.012, depth=1.35, location=(0, 0, 0.96))
div_bar = bpy.context.view_layer.objects.active
div_bar.name = "Split_Divider"
div_bar.data.materials.append(mat_cream_glow)
link_only(div_bar, c4)
key_vis(div_bar, 1501, 2881)

# Left Wood Cutaway & Right Metal Cutaway (translucent outer shells)
for nm, x_pos in [("Cutaway_Wood", -0.62), ("Cutaway_Metal", 0.62)]:
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(x_pos, 0, 0.85))
    cw = bpy.context.view_layer.objects.active
    cw.name = nm
    cw.scale = (0.78, 0.54, 0.95)
    bpy.ops.object.transform_apply(scale=True)
    add_bevel(cw, 0.025, 3)
    cw.data.materials.append(mat_glass)
    link_only(cw, c4)
    key_vis(cw, 1501, 2881)

# Wood staggered matte-cream baffle layers
for idx, (bx, bz) in enumerate([(-0.72, 1.12), (-0.52, 0.94), (-0.72, 0.76), (-0.52, 0.58)]):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(bx, 0, bz))
    baf = bpy.context.view_layer.objects.active
    baf.name = f"Wood_Baffle_{idx+1}"
    baf.scale = (0.44, 0.42, 0.055)
    bpy.ops.object.transform_apply(scale=True)
    add_bevel(baf, 0.012, 2)
    baf.data.materials.append(mat_wood)
    link_only(baf, c4)
    key_vis(baf, 1501, 2881)

# Metal vertical lattice channels
for idx, mx in enumerate([0.38, 0.54, 0.70, 0.86]):
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.016, depth=0.88, location=(mx, 0, 0.85))
    ch = bpy.context.view_layer.objects.active
    ch.name = f"Metal_Channel_{idx+1}"
    ch.data.materials.append(mat_metal)
    link_only(ch, c4)
    key_vis(ch, 1501, 2881)

# Top Orbs resting on each cutaway
bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, radius=0.19, location=(-0.62, 0, 1.52))
orb_w = bpy.context.view_layer.objects.active
orb_w.name = "Split_Orb_Wood"
smooth_obj(orb_w)
orb_w.data.materials.append(mat_orb_warm)
link_only(orb_w, c4)
key_vis(orb_w, 1501, 2881)

bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, radius=0.19, location=(0.62, 0, 1.52))
orb_m = bpy.context.view_layer.objects.active
orb_m.name = "Split_Orb_Metal"
smooth_obj(orb_m)
orb_m.data.materials.append(mat_orb_coolable)
link_only(orb_m, c4)
key_vis(orb_m, 1501, 2881)

# Slow Wood heat particles (5 tiny spheres drifting lazily)
for idx in range(5):
    px = -0.78 + (idx % 3) * 0.16
    py = ((idx % 2) - 0.5) * 0.16
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.032, location=(px, py, 1.28))
    p = bpy.context.view_layer.objects.active
    p.name = f"Wood_HeatPart_{idx+1}"
    smooth_obj(p)
    p.data.materials.append(mat_orange)
    link_only(p, c4)
    for f0 in range(1510 + idx * 90, 2820, 420):
        p.location = (px, py, 1.32); p.keyframe_insert("location", frame=f0)
        p.location = (px, py, 0.45); p.keyframe_insert("location", frame=min(2880, f0 + 380))
    key_vis(p, 1501, 2881)

# Fast Metal thermal highway cascade (28 energetic glowing particles pouring down 1920..2880)
for idx in range(28):
    px = 0.38 + (idx % 4) * 0.16
    py = (((idx // 4) % 3) - 1.0) * 0.14
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.036, location=(px, py, 1.32))
    p = bpy.context.view_layer.objects.active
    p.name = f"Metal_HeatPart_{idx+1}"
    smooth_obj(p)
    p.data.materials.append(mat_orange)
    link_only(p, c4)
    phase_off = (idx % 7) * 16
    for f0 in range(1920 + phase_off, 2840, 112):
        p.location = (px, py, 1.35); p.scale = (1.0, 1.0, 1.0)
        p.keyframe_insert("location", frame=f0); p.keyframe_insert("scale", frame=f0)
        p.location = (px, py, 0.40); p.scale = (0.7, 0.7, 1.4)
        p.keyframe_insert("location", frame=min(2880, f0 + 85)); p.keyframe_insert("scale", frame=min(2880, f0 + 85))
    key_vis(p, 1920, 2881)

# ==========================================================
# CAMERA RIG (Strict Middle 55% Safe Zone)
# ==========================================================
bpy.ops.object.empty_add(type='PLAIN_AXES', location=(0, 0, 0.85))
target = bpy.context.view_layer.objects.active
target.name = "Main_Camera_Target"
link_only(target, cols["00_Camera_Rig"])

cam_data = bpy.data.cameras.new("Main_Camera")
cam_data.lens = 45.0
cam_data.dof.use_dof = True
cam_data.dof.focus_object = target
cam_data.dof.aperture_fstop = 3.0
cam = bpy.data.objects.new("Main_Camera", cam_data)
link_only(cam, cols["00_Camera_Rig"])
scene.camera = cam

trk = cam.constraints.new('TRACK_TO')
trk.target = target
trk.track_axis = 'TRACK_NEGATIVE_Z'
trk.up_axis = 'UP_Y'

cam_keys = [
    # Scene 1 (1..420)
    (1,   (0.25, -3.5, 1.55), (0.15, 0.0, 0.55)),
    (210, (0.0,  -3.3, 1.45), (0.0,  0.0, 0.55)),
    (420, (0.0,  -3.8, 1.60), (0.0,  0.0, 0.72)),
    # Scene 2 (421..900)
    (620, (0.0,  -4.0, 1.55), (0.0,  0.0, 0.88)),
    (900, (0.0,  -2.9, 1.35), (0.0,  0.0, 0.92)),
    # Scene 3 (901..1500) — 40 deg orbit around radiating orb
    (901,  (0.0,  -3.2, 1.30), (0.0,  0.0, 1.00)),
    (1500, (2.05, -2.45, 1.45),(0.0,  0.0, 1.00)),
    # Scene 4A (1501..1920) — Left focus on Wood Insulator
    (1501, (-0.55, -3.4, 1.30), (-0.45, 0.0, 0.96)),
    (1920, (-0.65, -2.9, 1.25), (-0.62, 0.0, 0.96)),
    # Scene 4B (1921..2400) — Dynamic sweep to Right Metal Highway
    (2050, (0.62,  -2.9, 1.25), (0.62,  0.0, 0.96)),
    (2400, (0.75,  -3.0, 1.30), (0.62,  0.0, 0.96)),
    # Scene 5 (2401..2880) — Symmetrical dolly-out framing both cutaways
    (2550, (0.0,   -4.2, 1.45), (0.0,   0.0, 0.96)),
    (2880, (0.0,   -4.6, 1.55), (0.0,   0.0, 0.96)),
    # Scene 6 Outro (2881..3000)
    (3000, (0.0,   -4.8, 1.55), (0.0,   0.0, 0.96)),
]

for f, cloc, tloc in cam_keys:
    cam.location = cloc; cam.keyframe_insert("location", frame=f)
    target.location = tloc; target.keyframe_insert("location", frame=f)

def iter_fcurves(action):
    if hasattr(action, "fcurves"):
        for fc in action.fcurves:
            yield fc
    if hasattr(action, "layers"):
        for layer in action.layers:
            for strip in layer.strips:
                if hasattr(strip, "channelbags"):
                    for cb in strip.channelbags:
                        for fc in cb.fcurves:
                            yield fc

for act in bpy.data.actions:
    for fc in iter_fcurves(act):
        if fc.data_path in ("hide_viewport", "hide_render"):
            for kp in fc.keyframe_points:
                kp.interpolation = 'CONSTANT'
        else:
            for kp in fc.keyframe_points:
                kp.interpolation = 'BEZIER'
                kp.handle_left_type = 'AUTO_CLAMPED'
                kp.handle_right_type = 'AUTO_CLAMPED'

bpy.ops.wm.save_as_mainfile(filepath="/Users/mzhanif/hnf/blender/PlainSight_EP06_MetalCold.blend")
print("EP06 MetalCold built and saved!")
