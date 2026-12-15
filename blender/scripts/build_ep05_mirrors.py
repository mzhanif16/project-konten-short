import bpy
import bmesh
import math
from mathutils import Matrix

bpy.ops.wm.read_homefile(use_empty=True)
scene = bpy.context.scene

# Render & Color Management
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

def make_mat(name, hex_col, roughness=0.70, specular=0.35, metallic=0.0, emission=0.0, transmission=0.0, ior=1.45, alpha=1.0):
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
    if transmission > 0.0 and "Transmission Weight" in bsdf.inputs:
        bsdf.inputs["Transmission Weight"].default_value = transmission
        bsdf.inputs["IOR"].default_value = ior
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
    return mat

mat_cream = make_mat("Mat_ClayCream", "#FAF8F5", roughness=0.70, specular=0.30)
mat_orange = make_mat("Mat_AccentOrange", "#E86A33", roughness=0.50, specular=0.35, emission=0.20)
mat_orange_glow = make_mat("Mat_AccentOrange_Glow", "#E86A33", roughness=0.40, specular=0.35, emission=0.65)
mat_slate = make_mat("Mat_SlateDark", "#1E293B", roughness=0.75, specular=0.30)
mat_mirror = make_mat("Mat_MirrorGlass", "#FFFFFF", roughness=0.02, specular=1.0, metallic=1.0)
mat_frosted = make_mat("Mat_FrostedCard", "#C8DCFF", roughness=0.06, specular=0.70, transmission=0.0, ior=1.45, alpha=0.20)
if hasattr(mat_frosted, "surface_render_method"):
    mat_frosted.surface_render_method = 'BLENDED'
mat_border = make_mat("Mat_GlassBorder", "#FAF8F5", roughness=0.35, emission=0.55)
mat_peach = make_mat("Mat_PeachStudio", "#F7DFD0", roughness=0.88, specular=0.10)

# World Shader with Light Path (Is Camera Ray): Peach (#F7DFD0) -> Navy (#0B132B)
world = bpy.data.worlds.new("Mirrors_World")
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
    node.inputs["Factor"].keyframe_insert("default_value", frame=780)
    node.inputs["Factor"].default_value = 1.0
    node.inputs["Factor"].keyframe_insert("default_value", frame=870)
    node.inputs["Factor"].keyframe_insert("default_value", frame=3000)

# Collections
cols = {}
for cname in ["00_Studio_Lighting", "00_Camera_Rig", "01_Mirror_Hook", "02_Axes_Proof", "03_ZAxis_Navy", "04_GlassCard_Inversion", "05_Reframe"]:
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

def add_bevel(obj, w=0.015, segs=3):
    b = obj.modifiers.new("Bevel", 'BEVEL')
    b.width = w
    b.segments = segs
    b.limit_method = 'ANGLE'
    smooth_obj(obj)

def key_vis(obj, show_f, hide_f=None):
    if show_f > 1:
        obj.hide_viewport = True
        obj.hide_render = True
        obj.keyframe_insert("hide_viewport", frame=1)
        obj.keyframe_insert("hide_render", frame=1)
        obj.keyframe_insert("hide_viewport", frame=show_f - 1)
        obj.keyframe_insert("hide_render", frame=show_f - 1)
    obj.hide_viewport = False
    obj.hide_render = False
    obj.keyframe_insert("hide_viewport", frame=show_f)
    obj.keyframe_insert("hide_render", frame=show_f)
    if hide_f is not None:
        obj.hide_viewport = True
        obj.hide_render = True
        obj.keyframe_insert("hide_viewport", frame=hide_f)
        obj.keyframe_insert("hide_render", frame=hide_f)

# Lighting
def add_area(name, loc, rot_deg, energy, size, hex_c):
    ld = bpy.data.lights.new(name, 'AREA')
    ld.energy = energy
    ld.size = size
    ld.color = hex_rgba(hex_c)[:3]
    lo = bpy.data.objects.new(name, ld)
    lo.location = loc
    lo.rotation_euler = tuple(math.radians(a) for a in rot_deg)
    cols["00_Studio_Lighting"].objects.link(lo)
    return lo

key_l = add_area("Key_Light", (4.5, -4.5, 6.0), (50, 0, 45), 1100, 6.5, "#FFF5EA")
fill_l = add_area("Fill_Light", (-5.0, -3.5, 3.8), (65, 0, -55), 520, 8.0, "#EBF2FF")
rim_l = add_area("Rim_Light", (0.5, 5.5, 4.2), (-60, 0, 180), 220, 4.5, "#FFF0E0")

for f, ke, fe, re in [
    (1, 1100, 520, 220), (780, 1100, 520, 220),
    (870, 750, 280, 950), (2680, 750, 280, 950),
    (2880, 140, 60, 280), (3000, 50, 20, 100),
]:
    key_l.data.energy = ke; key_l.data.keyframe_insert("energy", frame=f)
    fill_l.data.energy = fe; fill_l.data.keyframe_insert("energy", frame=f)
    rim_l.data.energy = re; rim_l.data.keyframe_insert("energy", frame=f)

# Shadow Catcher Floor for Peach Scenes (1..780)
bpy.ops.mesh.primitive_plane_add(size=24.0, location=(0, 0, 0))
floor = bpy.context.view_layer.objects.active
floor.name = "Studio_Floor_Peach"
floor.data.materials.append(mat_peach)
floor.is_shadow_catcher = True
link_only(floor, cols["01_Mirror_Hook"])
key_vis(floor, 1, 781)

# ==========================================================
# SCENE 1 & 2 STUDIO MIRROR + PLINTH (Frames 1..780)
# ==========================================================
bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=1.05, depth=0.14, location=(0, 0.35, 0.07))
plinth = bpy.context.view_layer.objects.active
plinth.name = "Mirror_Plinth"
add_bevel(plinth, 0.02, 3)
plinth.data.materials.append(mat_cream)
link_only(plinth, cols["01_Mirror_Hook"])
key_vis(plinth, 1, 781)

# Upright rounded-rectangle mirror frame angled ~20 deg
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0))
m_frame = bpy.context.view_layer.objects.active
m_frame.name = "Studio_Mirror_Frame"
m_frame.scale = (1.35, 0.08, 1.75)
bpy.ops.object.transform_apply(scale=True)
add_bevel(m_frame, 0.035, 4)
m_frame.data.materials.append(mat_cream)
m_frame.location = (0.0, 0.55, 1.02)
m_frame.rotation_euler = (0, 0, math.radians(-20))
link_only(m_frame, cols["01_Mirror_Hook"])
key_vis(m_frame, 1, 781)

bpy.ops.mesh.primitive_plane_add(size=1.0, location=(0, 0, 0))
m_glass = bpy.context.view_layer.objects.active
m_glass.name = "Studio_Mirror_Glass"
m_glass.scale = (1.18, 1.58, 1.0)
bpy.ops.object.transform_apply(scale=True)
m_glass.data.materials.append(mat_mirror)
m_glass.parent = m_frame
m_glass.matrix_parent_inverse = Matrix.Identity(4)
m_glass.location = (0.0, -0.042, 0.0)
m_glass.rotation_euler = (math.radians(90), 0, 0)
link_only(m_glass, cols["01_Mirror_Hook"])
key_vis(m_glass, 1, 781)

# EEVEE planar Light Probe reflection helper on mirror face
bpy.ops.object.lightprobe_add(type='PLANE', location=(0, 0, 0))
probe = bpy.context.view_layer.objects.active
probe.name = "Mirror_Reflection_Plane"
probe.parent = m_frame
probe.matrix_parent_inverse = Matrix.Identity(4)
probe.location = (0.0, -0.045, 0.0)
probe.rotation_euler = (math.radians(90), 0, 0)
probe.scale = (0.65, 0.85, 1.0)
link_only(probe, cols["01_Mirror_Hook"])
key_vis(probe, 1, 781)

# SCENE 1: 3D Pointer Arrow pointing RIGHT (+X) in front of mirror (1..270)
def make_right_arrow(name, mat):
    bm = bmesh.new()
    pts = [
        (-0.34, 0.055), (0.08, 0.055), (0.08, 0.14),
        (0.36, 0.0),
        (0.08, -0.14), (0.08, -0.055), (-0.34, -0.055),
    ]
    vs = [bm.verts.new((x, -0.025, z)) for (x, z) in pts]
    f = bm.faces.new(vs)
    ret = bmesh.ops.extrude_face_region(bm, geom=[f])
    ev = [e for e in ret["geom"] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=ev, vec=(0, 0.05, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    m = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(m)
    bm.free()
    o = bpy.data.objects.new(name, m)
    add_bevel(o, 0.010, 3)
    o.data.materials.append(mat)
    return o

hook_arrow = make_right_arrow("Hook_Right_Arrow", mat_orange)
link_only(hook_arrow, cols["01_Mirror_Hook"])
hook_arrow.location = (0.0, -0.32, 0.95)
hook_arrow.scale = (1.0, 1.0, 1.0)
hook_arrow.keyframe_insert("location", frame=1)
hook_arrow.keyframe_insert("scale", frame=1)
hook_arrow.location = (0.08, -0.25, 0.95)
hook_arrow.scale = (1.08, 1.08, 1.08)
hook_arrow.keyframe_insert("location", frame=120)
hook_arrow.keyframe_insert("scale", frame=120)
hook_arrow.location = (0.04, -0.28, 0.95)
hook_arrow.scale = (1.0, 1.0, 1.0)
hook_arrow.keyframe_insert("location", frame=270)
hook_arrow.keyframe_insert("scale", frame=270)
key_vis(hook_arrow, 1, 271)

# Subtle horizontal double-arrow above mirror (160..270)
bm_d = bmesh.new()
pts_d = [
    (-0.36, 0.0), (-0.22, 0.085), (-0.22, 0.032),
    (0.22, 0.032), (0.22, 0.085), (0.36, 0.0),
    (0.22, -0.085), (0.22, -0.032), (-0.22, -0.032), (-0.22, -0.085),
]
vs_d = [bm_d.verts.new((x, -0.015, z)) for (x, z) in pts_d]
f_d = bm_d.faces.new(vs_d)
ret_d = bmesh.ops.extrude_face_region(bm_d, geom=[f_d])
ev_d = [e for e in ret_d["geom"] if isinstance(e, bmesh.types.BMVert)]
bmesh.ops.translate(bm_d, verts=ev_d, vec=(0, 0.03, 0))
bmesh.ops.recalc_face_normals(bm_d, faces=bm_d.faces)
md = bpy.data.meshes.new("Hook_DoubleArrow_Mesh")
bm_d.to_mesh(md); bm_d.free()
d_arrow = bpy.data.objects.new("Hook_DoubleArrow", md)
add_bevel(d_arrow, 0.006, 2)
d_arrow.data.materials.append(mat_slate)
d_arrow.location = (0.0, 0.20, 2.02)
link_only(d_arrow, cols["01_Mirror_Hook"])
d_arrow.scale = (0.001, 0.001, 0.001); d_arrow.keyframe_insert("scale", frame=155)
d_arrow.scale = (1.0, 1.0, 1.0); d_arrow.keyframe_insert("scale", frame=170)
d_arrow.keyframe_insert("scale", frame=245)
d_arrow.scale = (0.001, 0.001, 0.001); d_arrow.keyframe_insert("scale", frame=265)
key_vis(d_arrow, 155, 270)

# ==========================================================
# SCENE 2: L-AXIS / CROSS-MARKER (Frames 271..780)
# ==========================================================
col2 = cols["02_Axes_Proof"]
bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.032, depth=0.92, location=(0.0, -0.28, 0.96))
ax_v = bpy.context.view_layer.objects.active
ax_v.name = "Axes_VertBar"
add_bevel(ax_v, 0.008, 2)
ax_v.data.materials.append(mat_cream)
link_only(ax_v, col2)
key_vis(ax_v, 271, 781)

# Top orange sphere ("TOP") bobbing 271..430
bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, radius=0.11, location=(0.0, -0.28, 1.48))
top_sph = bpy.context.view_layer.objects.active
top_sph.name = "Axes_TopSphere"
smooth_obj(top_sph)
top_sph.data.materials.append(mat_orange)
link_only(top_sph, col2)
for f, z in [(271, 1.48), (330, 1.60), (380, 1.48), (430, 1.58), (480, 1.48)]:
    top_sph.location = (0.0, -0.28, z)
    top_sph.keyframe_insert("location", frame=f)
key_vis(top_sph, 271, 781)

# Bottom slate cube ("BOTTOM") pulsing 430..540
bpy.ops.mesh.primitive_cube_add(size=0.19, location=(0.0, -0.28, 0.48))
bot_cub = bpy.context.view_layer.objects.active
bot_cub.name = "Axes_BotCube"
add_bevel(bot_cub, 0.02, 3)
bot_cub.data.materials.append(mat_slate)
link_only(bot_cub, col2)
for f, sc in [(420, 1.0), (465, 1.25), (510, 1.0), (545, 1.22), (580, 1.0)]:
    bot_cub.scale = (sc, sc, sc)
    bot_cub.keyframe_insert("scale", frame=f)
key_vis(bot_cub, 271, 781)

# Right-pointing orange arm ("EAST") extending 540..780
bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.032, depth=0.58, location=(0.30, -0.28, 0.96), rotation=(0, math.radians(90), 0))
ax_r = bpy.context.view_layer.objects.active
ax_r.name = "Axes_RightArm"
ax_r.data.materials.append(mat_cream)
link_only(ax_r, col2)
ax_r.scale = (1.0, 1.0, 0.35); ax_r.keyframe_insert("scale", frame=540)
ax_r.scale = (1.0, 1.0, 1.15); ax_r.keyframe_insert("scale", frame=640)
key_vis(ax_r, 271, 781)

bpy.ops.mesh.primitive_cone_add(vertices=28, radius1=0.10, radius2=0.0, depth=0.22, location=(0.64, -0.28, 0.96), rotation=(0, math.radians(90), 0))
ax_cone = bpy.context.view_layer.objects.active
ax_cone.name = "Axes_RightCone"
smooth_obj(ax_cone)
ax_cone.data.materials.append(mat_orange)
link_only(ax_cone, col2)
ax_cone.location = (0.36, -0.28, 0.96); ax_cone.keyframe_insert("location", frame=540)
ax_cone.location = (0.68, -0.28, 0.96); ax_cone.keyframe_insert("location", frame=640)
key_vis(ax_cone, 271, 781)

# ==========================================================
# SCENE 3: Z-AXIS NAVY REVEAL (Frames 781..1500)
# ==========================================================
col3 = cols["03_ZAxis_Navy"]

# Floating glowing glass reflection plane (used in Scene 3: 781..1500 and Scene 5: 2281..2860)
bpy.ops.mesh.primitive_plane_add(size=1.0, location=(0, 0, 0))
z_plane = bpy.context.view_layer.objects.active
z_plane.name = "Navy_Reflection_Plane"
z_plane.scale = (1.55, 1.75, 1.0)
bpy.ops.object.transform_apply(scale=True)
z_plane.rotation_euler = (math.radians(90), 0, 0)
z_plane.location = (0, 0, 1.0)
z_plane.data.materials.append(mat_frosted)
link_only(z_plane, col3)

# Glowing thin border frame around the reflection plane
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 1.0))
z_border = bpy.context.view_layer.objects.active
z_border.name = "Navy_Reflection_Border"
z_border.scale = (1.58, 0.025, 1.78)
bpy.ops.object.transform_apply(scale=True)
wf_b = z_border.modifiers.new("Wireframe", 'WIREFRAME')
wf_b.thickness = 0.022
z_border.data.materials.append(mat_border)
link_only(z_border, col3)

for p_obj in (z_plane, z_border):
    # Visible 781..1500, hidden 1501..2280 (Scene 4), visible 2281..2860 (Scene 5)
    p_obj.hide_viewport = True; p_obj.hide_render = True
    p_obj.keyframe_insert("hide_viewport", frame=1); p_obj.keyframe_insert("hide_render", frame=1)
    p_obj.keyframe_insert("hide_viewport", frame=780); p_obj.keyframe_insert("hide_render", frame=780)
    p_obj.hide_viewport = False; p_obj.hide_render = False
    p_obj.keyframe_insert("hide_viewport", frame=781); p_obj.keyframe_insert("hide_render", frame=781)
    p_obj.hide_viewport = True; p_obj.hide_render = True
    p_obj.keyframe_insert("hide_viewport", frame=1501); p_obj.keyframe_insert("hide_render", frame=1501)
    p_obj.keyframe_insert("hide_viewport", frame=2280); p_obj.keyframe_insert("hide_render", frame=2280)
    p_obj.hide_viewport = False; p_obj.hide_render = False
    p_obj.keyframe_insert("hide_viewport", frame=2281); p_obj.keyframe_insert("hide_render", frame=2281)
    p_obj.hide_viewport = True; p_obj.hide_render = True
    p_obj.keyframe_insert("hide_viewport", frame=2860); p_obj.keyframe_insert("hide_render", frame=2860)

# Muted X & Y gizmo bars
for nm, rot in [("ZScene_Bar_X", (0, 90, 0)), ("ZScene_Bar_Y", (0, 0, 0))]:
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.016, depth=0.85, location=(0, -0.55, 1.0), rotation=tuple(math.radians(a) for a in rot))
    b = bpy.context.view_layer.objects.active
    b.name = nm
    b.data.materials.append(mat_slate)
    link_only(b, col3)
    key_vis(b, 781, 1501)

# Glowing Orange Z-Axis Arrow IN (781..1500) & Reflected OUT (1100..1500)
def make_z_arrow(name, forward_sign=1.0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.036, depth=0.72, location=(0, 0, 0), rotation=(math.radians(90), 0, 0))
    shaft = bpy.context.view_layer.objects.active
    shaft.name = name
    bpy.ops.object.transform_apply(rotation=True)
    smooth_obj(shaft)
    shaft.data.materials.append(mat_orange_glow)
    bpy.ops.mesh.primitive_cone_add(vertices=28, radius1=0.105, radius2=0.0, depth=0.22, location=(0, 0, 0), rotation=(math.radians(-90 * forward_sign), 0, 0))
    tip = bpy.context.view_layer.objects.active
    tip.name = name + "_Tip"
    bpy.ops.object.transform_apply(rotation=True)
    smooth_obj(tip)
    tip.data.materials.append(mat_orange_glow)
    tip.parent = shaft
    tip.matrix_parent_inverse = Matrix.Identity(4)
    tip.location = (0, 0.42 * forward_sign, 0)
    return shaft, tip

z_in, z_in_tip = make_z_arrow("ZScene_Arrow_In", 1.0)
link_only(z_in, col3); link_only(z_in_tip, col3)
z_in.location = (0, -0.85, 1.0); z_in.keyframe_insert("location", frame=781)
z_in.location = (0, -0.45, 1.0); z_in.keyframe_insert("location", frame=1100)
key_vis(z_in, 781, 1501); key_vis(z_in_tip, 781, 1501)

z_out, z_out_tip = make_z_arrow("ZScene_Arrow_Out", -1.0)
link_only(z_out, col3); link_only(z_out_tip, col3)
z_out.location = (0, 0.12, 1.0); z_out.scale = (0.001, 0.001, 0.001)
z_out.keyframe_insert("location", frame=1095); z_out.keyframe_insert("scale", frame=1095)
z_out.location = (0, 0.45, 1.0); z_out.scale = (1.0, 1.0, 1.0)
z_out.keyframe_insert("location", frame=1220); z_out.keyframe_insert("scale", frame=1220)
key_vis(z_out, 1095, 1501); key_vis(z_out_tip, 1095, 1501)

# Concentric light rings rippling on glass plane (1100..1500)
for idx in range(3):
    bpy.ops.mesh.primitive_torus_add(major_radius=0.35, minor_radius=0.010, major_segments=48, minor_segments=12, location=(0, 0, 1.0), rotation=(math.radians(90), 0, 0))
    rg = bpy.context.view_layer.objects.active
    rg.name = f"ZScene_RippleRing_{idx+1}"
    rg.data.materials.append(mat_border)
    link_only(rg, col3)
    f0 = 1100 + idx * 80
    rg.scale = (0.15, 0.15, 0.15); rg.keyframe_insert("scale", frame=f0)
    rg.scale = (1.85, 1.85, 1.85); rg.keyframe_insert("scale", frame=f0 + 130)
    key_vis(rg, f0, min(1501, f0 + 135))

# ==========================================================
# SCENE 4: TRANSPARENT CARD & INSIDE-OUT INVERSION (1501..2280)
# ==========================================================
col4 = cols["04_GlassCard_Inversion"]

# 4A: Clear Acrylic Card with raised asymmetric "R-hook" shape rotating 180 deg (1501..1860)
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 1.02))
card = bpy.context.view_layer.objects.active
card.name = "Card_Acrylic"
card.scale = (0.95, 0.035, 1.25)
bpy.ops.object.transform_apply(scale=True)
add_bevel(card, 0.015, 3)
card.data.materials.append(mat_frosted)
link_only(card, col4)

# Raised asymmetric L/hook arrow embossed on front of card
bm_c = bmesh.new()
pts_c = [
    (-0.18, -0.28), (-0.06, -0.28), (-0.06, 0.14),
    (0.14, 0.14), (0.14, 0.26), (0.30, 0.08),
    (0.14, -0.10), (0.14, 0.02), (-0.18, 0.02),
]
vs_c = [bm_c.verts.new((x, 0.0, z)) for (x, z) in pts_c]
f_c = bm_c.faces.new(vs_c)
ret_c = bmesh.ops.extrude_face_region(bm_c, geom=[f_c])
ev_c = [e for e in ret_c["geom"] if isinstance(e, bmesh.types.BMVert)]
bmesh.ops.translate(bm_c, verts=ev_c, vec=(0, -0.045, 0))
bmesh.ops.recalc_face_normals(bm_c, faces=bm_c.faces)
mc = bpy.data.meshes.new("Card_EmbossedArrow_Mesh")
bm_c.to_mesh(mc); bm_c.free()
card_mark = bpy.data.objects.new("Card_EmbossedArrow", mc)
add_bevel(card_mark, 0.008, 2)
card_mark.data.materials.append(mat_orange)
link_only(card_mark, col4)
card_mark.location = (0, -0.022, 1.02)

for f, rz in [(1501, 0), (1820, 180), (1860, 180)]:
    card.rotation_euler = (0, 0, math.radians(rz))
    card.keyframe_insert("rotation_euler", frame=f)
    card_mark.rotation_euler = (0, 0, math.radians(rz))
    card_mark.keyframe_insert("rotation_euler", frame=f)
    card_mark.location = (0, -0.022 * math.cos(math.radians(rz)), 1.02)
    card_mark.keyframe_insert("location", frame=f)

key_vis(card, 1501, 1861); key_vis(card_mark, 1501, 1861)

# 4B: Hollow Open-Rim Asymmetric Cup/Cone Shell turning inside-out along Z (1860..2280)
bpy.ops.mesh.primitive_cone_add(vertices=40, radius1=0.44, radius2=0.14, depth=0.65, end_fill_type='NOTHING', location=(0, 0, 1.02), rotation=(math.radians(90), 0, 0))
shell = bpy.context.view_layer.objects.active
shell.name = "Inversion_Shell"
bpy.ops.object.transform_apply(rotation=True)
for v in shell.data.vertices:
    if v.co.x > 0.12:
        v.co.x *= 1.32
shell.data.update()
sol = shell.modifiers.new("Solidify", 'SOLIDIFY')
sol.thickness = 0.045
sol.material_offset = 1
smooth_obj(shell)
shell.data.materials.append(mat_cream)
shell.data.materials.append(mat_orange)
link_only(shell, col4)

# Inner core accent sphere that reveals as it inverts
bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=0.15, location=(0.08, -0.10, 1.02))
shell_core = bpy.context.view_layer.objects.active
shell_core.name = "Inversion_Core"
smooth_obj(shell_core)
shell_core.data.materials.append(mat_orange)
link_only(shell_core, col4)

shell.scale = (1.0, 1.0, 1.0); shell.keyframe_insert("scale", frame=1860)
shell.scale = (1.15, 0.05, 1.15); shell.keyframe_insert("scale", frame=2050)
shell.scale = (1.0, -1.0, 1.0); shell.keyframe_insert("scale", frame=2240)
key_vis(shell, 1860, 2281)
shell_core.location = (0.08, -0.10, 1.02); shell_core.keyframe_insert("location", frame=1860)
shell_core.location = (0.08, 0.18, 1.02); shell_core.keyframe_insert("location", frame=2240)
key_vis(shell_core, 1860, 2281)

# ==========================================================
# SCENE 5: TWO SCULPTURAL TOTEMS FACING ACROSS GLASS (2281..2880)
# ==========================================================
col5 = cols["05_Reframe"]

def make_totem(name, y_pos, rot_z_deg):
    bpy.ops.mesh.primitive_cylinder_add(vertices=36, radius=0.22, depth=0.92, location=(0, y_pos, 0.96))
    t = bpy.context.view_layer.objects.active
    t.name = name
    for v in t.data.vertices:
        if v.co.z > 0.25:
            v.co.x *= 0.72
            v.co.y *= 0.72
    t.data.update()
    add_bevel(t, 0.025, 3)
    t.data.materials.append(mat_cream)
    t.rotation_euler = (0, 0, math.radians(rot_z_deg))
    link_only(t, col5)

    # Asymmetric orange side stripe (+X side of each totem)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0))
    st = bpy.context.view_layer.objects.active
    st.name = name + "_Stripe"
    st.scale = (0.06, 0.08, 0.70)
    bpy.ops.object.transform_apply(scale=True)
    add_bevel(st, 0.012, 2)
    st.data.materials.append(mat_orange)
    st.parent = t
    st.matrix_parent_inverse = Matrix.Identity(4)
    st.location = (0.20, 0.0, -0.05)
    link_only(st, col5)
    key_vis(t, 2281, 2860); key_vis(st, 2281, 2860)
    return t

make_totem("Totem_Front", -0.58, 0)
make_totem("Totem_Mirror", 0.58, 0)

# ==========================================================
# CAMERA RIG (Middle 55% Safe Zone across all 3000 frames)
# ==========================================================
bpy.ops.object.empty_add(type='PLAIN_AXES', location=(0, 0, 1.0))
target = bpy.context.view_layer.objects.active
target.name = "Main_Camera_Target"
link_only(target, cols["00_Camera_Rig"])

cam_data = bpy.data.cameras.new("Main_Camera")
cam_data.lens = 45.0
cam_data.dof.use_dof = True
cam_data.dof.focus_object = target
cam_data.dof.aperture_fstop = 3.4
cam = bpy.data.objects.new("Main_Camera", cam_data)
link_only(cam, cols["00_Camera_Rig"])
scene.camera = cam

trk = cam.constraints.new('TRACK_TO')
trk.target = target
trk.track_axis = 'TRACK_NEGATIVE_Z'
trk.up_axis = 'UP_Y'

cam_keys = [
    # Scene 1 (1..270)
    (1,   (-1.35, -3.7, 1.35), (0.05, 0.15, 0.98)),
    (160, (-1.15, -3.2, 1.28), (0.05, 0.15, 0.98)),
    (270, (-1.55, -3.0, 1.35), (0.05, 0.15, 0.98)),
    # Scene 2 (271..780)
    (271, (-1.30, -3.5, 1.32), (0.05, 0.10, 0.96)),
    (540, (-1.20, -3.4, 1.28), (0.10, 0.10, 0.96)),
    (780, (-1.45, -3.5, 1.35), (0.15, 0.10, 0.96)),
    # Scene 3 (781..1500) — dramatic 65 deg side-isometric Z-axis orbit
    (781,  (-2.6, -2.5, 1.55), (0.0, 0.0, 1.0)),
    (1150, (-3.1, -1.6, 1.45), (0.0, 0.0, 1.0)),
    (1500, (-3.2, -1.2, 1.40), (0.0, 0.0, 1.0)),
    # Scene 4 (1501..2280) — 3/4 front-isometric for transparent card & shell inversion
    (1501, (-0.7, -3.1, 1.20), (0.0, 0.0, 1.02)),
    (1860, (-1.8, -2.5, 1.35), (0.0, 0.0, 1.02)),
    (2280, (-2.3, -2.2, 1.35), (0.0, 0.0, 1.02)),
    # Scene 5 (2281..2880) — slow dolly-orbit around facing totems
    (2281, (-2.5, -2.0, 1.35), (0.0, 0.0, 0.96)),
    (2680, (-2.8, 1.2, 1.35),  (0.0, 0.0, 0.96)),
    (2880, (-3.2, 1.6, 1.45),  (0.0, 0.0, 0.96)),
    # Scene 6 Outro (2881..3000)
    (3000, (-3.4, 1.8, 1.45),  (0.0, 0.0, 0.96)),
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

bpy.ops.wm.save_as_mainfile(filepath="/Users/mzhanif/hnf/blender/PlainSight_EP05_Mirrors.blend")
print("EP05 Mirrors built and saved!")
