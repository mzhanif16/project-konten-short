"""
1. Shifts brain-freeze gesture keyframes earlier by 15 frames (~0.62s) in ep28_home_anim.blend
   so the peak hits RIGHT ON "stabbed" (5.54s = f133 @ 24fps!).
2. Adds fast 4-frame camera punch-in on CamFront right on "stabbed" (f129->133), holds 1.0s (f133->157),
   then smoothly pulls back to Wide (f157->167).
3. Renders 1 full-res 1080x1920 Cycles still (32 samples + denoiser) for EVERY shot, measures exact render time
   per frame, and prints total render time estimates before final render!
"""

import time
from pathlib import Path

import bpy
from mathutils import Vector

PROJ = Path("/Users/mzhanif/hnf/project-konten/blender/ep28-brain-freeze")
HOME_BLEND = str(PROJ / "ep28_home_anim.blend")
CUT_BLEND = str(PROJ / "ep28_cutaway.blend")
PROOF = PROJ / "proof"

bpy.ops.wm.open_mainfile(filepath=HOME_BLEND)
scene = bpy.context.scene
cam = bpy.data.objects["CamFront"]

# --- 1. SHIFT BRAIN-FREEZE KEYFRAMES EARLIER BY 15 FRAMES (f >= 112 and f <= 252 -> f - 15) ---
# Helper to shift fcurve keyframes in [112..252] by -15 frames across all animated objects & shape keys!
def shift_action_keyframes(action, f_min=112, f_max=252, delta=-15):
    if not action:
        return
    # Blender 5.3 layered actions / slots support
    fcurves = []
    if hasattr(action, "layers") and action.layers:
        for layer in action.layers:
            for strip in layer.strips:
                for bag in strip.channelbags:
                    fcurves.extend(bag.fcurves)
    elif hasattr(action, "fcurves"):
        fcurves.extend(action.fcurves)

    for fc in fcurves:
        for kp in fc.keyframe_points:
            if f_min <= kp.co.x <= f_max:
                kp.co.x += delta
                kp.handle_left.x += delta
                kp.handle_right.x += delta
        fc.update()

shifted_actions = set()
for obj in bpy.data.objects:
    if obj.animation_data and obj.animation_data.action:
        act = obj.animation_data.action
        if act.name not in shifted_actions:
            shift_action_keyframes(act, 112, 252, -15)
            shifted_actions.add(act.name)
    if obj.type == 'MESH' and obj.data.shape_keys and obj.data.shape_keys.animation_data and obj.data.shape_keys.animation_data.action:
        act = obj.data.shape_keys.animation_data.action
        if act.name not in shifted_actions:
            shift_action_keyframes(act, 112, 252, -15)
            shifted_actions.add(act.name)
print(f"Shifted {len(shifted_actions)} actions earlier by 15 frames (~0.62s) -> brain freeze peak now hits at f=133 (5.54s 'stabbed')!")

# --- 2. ADD FAST PUNCH-IN CAMERA ON CamFront RIGHT ON "stabbed" (f129->133, hold 1s f133->157, back to wide f157->167) ---
cam.animation_data_clear()
cam.data.animation_data_clear()
wide_loc = cam.location.copy()
wide_rot = cam.rotation_euler.copy()
wide_lens = cam.data.lens

# Tight punch-in framing his face + temple hand cleanly (zoomed in + aimed slightly up at eyes/brows/grimace!)
punch_loc = Vector((0.18, -1.18, 1.31))
punch_rot = (Vector((0.02, -0.10, 1.32)) - punch_loc).to_track_quat('-Z', 'Y').to_euler()
punch_lens = 78.0

def key_cam(f, loc, rot, lens):
    cam.location = loc
    cam.rotation_euler = rot
    cam.data.lens = lens
    cam.keyframe_insert("location", frame=f)
    cam.keyframe_insert("rotation_euler", frame=f)
    cam.data.keyframe_insert("lens", frame=f)

key_cam(1,   wide_loc,  wide_rot,  wide_lens)
key_cam(128, wide_loc,  wide_rot,  wide_lens)
key_cam(133, punch_loc, punch_rot, punch_lens)   # fast 5-frame punch-in right on "stabbed"!
key_cam(157, punch_loc, punch_rot, punch_lens)   # 1.0s (24-frame) hold on grimacing face!
key_cam(167, wide_loc,  wide_rot,  wide_lens)    # smooth pull-back to wide!
key_cam(416, wide_loc,  wide_rot,  wide_lens)

bpy.ops.wm.save_as_mainfile(filepath=HOME_BLEND)
print("Saved ep28_home_anim.blend with synced timing & punch-in camera!")

# --- 3. RENDER 1 FULL-RES (1080x1920) CYCLES STILL PER SHOT & MEASURE EXACT TIMING ---
scene.render.engine = 'CYCLES'
scene.cycles.samples = 32
scene.cycles.use_denoising = True
scene.render.resolution_x = 1080
scene.render.resolution_y = 1920
scene.render.resolution_percentage = 100
scene.camera = cam

timings = {}
for f, nm in [(82, "still_01_minum"), (145, "still_02_punchin_bf"), (340, "still_04_outro")]:
    scene.frame_set(f)
    scene.render.filepath = str(PROOF / f"{nm}.png")
    t0 = time.time()
    bpy.ops.render.render(write_still=True)
    dt = time.time() - t0
    timings[nm] = dt
    print(f"Rendered {nm} (1080x1920 Cycles 32spp) in {dt:.1f}s")

# Also render Shot 3: Cutaway Tongue Contact in BOTH Cycles 32spp AND EEVEE at 1080x1920!
bpy.ops.wm.open_mainfile(filepath=CUT_BLEND)
sc2 = bpy.context.scene
sc2.render.resolution_x = 1080
sc2.render.resolution_y = 1920
sc2.render.resolution_percentage = 100
sc2.frame_set(620)

# EEVEE 1080x1920 timing
sc2.render.engine = 'BLENDER_EEVEE'
sc2.render.filepath = str(PROOF / "still_03_cutaway_eevee.png")
t0 = time.time()
bpy.ops.render.render(write_still=True)
timings["cutaway_eevee"] = time.time() - t0
print(f"Rendered still_03_cutaway_eevee (1080x1920 EEVEE) in {timings['cutaway_eevee']:.1f}s")

# Cycles 32spp 1080x1920 timing
sc2.render.engine = 'CYCLES'
sc2.cycles.samples = 32
sc2.cycles.use_denoising = True
sc2.render.filepath = str(PROOF / "still_03_cutaway_cycles.png")
t0 = time.time()
bpy.ops.render.render(write_still=True)
timings["cutaway_cycles"] = time.time() - t0
print(f"Rendered still_03_cutaway_cycles (1080x1920 Cycles 32spp) in {timings['cutaway_cycles']:.1f}s")

# Compute exact total render time estimates for 1,124 frames (392 Home + 732 Cutaway)
avg_home = (timings["still_01_minum"] + timings["still_02_punchin_bf"] + timings["still_04_outro"]) / 3.0
est_all_cycles_min = (392 * avg_home + 732 * timings["cutaway_cycles"]) / 60.0
est_hybrid_min     = (392 * avg_home + 732 * timings["cutaway_eevee"]) / 60.0
print("\n=== EXACT FINAL RENDER TIME ESTIMATE (1080x1920 @ 24fps, 1124 frames) ===")
print(f"  Avg Home Cycles (32spp):    {avg_home:.1f}s/frame x 392 frames = {392*avg_home/60:.1f} min")
print(f"  Cutaway Cycles (32spp):     {timings['cutaway_cycles']:.1f}s/frame x 732 frames = {732*timings['cutaway_cycles']/60:.1f} min")
print(f"  Cutaway EEVEE (1080p):      {timings['cutaway_eevee']:.1f}s/frame x 732 frames = {732*timings['cutaway_eevee']/60:.1f} min")
print(f"  TOTAL (Full Cycles):        ~{est_all_cycles_min:.1f} min")
print(f"  TOTAL (Hybrid Cycles+EEVEE):~{est_hybrid_min:.1f} min")
