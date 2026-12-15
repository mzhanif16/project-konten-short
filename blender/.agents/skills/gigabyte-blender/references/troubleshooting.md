# Troubleshooting

| what you see | why | fix |
|---|---|---|
| No Blender tools in Claude | connector not running | Blender open + MCP server started in the add-on, then restart Claude (setup.md) |
| `ModuleNotFoundError: gigabyte_kit` | kit add-on not installed/enabled | Preferences → Add-ons → Install from Disk → tick GigaByte Kit |
| `//render` paths go to a strange folder | the .blend was never saved | File → Save As into the project folder first |
| connector call times out | the call did too much | split it: world in parts, never render the film in a call |
| Blender frozen | a foreground render | close Blender, reopen film.blend, use `gb.render.frames()` |
| "unknown place 'x'" warning | spot not made in world.py, or Blender restarted | add `gb.util.spot("x", …)` / run world.py; `gb.util.restore()` |
| actors at the world centre | `place` missing for that shot or earlier | add `place` in the first shot the actor appears |
| black frame | camera inside a wall or under the ground | another `side`/`angle`, or an explicit `pos` camera |
| faces too dark | backlit / night | `fill: 1.5` on the camera, `gb.look.key_light("leo")`, a practical lamp |
| everything washed out / grey | exposure too high | `gb.look.apply(name, expo=<lower>)` |
| render very slow | Cycles, big size, or no GPU | EEVEE, `quality="draft"`, 720x1280 for tests |
| frames stopped half way | PC slept / Blender closed | reopen, `gb.render.frames()` continues where it stopped; set the PC not to sleep |
| `post.build` says no story | Blender restarted since `story.run` | run `gb.story.run(...)` again (fast), then `post.build` |
| captions late or early | timing changed after a new voice | `gb.py align` → `gb.py story` → `gb.story.run` → `post.build` → `final()` (frames only need re-rendering if shots changed) |
| final.mp4 has no sound | audio paths wrong | files must be at `//audio/vo.mp3` etc. next to the .blend |
