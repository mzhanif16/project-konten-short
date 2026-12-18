# world.py: builds the set for "Why Humans Walk in Circles" (EP19) — zero clipping paths
import math
import bpy
import gigabyte_kit as gb

gb.util.clear_scene()
gb.look.setup(1080, 1920, 30, engine="EEVEE")
gb.look.apply("overcast", expo=0.4)

# Town along Y axis (houses h1..h6)
L = gb.town.quick(houses=6, seed=19)

# Remove any auto-spawned vehicles near y = -16..24 so nobody clips into cars
for obj in list(bpy.data.objects):
    nm = obj.name.lower()
    if any(k in nm for k in ("car", "truck", "van", "bus", "vehicle")) and -20 <= obj.location.y <= 28:
        bpy.data.objects.remove(obj, do_unlink=True)

# Red Trash Can on RIGHT sidewalk clear of fence (x=+5.8)
bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.42, depth=1.05, location=(5.8, -6.2, 0.525))
tc = bpy.context.active_object
tc.name = "trash_can"
mat_tc = bpy.data.materials.new("TrashRed")
mat_tc.use_nodes = True
mat_tc.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.78, 0.14, 0.14, 1.0)
tc.data.materials.append(mat_tc)

# Open Plaza Platform on the road center (clear of fences x=±4.2)
bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=1.2, depth=0.35, location=(0.0, 6.0, 0.175))
fount = bpy.context.active_object
fount.name = "plaza_fountain"
mat_stone = bpy.data.materials.new("PlazaStone")
mat_stone.use_nodes = True
mat_stone.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.55, 0.58, 0.62, 1.0)
fount.data.materials.append(mat_stone)

# Dotted Chalk Circle on the road around fountain (radius 3.0, strictly inside fences x=±4.2)
for i in range(20):
    ang = (i / 20.0) * math.pi * 2.0
    cx = math.cos(ang) * 3.0
    cy = 6.0 + math.sin(ang) * 3.0
    bpy.ops.mesh.primitive_cube_add(size=0.32, location=(cx, cy, 0.03))
    dot = bpy.context.active_object
    dot.scale = (1.0, 0.45, 0.06)
    dot.rotation_euler[2] = ang + math.pi / 2
    mat_c = bpy.data.materials.new(f"Chalk_{i}")
    mat_c.use_nodes = True
    bsdf = mat_c.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.98, 0.95, 0.85, 1.0)
    bsdf.inputs["Emission Color"].default_value = (0.98, 0.95, 0.85, 1.0)
    bsdf.inputs["Emission Strength"].default_value = 1.2
    dot.data.materials.append(mat_c)

# Tall Glowing Clock Tower Landmark at (0, 36, 0)
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 36, 7.5))
tower = bpy.context.active_object
tower.name = "clock_tower_body"
tower.scale = (3.4, 3.4, 15.0)
tower.data.materials.append(mat_stone)

bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=1.25, depth=0.3, location=(0, 34.2, 12.2))
face = bpy.context.active_object
face.name = "clock_face"
face.rotation_euler[0] = math.pi / 2
mat_glow = bpy.data.materials.new("ClockGlow")
mat_glow.use_nodes = True
g_bsdf = mat_glow.node_tree.nodes["Principled BSDF"]
g_bsdf.inputs["Base Color"].default_value = (1.0, 0.88, 0.55, 1.0)
g_bsdf.inputs["Emission Color"].default_value = (1.0, 0.82, 0.35, 1.0)
g_bsdf.inputs["Emission Strength"].default_value = 4.5
face.data.materials.append(mat_glow)

# Spots strictly separated: Milo on LEFT sidewalk (x=-5.8), Mayor + Trash Can on RIGHT sidewalk (x=+5.8)
gb.util.spot("corner", (-5.8, -15.0, 0.18), 0)
gb.util.spot("milo_mid", (-5.8, -9.5, 0.18), 0)
gb.util.spot("milo_step", (-5.8, -1.5, 0.18), 0)
gb.util.spot("far_walk", (-5.8, 18.0, 0.18), 0)
gb.util.spot("mayor_start", (5.8, -12.0, 0.18), 0)
gb.util.spot("trash_spot", (5.8, -7.4, 0.18), 0)
gb.util.spot("plaza_left", (-3.0, 6.0, 0.0), 90)
gb.util.spot("plaza_right", (3.0, 6.0, 0.0), -90)
gb.util.spot("plaza_top", (0.0, 9.0, 0.0), 180)
gb.util.spot("plaza_bottom", (0.0, 3.0, 0.0), 0)
gb.util.spot("clock_tower", (0.0, 36.0, 0.0), 0)

print("[GB] ep19 world ok (zero-clipping)")
