# Audio: voice-over, music, sound effects

## Voice-over (ElevenLabs)
1. `python3 SKILL/scripts/gb.py script $PROJ` writes `build/vo_script.txt` (Eleven v3: paste as is) and `build/vo_script_v2_breaks.txt` (Multilingual v2 / Flash: has short pauses between shots).
2. Tell the user: ElevenLabs → Text to Speech → paste the script → pick a warm storyteller voice (a kid or young narrator voice for "In this town" stories) → speed about 1.05–1.1 → stability around 40–50% → Generate → download the MP3.
3. The user attaches the MP3 in the chat **and** saves it as `audio/vo.mp3` in the Blender project folder.
4. `python3 SKILL/scripts/gb.py align $PROJ` → exact word times. If a spoken word differs from the script, edit that line to match what was said and align again (captions must match the voice word for word).
- With an ElevenLabs API key the user can also run `scripts/elevenlabs.py` (it saves the voice and the exact word timing). Never ask for or store the key in chat; the user runs it themselves.

## Music
- Royalty-free only (YouTube Audio Library, or music the user owns). Save as `audio/music.mp3`.
- `gb.post.build(music=…, music_db=-16, duck_db=-10)`: the music plays under the whole Short and drops another 10 dB whenever the narrator speaks. Calm stories: `music_db=-20`.

## Sound effects
- **Only the user's own SFX files**, in `sfx/` next to the .blend. Never synthesize or download sounds.
- First ask what files they have (`os.listdir(bpy.path.abspath("//sfx"))` via the connector) and use those names in `story.json` `sfx`.
- Fewer is better: a sound on a door slam, a punchline hit, a reveal. No pop/whoosh on every cut.
- Level: `-6` dB default; loud hits `-10`; quiet ambience `-18`.

## Captions
Word-by-word, centered, big (7.5% of the frame width), white with a soft shadow, `*highlight*` words in yellow `#ffd21f`, a little below the middle of the frame so they never cover faces in close shots. Change with `story.json` `caption_style` or `gb.post.build(style={...})`.
