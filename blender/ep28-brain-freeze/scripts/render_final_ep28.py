"""
Portable Final Render Script for PlainSight EP28 (Mac / Windows / Linux).
Supports auto-resume (skips already-rendered PNG frames!) and 3 quality modes:
  --mode A  (default, ~2.5h CPU / ~15-30m GPU): Home 720x1280 Cycles 24spp + Cutaway 1080x1920 EEVEE
  --mode B  (~8.5h CPU / ~45-60m GPU):          Home 1080x1920 Cycles 32spp + Cutaway 1080x1920 EEVEE
  --mode C  (~11.5h CPU / ~60-90m GPU):         Home 1080x1920 Cycles 32spp + Cutaway 1080x1920 Cycles 32spp
  --gpu     Enable GPU rendering (CUDA / OPTIX / METAL / HIP) if available on your home laptop!

Usage:
  blender --background --python blender/ep28-brain-freeze/scripts/render_final_ep28.py -- --mode A --gpu
"""

import argparse
import sys
from pathlib import Path

import bpy

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
parser = argparse.ArgumentParser()
parser.add_argument("--mode", choices=["A", "B", "C"], default="A")
parser.add_argument("--gpu", action="store_true", help="Enable Cycles GPU (OPTIX/CUDA/METAL/HIP)")
args = parser.parse_args(argv)

PROJ = Path(__file__).resolve().parent.parent
OUT_DIR = PROJ / "render" / "final_frames"
OUT_DIR.mkdir(parents=True, exist_ok=True)

def configure_cycles_device(scene, use_gpu: bool):
    scene.cycles.device = 'CPU'
    if not use_gpu:
        return
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for backend in ("OPTIX", "CUDA", "METAL", "HIP"):
        try:
            prefs.compute_device_type = backend
            prefs.get_devices()
            gpu_devs = [d for d in prefs.devices if d.type == backend]
            if gpu_devs:
                for d in prefs.devices:
                    d.use = (d.type == backend)
                scene.cycles.device = 'GPU'
                print(f"Using Cycles GPU backend: {backend} ({[d.name for d in gpu_devs]})")
                return
        except Exception:
            continue
    print("No compatible GPU found, falling back to Cycles CPU.")

def render_segment(blend_path: Path, f_start: int, f_end: int, out_idx_start: int,
                   engine: str, res_x: int, res_y: int, samples: int, cam_name: str):
    bpy.ops.wm.open_mainfile(filepath=str(blend_path))
    scene = bpy.context.scene
    scene.render.engine = engine
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    if engine == 'CYCLES':
        configure_cycles_device(scene, args.gpu)
        scene.cycles.samples = samples
        scene.cycles.use_denoising = True
    if cam_name in bpy.data.objects:
        scene.camera = bpy.data.objects[cam_name]

    idx = out_idx_start
    total = f_end - f_start + 1
    for i, f in enumerate(range(f_start, f_end + 1), 1):
        out_fp = OUT_DIR / f"frame_{idx:04d}.png"
        if out_fp.exists() and out_fp.stat().st_size > 1000:
            idx += 1
            continue
        scene.frame_set(f)
        scene.render.filepath = str(out_fp)
        bpy.ops.render.render(write_still=True)
        if i % 25 == 0 or i == total:
            print(f"[{blend_path.name}] {i}/{total} (out frame_{idx:04d}.png)")
        idx += 1
    return idx

home_w, home_h, home_spp = (720, 1280, 24) if args.mode == "A" else (1080, 1920, 32)
cut_eng = "CYCLES" if args.mode == "C" else "BLENDER_EEVEE"

print(f"=== EP28 FINAL RENDER (Mode {args.mode}, GPU={args.gpu}) ===")
n = render_segment(PROJ / "ep28_home_anim.blend", 1, 235, 0, "CYCLES", home_w, home_h, home_spp, "CamFront")
n = render_segment(PROJ / "ep28_cutaway.blend",   1, 732, n, cut_eng, 1080, 1920, 32, "CutawayCam")
n = render_segment(PROJ / "ep28_home_anim.blend", 260, 416, n, "CYCLES", home_w, home_h, home_spp, "CamFront")
print(f"ALL {n} FINAL FRAMES RENDERED! Now run: python blender/ep28-brain-freeze/scripts/mux_final_ep28.py")
