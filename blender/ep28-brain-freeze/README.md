# PlainSight EP28 — Why Brain Freeze Happens (5-Second Tongue Fix)

All textures are packed inside `ep28_home_anim.blend` & `ep28_cutaway.blend`, so you can pull and render directly on any laptop (Windows / Mac / Linux) with Blender 5.x + Python (`pillow`) + `ffmpeg`.

## 1. Render Final Frames (auto-resumes if interrupted!)

- **Mode A (Fast HD — recommended):** Home `720×1280` Cycles 24spp + Cutaway `1080×1920` EEVEE
- **Mode B (Full 1080p Hybrid):** Home `1080×1920` Cycles 32spp + Cutaway `1080×1920` EEVEE
- **Mode C (Full 1080p Cycles):** Home & Cutaway `1080×1920` Cycles 32spp

Add `--gpu` if your home laptop has an NVIDIA (OptiX/CUDA), AMD (HIP), or Apple Silicon GPU:

```bash
blender --background --python blender/ep28-brain-freeze/scripts/render_final_ep28.py -- --mode B --gpu
```
*(If GPU has issues, simply omit `--gpu` to run reliably on CPU.)*

## 2. Mux Final MP4 (`1080×1920 @ 24fps` + VO + Captions at 68% height)

```bash
python3 blender/ep28-brain-freeze/scripts/mux_final_ep28.py
```

Output: `blender/ep28-brain-freeze/Brain_Freeze_EP28_FINAL.mp4`
