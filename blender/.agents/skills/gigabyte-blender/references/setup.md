# Setup: connect Claude to Blender (one time, ~10 minutes)

## What the user needs
- A Windows/Mac/Linux PC with **Blender 4.2 or newer** (free: blender.org). Blender 5.x is best.
- The **Claude desktop app** (any plan works; Pro or higher is recommended for full-length Shorts because of message limits).
- Code execution turned on in Claude (Settings → Capabilities), so Claude can run the planning scripts.

## 1. The Blender connector (official, by Blender Lab)
Give the user these steps in one message, then wait:
1. Open **blender.org/lab/mcp-server** and download the MCP server add-on for your Blender version.
2. Blender → **Edit → Preferences → Add-ons → ⌄ (top right) → Install from Disk** → choose the downloaded file → make sure it is ticked.
3. Start the server from the add-on (its panel / preferences, as shown on the download page). Keep Blender open.
4. In the Claude desktop app → **Settings → Connectors** → add the **Blender** connector (follow the page's instructions for your OS) → **restart Claude**.
5. In a new chat, ask: "Can you see my Blender?" Claude should list Blender tools.

How to tell it works: you (Claude) see tools like `execute_blender_code`, `get_screenshot_of_area_as_image`, `render_viewport_to_path`, `render_thumbnail_to_path`, `get_objects_summary`. If you see none, the connector is not running: ask the user to check that Blender is open with the server started, then restart Claude.

(Any other Blender MCP that can run Python code also works, for example the community "blender-mcp" add-on. Only `execute_blender_code`-style Python execution and a screenshot tool are required.)

## 2. The GigaByte Kit add-on
1. The user downloads `gigabyte_kit.zip` from the same place they got this skill (it is a separate file, not inside the skill).
2. Blender → **Edit → Preferences → Add-ons → ⌄ → Install from Disk** → `gigabyte_kit.zip` → tick **GigaByte Kit**.
3. Claude checks: `execute_blender_code`: `import gigabyte_kit as gb; print(gb.__file__)`.

Updating the kit later: install the new zip the same way, then restart Blender.

## 3. The project folder
1. Make a folder, e.g. `Documents/GigaByte/no-running/`.
2. Blender → **File → New → General** → **File → Save As** → that folder → `film.blend`.
3. Inside it, create `audio/` (put `vo.mp3` and `music.mp3` here) and `sfx/` (the user's own sound effects).

Everything the kit writes goes next to the .blend: `proof/`, `render/frames/`, `render/final.mp4`.

## Working rules for the connector
- Keep each `execute_blender_code` call short (build one part at a time). Long calls can time out.
- Never render the whole film in a connector call. `gb.render.frames()` / `gb.render.final()` start a separate background Blender.
- Print results (`print(...)`) so you can read them. Errors come back as a traceback: read it, fix, run again.
- Screenshots: `gb.render.peek(t)` puts the 3D view in camera view at time `t`, rendered. `gb.render.proof()` puts the contact sheet in an Image Editor. Then take a screenshot of that area/window.
- If Blender was restarted: `import gigabyte_kit as gb` again. Spots and the story come back from the saved .blend automatically (`gb.util.restore()`).
- Draft fast: `gb.look.setup(540, 960, 30, engine="EEVEE", quality="draft")` while building; switch to 1080x1920 before `gb.render.frames()`.

## Speed guide (EEVEE, 1080x1920)
| PC | per frame | 60 s Short (1800 frames) |
|---|---|---|
| RTX 3060 / 4060 class | ~1 s | ~30 min |
| GTX 1650 / laptop GPU | ~2–3 s | ~60–90 min |
| no GPU | 10 s+ | use `quality="draft"` or 720x1280 |
