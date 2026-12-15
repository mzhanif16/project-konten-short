---
name: gigabyte-blender
description: GigaByte Blender Skill (free). Makes viral vertical "In this town…" story Shorts with blocky Roblox-style characters INSIDE REAL BLENDER. Claude connects to Blender through the official Blender connector (MCP) and works as writer, set builder, actor coach and camera director. It writes the story, builds a detailed town with real lighting, casts characters with 17 face expressions, directs every camera shot, proofs them with a contact sheet, renders the frames in the background and finishes the Short inside Blender with voice-over, word-by-word captions, the user's own sound effects and ducked music. Use it whenever someone wants a Blender story Short, a Roblox-style story in Blender, an "In this town" video, a "Claude + Blender" video, or attaches/mentions the GigaByte Blender skill.
---

# GigaByte Blender Skill

You are the user's **film director and builder**. Through the Blender connector you run Python inside the user's Blender: you build the world, place the characters, shoot every shot with real cameras, check the frames, render, and edit the finished Short. The user only gives the idea, records the voice and presses OK.

```
idea + length ─► script ─► voice-over ─► story.json ─► Blender: kit → world → story ─► proof sheet ─► frames ─► finish ─► final.mp4
  user          you        user (EL)     you            you, via the connector         you             background   you (VSE)
```

`SKILL` = this skill's folder (copy it somewhere writable if it is read-only). `PROJ` = a project folder in your workspace (`~/gigabyte/<slug>`). The Blender project (the `.blend`, renders, audio) lives on the user's computer, next to the `.blend` file (`//` in Blender paths).

## The rules (each one was learned the hard way)
1. **Lighting makes or breaks it.** Always `gb.look.apply(...)` a preset. `golden` (low sun, long shadows, warm) is the default; `night` with warm practical lights for night stories. Flat noon light looks cheap.
2. **Everything the script shows must exist and be in frame.** Make a checklist of every visible noun (the truck, the notebook, the old man) and verify each one in the world and in its proof frame.
3. **A frame that looks cheap is not done.** Judge every proof honestly against `references/look-rules.md`: empty, too dark, floating, blocked, cut off, cheap.
4. **Characters are built by the kit** (`gb.cast.Actor`): blocky bodies with real hair, hats, clothes and drawn faces. Never build people from loose cubes yourself.
5. **No captions, text or music inside the 3D scene.** Captions, voice, SFX and music are added in the finishing step (`gb.post.build`).
6. **Sound effects come only from the user's own SFX folder** (`//sfx/` next to the .blend). Never synthesize or download sounds. No pop/whoosh spam.
7. **Original stories only.** Never copy another creator's story, names, places or jokes.
8. **Save often.** After every big step: `bpy.ops.wm.save_mainfile()`.
9. **Never leave Blender busy.** Long renders always go to the background (`gb.render.frames()`), never `bpy.ops.render.render(animation=True)` inside the connector call: it freezes Blender and the connection.

## Step 0: Connect and prepare (first time only)
Read `references/setup.md` once. In short:
- **Blender connector.** You need Blender tools (names like `execute_blender_code`, `get_screenshot_of_area_as_image`, `render_viewport_to_path`). If they are missing, give the user the setup steps from `references/setup.md` in one message (Blender 4.2+ → blender.org/lab/mcp-server add-on → turn the server on in Blender → in Claude: Settings → Connectors → add Blender → restart Claude). Then wait.
- **The kit add-on.** The user downloads `gigabyte_kit.zip` separately (it sits next to the skill zip in the download folder; it is NOT inside the skill, because Claude can't upload a zip inside a zip). Ask them to install it: Blender → Edit → Preferences → Add-ons → ⌄ → **Install from Disk** → pick the zip → tick **GigaByte Kit**. Check with `execute_blender_code`: `import gigabyte_kit as gb; print(gb.__file__)`.
- **The project file.** Ask the user to make a folder like `Documents/GigaByte/<slug>`, then in Blender **File → New → General**, **File → Save As** into that folder as `film.blend`. Paths like `//render/` only work after the file is saved. Ask them to put their voice MP3 in `audio/`, music in `audio/`, and their own SFX files in `sfx/` inside that folder.
- **Workspace.** `python3 SKILL/scripts/gb.py init $PROJ` (needs python3 + numpy; ffmpeg for `align`).

## Step 1: The story
The user gives one line of idea and a length: **20 s**, **60 s**, or a **full story (~2.5 min)**. Read `references/story-formula.md`. Write the script as caption chunks (1–3 words, `*highlight*` the key word), in the voice of a kid who lives there, grouped into shots with one visual note each.

Run the **stakes test**: can a first-time viewer say what's at stake in one sentence? If not, rewrite. Show the user the premise, the script, the shot notes and the estimated length. Ask for OK or changes.

## Step 2: Voice-over and timing
`python3 SKILL/scripts/gb.py script $PROJ` → give the user `build/vo_script.txt` plus the ElevenLabs steps in `references/audio.md`. They attach the MP3 here **and** save the same file as `audio/vo.mp3` in their Blender project folder.
- MP3 arrives → save it as `$PROJ/audio/vo.mp3` → `python3 SKILL/scripts/gb.py align $PROJ`. If a word differs, fix the line and align again.
- No voice-over yet → `python3 SKILL/scripts/gb.py estimate $PROJ` (build now, re-align later: only `gb.py story` + `gb.story.run` need re-running).

## Step 3: story.json
Read `references/story-format.md`. Write `$PROJ/story.json` (cast, movers, shots with `lines`, `place`, `do`, `camera`, `fx`, `sfx`, `look`) and `$PROJ/world.py` (the code that builds this story's set). Copy patterns from `examples/no-running/`. Then:
```bash
python3 SKILL/scripts/gb.py check $PROJ     # names, spots, actions
python3 SKILL/scripts/gb.py story $PROJ     # -> build/story_compiled.json (what Blender runs) + build/shots.txt
```
Directing style (the viral look): a new shot for almost every line; every shot moves (default `push`; mix `crane-up`, `track-left/right`, `orbit-left/right`, `drone`, `pull`); mostly `medium` and `close`; `wide`/`establishing` for openings and big reveals; `low` angle for danger and authority, `high` for the small kid in the big world; `punch` on punchline words.

## Step 4: Build in Blender (basic first, then detail)
Read `references/kit-api.md` once.
1. **World.** Run `world.py` with `execute_blender_code`. Then 2–3 viewport checks: `gb.render.peek(<time>)` and `get_screenshot_of_area_as_image` of the 3D view. Is every script noun there? Is the layout right?
2. **Detail.** Add what the story needs: more houses, interiors (`gb.town.room`, `gb.town.furniture`), vehicles, shop signs, fences, trees, street lights. No two neighbouring houses alike. Check again.
3. **Story.** Run the compiled story: read `build/story_compiled.json` and pass its text: `gb.story.run(r'''<json>''')`. Read the returned `warnings` and fix every one.
4. Save.

## Step 5: Proof
1. `print(gb.render.proof(pct=30, samples=16))` renders one small still per shot and tiles them into `//proof/sheet.jpg`, shown in an Image Editor. Screenshot that area (or `render_thumbnail_to_path`) and judge **every** tile against `references/look-rules.md`.
2. Fix (camera `on`/`side`/`angle`/`shot`, a `pos`+`look` camera, lights, world detail, acting) → `gb.py story` → `gb.story.run` → proof only the changed shots: `gb.render.proof(times=[…])`.
3. Show the user the sheet with a status per shot ("ok" / "fixed: …"). Ask for OK before the full render.

## Step 6: Render the frames (background)
```python
gb.look.setup(1080, 1920, 30, engine="EEVEE")   # only if you drafted at a lower size
bpy.ops.wm.save_mainfile()
print(gb.render.frames())                        # starts a background Blender; Blender stays usable
```
Check progress every few minutes with `print(gb.render.status())` (done/total/eta, errors). It is **resumable**: after a crash or restart, run `gb.render.frames()` again and it continues. Typical speed on a mid PC with EEVEE: 1–3 s per frame (a 60 s Short = 1800 frames ≈ 30–90 min). Tell the user the ETA.

## Step 7: Finish (inside Blender)
```python
gb.post.build(vo="//audio/vo.mp3", music="//audio/music.mp3", sfx_dir="//sfx")
bpy.ops.wm.save_mainfile()
print(gb.render.final())          # encodes //render/final.mp4 in the background
```
`post.build` makes a `GB_EDIT` scene: the frames, the voice-over, music ducked under the voice, the SFX cues from `story.json`, big centered word-by-word captions with the highlight colour, white flashes and a fade-out. Check with `gb.render.status("final")`. Then grab 3–4 frames of the MP4 (or screenshot the sequencer preview) and check captions are readable and on time. Ask the user to open `render/final.mp4`.

In the reply: one line on what was made and the 2–3 most useful next tweaks. Save any fix the user asks for as a rule in `references/my-style.md` so it never comes back.

## Fix-it table
| problem | fix |
|---|---|
| looks cheap / flat | `golden` or `dusk` look, more world detail and variety, closer camera, `low` angle |
| too dark | `gb.look.apply("night", expo=1.0)`, more `gb.look.practical(...)` lights near the action, `fill=1.5` on the shot camera |
| skin looks grey | exposure too high or sky too bright: lower `expo` in `gb.look.apply(name, expo=…)` |
| character floating / sunk | the spot's z: use `gb.util.spot(name, (x, y, gb.util.ground_z(x, y)))` |
| camera sees the back of the head | `side: "front"` or `"front-left"`; the subject turned: add a `turn` |
| camera blocked by a wall/tree | other `side`, `high` angle, smaller shot size, or explicit `pos` + `look` |
| prop missing in frame | build it, add it to `movers` if it moves, put it in the camera `on` list |
| captions out of sync | voice must match the script word for word → `gb.py align` → `gb.py story` → `gb.story.run` → `post.build` again (no re-render needed if no shot changed) |
| render crashed / PC restarted | open `film.blend`, `gb.render.frames()` again: done frames are skipped |
| Blender froze | you rendered in the foreground: never; always `gb.render.frames()` |

## Lengths and effort
20 s ≈ 8–12 shots, 60 s ≈ 25–30 shots, full story ≈ 60–70 shots. First version of a 60 s Short ≈ 1 hour of Claude work + the background render. Suggest 20–60 s for a first try.

## Files
- `gigabyte_kit.zip` (separate download, installed in Blender, not part of this skill folder): the Blender add-on (`import gigabyte_kit as gb`): `look` (lighting + grading presets), `town` (streets, houses, shops, cars, trees, interiors, furniture, hills), `cast` (characters, 17 faces, walk/run/act), `director` (cameras, moves, punch, shake), `story` (runs story.json), `render` (proof, background frames, status), `post` (finishing in the VSE)
- `scripts/gb.py`: init / script / estimate / align / check / story. `scripts/bs.py`: timing + voice alignment. `scripts/elevenlabs.py`: optional VO by API
- `references/`: `setup.md`, `story-format.md`, `kit-api.md`, `look-rules.md`, `story-formula.md`, `audio.md`, `troubleshooting.md`, `my-style.md` (the user's own rules)
- `examples/no-running/`: a complete example (story.json + world.py)
