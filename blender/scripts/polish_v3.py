import bpy
import math

scene = bpy.context.scene

def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

def hex_rgba(h, a=1.0):
    h = h.lstrip('#')
    r, g, b = (int(h[i:i+2], 16) / 255.0 for i in (0, 2, 4))
    return (srgb_to_linear(r), srgb_to_linear(g), srgb_to_linear(b), a)

def link_only(obj, col):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)

def key_vis(obj, show_frame, hide_frame=None):
    if show_frame > 1:
        obj.hide_viewport = True
        obj.hide_render = True
        obj.keyframe_insert("hide_viewport", frame=1)
        obj.keyframe_insert("hide_render", frame=1)
        obj.keyframe_insert("hide_viewport", frame=show_frame - 1)
        obj.keyframe_insert("hide_render", frame=show_frame - 1)
    obj.hide_viewport = False
    obj.hide_render = False
    obj.keyframe_insert("hide_viewport", frame=show_frame)
    obj.keyframe_insert("hide_render", frame=show_frame)
    if hide_frame is not None:
        obj.hide_viewport = True
        obj.hide_render = True
        obj.keyframe_insert("hide_viewport", frame=hide_frame)
        obj.keyframe_insert("hide_render", frame=hide_frame)

# 1. Warm up Peach backdrop (#F7DFD0)
for node in scene.world.node_tree.nodes:
    if node.type == 'MIX' and node.data_type == 'RGBA':
        if node.inputs["A"].default_value[0] > 0.5:
            node.inputs["A"].default_value = hex_rgba("#F7DFD0")
            print("Updated World Peach to #F7DFD0")

# 2. Fix Earth start Z at 0:13 (frame 781..870) so it stays below the top headline
earth = bpy.data.objects["Spacetime_Earth"]
if earth.animation_data:
    earth.animation_data_clear()
earth.location = (0, 0, 0.85)
earth.rotation_euler = (0, 0, 0)
earth.keyframe_insert("location", frame=781)
earth.keyframe_insert("location", frame=870)
earth.keyframe_insert("rotation_euler", frame=781)
earth.location = (0, 0, -1.28)
earth.keyframe_insert("location", frame=1150)
earth.keyframe_insert("location", frame=1505)
earth.rotation_euler = (0, 0, math.radians(65))
earth.keyframe_insert("rotation_euler", frame=1505)
key_vis(earth, 781, 1505)

# 3. Shorten Reframe_Axis_Line so it stays cleanly below the top headline (0:38-0:46)
axis_line = bpy.data.objects["Reframe_Axis_Line"]
for v in axis_line.data.vertices:
    v.co.z = max(-1.10, min(1.10, v.co.z * 0.40))
axis_line.data.update()
axis_line.location = (0, 0.32, 0.40)

# 4. Replace capsule figure in Scene 4 with sleek sculpted clay shoes + lower legs (0:25-0:37)
for o in list(bpy.data.objects):
    if o.name.startswith("Fig_"):
        bpy.data.objects.remove(o, do_unlink=True)

col4 = bpy.data.collections["04_Floor_Push"]
mat_cream = bpy.data.materials["Mat_ClayCream"]
mat_orange = bpy.data.materials["Mat_AccentOrange"]

slab = bpy.data.objects["FloorPush_Slab"]
# slab mesh vertices are centered around z=0.26 (height 0.16), so location.z=0.22 puts top at 0.56
slab.location = (0, 0, 0.22)

SLAB_TOP = 0.56
for side, sy in [("L", 0.13), ("R", -0.13)]:
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0))
    shoe = bpy.context.view_layer.objects.active
    shoe.name = f"Fig_Shoe_{side}"
    shoe.scale = (0.38, 0.15, 0.13)
    bpy.ops.object.transform_apply(scale=True)
    for v in shoe.data.vertices:
        if v.co.x > 0 and v.co.z > 0:
            v.co.z -= 0.045
            v.co.y *= 0.82
    shoe.data.update()
    bev = shoe.modifiers.new("Bevel", 'BEVEL')
    bev.width = 0.028
    bev.segments = 4
    sub = shoe.modifiers.new("Subsurf", 'SUBSURF')
    sub.levels = 1
    sub.render_levels = 2
    for p in shoe.data.polygons:
        p.use_smooth = True
    shoe.data.materials.append(mat_cream)
    shoe.location = (0.06, sy, SLAB_TOP + 0.075)
    link_only(shoe, col4)
    key_vis(shoe, 1501, 2281)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0))
    sole = bpy.context.view_layer.objects.active
    sole.name = f"Fig_Sole_{side}"
    sole.scale = (0.39, 0.155, 0.028)
    bpy.ops.object.transform_apply(scale=True)
    sb = sole.modifiers.new("Bevel", 'BEVEL')
    sb.width = 0.010
    sb.segments = 3
    for p in sole.data.polygons:
        p.use_smooth = True
    sole.data.materials.append(mat_orange)
    sole.location = (0.06, sy, SLAB_TOP + 0.016)
    link_only(sole, col4)
    key_vis(sole, 1501, 2281)

    bpy.ops.mesh.primitive_cylinder_add(vertices=36, radius=0.068, depth=0.72, location=(0, 0, 0))
    leg = bpy.context.view_layer.objects.active
    leg.name = f"Fig_LowerLeg_{side}"
    for v in leg.data.vertices:
        t = (v.co.z + 0.36) / 0.72
        w = 0.90 + 0.22 * math.sin(t * math.pi * 0.78)
        v.co.x *= w
        v.co.y *= w
    leg.data.update()
    lbev = leg.modifiers.new("Bevel", 'BEVEL')
    lbev.width = 0.012
    lbev.segments = 3
    lbev.limit_method = 'ANGLE'
    for p in leg.data.polygons:
        p.use_smooth = True
    leg.data.materials.append(mat_cream)
    leg.location = (-0.04, sy, SLAB_TOP + 0.46)
    link_only(leg, col4)
    key_vis(leg, 1501, 2281)

# Raise the 3 upward chevrons tightly beneath the raised slab (0.0..0.28)
for idx, cx in enumerate([-0.42, 0.0, 0.42]):
    chev = bpy.data.objects[f"FloorPush_UpChevron_{idx+1}"]
    if chev.animation_data:
        chev.animation_data_clear()
    offset = idx * 14
    for f_start in range(1860 + offset, 2260, 54):
        chev.location = (cx, 0.0, -0.04)
        chev.scale = (0.001, 0.001, 0.001)
        chev.keyframe_insert("location", frame=f_start)
        chev.keyframe_insert("scale", frame=f_start)

        chev.location = (cx, 0.0, 0.12)
        chev.scale = (1.0, 1.0, 1.0)
        chev.keyframe_insert("location", frame=f_start + 14)
        chev.keyframe_insert("scale", frame=f_start + 14)

        chev.location = (cx, 0.0, 0.27)
        chev.scale = (1.0, 1.0, 1.0)
        chev.keyframe_insert("location", frame=f_start + 40)
        chev.keyframe_insert("scale", frame=f_start + 40)

        chev.scale = (0.001, 0.001, 0.001)
        chev.keyframe_insert("scale", frame=f_start + 50)
    key_vis(chev, 1860, 2281)

# Adjust Scene 4 camera to frame shoes + slab + chevrons higher in the middle 55% band
cam = bpy.data.objects["Main_Camera"]
target = bpy.data.objects["Main_Camera_Target"]
for f, cloc, tloc in [
    (1501, (0.35, -3.5, 0.95), (0.02, 0.0, 0.72)),
    (1860, (0.35, -3.4, 0.92), (0.02, 0.0, 0.72)),
    (2280, (0.55, -3.2, 0.55), (0.02, 0.0, 0.62)),
]:
    cam.location = cloc
    cam.keyframe_insert("location", frame=f)
    target.location = tloc
    target.keyframe_insert("location", frame=f)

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

bpy.ops.wm.save_as_mainfile(filepath="/Users/mzhanif/hnf/blender/PlainSight_EP04_Gravity.blend")
bpy.ops.wm.save_as_mainfile(filepath="/Users/mzhanif/hnf/blender/PlainSight_EP04_Gravity_V2.blend")
print("Polish V3 applied & saved cleanly!")
