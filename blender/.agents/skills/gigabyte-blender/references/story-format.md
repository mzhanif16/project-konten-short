# story.json: the format

One file describes the whole Short. `gb.py story` turns it (plus `build/timing.json`) into `build/story_compiled.json`, which Blender runs with `gb.story.run(...)`. The world (houses, spots, vehicles) is built separately by `world.py` **before** `gb.story.run`.

```json
{
 "title": "No Running",
 "look": "golden",                                   // base look preset (see kit-api.md)
 "format": {"w": 1080, "h": 1920, "fps": 30},
 "engine": "EEVEE",                                  // EEVEE (fast) or CYCLES (slow, most realistic)
 "caption_mode": "word",                             // word = one word at a time (viral style) | line
 "caption_style": {"size": 0.075, "y": 0.6, "highlight": "#ffd21f"},   // optional
 "lead": 0.0, "tail": 1.2,                           // seconds before the first line / after the last
 "movers": ["truck"],                                // things made in world.py that move (cars)
 "cast": { "leo": {"kid": true, "skin": "light", "shirt": "#f2c14e", "hair": "spiky", "face": "neutral"} },
 "shots": [ … ]
}
```

## A shot
```json
{"lines": ["So when Leo heard", "the ice cream *truck*…"],
 "look": "dusk",                                     // optional: change the look from this shot on
 "place": {"leo": "corner", "mom": {"spot": "h1_porch", "face": 180}},
 "do": [{"a": "truck", "d": "drive", "to": "truck_stop", "at": 0, "dur": 4.5},
        {"a": "leo", "d": "face", "expr": "shock", "at": "~truck"}],
 "camera": {"on": "truck", "shot": "wide", "angle": "low", "side": "front", "move": "push"},
 "fx": [{"punch": 0.12, "at": "~truck"}, {"flash": true, "at": "end-0.1"}],
 "sfx": [{"sfx": "truck_horn.wav", "at": "~truck", "db": -6}]}
```
- `lines`: caption chunks, 1–3 words each is best. `*word*` = highlighted (yellow) word. A line can be `{"text": "…", "nocap": true}` (spoken, no caption).
- A shot starts when its first line starts and ends when the next shot starts. A shot with no lines needs `"dur": <seconds>`.

## Time references (`at`)
`0.4` (seconds after the shot starts) · `"start"` · `"mid"` · `"end"` · `"end-0.3"` · `"#1"` (second line of the shot) · `"~word"` (the moment that word is spoken; exact after `align`) · `"part of a line"` · any of these `+0.2` / `-0.2`.

## Places
A place is a spot name (`"h1_door"`), an actor/mover name (stand next to them), `[x, y]` (ground height added), `[x, y, z]`, or `{"spot": "truck_stop", "off": [right, forward]}`. `place` options: `face` (degrees, 0 = facing +Y), `hidden: true`, `h` (lift), `base` (a held pose like `"sit"`).

Spots come from the world: `gb.town.quick()` makes `street`, `h1_door`, `h1_porch`, `h1_yard`, `h1_window`, `h1_side` … for every house, `road_center`, `road_walk_left`, `road_walk_right`; rooms make `<room>_center`, `<room>_door`, …; and you can add your own with `gb.util.spot("corner", (x, y, z), face)`.

## Actions (`do`)
Every action has `a` (who), `d` (what) and `at` (when).
| d | extra keys | |
|---|---|---|
| `walk` `run` `sneak` `march` | `to`, `dur` | moves along the ground and turns to face the way |
| `drive` | `to`, `dur` | movers (cars) |
| `turn` | `to` (place, actor, or `"back"`), `dur` | |
| `face` | `expr` | `neutral smile happy laugh grin smirk shock scared angry furious sad cry determined sleep wink confused evil` |
| `look` | `yaw`, `pitch` (degrees) | head only |
| `jump` `float` `land` `fall` `getup` `spin` `shake` | `h`, `back`, `turns`, `amount`, `dur` | |
| `hide` `show` | | appear / disappear |
| `base` | `name` (`idle`, `sit`, `lie`, `lie_face`, `crossed`, `hips`…) | a held body pose |
| gestures | `dur`, `hold: true` | `wave point cheer shrug think facepalm clap hands_up scared crossed hips reach throw punch kneel slam dance laugh look_down look_up salute bow guard fist_up carry hold` |

## Camera
`on` (actor, mover, spot, or a list for group shots) · `shot`: `extreme close medium cowboy full wide establishing` · `angle`: `eye low high top worm` · `side`: `front front-left front-right left right behind behind-left behind-right` · `move`: `push pull static orbit-left orbit-right crane-up crane-down track-left track-right zoom-in zoom-out drone rise fall` · `amount` (move strength, 1 = normal) · `lens` (mm) · `dof` (true/false) · `fstop` · `handheld` (0 = steady, 0.6 default) · `fill` (face light, 0–2) · `look_offset` [x,y,z] · `offset` [x,y,z].
Explicit camera: `{"pos": [x, y, z], "look": [x, y, z], "move": "drone", "lens": 24, "dof": false}`: for establishing shots, top-downs and anything exact.
The camera follows a moving subject automatically and avoids the ground.

## Effects (`fx`)
`{"punch": 0.12, "at": …}` quick zoom-in punch · `{"shake": 0.08, "dur": 0.6, "at": …}` camera shake · `{"flash": true, "dur": 0.25, "color": "#ffffff", "at": …}` white flash (added in finishing).

## Sound (`sfx`)
`{"sfx": "<file in the user's sfx folder>", "at": …, "db": -6}`. Only the user's own files. Fewer, well-timed sounds beat many.
