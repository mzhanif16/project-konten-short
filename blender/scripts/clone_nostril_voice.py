"""
Langkah 1: Generate vo-nostril.mp3 (~39s, 1.0x normal pace, tight 0.2-0.3s pauses)
with zero trailing silence after "which is why if you" for a seamless Shorts loop.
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
TMP_DIR = ROOT / "audio" / "tmp_nostril_v1"
FINAL_WAV = OUT_DIR / "vo-nostril.wav"
FINAL_MP3 = OUT_DIR / "vo-nostril.mp3"
MANIFEST_PATH = OUT_DIR / "nostril_manifest.json"

SAMPLE_RATE = 24000

LINES = [
    {"id": "01a", "scene": "scene1_test", "pause_after": 0.20, "text": "Put a finger under your nose and exhale right now."},
    {"id": "01b", "scene": "scene1_test", "pause_after": 0.28, "text": "One nostril is doing almost all the work, about eighty percent of your airflow."},

    {"id": "02a", "scene": "scene2_cycle", "pause_after": 0.20, "text": "And no, you aren't sick."},
    {"id": "02b", "scene": "scene2_cycle", "pause_after": 0.20, "text": "Every two to four hours, your nose secretly swells one side shut and swaps to the other."},
    {"id": "02c", "scene": "scene2_cycle", "pause_after": 0.26, "text": "It's called the nasal cycle."},
    {"id": "02d", "scene": "scene2_why", "pause_after": 0.26, "text": "Why would your body waste energy doing that."},

    {"id": "03a", "scene": "scene3_3d", "pause_after": 0.20, "text": "Because scent molecules dissolve at different speeds."},
    {"id": "03b", "scene": "scene3_3d", "pause_after": 0.22, "text": "Fast absorbing scents need the wide, fast nostril to register."},
    {"id": "03c", "scene": "scene3_3d", "pause_after": 0.28, "text": "Slow absorbing scents need the narrow, slow nostril, otherwise they'd fly straight past your sensors."},

    {"id": "04a", "scene": "scene4_loop", "pause_after": 0.20, "text": "Your nose isn't clogged."},
    {"id": "04b", "scene": "scene4_loop", "pause_after": 0.00, "text": "It's giving you HD stereo smell, which is why if you"},
]


def trim_silence(audio: np.ndarray, thresh: float = 0.009) -> np.ndarray:
    non_silent = np.where(np.abs(audio) > thresh)[0]
    if len(non_silent) == 0:
        return audio
    s_i = max(0, int(non_silent[0]) - int(0.02 * SAMPLE_RATE))
    e_i = min(len(audio), int(non_silent[-1]) + int(0.04 * SAMPLE_RATE))
    return audio[s_i:e_i]


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    TMP_DIR.mkdir(parents=True, exist_ok=True)

    res = mlx_whisper.transcribe(str(REF_WAV), path_or_hf_repo="mlx-community/whisper-base.en-mlx")
    ref_text = res["text"].strip()
    print("Ref text:", repr(ref_text))

    chunks = [np.zeros(int(0.06 * SAMPLE_RATE), dtype=np.float32)]
    cursor = 0.06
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
                seed=900 + idx,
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
        if line["pause_after"] > 0:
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
