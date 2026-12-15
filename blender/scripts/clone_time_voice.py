"""
Langkah 1: Generate vo-time.mp3 (~43s, 1.0x normal pace, tight 0.2-0.3s pauses).
"""

import json
import subprocess
from pathlib import Path

import mlx_whisper
import numpy as np
import soundfile as sf
from f5_tts_mlx.generate import generate

ROOT = Path(__file__).resolve().parent.parent
REF_WAV = ROOT / "audio" / "ref_clean.wav"
OUT_DIR = ROOT / "audio"
TMP_DIR = ROOT / "audio" / "tmp_time_v1"
FINAL_WAV = OUT_DIR / "vo-time.wav"
FINAL_MP3 = OUT_DIR / "vo-time.mp3"
MANIFEST_PATH = OUT_DIR / "time_manifest.json"

SAMPLE_RATE = 24000

LINES = [
    {"id": "01a", "scene": "scene1_hook", "pause_after": 0.22, "text": "Remember how summer break used to feel endless."},
    {"id": "01b", "scene": "scene1_hook", "pause_after": 0.28, "text": "Yet now, an entire year vanishes in a blink."},

    {"id": "02a", "scene": "scene2_math", "pause_after": 0.20, "text": "Part of it is simple math."},
    {"id": "02b", "scene": "scene2_math", "pause_after": 0.20, "text": "When you're five, one year is twenty percent of your entire life."},
    {"id": "02c", "scene": "scene2_math", "pause_after": 0.26, "text": "By forty, that same year is just two point five percent."},
    {"id": "02d", "scene": "scene2_zip", "pause_after": 0.28, "text": "But there's a deeper reason, your brain compresses routine."},

    {"id": "03a", "scene": "scene3_3d_a", "pause_after": 0.22, "text": "When everything is new, your brain records rich, detailed memories, stretching time out."},
    {"id": "03b", "scene": "scene3_3d_b", "pause_after": 0.28, "text": "Once life becomes autopilot, your brain stops recording the details and zips whole months into a single tiny file."},

    {"id": "04a", "scene": "scene4_c", "pause_after": 0.22, "text": "Time isn't actually speeding up."},
    {"id": "04b", "scene": "scene4_reframe", "pause_after": 0.22, "text": "You're just experiencing fewer new things."},
    {"id": "04c", "scene": "scene4_reframe", "pause_after": 0.20, "text": "Want to slow life down, break the routine."},
]


def trim_silence(audio: np.ndarray, thresh: float = 0.009) -> np.ndarray:
    non_silent = np.where(np.abs(audio) > thresh)[0]
    if len(non_silent) == 0:
        return audio
    s_i = max(0, int(non_silent[0]) - int(0.02 * SAMPLE_RATE))
    e_i = min(len(audio), int(non_silent[-1]) + int(0.05 * SAMPLE_RATE))
    return audio[s_i:e_i]


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    TMP_DIR.mkdir(parents=True, exist_ok=True)

    res = mlx_whisper.transcribe(str(REF_WAV), path_or_hf_repo="mlx-community/whisper-base.en-mlx")
    ref_text = res["text"].strip()
    print("Ref text:", repr(ref_text))

    chunks = [np.zeros(int(0.10 * SAMPLE_RATE), dtype=np.float32)]
    cursor = 0.10
    line_timings = []

    for idx, line in enumerate(LINES):
        seg_path = TMP_DIR / f"{line['id']}.wav"
        if not seg_path.exists():
            print(f"[{idx + 1}/{len(LINES)}] Cloning '{line['id']}': {line['text']}")
            generate(
                generation_text=line["text"],
                estimate_duration=True,
                ref_audio_path=str(REF_WAV),
                ref_audio_text=ref_text,
                steps=16,
                speed=1.02,
                seed=1000 + idx,
                output_path=str(seg_path),
            )

        audio, _ = sf.read(str(seg_path), dtype="float32")
        if audio.ndim > 1:
            audio = audio.mean(axis=1)
        audio = trim_silence(audio)
        dur = len(audio) / SAMPLE_RATE

        line_timings.append({
            "id": line["id"],
            "scene": line["scene"],
            "text": line["text"],
            "startSec": round(cursor, 3),
            "endSec": round(cursor + dur, 3),
            "pauseAfter": line["pause_after"],
        })
        print(f"  -> {line['id']}: {cursor:.2f}s..{cursor + dur:.2f}s (dur={dur:.2f}s)")

        chunks.append(audio)
        chunks.append(np.zeros(int(line["pause_after"] * SAMPLE_RATE), dtype=np.float32))
        cursor += dur + line["pause_after"]

    full_audio = np.concatenate(chunks)
    peak = float(np.max(np.abs(full_audio)))
    if peak > 0:
        full_audio = full_audio * (0.84 / peak)

    audio_dur = round(len(full_audio) / SAMPLE_RATE, 3)
    sf.write(str(FINAL_WAV), full_audio, SAMPLE_RATE)
    subprocess.run(
        ["ffmpeg", "-y", "-i", str(FINAL_WAV), "-codec:a", "libmp3lame", "-b:a", "192k", str(FINAL_MP3)],
        check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )

    print("Generating word-level timestamps with mlx-whisper...")
    aligned = mlx_whisper.transcribe(
        str(FINAL_WAV),
        path_or_hf_repo="mlx-community/whisper-base.en-mlx",
        word_timestamps=True,
    )
    words = []
    for seg in aligned.get("segments", []):
        for w in seg.get("words", []):
            tok = w.get("word", "").strip()
            if tok:
                words.append({
                    "word": tok,
                    "startSec": round(float(w["start"]), 3),
                    "endSec": round(float(w["end"]), 3),
                })

    manifest = {
        "durationSec": audio_dur,
        "lines": line_timings,
        "words": words,
    }
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2))
    print(f"Done! Audio Duration: {audio_dur:.3f}s | Words: {len(words)} | Saved -> {FINAL_MP3}")


if __name__ == "__main__":
    main()
