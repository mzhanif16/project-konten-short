"""
Voice Cloning & Word-Timestamp Sync for "Your Body Was Forged Inside a Star"
Clones `scripts/ref_clean.wav` (from `base_voice_eng.mp3`) using F5-TTS MLX
and generates `public/audio/stardust_cloned.mp3` + `src/Shorts/data/stardustManifest.json`.
"""

import json
import subprocess
from pathlib import Path

import mlx_whisper
import numpy as np
import soundfile as sf
from f5_tts_mlx.generate import generate

ROOT = Path(__file__).resolve().parent.parent
BASE_VOICE_MP3 = ROOT / "public" / "component" / "base_voice_eng.mp3"
REF_WAV = ROOT / "scripts" / "ref_clean.wav"
OUT_DIR = ROOT / "public" / "audio"
TMP_DIR = ROOT / "scripts" / "tmp_stardust_segments"
FINAL_WAV = OUT_DIR / "stardust_cloned.wav"
FINAL_MP3 = OUT_DIR / "stardust_cloned.mp3"
MANIFEST_PATH = ROOT / "src" / "Shorts" / "data" / "stardustManifest.json"

SAMPLE_RATE = 24000
PAUSE_BETWEEN_SCENES_SEC = 0.22

SCENES = [
    {
        "id": "hook",
        "text": "Your body was forged inside a star.",
        "duration": 8.9,
    },
    {
        "id": "hydrogen",
        "text": "The hydrogen in you is nearly as old as the universe itself.",
        "duration": 10.1,
    },
    {
        "id": "star_kitchen",
        "text": "But the carbon, oxygen, and iron, those were cooked inside stars.",
        "duration": 10.6,
    },
    {
        "id": "supernova",
        "text": "When massive stars died, they exploded, scattering those atoms across space.",
        "duration": 10.7,
    },
    {
        "id": "planets_you",
        "text": "Those atoms drifted, gathered, and became planets, and eventually, you.",
        "duration": 10.8,
    },
    {
        "id": "closing",
        "text": "You are stardust, looking back at the stars.",
        "duration": 9.2,
    },
]


def ensure_reference_wav() -> None:
    if REF_WAV.exists():
        return
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-ss",
            "5.0",
            "-i",
            str(BASE_VOICE_MP3),
            "-t",
            "5.5",
            "-ar",
            str(SAMPLE_RATE),
            "-ac",
            "1",
            str(REF_WAV),
        ],
        check=True,
    )


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    TMP_DIR.mkdir(parents=True, exist_ok=True)
    MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)

    ensure_reference_wav()
    ref_text = "Wait, you have never actually touched anything in your entire life."

    pause_samples = np.zeros(int(SAMPLE_RATE * PAUSE_BETWEEN_SCENES_SEC), dtype=np.float32)
    combined_chunks: list[np.ndarray] = []
    scene_timings = []
    cursor_sec = 0.0

    for idx, scene in enumerate(SCENES):
        seg_path = TMP_DIR / f"{idx:02d}_{scene['id']}.wav"
        if not seg_path.exists():
            print(f"[{idx + 1}/{len(SCENES)}] Cloning voice for '{scene['id']}': {scene['text']}")
            generate(
                generation_text=scene["text"],
                duration=scene["duration"],
                ref_audio_path=str(REF_WAV),
                ref_audio_text=ref_text,
                steps=16,
                speed=1.05,
                seed=300 + idx,
                output_path=str(seg_path),
            )
        else:
            print(f"[{idx + 1}/{len(SCENES)}] Using cached '{seg_path.name}'")

        audio, sr = sf.read(str(seg_path), dtype="float32")
        if sr != SAMPLE_RATE:
            raise RuntimeError(f"Expected {SAMPLE_RATE} Hz, got {sr} Hz")
        if audio.ndim > 1:
            audio = audio.mean(axis=1)

        non_silent = np.where(np.abs(audio) > 0.004)[0]
        if len(non_silent) > 0:
            start_i = max(0, int(non_silent[0]) - int(0.04 * SAMPLE_RATE))
            end_i = min(len(audio), int(non_silent[-1]) + int(0.08 * SAMPLE_RATE))
            audio = audio[start_i:end_i]

        seg_dur = len(audio) / SAMPLE_RATE
        scene_timings.append(
            {
                "id": scene["id"],
                "text": scene["text"],
                "startSec": round(cursor_sec, 3),
                "endSec": round(cursor_sec + seg_dur, 3),
            }
        )
        combined_chunks.append(audio)
        cursor_sec += seg_dur

        if idx < len(SCENES) - 1:
            combined_chunks.append(pause_samples)
            cursor_sec += PAUSE_BETWEEN_SCENES_SEC

    full_audio = np.concatenate(combined_chunks)
    peak = float(np.max(np.abs(full_audio)))
    if peak > 0:
        full_audio = full_audio * (0.84 / peak)

    sf.write(str(FINAL_WAV), full_audio, SAMPLE_RATE)
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-i",
            str(FINAL_WAV),
            "-codec:a",
            "libmp3lame",
            "-b:a",
            "192k",
            str(FINAL_MP3),
        ],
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
            token = w.get("word", "").strip()
            if token:
                words.append(
                    {
                        "word": token,
                        "start": round(float(w["start"]), 3),
                        "end": round(float(w["end"]), 3),
                    }
                )

    manifest = {
        "audioFile": "audio/stardust_cloned.mp3",
        "durationSec": round(len(full_audio) / SAMPLE_RATE, 3),
        "scenes": scene_timings,
        "words": words,
    }
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"Done! Duration: {manifest['durationSec']}s | Words: {len(words)}")
    print(f"Saved audio -> {FINAL_MP3}")
    print(f"Saved manifest -> {MANIFEST_PATH}")


if __name__ == "__main__":
    main()
