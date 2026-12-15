"""
Build PlainSight EP09 ("You're Only Breathing Through One Nostril Right Now")
11-second (660 frames @ 60 FPS) 1080x1920 3D Hero Shot in Blender:
- AgX - Punchy, Exposure +0.25
- Lifted Midnight Navy (#101B3D sRGB -> #0B132B visual match after AgX)
- Compositor Glare (FOG_GLOW)
- Two architectural frosted-glass cylindrical tunnels side-by-side:
  - Left: Wide (r=0.56), cool-cyan (#38BDF8), fast-absorbing scent stream (Frames 1-330)
  - Right: Narrow (r=0.31 inner bore + slate sleeve), burnt-orange (#E86A33), slow-absorbing scent stream (Frames 331-660)
  - Frames 560-660: Smooth 3/4 dolly-out showing both stereo channels glowing in harmony
"""

import math
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

ROOT = Path("/Users/mzhanif/hnf/blender")
BLEND_OUT = ROOT / "PlainSight_EP09_NostrilHero3D.blend"
PREVIEW_DIR = ROOT / "render" / "previews"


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
    scene.frame_end = 660

    eevee = scene.eevee
    eevee.taa_render_samples = 24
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
    world = bpy.data.worlds.new("World_EP09_Navy")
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
    key_data.color = (1.0, 0.96, 0.92)
    key = bpy.data.objects.new("Key_Light", key_data)
    key.location = (-3.5, -4.5, 3.5)
    key.rotation_euler = (math.radians(58), 0.0, math.radians(-35))
    link_to_col(key, col)

    fill_data = bpy.data.lights.new("Fill_Light", type="AREA")
    fill_data.energy = 170.0
    fill_data.size = 6.0
    fill_data.color = (0.75, 0.88, 1.0)
    fill = bpy.data.objects.new("Fill_Light", fill_data)
    fill.location = (4.5, -3.5, -1.0)
    fill.rotation_euler = (math.radians(96), 0.0, math.radians(48))
    link_to_col(fill, col)

    rim_data = bpy.data.lights.new("Rim_Light", type="AREA")
    rim_data.energy = 260.0
    rim_data.size = 4.5
    rim_data.color = (0.95, 0.82, 0.72)
    rim = bpy.data.objects.new("Rim_Light", rim_data)
    rim.location = (0.0, 4.2, 2.2)
    rim.rotation_euler = (math.radians(-118), 0.0, math.radians(180))
    link_to_col(rim, col)


def build_tunnel(
    col: bpy.types.Collection,
    name: str,
    x_pos: float,
    outer_r: float,
    inner_r: float | None,
    length: float,
    mat_glass: bpy.types.Material,
    mat_rim: bpy.types.Material,
    mat_sleeve: bpy.types.Material | None,
    accent_hex: str,
) -> list[tuple[Vector, bpy.types.Material]]:
    """Build a frosted-glass cylindrical tunnel with beveled rims + inner micro-receptors."""
    # Outer glass cylinder (open ends)
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=64,
        radius=outer_r,
        depth=length,
        end_fill_type="NOTHING",
        location=(x_pos, 0.0, 0.0),
        rotation=(math.radians(90), 0.0, 0.0),
    )
    cyl = bpy.context.active_object
    cyl.name = f"{name}_GlassShell"
    cyl.data.materials.append(mat_glass)
    for p in cyl.data.polygons:
        p.use_smooth = True
    link_to_col(cyl, col)

    sol = cyl.modifiers.new("Solidify", "SOLIDIFY")
    sol.thickness = 0.032
    sol.offset = 1.0

    # Front and back glowing accent rim rings
    for side, y_off in [("Front", -length * 0.5), ("Back", length * 0.5)]:
        bpy.ops.mesh.primitive_torus_add(
            major_radius=outer_r + 0.015,
            minor_radius=0.022,
            major_segments=64,
            minor_segments=16,
            location=(x_pos, y_off, 0.0),
            rotation=(math.radians(90), 0.0, 0.0),
        )
        ring = bpy.context.active_object
        ring.name = f"{name}_Rim_{side}"
        ring.data.materials.append(mat_rim)
        for p in ring.data.polygons:
            p.use_smooth = True
        link_to_col(ring, col)

    bore_r = inner_r if inner_r is not None else outer_r

    # Optional inner constricting matte-slate sleeve for the narrow tunnel
    if inner_r is not None and mat_sleeve is not None:
        bm = bmesh.new()
        segs = 64
        half_l = length * 0.48
        for i in range(segs):
            a0 = i * (2.0 * math.pi / segs)
            a1 = (i + 1) * (2.0 * math.pi / segs)
            v_in_f0 = bm.verts.new((x_pos + inner_r * math.cos(a0), -half_l, inner_r * math.sin(a0)))
            v_in_f1 = bm.verts.new((x_pos + inner_r * math.cos(a1), -half_l, inner_r * math.sin(a1)))
            v_in_b0 = bm.verts.new((x_pos + inner_r * math.cos(a0), half_l, inner_r * math.sin(a0)))
            v_in_b1 = bm.verts.new((x_pos + inner_r * math.cos(a1), half_l, inner_r * math.sin(a1)))
            v_out_f0 = bm.verts.new((x_pos + (outer_r - 0.02) * math.cos(a0), -half_l, (outer_r - 0.02) * math.sin(a0)))
            v_out_f1 = bm.verts.new((x_pos + (outer_r - 0.02) * math.cos(a1), -half_l, (outer_r - 0.02) * math.sin(a1)))
            v_out_b0 = bm.verts.new((x_pos + (outer_r - 0.02) * math.cos(a0), half_l, (outer_r - 0.02) * math.sin(a0)))
            v_out_b1 = bm.verts.new((x_pos + (outer_r - 0.02) * math.cos(a1), half_l, (outer_r - 0.02) * math.sin(a1)))
            bm.faces.new((v_in_f0, v_in_f1, v_in_b1, v_in_b0))
            bm.faces.new((v_out_f0, v_out_f1, v_in_f1, v_in_f0))
            bm.faces.new((v_in_b0, v_in_b1, v_out_b1, v_out_b0))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        smesh = bpy.data.meshes.new(f"{name}_Sleeve_Mesh")
        bm.to_mesh(smesh)
        bm.free()
        sleeve = bpy.data.objects.new(f"{name}_Sleeve", smesh)
        sleeve.data.materials.append(mat_sleeve)
        for p in sleeve.data.polygons:
            p.use_smooth = True
        link_to_col(sleeve, col)

    # Micro-receptor dots lining the inner bore
    receptors: list[tuple[Vector, bpy.types.Material]] = []
    rows_y = [-1.05, -0.52, 0.0, 0.52, 1.05]
    angles = [i * (2.0 * math.pi / 8) for i in range(8)]
    for r_idx, y_val in enumerate(rows_y):
        for a_idx, ang in enumerate(angles):
            a_shift = ang + (math.pi / 8 if r_idx % 2 else 0.0)
            px = x_pos + (bore_r - 0.022) * math.cos(a_shift)
            pz = (bore_r - 0.022) * math.sin(a_shift)
            pos = Vector((px, y_val, pz))

            mat_rec = make_material(
                f"Mat_{name}_Rec_{r_idx}_{a_idx}",
                "#94A3B8",
                roughness=0.35,
                emission_hex=accent_hex,
                emission_strength=0.12,
            )
            bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.032, location=pos)
            dot = bpy.context.active_object
            dot.name = f"{name}_Rec_{r_idx}_{a_idx}"
            dot.data.materials.append(mat_rec)
            for p in dot.data.polygons:
                p.use_smooth = True
            link_to_col(dot, col)
            receptors.append((pos, mat_rec))

    return receptors


def animate_particles(
    col: bpy.types.Collection,
    x_pos: float,
    bore_r: float,
    receptors: list[tuple[Vector, bpy.types.Material]],
    hex_col: str,
    name_prefix: str,
    count: int,
    f_start: int,
    f_end: int,
    travel_frames: int,
    radius: float,
) -> None:
    """Animate glowing scent molecules traveling through the tunnel and lighting up receptors."""
    mat_p = make_material(f"Mat_{name_prefix}", hex_col, roughness=0.15, emission_hex=hex_col, emission_strength=2.9)

    for i in range(count):
        ang = (i * 2.39996) % (2.0 * math.pi)
        # Curve toward inner wall receptor
        rad_start = bore_r * 0.35
        rad_end = bore_r - 0.06
        p_start = Vector((x_pos + rad_start * math.cos(ang), -1.75, rad_start * math.sin(ang)))
        p_mid = Vector((x_pos + (rad_start + rad_end) * 0.5 * math.cos(ang), -0.15 + (i % 3) * 0.2, (rad_start + rad_end) * 0.5 * math.sin(ang)))
        y_hit = -0.8 + (i / max(1, count - 1)) * 1.8
        p_end = Vector((x_pos + rad_end * math.cos(ang), y_hit, rad_end * math.sin(ang)))

        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=radius, location=p_start)
        sp = bpy.context.active_object
        sp.name = f"{name_prefix}_{i}"
        sp.data.materials.append(mat_p)
        for p in sp.data.polygons:
            p.use_smooth = True
        link_to_col(sp, col)

        t0 = f_start + int((i / count) * (f_end - f_start - travel_frames))
        t_mid = t0 + int(travel_frames * 0.45)
        t1 = min(660, t0 + travel_frames)

        sp.scale = (0.01, 0.01, 0.01)
        sp.keyframe_insert("scale", frame=1)
        sp.keyframe_insert("scale", frame=max(1, t0 - 4))
        sp.scale = (1.0, 1.0, 1.0)
        sp.keyframe_insert("scale", frame=t0 + 4)

        sp.location = p_start
        sp.keyframe_insert("location", frame=t0)
        sp.location = p_mid
        sp.keyframe_insert("location", frame=t_mid)
        sp.location = p_end
        sp.keyframe_insert("location", frame=t1)

        # Find nearest receptor and flash it when particle arrives
        best_mat = None
        best_d = 999.0
        for r_pos, r_mat in receptors:
            d = (r_pos - p_end).length
            if d < best_d:
                best_d = d
                best_mat = r_mat
        if best_mat is not None:
            em = best_mat.node_tree.nodes.get("Principled BSDF").inputs["Emission Strength"]
            em.default_value = 0.12
            em.keyframe_insert("default_value", frame=max(1, t1 - 6))
            em.default_value = 3.1
            em.keyframe_insert("default_value", frame=t1 + 4)
            em.keyframe_insert("default_value", frame=min(660, t1 + 45))
            em.default_value = 0.6
            em.keyframe_insert("default_value", frame=min(660, t1 + 90))


def setup_camera(col: bpy.types.Collection) -> None:
    target = bpy.data.objects.new("Cam_Target", None)
    target.location = Vector((-0.78, -0.1, 0.0))
    link_to_col(target, col)

    cam_data = bpy.data.cameras.new("Main_Camera")
    cam_data.lens = 45.0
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

    # Part A (1-330): Track Left Fast Cyan Tunnel -> Part B (331-560): Glide to Right Slow Orange Tunnel -> 560-660: Dual Stereo Dolly-Out
    cam_keys = [
        (1, (-2.8, -5.0, 1.05)),
        (180, (-2.3, -4.6, 0.90)),
        (330, (-1.0, -4.7, 0.90)),
        (460, (2.2, -4.5, 0.85)),
        (550, (2.3, -4.6, 0.90)),
        (660, (0.0, -5.9, 1.35)),
    ]
    for f, loc in cam_keys:
        cam.location = loc
        cam.keyframe_insert("location", frame=f)

    tgt_keys = [
        (1, (-0.82, -0.1, 0.0)),
        (260, (-0.82, 0.0, 0.0)),
        (340, (0.0, 0.0, 0.0)),
        (460, (0.82, 0.0, 0.0)),
        (550, (0.82, 0.0, 0.0)),
        (660, (0.0, 0.0, 0.0)),
    ]
    for f, loc in tgt_keys:
        target.location = loc
        target.keyframe_insert("location", frame=f)


def main() -> None:
    clear_scene()
    setup_render()
    setup_world()

    col_cam = create_collection("00_Camera_Lighting")
    col_tunnels = create_collection("01_Airflow_Tunnels")
    col_scents = create_collection("02_Scent_Molecules")

    setup_lighting(col_cam)

    mat_glass = make_material("Mat_FrostedTunnel", "#CBD5E1", roughness=0.14, transmission=0.82, alpha=0.38)
    mat_cyan_rim = make_material("Mat_CyanRim", "#38BDF8", roughness=0.2, emission_hex="#38BDF8", emission_strength=2.2)
    mat_orange_rim = make_material("Mat_OrangeRim", "#E86A33", roughness=0.2, emission_hex="#E86A33", emission_strength=2.2)
    mat_sleeve = make_material("Mat_SlateSleeve", "#1E293B", roughness=0.55, metallic=0.15, alpha=0.72)

    rec_left = build_tunnel(
        col_tunnels, "Left_Wide", -0.85, 0.58, None, 3.0, mat_glass, mat_cyan_rim, None, "#38BDF8"
    )
    rec_right = build_tunnel(
        col_tunnels, "Right_Narrow", 0.85, 0.34, None, 3.0, mat_glass, mat_orange_rim, None, "#E86A33"
    )

    # Part A: Fast cyan scents in wide left tunnel (and continuing gently in stereo finale)
    animate_particles(
        col_scents, -0.85, 0.54, rec_left, "#38BDF8", "FastScent", count=14, f_start=15, f_end=330, travel_frames=48, radius=0.055
    )
    animate_particles(
        col_scents, -0.85, 0.54, rec_left, "#38BDF8", "StereoFast", count=5, f_start=540, f_end=660, travel_frames=45, radius=0.050
    )

    # Part B: Slow burnt-orange scents in narrow right tunnel
    animate_particles(
        col_scents, 0.85, 0.30, rec_right, "#E85A1B", "SlowScent", count=10, f_start=320, f_end=650, travel_frames=120, radius=0.044
    )

    setup_camera(col_cam)

    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_OUT))
    print(f"Saved -> {BLEND_OUT}")

    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    scene = bpy.context.scene
    scene.render.image_settings.file_format = "PNG"
    for f in (180, 520, 650):
        scene.frame_set(f)
        out_png = PREVIEW_DIR / f"ep09_{f}.png"
        scene.render.filepath = str(out_png)
        bpy.ops.render.render(write_still=True)
        print(f"Rendered preview -> {out_png}")


if __name__ == "__main__":
    main()
