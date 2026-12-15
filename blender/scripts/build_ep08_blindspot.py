"""
Build PlainSight EP08 ("You Have a Literal Hole in Your Vision Right Now")
14-second (840 frames @ 60 FPS) 1080x1920 3D Hero Shot in Blender:
- AgX - Punchy, Exposure +0.25
- Lifted Midnight Navy (#101B3D sRGB -> #0B132B visual match after AgX)
- Compositor Glare (FOG_GLOW)
- Part A (Frames 1-480): Smooth Polar Curved Retina Bowl facing camera (-Y),
  Hex Micro-Sensors, Optic Nerve exiting backward (+Y), Light Rays + Hero Beam plunging into gap
- Part B (Frames 481-840): Saturated Burnt-Orange Geometric Wireframe Auto-Fill Patch
"""

import math
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

ROOT = Path("/Users/mzhanif/hnf/blender")
BLEND_OUT = ROOT / "PlainSight_EP08_BlindSpotHero3D.blend"
PREVIEW_DIR = ROOT / "render" / "previews"
VIDEO_OUT = ROOT / "render" / "PlainSight_EP08_Hero3D.mp4"


def srgb_to_linear(hex_str: str) -> tuple[float, float, float]:
    h = hex_str.lstrip("#")
    r, g, b = (int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4))

    def conv(c: float) -> float:
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return (conv(r), conv(g), conv(b))


def clear_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_render() -> None:
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 1080
    scene.render.resolution_y = 1920
    scene.render.resolution_percentage = 100
    scene.render.fps = 60
    scene.frame_start = 1
    scene.frame_end = 840

    eevee = scene.eevee
    eevee.taa_render_samples = 48
    if hasattr(eevee, "use_raytracing"):
        eevee.use_raytracing = True
    if hasattr(eevee, "use_gtao"):
        eevee.use_gtao = True
    if hasattr(eevee, "use_shadows"):
        eevee.use_shadows = True

    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Punchy"
    scene.view_settings.exposure = 0.25
    scene.view_settings.gamma = 1.0

    scene.use_nodes = True
    tree = getattr(scene, "node_tree", None) or getattr(scene, "compositing_node_group", None)
    if tree is not None:
        tree.nodes.clear()
        rl = tree.nodes.new("CompositorNodeRLayers")
        glare = tree.nodes.new("CompositorNodeGlare")
        glare.glare_type = "FOG_GLOW"
        glare.quality = "HIGH"
        glare.threshold = 1.0
        glare.mix = -0.65
        glare.size = 7
        comp = tree.nodes.new("CompositorNodeComposite")
        tree.links.new(rl.outputs["Image"], glare.inputs["Image"])
        tree.links.new(glare.outputs["Image"], comp.inputs["Image"])


def setup_world() -> None:
    world = bpy.data.worlds.new("World_EP08_Navy")
    bpy.context.scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()

    lp = nt.nodes.new("ShaderNodeLightPath")
    bg_cam = nt.nodes.new("ShaderNodeBackground")
    r, g, b = srgb_to_linear("#101B3D")
    bg_cam.inputs["Color"].default_value = (r, g, b, 1.0)
    bg_cam.inputs["Strength"].default_value = 1.0

    bg_env = nt.nodes.new("ShaderNodeBackground")
    er, eg, eb = srgb_to_linear("#091024")
    bg_env.inputs["Color"].default_value = (er, eg, eb, 1.0)
    bg_env.inputs["Strength"].default_value = 0.50

    mix = nt.nodes.new("ShaderNodeMixShader")
    out = nt.nodes.new("ShaderNodeOutputWorld")
    nt.links.new(lp.outputs["Is Camera Ray"], mix.inputs["Fac"])
    nt.links.new(bg_env.outputs["Background"], mix.inputs[1])
    nt.links.new(bg_cam.outputs["Background"], mix.inputs[2])
    nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])


def make_material(
    name: str,
    hex_color: str,
    roughness: float = 0.5,
    metallic: float = 0.0,
    transmission: float = 0.0,
    emission_hex: str | None = None,
    emission_strength: float = 0.0,
    alpha: float = 1.0,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    r, g, b = srgb_to_linear(hex_color)
    bsdf.inputs["Base Color"].default_value = (r, g, b, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Transmission Weight" in bsdf.inputs:
        bsdf.inputs["Transmission Weight"].default_value = transmission
    if "Alpha" in bsdf.inputs:
        bsdf.inputs["Alpha"].default_value = alpha
    if emission_hex:
        er, eg, eb = srgb_to_linear(emission_hex)
        bsdf.inputs["Emission Color"].default_value = (er, eg, eb, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    if alpha < 1.0:
        if hasattr(mat, "surface_render_method"):
            mat.surface_render_method = "BLENDED"
        elif hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND"
    return mat


def set_bezier(obj_or_data) -> None:
    if not obj_or_data.animation_data or not obj_or_data.animation_data.action:
        return
    act = obj_or_data.animation_data.action
    fcurves = getattr(act, "fcurves", None)
    if fcurves is None and hasattr(act, "layers"):
        fcurves = []
        for layer in act.layers:
            for strip in getattr(layer, "strips", []):
                if hasattr(strip, "channelbag") and getattr(obj_or_data.animation_data, "action_slot", None):
                    cb = strip.channelbag(obj_or_data.animation_data.action_slot)
                    if cb:
                        fcurves.extend(cb.fcurves)
    if not fcurves:
        return
    for fc in fcurves:
        for kp in fc.keyframe_points:
            kp.interpolation = "BEZIER"
            kp.handle_left_type = "AUTO_CLAMPED"
            kp.handle_right_type = "AUTO_CLAMPED"


def create_collection(name: str) -> bpy.types.Collection:
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    return col


def link_to_col(obj: bpy.types.Object, col: bpy.types.Collection) -> None:
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)


def setup_lighting(col: bpy.types.Collection) -> None:
    key_data = bpy.data.lights.new("Key_Light", type="AREA")
    key_data.energy = 380.0
    key_data.size = 5.0
    key_data.color = (1.0, 0.95, 0.90)
    key = bpy.data.objects.new("Key_Light", key_data)
    key.location = (-3.5, -4.5, 3.0)
    key.rotation_euler = (math.radians(58), 0.0, math.radians(-35))
    link_to_col(key, col)

    fill_data = bpy.data.lights.new("Fill_Light", type="AREA")
    fill_data.energy = 150.0
    fill_data.size = 6.0
    fill_data.color = (0.78, 0.88, 1.0)
    fill = bpy.data.objects.new("Fill_Light", fill_data)
    fill.location = (4.5, -3.5, -1.2)
    fill.rotation_euler = (math.radians(98), 0.0, math.radians(48))
    link_to_col(fill, col)

    rim_data = bpy.data.lights.new("Rim_Light", type="AREA")
    rim_data.energy = 280.0
    rim_data.size = 4.0
    rim_data.color = srgb_to_linear("#E86A33")
    rim = bpy.data.objects.new("Rim_Light", rim_data)
    rim.location = (2.2, 3.8, 1.8)
    rim.rotation_euler = (math.radians(-115), 0.0, math.radians(150))
    link_to_col(rim, col)


def sphere_point(u: float, v: float, radius: float = 2.4) -> Vector:
    """Concave spherical bowl whose inner cup faces -Y (toward the camera)."""
    r2 = u * u + v * v
    max_r = radius * 0.92
    if r2 > max_r * max_r:
        scale = max_r / math.sqrt(r2)
        u *= scale
        v *= scale
        r2 = u * u + v * v
    # Edges curve forward (-Y), center is at y=0, so inner surface faces -Y
    y = -(radius - math.sqrt(max(0.001, radius * radius - r2)))
    return Vector((u, y, v))


def sphere_normal(u: float, v: float, radius: float = 2.4) -> Vector:
    """Inward normal pointing toward center of sphere (0, -radius, 0)."""
    p = sphere_point(u, v, radius)
    return (Vector((0.0, -radius, 0.0)) - p).normalized()


def build_retina_bowl(
    col: bpy.types.Collection,
    mat_bowl: bpy.types.Material,
    mat_rim: bpy.types.Material,
    gap_u: float = 0.28,
    gap_v: float = -0.04,
    gap_r: float = 0.27,
    bowl_radius: float = 2.4,
    outer_r: float = 1.15,
) -> bpy.types.Object:
    """Build a razor-smooth polar circular Retina Bowl with a clean boolean blind-spot cutout."""
    bm = bmesh.new()
    rings = 32
    segs = 96

    # Center vertex
    center_v = bm.verts.new(sphere_point(0.0, 0.0, bowl_radius))
    ring_verts = []
    for r_i in range(1, rings + 1):
        rr = outer_r * (r_i / rings)
        row = []
        for s_i in range(segs):
            ang = s_i * (2.0 * math.pi / segs)
            u = rr * math.cos(ang)
            v = rr * math.sin(ang)
            row.append(bm.verts.new(sphere_point(u, v, bowl_radius)))
        ring_verts.append(row)

    # Inner fan
    for s_i in range(segs):
        s_next = (s_i + 1) % segs
        bm.faces.new((center_v, ring_verts[0][s_i], ring_verts[0][s_next]))

    # Quad rings
    for r_i in range(rings - 1):
        for s_i in range(segs):
            s_next = (s_i + 1) % segs
            bm.faces.new((
                ring_verts[r_i][s_i],
                ring_verts[r_i + 1][s_i],
                ring_verts[r_i + 1][s_next],
                ring_verts[r_i][s_next],
            ))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("Retina_Bowl_Mesh")
    bm.to_mesh(mesh)
    bm.free()

    bowl = bpy.data.objects.new("Retina_Bowl", mesh)
    bowl.data.materials.append(mat_bowl)
    for p in bowl.data.polygons:
        p.use_smooth = True
    link_to_col(bowl, col)

    sol = bowl.modifiers.new("Solidify", "SOLIDIFY")
    sol.thickness = 0.065
    sol.offset = 1.0  # Extrude backward (+Y)

    # Smooth cylinder cutter for the blind-spot void hole
    gap_center = sphere_point(gap_u, gap_v, bowl_radius)
    gap_norm = sphere_normal(gap_u, gap_v, bowl_radius)
    rot_q = Vector((0, 0, 1)).rotation_difference(gap_norm)

    bpy.ops.mesh.primitive_cylinder_add(
        vertices=64,
        radius=gap_r,
        depth=1.2,
        location=gap_center,
    )
    cutter = bpy.context.active_object
    cutter.name = "BlindSpot_Cutter"
    cutter.rotation_mode = "QUATERNION"
    cutter.rotation_quaternion = rot_q
    cutter.hide_render = True
    cutter.hide_viewport = True
    link_to_col(cutter, col)

    bool_mod = bowl.modifiers.new("BlindSpot_Cut", "BOOLEAN")
    bool_mod.operation = "DIFFERENCE"
    bool_mod.object = cutter

    # Sleek outer rim torus
    rim_pt = sphere_point(outer_r, 0.0, bowl_radius)
    bpy.ops.mesh.primitive_torus_add(
        major_radius=outer_r,
        minor_radius=0.022,
        major_segments=96,
        minor_segments=16,
        location=(0.0, rim_pt.y, 0.0),
        rotation=(math.radians(90), 0.0, 0.0),
    )
    outer_torus = bpy.context.active_object
    outer_torus.name = "Retina_OuterRim"
    outer_torus.data.materials.append(mat_rim)
    for p in outer_torus.data.polygons:
        p.use_smooth = True
    link_to_col(outer_torus, col)

    # Clean dark-slate collar ring around the blind-spot cutout
    bpy.ops.mesh.primitive_torus_add(
        major_radius=gap_r + 0.008,
        minor_radius=0.018,
        major_segments=64,
        minor_segments=16,
        location=gap_center + gap_norm * 0.004,
    )
    collar = bpy.context.active_object
    collar.name = "BlindSpot_Collar"
    collar.rotation_mode = "QUATERNION"
    collar.rotation_quaternion = rot_q
    collar.data.materials.append(mat_rim)
    for p in collar.data.polygons:
        p.use_smooth = True
    link_to_col(collar, col)

    return bowl


def build_optic_nerve(
    col: bpy.types.Collection,
    mat_nerve: bpy.types.Material,
    gap_u: float = 0.28,
    gap_v: float = -0.04,
    bowl_radius: float = 2.4,
) -> None:
    """Create sleek bundled optic nerve cables exiting backward (+Y) behind the retina."""
    gap_center = sphere_point(gap_u, gap_v, bowl_radius)
    gap_norm = sphere_normal(gap_u, gap_v, bowl_radius)
    out_dir = -gap_norm  # Points backward (+Y) away from camera

    offsets = [(0.0, 0.0, 0.075)]
    for i in range(6):
        ang = i * math.pi / 3.0
        offsets.append((0.125 * math.cos(ang), 0.125 * math.sin(ang), 0.046))

    rot_q = Vector((0, 0, 1)).rotation_difference(gap_norm)
    for idx, (ox, oz, rad) in enumerate(offsets):
        local_off = rot_q @ Vector((ox, oz, 0.0))
        start = gap_center + local_off + out_dir * 0.06
        mid1 = start + out_dir * 0.65 + Vector((0.06 * ox, 0.0, -0.06))
        mid2 = start + out_dir * 1.35 + Vector((0.25, 0.15, -0.22))
        end = start + out_dir * 2.2 + Vector((0.55, 0.30, -0.42))

        curve_data = bpy.data.curves.new(f"OpticNerve_{idx}", type="CURVE")
        curve_data.dimensions = "3D"
        curve_data.bevel_depth = rad
        curve_data.bevel_resolution = 6
        spline = curve_data.splines.new("BEZIER")
        pts = [start, mid1, mid2, end]
        spline.bezier_points.add(len(pts) - 1)
        for i, pt in enumerate(pts):
            bp = spline.bezier_points[i]
            bp.co = pt
            bp.handle_left_type = "AUTO"
            bp.handle_right_type = "AUTO"

        obj = bpy.data.objects.new(f"OpticNerve_{idx}", curve_data)
        obj.data.materials.append(mat_nerve)
        link_to_col(obj, col)


def build_hex_sensors(
    col: bpy.types.Collection,
    gap_u: float = 0.28,
    gap_v: float = -0.04,
    gap_r: float = 0.27,
    bowl_radius: float = 2.4,
    outer_r: float = 1.15,
) -> list[tuple[Vector, bpy.types.Material]]:
    """Place hexagonal micro-sensor tiles on the inner concave retina surface."""
    sensors = []
    spacing = 0.175
    dx = spacing
    dz = spacing * math.sqrt(3) / 2.0

    hit_targets = [
        (-0.48, 0.36),
        (-0.15, 0.48),
        (-0.54, -0.15),
        (-0.18, -0.40),
        (0.02, 0.14),
        (0.66, 0.28),
        (0.72, -0.22),
        (0.32, 0.52),
    ]

    bm_idle = bmesh.new()
    idx = 0
    for row in range(-7, 8):
        for col_i in range(-7, 8):
            u = col_i * dx + (0.5 * dx if row % 2 else 0.0)
            v = row * dz
            if math.hypot(u, v) > outer_r - 0.10:
                continue
            if math.hypot(u - gap_u, v - gap_v) < gap_r + 0.08:
                continue

            center = sphere_point(u, v, bowl_radius)
            norm = sphere_normal(u, v, bowl_radius)
            rot_m = Vector((0, 0, 1)).rotation_difference(norm).to_matrix().to_4x4()
            pos = center + norm * 0.010

            is_hit = any(math.hypot(u - tu, v - tv) < 0.11 for (tu, tv) in hit_targets)
            if is_hit:
                mat = make_material(
                    f"Mat_SensorHit_{idx}",
                    "#FAF8F5",
                    roughness=0.25,
                    emission_hex="#E85A1B",
                    emission_strength=0.15,
                )
                bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.056, depth=0.012, location=pos)
                tile = bpy.context.active_object
                tile.name = f"SensorHit_{idx}"
                tile.rotation_mode = "QUATERNION"
                tile.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(norm)
                tile.data.materials.append(mat)
                link_to_col(tile, col)
                sensors.append((Vector((u, v, 0.0)), mat))
                idx += 1
            else:
                mat_cyl = Matrix.Translation(pos) @ rot_m
                bmesh.ops.create_cone(
                    bm_idle,
                    cap_ends=True,
                    cap_tris=False,
                    segments=6,
                    radius1=0.054,
                    radius2=0.054,
                    depth=0.010,
                    matrix=mat_cyl,
                )

    mesh_idle = bpy.data.meshes.new("Hex_Sensors_Idle")
    bm_idle.to_mesh(mesh_idle)
    bm_idle.free()
    idle_obj = bpy.data.objects.new("Hex_Sensors_Idle", mesh_idle)
    mat_idle = make_material("Mat_SensorIdle", "#94A3B8", roughness=0.45, emission_hex="#64748B", emission_strength=0.22)
    idle_obj.data.materials.append(mat_idle)
    link_to_col(idle_obj, col)

    return sensors


def animate_light_rays(
    col: bpy.types.Collection,
    sensors: list[tuple[Vector, bpy.types.Material]],
    gap_u: float = 0.28,
    gap_v: float = -0.04,
    bowl_radius: float = 2.4,
) -> None:
    """Animate light rays flying from -Y into the concave retina + hero orange beam plunging through gap."""
    mat_white = make_material("Mat_RayWhite", "#FAF8F5", roughness=0.15, emission_hex="#FAF8F5", emission_strength=2.6)
    mat_orange = make_material("Mat_RayOrange", "#E85A1B", roughness=0.15, emission_hex="#E85A1B", emission_strength=2.8)

    ray_targets = [
        (-0.48, 0.36, False),
        (-0.15, 0.48, True),
        (-0.54, -0.15, True),
        (-0.18, -0.40, False),
        (0.02, 0.14, True),
        (0.66, 0.28, False),
        (0.72, -0.22, True),
        (0.32, 0.52, False),
    ]

    origin_base = Vector((-0.35, -3.6, 0.20))

    for idx, (tu, tv, is_orange) in enumerate(ray_targets):
        hit_pt = sphere_point(tu, tv, bowl_radius)
        start_pt = origin_base + Vector((tu * 0.45, 0.0, tv * 0.45))

        curve_data = bpy.data.curves.new(f"LightRay_{idx}", type="CURVE")
        curve_data.dimensions = "3D"
        curve_data.bevel_depth = 0.013
        curve_data.bevel_resolution = 4
        spline = curve_data.splines.new("POLY")
        spline.points.add(1)
        spline.points[0].co = (*start_pt, 1.0)
        spline.points[1].co = (*hit_pt, 1.0)

        obj = bpy.data.objects.new(f"LightRay_{idx}", curve_data)
        obj.data.materials.append(mat_orange if is_orange else mat_white)
        link_to_col(obj, col)

        f_start = 25 + idx * 14
        f_hit = f_start + 75
        curve_data.bevel_factor_start = 0.0
        curve_data.bevel_factor_end = 0.0
        curve_data.keyframe_insert("bevel_factor_end", frame=1)
        curve_data.keyframe_insert("bevel_factor_end", frame=f_start)
        curve_data.bevel_factor_end = 1.0
        curve_data.keyframe_insert("bevel_factor_end", frame=f_hit)
        curve_data.keyframe_insert("bevel_factor_end", frame=390)

        curve_data.bevel_factor_start = 0.0
        curve_data.keyframe_insert("bevel_factor_start", frame=360)
        curve_data.bevel_factor_start = 1.0
        curve_data.keyframe_insert("bevel_factor_start", frame=455)
        set_bezier(curve_data)

    for _, mat in sensors:
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        em = bsdf.inputs["Emission Strength"]
        em.default_value = 0.15
        em.keyframe_insert("default_value", frame=95)
        em.default_value = 2.4
        em.keyframe_insert("default_value", frame=165)
        em.keyframe_insert("default_value", frame=360)
        em.default_value = 0.35
        em.keyframe_insert("default_value", frame=470)

    # HERO CENTER BEAM: plunges straight into the circular blind-spot gap & behind into darkness!
    gap_pt = sphere_point(gap_u, gap_v, bowl_radius)
    gap_norm = sphere_normal(gap_u, gap_v, bowl_radius)
    hero_start = origin_base + Vector((gap_u * 0.40, 0.0, gap_v * 0.40))
    hero_end = gap_pt - gap_norm * 2.4

    h_curve = bpy.data.curves.new("Hero_BlindSpot_Beam", type="CURVE")
    h_curve.dimensions = "3D"
    h_curve.bevel_depth = 0.024
    h_curve.bevel_resolution = 6
    h_spline = h_curve.splines.new("POLY")
    h_spline.points.add(2)
    h_spline.points[0].co = (*hero_start, 1.0)
    h_spline.points[1].co = (*gap_pt, 1.0)
    h_spline.points[2].co = (*hero_end, 1.0)

    h_obj = bpy.data.objects.new("Hero_BlindSpot_Beam", h_curve)
    h_obj.data.materials.append(mat_orange)
    link_to_col(h_obj, col)

    h_curve.bevel_factor_start = 0.0
    h_curve.bevel_factor_end = 0.0
    h_curve.keyframe_insert("bevel_factor_end", frame=110)
    h_curve.bevel_factor_end = 0.55
    h_curve.keyframe_insert("bevel_factor_end", frame=200)
    h_curve.bevel_factor_end = 1.0
    h_curve.keyframe_insert("bevel_factor_end", frame=290)
    h_curve.keyframe_insert("bevel_factor_end", frame=440)

    h_curve.bevel_factor_start = 0.0
    h_curve.keyframe_insert("bevel_factor_start", frame=380)
    h_curve.bevel_factor_start = 1.0
    h_curve.keyframe_insert("bevel_factor_start", frame=475)
    set_bezier(h_curve)


def build_autofill_patch(
    col: bpy.types.Collection,
    gap_u: float = 0.28,
    gap_v: float = -0.04,
    gap_r: float = 0.27,
    bowl_radius: float = 2.4,
) -> None:
    """Part B (Frames 481-840): Saturated burnt-orange geometric wireframe strands + patched surface."""
    mat_wire = make_material("Mat_AutoFill_Wire", "#E85A1B", roughness=0.2, emission_hex="#E85A1B", emission_strength=2.9)
    mat_patch = make_material(
        "Mat_AutoFill_Surface",
        "#E85A1B",
        roughness=0.25,
        transmission=0.25,
        emission_hex="#E85A1B",
        emission_strength=1.1,
        alpha=0.55,
    )

    num_spokes = 12
    for i in range(num_spokes):
        ang = i * (2.0 * math.pi / num_spokes)
        u_edge = gap_u + (gap_r + 0.015) * math.cos(ang)
        v_edge = gap_v + (gap_r + 0.015) * math.sin(ang)
        u_opp = gap_u - (gap_r + 0.015) * math.cos(ang)
        v_opp = gap_v - (gap_r + 0.015) * math.sin(ang)

        p0 = sphere_point(u_edge, v_edge, bowl_radius)
        p1 = sphere_point(gap_u, gap_v, bowl_radius)
        p2 = sphere_point(u_opp, v_opp, bowl_radius)

        c_data = bpy.data.curves.new(f"Patch_Spoke_{i}", type="CURVE")
        c_data.dimensions = "3D"
        c_data.bevel_depth = 0.0085
        c_data.bevel_resolution = 4
        sp = c_data.splines.new("BEZIER")
        sp.bezier_points.add(2)
        for j, pt in enumerate([p0, p1, p2]):
            sp.bezier_points[j].co = pt
            sp.bezier_points[j].handle_left_type = "AUTO"
            sp.bezier_points[j].handle_right_type = "AUTO"

        obj = bpy.data.objects.new(f"Patch_Spoke_{i}", c_data)
        obj.data.materials.append(mat_wire)
        link_to_col(obj, col)

        f0 = 490 + (i % 6) * 14
        c_data.bevel_factor_end = 0.0
        c_data.keyframe_insert("bevel_factor_end", frame=1)
        c_data.keyframe_insert("bevel_factor_end", frame=f0)
        c_data.bevel_factor_end = 1.0
        c_data.keyframe_insert("bevel_factor_end", frame=f0 + 95)
        set_bezier(c_data)

    for r_idx, frac in enumerate([0.78, 0.50, 0.24]):
        rr = gap_r * frac
        c_data = bpy.data.curves.new(f"Patch_Ring_{r_idx}", type="CURVE")
        c_data.dimensions = "3D"
        c_data.bevel_depth = 0.009
        c_data.bevel_resolution = 4
        sp = c_data.splines.new("POLY")
        segs = 32
        sp.points.add(segs)
        for s in range(segs + 1):
            ang = s * (2.0 * math.pi / segs)
            pt = sphere_point(gap_u + rr * math.cos(ang), gap_v + rr * math.sin(ang), bowl_radius)
            sp.points[s].co = (*pt, 1.0)

        obj = bpy.data.objects.new(f"Patch_Ring_{r_idx}", c_data)
        obj.data.materials.append(mat_wire)
        link_to_col(obj, col)

        f0 = 560 + r_idx * 35
        c_data.bevel_factor_end = 0.0
        c_data.keyframe_insert("bevel_factor_end", frame=1)
        c_data.keyframe_insert("bevel_factor_end", frame=f0)
        c_data.bevel_factor_end = 1.0
        c_data.keyframe_insert("bevel_factor_end", frame=f0 + 90)
        set_bezier(c_data)

    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=24, y_segments=24, size=gap_r + 0.01)
    rm = [f for f in bm.faces if math.hypot(f.calc_center_median().x, f.calc_center_median().y) > gap_r + 0.005]
    bmesh.ops.delete(bm, geom=rm, context="FACES")
    for v in bm.verts:
        v.co = sphere_point(gap_u + v.co.x, gap_v + v.co.y, bowl_radius)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    pmesh = bpy.data.meshes.new("AutoFill_Patch_Mesh")
    bm.to_mesh(pmesh)
    bm.free()

    patch_obj = bpy.data.objects.new("AutoFill_Patch_Surface", pmesh)
    patch_obj.data.materials.append(mat_patch)
    for p in patch_obj.data.polygons:
        p.use_smooth = True
    link_to_col(patch_obj, col)

    bsdf = mat_patch.node_tree.nodes.get("Principled BSDF")
    alpha_in = bsdf.inputs["Alpha"]
    em_in = bsdf.inputs["Emission Strength"]

    alpha_in.default_value = 0.0
    em_in.default_value = 0.0
    alpha_in.keyframe_insert("default_value", frame=1)
    alpha_in.keyframe_insert("default_value", frame=630)
    em_in.keyframe_insert("default_value", frame=1)
    em_in.keyframe_insert("default_value", frame=630)

    alpha_in.default_value = 0.60
    em_in.default_value = 1.25
    alpha_in.keyframe_insert("default_value", frame=740)
    em_in.keyframe_insert("default_value", frame=740)

    em_in.default_value = 1.65
    em_in.keyframe_insert("default_value", frame=790)
    em_in.default_value = 1.2
    em_in.keyframe_insert("default_value", frame=840)


def setup_camera(col: bpy.types.Collection, focus_pt: Vector) -> bpy.types.Object:
    target = bpy.data.objects.new("Cam_Target", None)
    target.location = Vector((0.05, -0.10, 0.0))
    link_to_col(target, col)

    cam_data = bpy.data.cameras.new("Main_Camera")
    cam_data.lens = 42.0
    cam_data.dof.use_dof = True
    cam_data.dof.focus_object = target
    cam_data.dof.aperture_fstop = 2.8

    cam = bpy.data.objects.new("Main_Camera", cam_data)
    link_to_col(cam, col)
    bpy.context.scene.camera = cam

    con = cam.constraints.new("TRACK_TO")
    con.target = target
    con.track_axis = "TRACK_NEGATIVE_Z"
    con.up_axis = "UP_Y"

    # Framed inside middle 55% safe zone, dynamic 3/4 orbit
    keyframes = [
        (1, (-3.9, -4.8, 1.15)),
        (260, (-2.8, -4.1, 0.72)),
        (480, (-2.0, -3.7, 0.42)),
        (720, (-2.9, -4.4, 0.85)),
        (840, (-3.4, -4.7, 1.00)),
    ]
    for f, loc in keyframes:
        cam.location = loc
        cam.keyframe_insert("location", frame=f)
    set_bezier(cam)

    target.location = Vector((0.02, -0.10, 0.0))
    target.keyframe_insert("location", frame=1)
    target.location = focus_pt * 0.7
    target.keyframe_insert("location", frame=260)
    target.keyframe_insert("location", frame=680)
    target.location = Vector((0.05, -0.10, 0.0))
    target.keyframe_insert("location", frame=840)
    set_bezier(target)

    return cam


def main() -> None:
    clear_scene()
    setup_render()
    setup_world()

    col_cam = create_collection("00_Camera_Lighting")
    col_retina = create_collection("01_Retina_Gap")
    col_rays = create_collection("02_Light_Rays")
    col_patch = create_collection("03_AutoFill_Patch")

    setup_lighting(col_cam)

    mat_bowl = make_material("Mat_RetinaBowl", "#CBD5E1", roughness=0.24, transmission=0.35, alpha=0.88)
    mat_rim = make_material("Mat_SlateCollar", "#1E293B", roughness=0.50, metallic=0.25)
    mat_nerve = make_material("Mat_OpticNerve", "#1E293B", roughness=0.45, metallic=0.20)

    gap_u, gap_v, gap_r, bowl_radius, outer_r = 0.28, -0.04, 0.27, 2.4, 1.15
    build_retina_bowl(col_retina, mat_bowl, mat_rim, gap_u, gap_v, gap_r, bowl_radius, outer_r)
    build_optic_nerve(col_retina, mat_nerve, gap_u, gap_v, bowl_radius)
    sensors = build_hex_sensors(col_retina, gap_u, gap_v, gap_r, bowl_radius, outer_r)
    animate_light_rays(col_rays, sensors, gap_u, gap_v, bowl_radius)
    build_autofill_patch(col_patch, gap_u, gap_v, gap_r, bowl_radius)

    gap_center = sphere_point(gap_u, gap_v, bowl_radius)
    setup_camera(col_cam, gap_center)

    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_OUT))
    print(f"Saved -> {BLEND_OUT}")

    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    scene = bpy.context.scene
    scene.render.image_settings.file_format = "PNG"
    for f in (260, 720):
        scene.frame_set(f)
        out_png = PREVIEW_DIR / f"ep08_{f}.png"
        scene.render.filepath = str(out_png)
        bpy.ops.render.render(write_still=True)
        print(f"Rendered preview -> {out_png}")


if __name__ == "__main__":
    main()
