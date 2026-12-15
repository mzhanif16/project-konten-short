import bpy
import math

scene = bpy.context.scene

# 1. Scene 1 — Lower Double Arrow (well below top 22% headline area)
d_arrow = bpy.data.objects["Hook_DoubleArrow"]
d_arrow.location = (0.0, 0.15, 1.48)

# 2. Scenes 3 & 5 — Reduce Mirror Plane & Border vertical height by 24% and center at z=0.96
plane = bpy.data.objects["Navy_Reflection_Plane"]
plane.scale = (1.0, 0.76, 1.0)  # rotated 90 deg around X, so local Y is world Z
plane.location = (0.0, 0.0, 0.96)

border = bpy.data.objects["Navy_Reflection_Border"]
# Center border mesh vertices at Z=0 first so location.z=0.96 is exact world center
zs = [v.co.z for v in border.data.vertices]
cz = (min(zs) + max(zs)) * 0.5
if abs(cz) > 0.01:
    for v in border.data.vertices:
        v.co.z -= cz
    border.data.update()
border.scale = (1.0, 1.0, 0.76)
border.location = (0.0, 0.0, 0.96)

# 3. Scene 4 — Fix Shell Inversion Clipping (shrink inner core during zero-crossing frames 1990..2110)
core = bpy.data.objects["Inversion_Core"]
core.scale = (1.0, 1.0, 1.0)
core.keyframe_insert("scale", frame=1860)
core.keyframe_insert("scale", frame=1970)
core.scale = (0.48, 0.48, 0.48)
core.keyframe_insert("scale", frame=2050)
core.scale = (1.0, 1.0, 1.0)
core.keyframe_insert("scale", frame=2130)
core.keyframe_insert("scale", frame=2280)

shell = bpy.data.objects["Inversion_Shell"]
if "Solidify" in shell.modifiers:
    shell.modifiers["Solidify"].thickness = 0.032

# 4. Scene 5 — Upgrade & Reframe the Two Facing Objects
t_front = bpy.data.objects["Totem_Front"]
t_mirror = bpy.data.objects["Totem_Mirror"]

t_front.location = (0.0, -0.46, 0.96)
t_front.scale = (0.76, 0.76, 0.76)
t_mirror.location = (0.0, 0.46, 0.96)
t_mirror.scale = (0.76, 0.76, 0.76)

# Make asymmetric #E86A33 accent badges bolder on the -X side (facing camera!) of each totem
for st_name in ("Totem_Front_Stripe", "Totem_Mirror_Stripe"):
    st = bpy.data.objects[st_name]
    st.scale = (1.65, 1.85, 1.05)
    st.location = (-0.21, 0.0, -0.02)

# Pull camera back slightly & add continuous smooth orbit/dolly-out throughout Scene 5
cam = bpy.data.objects["Main_Camera"]
target = bpy.data.objects["Main_Camera_Target"]
for f, cloc, tloc in [
    (2281, (-3.1, -2.4, 1.40), (0.0, 0.0, 0.96)),
    (2480, (-3.4, -0.8, 1.42), (0.0, 0.0, 0.96)),
    (2680, (-3.7, 0.9, 1.46),  (0.0, 0.0, 0.96)),
    (2880, (-4.1, 1.8, 1.52),  (0.0, 0.0, 0.96)),
]:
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

bpy.ops.wm.save_as_mainfile(filepath="/Users/mzhanif/hnf/blender/PlainSight_EP05_Mirrors_V2.blend")
print("Saved PlainSight_EP05_Mirrors_V2.blend cleanly!")
