"""
Local Voice Cloning & Word-Timestamp Sync Pipeline
Clones `public/component/base_voice_eng.mp3` using F5-TTS MLX on Apple Silicon
and generates scene-by-scene narration + word-level timestamps for Remotion.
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
TMP_DIR = ROOT / "scripts" / "tmp_segments"
FINAL_WAV = OUT_DIR / "never_touched_cloned.wav"
FINAL_MP3 = OUT_DIR / "never_touched_cloned.mp3"
MANIFEST_PATH = ROOT / "src" / "Shorts" / "data" / "narrationManifest.json"

SAMPLE_RATE = 24000
PAUSE_BETWEEN_SCENES_SEC = 0.22

SCENES = [
    {
        "id": "hook",
        "text": "Wait, you have never actually touched anything in your life.",
    },
    {
        "id": "empty_space",
        "text": "Ninety-nine point nine percent of an atom is completely empty space.",
    },
    {
        "id": "bounding_zoom",
        "text": "Zoom into your hand, right down to the atomic level.",
    },
    {
        "id": "orbitals",
        "text": "Every atom is wrapped in a cloud of negative electrons.",
    },
    {
        "id": "repulsion",
        "text": "When you press a table, those electrons violently repel each other.",
    },
    {
        "id": "reveal",
        "text": "So right now, you are hovering point one nanometers above your chair.",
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


def transcribe_reference() -> str:
    print("Transcribing reference audio for F5-TTS...")
    res = mlx_whisper.transcribe(
        str(REF_WAV),
        path_or_hf_repo="mlx-community/whisper-base.en-mlx",
    )
    text = res["text"].strip()
    print(f"Reference transcript: {text!r}")
    return text


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    TMP_DIR.mkdir(parents=True, exist_ok=True)
    MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)

    ensure_reference_wav()
    ref_text = transcribe_reference()

    pause_samples = np.zeros(int(SAMPLE_RATE * PAUSE_BETWEEN_SCENES_SEC), dtype=np.float32)
    combined_chunks: list[np.ndarray] = []
    scene_timings = []
    cursor_sec = 0.0

    for idx, scene in enumerate(SCENES):
        seg_path = TMP_DIR / f"{idx:02d}_{scene['id']}.wav"
        if not seg_path.exists():
            print(f"[{idx + 1}/{len(SCENES)}] Cloning voice for scene '{scene['id']}': {scene['text']}")
            generate(
                generation_text=scene["text"],
                estimate_duration=True,
                ref_audio_path=str(REF_WAV),
                ref_audio_text=ref_text,
                steps=16,
                speed=1.02,
                seed=42 + idx,
                output_path=str(seg_path),
            )
        else:
            print(f"[{idx + 1}/{len(SCENES)}] Using cached segment '{seg_path.name}'")

        audio, sr = sf.read(str(seg_path), dtype="float32")
        if sr != SAMPLE_RATE:
            raise RuntimeError(f"Expected {SAMPLE_RATE} Hz, got {sr} Hz")
        if audio.ndim > 1:
            audio = audio.mean(axis=1)

        # Trim trailing/leading near-silence gently
        threshold = 0.004
        non_silent = np.where(np.abs(audio) > threshold)[0]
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
    # Peak normalize to -1.5 dBFS for crisp Shorts loudness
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
        "audioFile": "audio/never_touched_cloned.mp3",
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
