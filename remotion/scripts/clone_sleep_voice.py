import json
import subprocess
from pathlib import Path

import mlx_whisper
import numpy as np
import soundfile as sf
from f5_tts_mlx.generate import generate

ROOT = Path(__file__).resolve().parent.parent
REF_WAV = ROOT / "scripts" / "ref_clean.wav"
BASE_MP3 = ROOT / "public" / "component" / "base_voice_eng.mp3"
OUT_WAV = ROOT / "public" / "vo-sleep.wav"
OUT_MP3 = ROOT / "public" / "vo-sleep.mp3"
TMP = ROOT / "scripts" / "tmp_sleep_segments"
MANIFEST = ROOT / "src" / "Shorts" / "data" / "sleepManifest.json"
SAMPLE_RATE = 24000
SCENES = [
    ("hook", "Ever stare at the ceiling at 2 AM, forcing yourself to sleep—only to feel more wide awake?"),
    ("anxiety", "That's not a broken brain. It's performance anxiety."),
    ("threat_loop", "The harder you try to force sleep, the more your brain treats bedtime like a threat—triggering your sympathetic nervous system to flood your bloodstream with cortisol and adrenaline. The exact chemicals designed to wake you up."),
    ("paradoxical_intention", "Psychologists call the fix paradoxical intention: put the phone away, lie in the dark, and gently try to stay awake."),
    ("payoff", "The moment you stop fighting for sleep, your brain drops its guard—and sleep finally takes over."),
]


def main():
    TMP.mkdir(parents=True, exist_ok=True)
    if not REF_WAV.exists():
        subprocess.run(["ffmpeg", "-y", "-ss", "5.0", "-i", str(BASE_MP3), "-t", "5.5", "-ar", str(SAMPLE_RATE), "-ac", "1", str(REF_WAV)], check=True)
    ref_text = "Wait, you have never actually touched anything in your entire life."
    pause = np.zeros(int(0.24 * SAMPLE_RATE), dtype=np.float32)
    chunks, scenes, cursor = [], [], 0.0
    for i, (sid, text) in enumerate(SCENES):
        path = TMP / f"{i:02d}_{sid}.wav"
        if not path.exists():
            print(f"Generating {sid}: {text}", flush=True)
            generate(generation_text=text, estimate_duration=True, ref_audio_path=str(REF_WAV), ref_audio_text=ref_text, steps=16, speed=1.0, seed=814 + i, output_path=str(path))
        audio, sr = sf.read(str(path), dtype="float32")
        if sr != SAMPLE_RATE:
            raise RuntimeError(f"Expected {SAMPLE_RATE} Hz, got {sr}")
        if audio.ndim > 1:
            audio = audio.mean(axis=1)
        active = np.where(np.abs(audio) > 0.004)[0]
        if len(active):
            audio = audio[max(0, active[0] - int(.04 * sr)):min(len(audio), active[-1] + int(.08 * sr))]
        dur = len(audio) / SAMPLE_RATE
        scenes.append({"id": sid, "text": text, "startSec": round(cursor, 3), "endSec": round(cursor + dur, 3)})
        chunks.append(audio)
        cursor += dur
        if i < len(SCENES) - 1:
            chunks.append(pause)
            cursor += len(pause) / SAMPLE_RATE
    full = np.concatenate(chunks)
    peak = float(np.max(np.abs(full)))
    if peak:
        full *= 0.84 / peak
    sf.write(str(OUT_WAV), full, SAMPLE_RATE)
    subprocess.run(["ffmpeg", "-y", "-i", str(OUT_WAV), "-codec:a", "libmp3lame", "-b:a", "192k", str(OUT_MP3)], check=True)
    aligned = mlx_whisper.transcribe(str(OUT_WAV), path_or_hf_repo="mlx-community/whisper-base.en-mlx", word_timestamps=True)
    words = [{"word": w["word"].strip(), "startSec": round(float(w["start"]), 3), "endSec": round(float(w["end"]), 3)} for seg in aligned.get("segments", []) for w in seg.get("words", []) if w.get("word", "").strip()]
    manifest = {"audioFile": "vo-sleep.mp3", "durationSec": round(len(full) / SAMPLE_RATE, 3), "lines": scenes, "words": words}
    MANIFEST.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"Saved {OUT_MP3} ({manifest['durationSec']}s); {len(words)} words", flush=True)


if __name__ == "__main__":
    main()
