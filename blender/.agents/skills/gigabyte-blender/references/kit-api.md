# GigaByte Kit API (Blender add-on)

```python
import bpy
import gigabyte_kit as gb
```
Units are metres. A grown-up is ~1.9 m tall, a kid ~1.5 m. +Y is "north"; `face` angles are degrees (0 = facing +Y, 90 = facing -X, -90 = facing +X, 180 = facing -Y).

## look: render settings, light, grade
- `gb.look.setup(w=1080, h=1920, fps=30, engine="EEVEE", quality="final"|"draft", motion_blur=True)`: once per project (also sets AgX colour, mist pass, the movie output).
- `gb.look.apply(name, **override)`: presets `golden morning noon dusk night overcast storm inferno frost interior`. Overrides: `elev` (sun height °), `azim`, `sunw` (sun strength), `sky`, `expo` (exposure), `fog` (haze 0–1), `haze` (colour), `sat`, `con`, `gtint`, `gamt`.
- `gb.look.key(t, name)`: change the look at time t (story shots with `"look"` do this for you).
- `gb.look.practical(name, loc, color, power, radius)`: a real lamp light (street lamp, window, torch).
- `gb.look.key_light(target, power=400, …)`: a soft face light for one actor.

## town: the set
- `gb.town.quick(houses=6, night=False, seed=4, shop_sign=None, with_cars=True)`: a complete street (road along Y, houses both sides, trees, lamps, fences, parked cars, hills). Spots: `street`, `road_center`, `road_walk_left/right`, `h1…hN` + `_door _porch _yard _window _side`, `shop_door`.
- `gb.town.house(name, pos, face, w, d, floors, wall, roof, trim, door, porch, chimney, garage, fence)` · `gb.town.shop(name, pos, face, sign="SHOP", wall, awning)`
- `gb.town.street(a, b, width=8)` · `gb.town.ground(size)` · `gb.town.hills(L)` · `gb.town.fence_line(a, b)`
- `gb.town.tree(pos, kind="round"|"pine"|"palm")` · `gb.town.bush(pos)` · `gb.town.street_light(pos, face)` · `gb.town.bench(pos, face)`
- `gb.town.car(name, pos, face, color, kind="sedan"|"van"|"truck"|"icecream"|"bus"|"police")`: registers a **mover** (put its name in `story.json` `movers`).
- `gb.town.text(name, "TEXT", loc, size, color, emit)`: 3D text for signs only (never captions).
- `gb.town.room(name, pos, w, d, h, wall, floor, lamp)`: an interior open to the camera; spots `<name>_center _bed _table _window`.
- `gb.town.furniture(kind, pos, face, color)`: `bed table chair sofa tv lamp shelf rug fridge counter desk plant`.

## util: spots and helpers
- `gb.util.spot(name, (x, y, z), face)`: a named place for actors/cameras.
- `gb.util.ground_z(x, y)`: ground height (ray cast). `gb.util.resolve(place)` → Vector.
- `gb.util.clear_scene()` · `gb.util.restore()` (after reopening the .blend) · `gb.util.box/cylinder/sphere/plane(...)` primitives.

## cast: characters
`gb.cast.Actor(name, kid=False, skin="light", shirt, pants, shoes, sleeves="short"|"long", hair, hair_color, hat, hat_color, face="smile", glasses, beard, blush, freckles, jacket, scarf, acc=[…], height=1.0, width=1.0, head_scale=1.0, belt, cape, team)`
- skin: `light fair tan brown dark pale yellow white grey green` (or a hex colour)
- hair: `short spiky messy bun long ponytail swoop mohawk afro white_puff bald`
- hat: `cap beanie helmet crown hood top_hat wizard headband`
- acc: `spear sword staff torch banner shield backpack`
- faces (17): `neutral smile happy laugh grin smirk shock scared angry furious sad cry determined sleep wink confused evil`
Methods (time `t` in seconds): `place(t, where, face)`, `walk(t0, t1, to, style="walk"|"run"|"sneak"|"march")`, `run(t0, t1, to)`, `turn(t, to)`, `face(t, expr)`, `look(t, yaw, pitch)`, `act(t, name, dur, hold)`, `base(t, pose)`, `jump/float/land/fall/getup/spin/shake(t, …)`, `show(t)`, `hide(t)`.
`gb.cast.crowd(name, center, count, cols, spacing, face, team, hats, acc)`: an instanced crowd or army.

## director: cameras
`gb.director.shot(t0, t1, on=…, shot, angle, side, move, amount, lens, pos, look, dof, fstop, handheld, fill, look_offset, offset)`: one camera per shot, bound to a timeline marker (see story-format.md for the values). `gb.director.punch(t, amount)` · `gb.director.shake(t, dur, amount)`.

## story
`gb.story.run(json_text_or_path)` → `{"ok", "shots", "frames", "warnings"}`. Runs cast, acting, cameras, fx and looks. Re-running replaces cameras and cast. `gb.story.proof_times()` → one time per shot.

## render
- `gb.render.peek(t)`: 3D view → camera view, rendered, at time t (for a screenshot).
- `gb.render.still(t, path, pct=50, samples=None)`: one still (blocking, fine for small sizes).
- `gb.render.proof(times=None, pct=30, samples=16, cols=5)`: contact sheet `//proof/sheet.jpg`, shown in an Image Editor.
- `gb.render.frames()`: render all frames to `//render/frames/` in a **background** Blender (resumable).
- `gb.render.final()`: encode `//render/final.mp4` from the GB_EDIT scene in the background.
- `gb.render.status("frames"|"final")` · `gb.render.stop(tag)`.

## post: finishing in Blender's Video Sequencer
`gb.post.build(vo="//audio/vo.mp3", music="//audio/music.mp3", sfx_dir="//sfx", captions=True, style=None, music_db=-16, duck_db=-10, vo_offset=0.0)`: builds the `GB_EDIT` scene: the frame sequence, voice-over, music ducked under speech, SFX cues, word-by-word captions (Inter Display ExtraBold, white with a soft shadow, highlight colour on `*words*`), flashes and the fade-out. Needs `gb.story.run` in the same Blender session (run it again after a restart). `style` overrides: `size` (fraction of width), `y` (0 bottom – 1 top), `highlight`, `color`.
