"""
EP18 "Why Elevator Close Door Buttons Are Secretly Fake" — Tahap 3:
Clone voiceover using F5-TTS (ref_clean.wav), normalize to -14 LUFS,
and extract timeline.json (duration, 30fps RMS envelope for lip-sync, and word timestamps).
"""

import json
import subprocess
from pathlib import Path

import mlx_whisper
import numpy as np
import soundfile as sf
from f5_tts_mlx.generate import generate

PROJECT_DIR = Path(__file__).resolve().parent.parent
REPO_ROOT = PROJECT_DIR.parent.parent
REF_WAV = REPO_ROOT / "blender" / "audio" / "ref_clean.wav"

AUDIO_DIR = PROJECT_DIR / "audio"
TMP_DIR = AUDIO_DIR / "tmp_vo"
RAW_WAV = AUDIO_DIR / "vo-elevator-raw.wav"
FINAL_WAV = AUDIO_DIR / "vo-elevator.wav"
FINAL_MP3 = AUDIO_DIR / "vo-elevator.mp3"
TIMELINE_PATH = PROJECT_DIR / "timeline.json"

SAMPLE_RATE = 24000
VIDEO_FPS = 30

# Clean TTS input (no em-dashes or quotes to prevent pause hallucinations)
LINES = [
    {
        "id": "01",
        "pause_after": 0.18,
        "text": "Every morning, Leo sprints into the elevator, spots his most talkative coworker down the hall, and smashes the Close Door button like his life depends on it.",
        "seed": 1801,
    },
    {
        "id": "02a",
        "pause_after": 0.14,
        "text": "One press, five presses, twenty presses, nothing happens.",
        "seed": 1812,
    },
    {
        "id": "02b",
        "pause_after": 0.22,
        "text": "The door just sits there, wide open.",
        "seed": 1803,
    },
    {
        "id": "03",
        "pause_after": 0.22,
        "text": "Here's the secret, that button is completely fake.",
        "seed": 1804,
    },
    {
        "id": "04a",
        "pause_after": 0.18,
        "text": "Since disability laws set mandatory wait times in the 1990s, most elevator Close Door buttons were literally disconnected from the motor.",
        "seed": 1805,
    },
    {
        "id": "04b",
        "pause_after": 0.22,
        "text": "Behind that glowing plastic, there's often no wire at all.",
        "seed": 1806,
    },
    {
        "id": "05a",
        "pause_after": 0.16,
        "text": "Engineers leave it there on purpose, it's a placebo button.",
        "seed": 1807,
    },
    {
        "id": "05b",
        "pause_after": 0.24,
        "text": "Just pressing it tricks your stressed brain into feeling in control, cutting wait frustration in half.",
        "seed": 1808,
    },
    {
        "id": "06",
        "pause_after": 0.20,
        "text": "Leo steps out feeling like a time-saving genius, four seconds before the door finally closes itself.",
        "seed": 1809,
    },
]


def trim_silence(audio: np.ndarray, thresh: float = 0.009) -> np.ndarray:
    non_silent = np.where(np.abs(audio) > thresh)[0]
    if len(non_silent) == 0:
        return audio
    s_i = max(0, int(non_silent[0]) - int(0.02 * SAMPLE_RATE))
    e_i = min(len(audio), int(non_silent[-1]) + int(0.04 * SAMPLE_RATE))
    return audio[s_i:e_i]


def compute_rms_envelope(audio: np.ndarray, sr: int, fps: int) -> list[float]:
    samples_per_frame = sr / fps
    total_frames = int(np.ceil(len(audio) / samples_per_frame))
    rms_vals = []
    for f in range(total_frames):
        s = int(f * samples_per_frame)
        e = min(len(audio), int((f + 1) * samples_per_frame))
        if e <= s:
            rms_vals.append(0.0)
        else:
            chunk = audio[s:e]
            rms_vals.append(float(np.sqrt(np.mean(chunk * chunk))))
    peak = max(rms_vals) if rms_vals else 1.0
    if peak <= 1e-6:
        return [0.0] * len(rms_vals)
    return [round(v / peak, 3) for v in rms_vals]


def main() -> None:
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    TMP_DIR.mkdir(parents=True, exist_ok=True)

    res = mlx_whisper.transcribe(str(REF_WAV), path_or_hf_repo="mlx-community/whisper-base.en-mlx")
    ref_text = res["text"].strip()
    print("Ref text:", repr(ref_text))

    chunks = [np.zeros(int(0.08 * SAMPLE_RATE), dtype=np.float32)]
    cursor = 0.08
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
                speed=1.08,
                seed=line["seed"],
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

    raw_audio = np.concatenate(chunks)
    sf.write(str(RAW_WAV), raw_audio, SAMPLE_RATE)

    # Normalize to -14 LUFS per workflow standard
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-i",
            str(RAW_WAV),
            "-af",
            "loudnorm=I=-14:TP=-1.5:LRA=11",
            "-ar",
            str(SAMPLE_RATE),
            str(FINAL_WAV),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    subprocess.run(
        ["ffmpeg", "-y", "-i", str(FINAL_WAV), "-codec:a", "libmp3lame", "-b:a", "192k", str(FINAL_MP3)],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    RAW_WAV.unlink(missing_ok=True)

    norm_audio, norm_sr = sf.read(str(FINAL_WAV), dtype="float32")
    if norm_audio.ndim > 1:
        norm_audio = norm_audio.mean(axis=1)
    audio_dur = round(len(norm_audio) / norm_sr, 3)
    rms_env = compute_rms_envelope(norm_audio, norm_sr, VIDEO_FPS)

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

    timeline = {
        "fps": VIDEO_FPS,
        "durationSec": audio_dur,
        "totalFrames": len(rms_env),
        "lines": line_timings,
        "words": words,
        "rmsEnvelope": rms_env,
    }
    TIMELINE_PATH.write_text(json.dumps(timeline, indent=2))
    print(f"Done! Duration: {audio_dur:.3f}s | Frames (@30fps): {len(rms_env)} | Words: {len(words)}")


if __name__ == "__main__":
    main()
