# The viral look, and the proof-sheet checklist

## What the big channels do (copy the look, never the story)
- **Lighting:** sun low in the sky, long dark shadows, soft haze in the distance, warm colours (`golden`). Night scenes: deep blue ambient, warm lamps and glowing windows (`night`). Never flat midday light.
- **A real place:** streets with sidewalks and curbs, varied houses, porches, fences, trees, street lights, parked cars, hills behind. Every frame has depth: something near, something mid, something far.
- **Readable characters:** faces big enough to read the expression in close and medium shots; kids clearly smaller than adults; clothes and hair that tell who they are (the strict mom, the cool kid, the old neighbour).
- **Camera:** a new shot on almost every line, always moving a little. Close and medium shots carry the story; wide shots set the place. Low angles for danger and authority, high angles to make the kid small.
- **Clean frames:** no text, captions or UI in the 3D scene: they are added in the finishing step.

## Proof-sheet checklist (every tile, every time)
Any "yes" means the shot is not done.
- **Empty?** The subject isn't in frame, or the frame is mostly sky/ground/wall.
- **Too dark?** Faces can't be read. Night: more `gb.look.practical(...)` lights near the action, `fill=1.5` on the shot, or `dusk`.
- **Grey skin / washed out?** Exposure too high: `gb.look.apply(name, expo=<lower>)`.
- **Floating or sunk?** Feet not on the ground or porch, a car hovering.
- **Blocked?** A wall, tree, roof or car covers the subject.
- **Back of the head?** In a close/medium the face must be seen: `side: "front"`, or `turn` the actor.
- **Cut off?** Heads cut at the top in medium/close shots, a character half outside the 9:16 frame.
- **Missing?** Something the line talks about isn't visible (the truck, the notebook, the old man).
- **Cheap?** Flat light, empty background, all houses the same, nothing in the foreground.
- **Wrong scale?** Kids as tall as adults, a car smaller than a person, doors too small.
- **Wrong face?** The expression doesn't match the line (`face` action).

## When a shot is wrong, change in this order
1. Camera: `side`, `angle`, `shot` size, `look_offset`, or an explicit `pos` + `look`.
2. Placement: `place` / `off`, who faces whom.
3. World: add detail behind the subject, move a blocking tree, add a lamp.
4. Look: a different preset for that shot (`"look": "dusk"` on the shot).
