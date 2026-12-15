"""
Build PlainSight EP10 ("Why Time Feels Faster as You Get Older")
12-second (720 frames @ 60 FPS) 1080x1920 3D Hero Shot in Blender:
- AgX - Punchy, Exposure +0.25
- Lifted Midnight Navy (#101B3D sRGB -> #0B132B visual match after AgX)
- Compositor Glare (FOG_GLOW)
- Part A (Frames 1-300): 8 vibrant beveled memory blocks spaced wide along glass timeline rail
- Part B (Frames 301-600): Colors drain to muted slate (#475569) + compression plates squeeze blocks into dense .zip stack
- Part C (Frames 601-720): Radiant burnt-orange novelty block drops onto rail with warm expanding shockwave ripple
"""

import math
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path("/Users/mzhanif/hnf/blender")
BLEND_OUT = ROOT / "PlainSight_EP10_TimeHero3D.blend"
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
    scene.frame_end = 720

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
    world = bpy.data.worlds.new("World_EP10_Navy")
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
    roughness: float = 0.4,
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
    fill_data.energy = 160.0
    fill_data.size = 6.0
    fill_data.color = (0.75, 0.88, 1.0)
    fill = bpy.data.objects.new("Fill_Light", fill_data)
    fill.location = (4.5, -3.5, -1.0)
    fill.rotation_euler = (math.radians(96), 0.0, math.radians(48))
    link_to_col(fill, col)

    rim_data = bpy.data.lights.new("Rim_Light", type="AREA")
    rim_data.energy = 260.0
    rim_data.size = 4.5
    rim_data.color = srgb_to_linear("#E86A33")
    rim = bpy.data.objects.new("Rim_Light", rim_data)
    rim.location = (0.0, 4.2, 2.2)
    rim.rotation_euler = (math.radians(-118), 0.0, math.radians(180))
    link_to_col(rim, col)


def add_beveled_box(name: str, size_xyz: tuple[float, float, float], loc: Vector, mat: bpy.types.Material, col: bpy.types.Collection) -> bpy.types.Object:
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size_xyz
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bev = obj.modifiers.new("Bevel", "BEVEL")
    bev.width = 0.028
    bev.segments = 4
    for p in obj.data.polygons:
        p.use_smooth = True
    obj.data.materials.append(mat)
    link_to_col(obj, col)
    return obj


def build_timeline_and_blocks(col_rail: bpy.types.Collection, col_blocks: bpy.types.Collection) -> None:
    # Glowing translucent glass timeline rail
    mat_rail = make_material("Mat_TimelineRail", "#CBD5E1", roughness=0.14, transmission=0.78, emission_hex="#94A3B8", emission_strength=0.45, alpha=0.55)
    add_beveled_box("Timeline_Rail", (5.8, 0.14, 0.06), Vector((0.0, 0.0, -0.45)), mat_rail, col_rail)

    # 8 distinct beveled memory blocks (varied heights, widths, colors)
    palette = [
        ("#E85A1B", 2.7, 0.28, 0.72),
        ("#FAF8F5", 2.1, 0.24, 0.56),
        ("#38BDF8", 2.6, 0.30, 0.92),
        ("#E85A1B", 2.8, 0.26, 0.64),
        ("#38BDF8", 2.5, 0.32, 1.02),
        ("#FAF8F5", 2.1, 0.24, 0.60),
        ("#E85A1B", 2.7, 0.29, 0.84),
        ("#38BDF8", 2.6, 0.25, 0.68),
    ]
    slate_rgb = srgb_to_linear("#475569")

    for i, (hex_col, em_str, w_x, h_z) in enumerate(palette):
        x_wide = -2.1 + i * 0.60
        x_packed = -0.245 + i * 0.070
        x_nudged = x_packed - 0.14

        mat = make_material(f"Mat_Block_{i}", hex_col, roughness=0.35, emission_hex=hex_col, emission_strength=em_str)
        blk = add_beveled_box(f"Memory_Block_{i}", (w_x, 0.44, h_z), Vector((x_wide, 0.0, -0.42 + h_z * 0.5)), mat, col_blocks)

        # Color & emission drain at frame 300 -> 375
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        bc = bsdf.inputs["Base Color"]
        ec = bsdf.inputs["Emission Color"]
        es = bsdf.inputs["Emission Strength"]

        bc.keyframe_insert("default_value", frame=1)
        bc.keyframe_insert("default_value", frame=300)
        ec.keyframe_insert("default_value", frame=1)
        ec.keyframe_insert("default_value", frame=300)
        es.keyframe_insert("default_value", frame=1)
        es.keyframe_insert("default_value", frame=300)

        bc.default_value = (*slate_rgb, 1.0)
        ec.default_value = (*slate_rgb, 1.0)
        es.default_value = 0.25
        bc.keyframe_insert("default_value", frame=375)
        ec.keyframe_insert("default_value", frame=375)
        es.keyframe_insert("default_value", frame=375)

        # Position & X-scale compression at frame 350 -> 510, then slight nudge left at 640 -> 690
        blk.location.x = x_wide
        blk.scale.x = 1.0
        blk.keyframe_insert("location", frame=1)
        blk.keyframe_insert("location", frame=340)
        blk.keyframe_insert("scale", frame=1)
        blk.keyframe_insert("scale", frame=340)

        blk.location.x = x_packed
        blk.scale.x = 0.22
        blk.keyframe_insert("location", frame=510)
        blk.keyframe_insert("scale", frame=510)
        blk.keyframe_insert("location", frame=635)

        blk.location.x = x_nudged
        blk.keyframe_insert("location", frame=690)

    # Compression plates sliding inward from both sides (Frames 320 -> 510)
    mat_plate = make_material("Mat_CompPlate", "#CBD5E1", roughness=0.12, transmission=0.75, emission_hex="#38BDF8", emission_strength=0.9, alpha=0.50)
    for side, s_sign in [("Left", -1.0), ("Right", 1.0)]:
        plate = add_beveled_box(f"CompPlate_{side}", (0.06, 0.72, 1.35), Vector((s_sign * 2.8, 0.0, 0.10)), mat_plate, col_rail)
        plate.location.x = s_sign * 2.8
        plate.keyframe_insert("location", frame=1)
        plate.keyframe_insert("location", frame=320)
        plate.location.x = s_sign * 0.34
        plate.keyframe_insert("location", frame=510)
        plate.keyframe_insert("location", frame=585)
        plate.location.x = s_sign * 2.9
        plate.keyframe_insert("location", frame=650)

    # Part C: Radiant burnt-orange novelty block dropping onto rail (Frames 605 -> 650)
    mat_hero = make_material("Mat_NoveltySpark", "#E85A1B", roughness=0.22, emission_hex="#E85A1B", emission_strength=3.2)
    hero = add_beveled_box("Novelty_Spark_Block", (0.34, 0.48, 0.96), Vector((0.68, 0.0, 2.4)), mat_hero, col_blocks)
    hero.scale = (0.01, 0.01, 0.01)
    hero.keyframe_insert("scale", frame=1)
    hero.keyframe_insert("scale", frame=600)
    hero.keyframe_insert("location", frame=600)

    hero.scale = (1.0, 1.0, 1.0)
    hero.location = Vector((0.68, 0.0, 0.06))
    hero.keyframe_insert("scale", frame=615)
    hero.keyframe_insert("location", frame=645)

    # Shockwave ripple ring expanding on impact (Frames 645 -> 720)
    mat_ring = make_material("Mat_Shockwave", "#E85A1B", roughness=0.15, emission_hex="#E85A1B", emission_strength=3.4, alpha=0.85)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.32, minor_radius=0.018, major_segments=64, minor_segments=12, location=(0.68, 0.0, -0.38))
    ring = bpy.context.active_object
    ring.name = "Novelty_Shockwave"
    ring.data.materials.append(mat_ring)
    link_to_col(ring, col_rail)

    ring.scale = (0.1, 0.1, 0.1)
    ring.keyframe_insert("scale", frame=1)
    ring.keyframe_insert("scale", frame=642)
    ring.scale = (4.8, 4.8, 1.0)
    ring.keyframe_insert("scale", frame=720)

    r_alpha = mat_ring.node_tree.nodes.get("Principled BSDF").inputs["Alpha"]
    r_alpha.default_value = 0.0
    r_alpha.keyframe_insert("default_value", frame=1)
    r_alpha.keyframe_insert("default_value", frame=642)
    r_alpha.default_value = 0.85
    r_alpha.keyframe_insert("default_value", frame=650)
    r_alpha.default_value = 0.0
    r_alpha.keyframe_insert("default_value", frame=720)


def setup_camera(col: bpy.types.Collection) -> None:
    target = bpy.data.objects.new("Cam_Target", None)
    target.location = Vector((-0.8, 0.0, 0.0))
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

    cam_keys = [
        (1, (-3.6, -5.8, 1.45)),
        (160, (-1.8, -5.5, 1.25)),
        (300, (1.6, -5.6, 1.35)),
        (520, (-1.4, -3.9, 0.85)),
        (640, (1.1, -4.1, 0.90)),
        (720, (1.8, -4.8, 1.15)),
    ]
    for f, loc in cam_keys:
        cam.location = loc
        cam.keyframe_insert("location", frame=f)

    tgt_keys = [
        (1, (-0.7, 0.0, 0.0)),
        (160, (0.0, 0.0, 0.0)),
        (300, (0.4, 0.0, 0.0)),
        (520, (0.0, 0.0, 0.0)),
        (720, (0.25, 0.0, 0.0)),
    ]
    for f, loc in tgt_keys:
        target.location = loc
        target.keyframe_insert("location", frame=f)


def main() -> None:
    clear_scene()
    setup_render()
    setup_world()

    col_cam = create_collection("00_Camera_Lighting")
    col_rail = create_collection("01_Timeline_Rail")
    col_blocks = create_collection("02_Memory_Blocks")

    setup_lighting(col_cam)
    build_timeline_and_blocks(col_rail, col_blocks)
    setup_camera(col_cam)

    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_OUT))
    print(f"Saved -> {BLEND_OUT}")

    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    scene = bpy.context.scene
    scene.render.image_settings.file_format = "PNG"
    for f in (160, 520, 665):
        scene.frame_set(f)
        out_png = PREVIEW_DIR / f"ep10_{f}.png"
        scene.render.filepath = str(out_png)
        bpy.ops.render.render(write_still=True)
        print(f"Rendered preview -> {out_png}")


if __name__ == "__main__":
    main()
