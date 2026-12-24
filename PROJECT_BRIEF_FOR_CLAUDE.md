# Project Brief: `project-konten` (PlainSight 3D Short-Form Video Studio)

> **Purpose of this file:** Complete handoff context for Claude (Claude Code / Claude Chat) to understand this repository, its production pipelines, brand rules, and the exact current state of **EP28 (Brain Freeze)** so work can continue seamlessly on another machine.

---

## 1. What This Project Is

`project-konten` (`origin`: `https://github.com/mzhanif16/project-konten-short.git`) is a **3D vertical short-form educational video production studio** for the **PlainSight** channel (YouTube Shorts, TikTok, Instagram Reels — `9:16`, `1080×1920`, `35–55 seconds`).

Videos explain everyday science, engineering, and human-body phenomena ("Why do bridges have metal teeth?", "What happens if an elevator falls?", "Why brain freeze happens & the 5-second tongue fix") in a **Zack D. Films / Brilliant Idea** visual style using two 3D pipelines:
1. **Blender 5.3 Full 3D Pipeline (`blender/`)** — Photorealistic Cycles lookdev + rigged realistic 3D character (`Ready Player Me`) + anatomical/medical 3D cutaways. *(Current primary pipeline for EP28+).*
2. **Three.js + Vite + Headless Chrome Pipeline (`kartun-3d/`)** — Stylized 3D physics/engineering explainers (EP20–EP27) captured frame-by-frame and muxed with FFmpeg.

---

## 2. Brand & Style Rules (PlainSight)

- **Video language:** **English** for all narration (VO), on-screen captions, and upload titles/captions. *(Chat with the user in casual Indonesian.)*
- **Voice Over (VO):** Usual PlainSight English female voice cloned from `blender/audio/ref_clean.wav` using `f5_tts_mlx`, word-aligned via `mlx_whisper`, mixed with subtle procedural SFX, and loudness-normalized to **`-14 LUFS`** (`audio/master.mp3`).
- **Outro CTA:** Always ends with `"What should we explain next? Comment below."`
- **Visual overlays:**
  - Top watermark: `Plain` (white) + `Sight` (orange `#F97316`), centered near top (`y = 88` at `1080×1920`).
  - Captions: Bold `Montserrat.ttf` white text with dark stroke, placed at **`68%` screen height (`y = 1305` on `1080×1920`)** so they never cover the character's face and stay safely above TikTok/Reels bottom UI.
  - Composited via **Python `Pillow` + `ffmpeg` pipe** (do not rely on FFmpeg `drawtext`/`libass`).

---

## 3. Repository Structure

```text
project-konten/
├── blender/
│   ├── audio/ref_clean.wav              # PlainSight female reference voice
│   ├── PlainSight_EP04..EP10_*.blend    # Earlier Blender episodes
│   ├── ep19_walk_circles/               # Blender EP19
│   └── ep28-brain-freeze/               # ★ ACTIVE EPISODE (Ready for Final Render)
│       ├── ep28_home_anim.blend         # Locked Cycles home scene + full animation (packed, 2.0 MB)
│       ├── ep28_cutaway.blend           # 3D medical cutaway scene (packed, 332 KB)
│       ├── audio/master.mp3             # Mastered 46.51s English VO + SFX (-14 LUFS)
│       ├── timings.json                 # Exact word timestamps, 67 captions & 8 story cues
│       ├── Montserrat.ttf               # Bundled caption font
│       ├── README.md                    # Quick render commands
│       └── scripts/
│           ├── render_final_ep28.py     # Portable final frame renderer (--mode A|B|C, --gpu, auto-resume)
│           ├── mux_final_ep28.py        # Portable Pillow + FFmpeg MP4 muxer -> Brain_Freeze_EP28_FINAL.mp4
│           └── ...                      # Build/rig/animation/audio scripts
├── kartun-3d/
│   ├── assets/hero_rpm.glb              # Ready Player Me realistic rigged character (67 bones)
│   └── ep20..ep27/                      # Completed Three.js episodes (EP20–EP27)
├── remotion/                            # Legacy Remotion setup
└── skills/                              # Synced agent skills
```

---

## 4. Current Active Task: EP28 — *"Why Brain Freeze Happens (And the 5-Second Tongue Fix)"*

### Status: **LOCKED & READY FOR FINAL RENDER**
All modeling, PBR materials, lighting, rigging, hand grip, straw entry, facial shape keys, acting, camera punch-in, medical cutaway, and VO (`"faster"` wording) have been visually verified via Cycles QA renders and pushed to `origin/main` (commit `a7d3a77`).

### Timeline & Segment Map (`46.51s` @ `24 fps` = `1,124` frames total)
| Segment | Source `.blend` | Frame Range | Audio Time | What Happens |
|---|---|---|---:|---|
| **1. Hook + Sip + Brain Freeze** | `ep28_home_anim.blend` | `1 – 235` (`235f`) | `0.00s – 9.79s` | Picks up iced drink off coaster → smooth straw enters lip seam (`mouthPucker` + `cheekSuck` + liquid/ice drop) → straw exits cleanly (`0` BVHTree overlaps) → sudden freeze → **fast camera punch-in right on `"stabbed"` (`5.54s`, `f=133`)** holding 1s (`f=133–157`, DoF focused at `1.08 m`) with 1.5s shivering grimace (eyes shut, brows furrowed, upper white teeth visible, left hand pressing temple below hat brim) → pulls back to wide & sets cup onto coaster. |
| **2. 3D Medical Cutaway** | `ep28_cutaway.blend` | `1 – 732` (`732f`) | `9.79s – 40.29s` | Translucent Fresnel X-ray side-profile of the same character's `Wolf3D_Head`: (1) icy blue liquid hits palate → blood vessels constrict thin & blue (`9.8–18.1s`); (2) warm blood rushes back → vessels dilate thick & throb crimson (`18.1–25.3s`); (3) trigeminal nerve fires electric pain pulses to glowing forehead halo (`25.3–32.2s`); (4) warm pink tongue rises & presses flush against palate with localized contact glow → vessels calm & pain fades (`32.2–40.3s`). |
| **3. Relieved Outro** | `ep28_home_anim.blend` | `260 – 416` (`157f`) | `40.29s – 46.83s` | Cuts back to dining room: relieved warm smile + friendly nods (`"What should we explain next? Comment below."`), cup resting on coaster inside TikTok safe zone. |

### Key Technical Details Inside `ep28_home_anim.blend` (DO NOT BREAK)
- **Rig (`Armature`):** Ready Player Me 67-bone rig (`hero_rpm.glb`). `RightForeArm` & `LeftForeArm` use real `IK` (`chain_count=2`) with pole targets. `CupRig` uses `CHILD_OF` → `RightHand`.
- **Hat & Hair (`Wolf3D_Headwear`):** 100% of vertices are weight-locked (`1.0`) exclusively to the `Head` bone so hat & hair never shift during head movement.
- **Custom Animatable Shape Keys (`0.0` → `1.0`, built without touching `Basis`, `mouthOpen`, `mouthSmile`):**
  - `Wolf3D_Head`: `mouthPucker`, `cheekSuck`, `eyesClosed`, `browFurrow` (smooth `tanh(x)` midline, no brow seam), `mouthGrimace`.
  - `Wolf3D_Beard`: `mouthPucker`, `mouthGrimace` (lifts mustache cleanly above straw / upper teeth).
  - `Wolf3D_Teeth`: `mouthPucker`, `mouthGrimace` (reveals upper white teeth during brain freeze).
- **Lighting & Color Management:** `AgX - Medium High Contrast`, `exposure = -0.42`, warm window key light + soft `9 W` `FaceFill` Area Light (`visible_glossy = False`, `visible_transmission = False` so no white glare box appears on the cup).

---

## 5. How to Render & Mux EP28 on Home Laptop

Requirements: **Blender 5.x**, **Python 3** with `pillow`, and **`ffmpeg`**. All textures are already packed inside the `.blend` files.

### Step 1 — Render Final Frames (auto-resumes if interrupted!)
Choose a mode (`A`, `B`, or `C`) and add `--gpu` if the laptop has NVIDIA (OptiX/CUDA), AMD (HIP), or Apple Silicon GPU:

```bash
# Mode A (Fast HD — recommended for CPU): Home 720x1280 Cycles 24spp + Cutaway 1080x1920 EEVEE
# Mode B (Full 1080p Hybrid — recommended for GPU): Home 1080x1920 Cycles 32spp + Cutaway 1080x1920 EEVEE
# Mode C (Full 1080p Cycles): Home & Cutaway 1080x1920 Cycles 32spp

blender --background --python blender/ep28-brain-freeze/scripts/render_final_ep28.py -- --mode B --gpu
```
*(If `--gpu` stalls on shader compilation on macOS headless, simply omit `--gpu` to run cleanly on CPU. If stopped mid-render, re-running the exact same command skips already-rendered PNGs.)*

### Step 2 — Mux Final MP4 (`1080×1920 @ 24fps` + VO + Captions)
```bash
python3 blender/ep28-brain-freeze/scripts/mux_final_ep28.py
```
Outputs: `blender/ep28-brain-freeze/Brain_Freeze_EP28_FINAL.mp4`.

---

## 6. Guardrails & Working Preferences for Claude

1. **Never overwrite locked `.blend` files without saving a new version first** if experimenting with rig/pose changes.
2. **Never touch locked elements** (right-hand cup grip, lighting, exposure, camera framing, or `Basis`/`mouthOpen`/`mouthSmile` shape keys) unless explicitly asked.
3. **Always verify visually and mathematically (`BVHTree` overlap checks)** before reporting 3D pose/clipping fixes as done.
4. **Keep git clean:** Never commit `.mp4`, `.blend1`, `proof/`, `render/`, or `tmp_vo/` (already covered by `.gitignore`).

---

## 7. Latest Progress (EP29 Completed & EP30 Active)

### EP29 — *"Why Stopped Escalators Feel So Weird"* (`blender/ep29-stopped-escalator/`) — **COMPLETED (Final Cycles 1080×1920)**
- `ep29_storyboard.blend`, `audio/master.mp3`, `timings.json`, `scripts/render_final_ep29.py` (Metal GPU 32spp Cycles `1080×1920`, 624 frames = `26.0s` @ 24fps), and `scripts/mux_final_ep29.py` are all finalized and verified.
- All shoulder deformations fixed (welded armpit seam, Preserve Volume, `1/3` clavicle + `2/3` upper arm), escalator side steel gap sealed (`EscSkirtCover_L`), and final Cycles MP4 rendered cleanly.

### EP30 — *"Why Won't the Freezer Open Again?"* (`blender/ep30-stuck-freezer/`) — **CHARACTER READY FOR APPROVAL → NEXT: STORYBOARD**
- **New Character (`ep30_character.blend`, 31 MB, self-contained):** Customized from official **Blender Studio "Rain" v4** (Blender 5.2, **CC-BY 4.0** — commercial monetization allowed with credit: `Rain Rig © Blender Foundation | studio.blender.org`, source: `https://studio.blender.org/characters/rain/v4/`).
- **Outfit & Rig Verified (`character_qa_sheet.jpg`):**
  - Messy bun flush on head + yellow scrunchie wrapping its base, oversized mint-green long-sleeve hoodie (hood, kangaroo pocket, cream drawstrings), loose heather-grey shorts, conforming procedural striped socks, plush white bunny house slippers with open ankle collars.
  - Full anatomical legs (thighs → knees → calves → ankles), 1-target eyes (`TGT-Eyes`, zero cross-eye), 100% closed blink (`ACT-Eyelid_Upper/Lower`), full brows/jaw/grimace/smile, clean arm-raise / squat / step deformation.
- **PlainSight Identity (copied directly from EP28):** `blender/ep28-brain-freeze/Montserrat.ttf`, logo `"Plain"` white + `"Sight"` orange `#F97316` (`36px`, top-center ~8%, blinks orange once in final 1s), cutaway dark navy `(0.015, 0.024, 0.048)` + X-ray blue `(0.48, 0.78, 1.0)` + focus orange `(1.0, 0.45, 0.08)`, caption `74px` white with dark outline & orange keywords.
- **Next Step at Home:** Once the user approves `character_qa_sheet.jpg`, build the warm kitchen set + side-door fridge/freezer + props and render the **S01–S08 storyboard** (`9:16`, `24 fps`, `27s`).
