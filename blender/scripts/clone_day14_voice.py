"""
EP12 "Why You Always Quit on Day 14" — Langkah 1:
Generate vo-day14.mp3 (1.0x normal pace, tight 0.2-0.3s pauses) + word-level manifest.
"""

import json
import shutil
import subprocess
from pathlib import Path

import mlx_whisper
import numpy as np
import soundfile as sf
from f5_tts_mlx.generate import generate

ROOT = Path(__file__).resolve().parent.parent
REF_WAV = ROOT / "audio" / "ref_clean.wav"
OUT_DIR = ROOT / "audio"
TMP_DIR = OUT_DIR / "tmp_day14"
FINAL_WAV = OUT_DIR / "vo-day14.wav"
FINAL_MP3 = OUT_DIR / "vo-day14.mp3"
MANIFEST_PATH = OUT_DIR / "day14_manifest.json"

REMOTION_PUBLIC = Path("/Users/mzhanif/hnf/remotion/public")
REMOTION_DATA = Path("/Users/mzhanif/hnf/remotion/src/Shorts/data")

SAMPLE_RATE = 24000

LINES = [
    {
        "id": "01a",
        "scene": "scene1_hook",
        "pause_after": 0.22,
        "text": "Ever notice how you always quit a new habit right around Day 14?",
    },
    {
        "id": "01b",
        "scene": "scene1_hook",
        "pause_after": 0.26,
        "text": "It's not because you're lazy.",
    },
    {
        "id": "02a",
        "scene": "scene2_dopamine",
        "pause_after": 0.24,
        "text": "When you start something new, your brain floods you with dopamine—a surge of excitement that makes Day 1 feel effortless.",
    },
    {
        "id": "03a",
        "scene": "scene3_crash",
        "pause_after": 0.26,
        "text": "But around Day 14, novelty wears off and dopamine crashes.",
    },
    {
        "id": "03b",
        "scene": "scene3_crash",
        "pause_after": 0.24,
        "text": "Meanwhile, your brain's automatic habit center—the basal ganglia—hasn't finished rewiring yet.",
    },
    {
        "id": "04a",
        "scene": "scene4_gap",
        "pause_after": 0.24,
        "text": "You're trapped in a biological gap, zero excitement, and zero autopilot.",
        "seed": 1255,
    },
    {
        "id": "04b",
        "scene": "scene4_gap",
        "pause_after": 0.28,
        "text": "That's where motivation dies.",
    },
    {
        "id": "05a",
        "scene": "scene5_payoff",
        "pause_after": 0.22,
        "text": "So to survive Day 14, don't chase motivation.",
    },
    {
        "id": "05b",
        "scene": "scene5_payoff",
        "pause_after": 0.20,
        "text": "Shrink the habit until it feels too easy to skip—and let your brain finish the wiring.",
    },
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
                speed=1.0,
                seed=line.get("seed", 1200 + idx),
                output_path=str(seg_path),
            )

        audio, _ = sf.read(str(seg_path), dtype="float32")
        if audio.ndim > 1:
            audio = audio.mean(axis=1)
        audio = trim_silence(audio)
        dur = len(audio) / SAMPLE_RATE

        line_timings.append(
            {
                "id": line["id"],
                "scene": line["scene"],
                "text": line["text"],
                "startSec": round(cursor, 3),
                "endSec": round(cursor + dur, 3),
                "pauseAfter": line["pause_after"],
            }
        )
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
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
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
                words.append(
                    {
                        "word": tok,
                        "startSec": round(float(w["start"]), 3),
                        "endSec": round(float(w["end"]), 3),
                    }
                )

    manifest = {
        "durationSec": audio_dur,
        "lines": line_timings,
        "words": words,
    }
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2))

    REMOTION_PUBLIC.mkdir(parents=True, exist_ok=True)
    REMOTION_DATA.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(FINAL_MP3, REMOTION_PUBLIC / "vo-day14.mp3")
    shutil.copyfile(MANIFEST_PATH, REMOTION_DATA / "day14Manifest.json")

    print(f"Done! Audio Duration: {audio_dur:.3f}s | Words: {len(words)} | Saved -> {FINAL_MP3}")


if __name__ == "__main__":
    main()
