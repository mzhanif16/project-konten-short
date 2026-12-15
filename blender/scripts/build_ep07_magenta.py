import bpy
import math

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
scene.frame_end = 960
scene.frame_current = 1

if hasattr(scene, "eevee"):
    eevee = scene.eevee
    for attr, val in [("use_raytracing", True), ("use_shadows", True), ("use_gtao", True), ("taa_render_samples", 24)]:
        if hasattr(eevee, attr):
            setattr(eevee, attr, val)

scene.view_settings.view_transform = 'AgX'
for look_try in ('AgX - Punchy', 'AgX - High Contrast', 'Punchy', 'None'):
    try:
        scene.view_settings.look = look_try
        print("Using Color Look:", look_try)
        break
    except Exception:
        continue
scene.view_settings.exposure = 0.2

# Compositor Glow: Glare (Fog Glow, Threshold 1.0, Mix -0.6, Size 7)
try:
    scene.use_nodes = True
    nt = getattr(scene, "node_tree", None) or getattr(scene, "compositing_node_group", None)
    if nt is not None:
        cn = nt.nodes
        cl = nt.links
        cn.clear()
        rl = cn.new("CompositorNodeRLayers")
        glare = cn.new("CompositorNodeGlare")
        glare.glare_type = 'FOG_GLOW'
        glare.threshold = 1.0
        glare.mix = -0.6
        glare.size = 7
        comp = cn.new("CompositorNodeComposite")
        cl.new(rl.outputs["Image"], glare.inputs["Image"])
        cl.new(glare.outputs["Image"], comp.inputs["Image"])
        print("Compositor Fog Glow enabled!")
except Exception as e:
    print("Compositor setup note:", e)

def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

def hex_rgba(h, a=1.0):
    h = h.lstrip('#')
    r, g, b = (int(h[i:i+2], 16) / 255.0 for i in (0, 2, 4))
    return (srgb_to_linear(r), srgb_to_linear(g), srgb_to_linear(b), a)

def make_emit_mat(name, hex_col, strength=4.2):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    rgba = hex_rgba(hex_col, 1.0)
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Roughness"].default_value = 0.25
    if "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = rgba
        bsdf.inputs["Emission Strength"].default_value = strength
    return mat

# Crystal Glass Prism Material (Transmission 0.95, Roughness 0.02, IOR 1.52 + crisp edge sheen)
mat_prism = bpy.data.materials.new("Mat_CrystalPrism")
mat_prism.use_nodes = True
pbsdf = mat_prism.node_tree.nodes.get("Principled BSDF")
pbsdf.inputs["Base Color"].default_value = (0.85, 0.92, 1.0, 1.0)
pbsdf.inputs["Roughness"].default_value = 0.02
if "Transmission Weight" in pbsdf.inputs:
    pbsdf.inputs["Transmission Weight"].default_value = 0.95
pbsdf.inputs["IOR"].default_value = 1.52
pbsdf.inputs["Alpha"].default_value = 0.32
if "Emission Color" in pbsdf.inputs:
    pbsdf.inputs["Emission Color"].default_value = hex_rgba("#93C5FD")
    pbsdf.inputs["Emission Strength"].default_value = 0.28
if hasattr(mat_prism, "surface_render_method"):
    mat_prism.surface_render_method = 'BLENDED'

mat_white_beam = make_emit_mat("Mat_WhiteBeam", "#FFFFFF", strength=3.8)
mat_magenta = make_emit_mat("Mat_MagentaArc", "#FF0090", strength=3.2)

SPECTRUM = [
    ("Red",    "#EF4444", 2.6),
    ("Orange", "#F97316", 2.5),
    ("Yellow", "#EAB308", 2.4),
    ("Green",  "#22C55E", 2.5),
    ("Cyan",   "#06B6D4", 2.6),
    ("Blue",   "#3B82F6", 2.8),
    ("Violet", "#8B5CF6", 3.0),
]
spec_mats = [make_emit_mat(f"Mat_Spec_{n}", hx, st) for (n, hx, st) in SPECTRUM]

# World Shader: Deep Midnight Navy #0B132B via Light Path (Is Camera Ray)
world = bpy.data.worlds.new("Magenta_World")
scene.world = world
world.use_nodes = True
wn = world.node_tree.nodes
wl = world.node_tree.links
wn.clear()

w_out = wn.new("ShaderNodeOutputWorld")
w_lp = wn.new("ShaderNodeLightPath")
w_mix = wn.new("ShaderNodeMixShader")
w_bg_l = wn.new("ShaderNodeBackground")
w_bg_l.inputs["Color"].default_value = hex_rgba("#122044")
w_bg_l.inputs["Strength"].default_value = 0.45

w_tc = wn.new("ShaderNodeTexCoord")
w_map = wn.new("ShaderNodeMapping")
w_map.inputs["Scale"].default_value = (1.6, 1.6, 1.6)
w_grad = wn.new("ShaderNodeTexGradient")
w_grad.gradient_type = 'SPHERICAL'
w_navy = wn.new("ShaderNodeMix")
w_navy.data_type = 'RGBA'
w_navy.inputs["A"].default_value = hex_rgba("#0B132B")
w_navy.inputs["B"].default_value = hex_rgba("#14224A")

w_bg_c = wn.new("ShaderNodeBackground")
w_bg_c.inputs["Strength"].default_value = 1.0

wl.new(w_tc.outputs["Camera"], w_map.inputs["Vector"])
wl.new(w_map.outputs["Vector"], w_grad.inputs["Vector"])
wl.new(w_grad.outputs["Fac"], w_navy.inputs["Factor"])
wl.new(w_navy.outputs["Result"], w_bg_c.inputs["Color"])
wl.new(w_lp.outputs["Is Camera Ray"], w_mix.inputs["Fac"])
wl.new(w_bg_l.outputs["Background"], w_mix.inputs[1])
wl.new(w_bg_c.outputs["Background"], w_mix.inputs[2])
wl.new(w_mix.outputs["Shader"], w_out.inputs["Surface"])

# Collections
col_l = bpy.data.collections.new("00_Lighting_Cam")
col_a = bpy.data.collections.new("01_Prism_Dispersion")
col_b = bpy.data.collections.new("02_Spectrum_Ring")
for c in (col_l, col_a, col_b):
    scene.collection.children.link(c)

def link_only(obj, col):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)

def smooth_obj(obj):
    for p in obj.data.polygons:
        p.use_smooth = True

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

# Rim + Studio Lighting
def add_area(name, loc, rot_deg, energy, size, hex_c):
    ld = bpy.data.lights.new(name, 'AREA')
    ld.energy = energy; ld.size = size; ld.color = hex_rgba(hex_c)[:3]
    lo = bpy.data.objects.new(name, ld)
    lo.location = loc; lo.rotation_euler = tuple(math.radians(a) for a in rot_deg)
    col_l.objects.link(lo)
    return lo

add_area("Key_Light", (3.5, -4.0, 4.5), (50, 0, 40), 550, 4.5, "#FFFFFF")
add_area("Rim_Cool", (-3.0, 4.5, 3.5), (-65, 0, -145), 750, 4.0, "#A5B4FC")
add_area("Rim_Magenta", (2.5, 4.0, -1.0), (110, 0, 150), 420, 3.5, "#FF66B8")

# ==========================================================
# PART A: CRYSTAL GLASS PRISM + WHITE INPUT BEAM (1..480)
# ==========================================================
bpy.ops.mesh.primitive_cylinder_add(vertices=3, radius=0.68, depth=0.82, location=(-0.35, 0.0, 0.0))
prism = bpy.context.view_layer.objects.active
prism.name = "Hero_Crystal_Prism"
prism.rotation_euler = (0, 0, math.radians(-12))
bev = prism.modifiers.new("Bevel", 'BEVEL')
bev.width = 0.032
bev.segments = 4
bev.limit_method = 'ANGLE'
smooth_obj(prism)
prism.data.materials.append(mat_prism)
link_only(prism, col_a)
key_vis(prism, 1, 481)

# Pure White Input Light Beam entering left face of prism
bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.042, depth=2.4, location=(-1.65, 0.12, 0.0), rotation=(0, math.radians(82), math.radians(-8)))
w_beam = bpy.context.view_layer.objects.active
w_beam.name = "White_Input_Beam"
smooth_obj(w_beam)
w_beam.data.materials.append(mat_white_beam)
link_only(w_beam, col_a)
key_vis(w_beam, 1, 481)

# ==========================================================
# PART A -> PART B: 7-COLOR SPECTRUM RIBBON -> OPEN C-RING (1..960)
# ==========================================================
# Build 7 segmented tube meshes so Shape Keys bend them smoothly from fanned lines -> concentric circular C-ring!
N_SEG = 40
R_RING_BASE = 0.86

for idx, (cname, _hx, _st) in enumerate(SPECTRUM):
    # Create a subdivided cylinder along X (from 0 to 1), then deform via Shape Keys
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.026, depth=1.0, location=(0, 0, 0), rotation=(0, math.radians(90), 0))
    tube = bpy.context.view_layer.objects.active
    tube.name = f"Spec_Tube_{cname}"
    bpy.ops.object.transform_apply(rotation=True)

    # Subdivide along X cleanly using bmesh or Loop Cut? Even cleaner: build multi-ring tube directly in bmesh!
    bpy.data.objects.remove(tube, do_unlink=True)

    import bmesh
    bm = bmesh.new()
    rings = []
    n_rad = 12
    rad = 0.028
    for s in range(N_SEG + 1):
        t = s / N_SEG
        ring_v = []
        for k in range(n_rad):
            ang = (k / n_rad) * 2.0 * math.pi
            ring_v.append(bm.verts.new((t, math.cos(ang) * rad, math.sin(ang) * rad)))
        rings.append(ring_v)
    for s in range(N_SEG):
        for k in range(n_rad):
            kn = (k + 1) % n_rad
            bm.faces.new((rings[s][k], rings[s+1][k], rings[s+1][kn], rings[s][kn]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"Spec_Mesh_{cname}")
    bm.to_mesh(mesh)
    bm.free()

    tube = bpy.data.objects.new(f"Spec_Tube_{cname}", mesh)
    smooth_obj(tube)
    tube.data.materials.append(spec_mats[idx])
    link_only(tube, col_b)

    # Shape Key 1: Basis (Part A — fanned spectrum exiting right face of prism)
    sk_basis = tube.shape_key_add(name="Basis", from_mix=False)
    # Fan angles from +14 deg (Red) to -14 deg (Violet)
    fan_deg = (3 - idx) * 4.5
    fan_rad = math.radians(fan_deg)
    start_x = 0.12
    start_z = (3 - idx) * 0.042
    length = 2.35

    # Shape Key 2: BentRing (Part B — open 270 deg C-ring in XZ plane, gap at top +70..+110 deg?
    # Let's put the dark gap at the FRONT/TOP (+50 deg .. +130 deg, centered at 90 deg = top!)
    # Red is at +50 deg, Violet sweeps clockwise/counter-clockwise around bottom to +130 deg!)
    sk_ring = tube.shape_key_add(name="BentRing", from_mix=False)
    r_ring = R_RING_BASE + (3 - idx) * 0.056

    for s in range(N_SEG + 1):
        t = s / N_SEG
        # Basis: fanned ribbon
        bx = start_x + t * length * math.cos(fan_rad)
        bz = start_z + t * length * math.sin(fan_rad)
        # BentRing: sweep from +48 deg (Red) around bottom (-90 deg) to -228 deg (+132 deg, Violet) -> 276 deg arc, 84 deg gap at top!
        theta = math.radians(48.0 - t * 276.0)
        rx = r_ring * math.cos(theta)
        rz = r_ring * math.sin(theta)

        for k in range(n_rad):
            ang = (k / n_rad) * 2.0 * math.pi
            # Cross-section perpendicular to ribbon
            dy = math.cos(ang) * rad
            dz_off = math.sin(ang) * rad
            v_idx = s * n_rad + k
            sk_basis.data[v_idx].co = (bx - dz_off * math.sin(fan_rad), dy, bz + dz_off * math.cos(fan_rad))
            sk_ring.data[v_idx].co = (rx + dz_off * math.cos(theta), dy, rz + dz_off * math.sin(theta))

    # Animate Shape Key: 0.0 (1..480) -> 1.0 (680..960)
    sk_ring.value = 0.0
    sk_ring.keyframe_insert("value", frame=1)
    sk_ring.keyframe_insert("value", frame=480)
    sk_ring.value = 1.0
    sk_ring.keyframe_insert("value", frame=680)
    sk_ring.keyframe_insert("value", frame=960)

# ==========================================================
# PART B: ELECTRIC SPARKS & MAGENTA ARC CLOSING THE GAP (700..960)
# ==========================================================
import bmesh
bm_m = bmesh.new()
N_ARC = 28
n_rad_m = 14
rad_m = 0.068
rings_m = []
for s in range(N_ARC + 1):
    t = s / N_ARC
    # Closes the 84 deg top gap from +132 deg (Violet) to +48 deg (Red)
    theta = math.radians(132.0 - t * 84.0)
    cx = R_RING_BASE * math.cos(theta)
    cz = R_RING_BASE * math.sin(theta)
    rv = []
    for k in range(n_rad_m):
        ang = (k / n_rad_m) * 2.0 * math.pi
        dy = math.cos(ang) * rad_m
        dr = math.sin(ang) * rad_m
        rv.append(bm_m.verts.new((cx + dr * math.cos(theta), dy, cz + dr * math.sin(theta))))
    rings_m.append(rv)
for s in range(N_ARC):
    for k in range(n_rad_m):
        kn = (k + 1) % n_rad_m
        bm_m.faces.new((rings_m[s][k], rings_m[s+1][k], rings_m[s+1][kn], rings_m[s][kn]))
bmesh.ops.recalc_face_normals(bm_m, faces=bm_m.faces)
mesh_m = bpy.data.meshes.new("Magenta_Arc_Mesh")
bm_m.to_mesh(mesh_m)
bm_m.free()

mag_arc = bpy.data.objects.new("Hero_Magenta_Arc", mesh_m)
smooth_obj(mag_arc)
mag_arc.data.materials.append(mat_magenta)
link_only(mag_arc, col_b)

# Snap-in animation for Magenta Arc (720..820)
mag_arc.scale = (0.001, 0.001, 0.001); mag_arc.keyframe_insert("scale", frame=720)
mag_arc.scale = (1.06, 1.06, 1.06); mag_arc.keyframe_insert("scale", frame=800)
mag_arc.scale = (1.0, 1.0, 1.0); mag_arc.keyframe_insert("scale", frame=840)
key_vis(mag_arc, 720, None)

# 8 Electric Sparks shooting from Red & Violet tips across the top gap (690..800)
for idx in range(8):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.038, location=(0, 0, 0))
    sp = bpy.context.view_layer.objects.active
    sp.name = f"Magenta_Spark_{idx+1}"
    smooth_obj(sp)
    sp.data.materials.append(mat_magenta if idx % 2 == 0 else mat_white_beam)
    link_only(sp, col_b)
    from_red = (idx % 2 == 0)
    a0 = math.radians(48.0 if from_red else 132.0)
    a1 = math.radians(90.0 + ((idx - 3.5) * 3.0))
    f0 = 685 + (idx // 2) * 16
    for step in range(5):
        tt = step / 4.0
        ang = a0 + (a1 - a0) * tt
        r_jit = R_RING_BASE + (0.06 * math.sin(step * 2.1 + idx))
        sp.location = (r_jit * math.cos(ang), (idx - 3.5) * 0.025, r_jit * math.sin(ang))
        sp.keyframe_insert("location", frame=f0 + step * 10)
    key_vis(sp, f0, f0 + 46)

# ==========================================================
# DYNAMIC 3/4 CAMERA RIG (Middle 55% Safe Zone)
# ==========================================================
bpy.ops.object.empty_add(type='PLAIN_AXES', location=(0.2, 0.0, 0.0))
target = bpy.context.view_layer.objects.active
target.name = "Main_Camera_Target"
link_only(target, col_l)

cam_data = bpy.data.cameras.new("Main_Camera")
cam_data.lens = 45.0
cam_data.dof.use_dof = True
cam_data.dof.focus_object = target
cam_data.dof.aperture_fstop = 2.8
cam = bpy.data.objects.new("Main_Camera", cam_data)
link_only(cam, col_l)
scene.camera = cam

trk = cam.constraints.new('TRACK_TO')
trk.target = target
trk.track_axis = 'TRACK_NEGATIVE_Z'
trk.up_axis = 'UP_Y'

cam_keys = [
    # Part A: 3/4 orbit 45 deg around prism + glide along rainbow ribbon
    (1,   (-2.3, -4.4, 1.45), (0.10, 0.0, 0.0)),
    (240, (-0.5, -4.5, 1.25), (0.25, 0.0, 0.0)),
    (480, (1.1,  -4.3, 1.05), (0.35, 0.0, 0.0)),
    # Part B: Pull slightly to frame bent C-ring + dolly-orbit around completed wheel
    (680, (0.7,  -4.8, 0.95), (0.0,  0.0, 0.0)),
    (840, (-1.1, -4.6, 1.15), (0.0,  0.0, 0.0)),
    (960, (-1.8, -4.4, 1.30), (0.0,  0.0, 0.0)),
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

bpy.ops.wm.save_as_mainfile(filepath="/Users/mzhanif/hnf/blender/PlainSight_EP07_MagentaHero3D.blend")
print("EP07 MagentaHero3D built and saved!")
