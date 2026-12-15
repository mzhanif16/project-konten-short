"""
Local Voice Cloning & Word-Timestamp Pipeline for PlainSight EP04 (Gravity)
Uses short 1-sentence chunks so F5-TTS MLX stays crisp, fast, and free of repetition.
"""

import json
import subprocess
from pathlib import Path

import mlx_whisper
import numpy as np
import soundfile as sf
from f5_tts_mlx.generate import generate

ROOT = Path(__file__).resolve().parent.parent
BASE_VOICE_MP3 = ROOT / "voice" / "base_voice_eng.mp3"
REF_WAV = ROOT / "audio" / "ref_clean.wav"
OUT_DIR = ROOT / "audio"
TMP_DIR = ROOT / "audio" / "tmp_lines"
FINAL_WAV = OUT_DIR / "gravity_vo.wav"
FINAL_MP3 = OUT_DIR / "gravity_vo.mp3"
MANIFEST_PATH = OUT_DIR / "gravity_manifest.json"

SAMPLE_RATE = 24000
TOTAL_DURATION_SEC = 50.0

# Each line is <= 12 words so F5-TTS duration estimation stays accurate and clean.
LINES = [
    # Scene 1: 0.0 - 4.5s
    {"id": "01a", "scene": "01_hook", "start_sec": 0.15, "max_sec": 1.6, "text": "Drop your phone right now."},
    {"id": "01b", "scene": "01_hook", "start_sec": 1.85, "max_sec": 2.5, "text": "Gravity isn't actually a force pulling anything."},

    # Scene 2: 4.5 - 13.0s
    {"id": "02a", "scene": "02_setup", "start_sec": 4.65, "max_sec": 2.8, "text": "For centuries, we pictured gravity like an invisible rope."},
    {"id": "02b", "scene": "02_setup", "start_sec": 7.60, "max_sec": 2.8, "text": "The Earth grabbing objects and yanking them down."},
    {"id": "02c", "scene": "02_setup", "start_sec": 10.55, "max_sec": 2.3, "text": "It makes total sense, until Einstein shattered it."},

    # Scene 3: 13.0 - 25.0s
    {"id": "03a", "scene": "03_conflict", "start_sec": 13.15, "max_sec": 3.2, "text": "He realized space isn't empty, it's a flexible fabric."},
    {"id": "03b", "scene": "03_conflict", "start_sec": 16.50, "max_sec": 2.8, "text": "Massive objects like Earth bend that fabric inward."},
    {"id": "03c", "scene": "03_conflict", "start_sec": 19.45, "max_sec": 2.5, "text": "So when you drop something, nothing is pulling it."},
    {"id": "03d", "scene": "03_conflict", "start_sec": 22.05, "max_sec": 2.8, "text": "It is simply sliding along curved space-time."},

    # Scene 4: 25.0 - 38.0s
    {"id": "04a", "scene": "04_twist", "start_sec": 25.15, "max_sec": 3.6, "text": "Wait, if falling is natural, why do you feel heavy?"},
    {"id": "04b", "scene": "04_twist", "start_sec": 28.90, "max_sec": 2.5, "text": "Because the ground is getting in your way."},
    {"id": "04c", "scene": "04_twist", "start_sec": 31.55, "max_sec": 3.2, "text": "Earth's surface is constantly accelerating upward into your feet."},
    {"id": "04d", "scene": "04_twist", "start_sec": 34.90, "max_sec": 2.9, "text": "Pushing you off your natural path through space-time."},

    # Scene 5: 38.0 - 48.0s
    {"id": "05a", "scene": "05_payoff", "start_sec": 38.15, "max_sec": 3.2, "text": "Right now, gravity isn't holding you in your chair."},
    {"id": "05b", "scene": "05_payoff", "start_sec": 41.55, "max_sec": 3.5, "text": "The chair is literally pushing you upward through the universe."},
    {"id": "05c", "scene": "05_payoff", "start_sec": 45.25, "max_sec": 2.2, "text": "Every single second."},
]


def ensure_reference_wav() -> None:
    if REF_WAV.exists():
        return
    subprocess.run(
        [
            "ffmpeg", "-y", "-ss", "5.0", "-i", str(BASE_VOICE_MP3),
            "-t", "5.5", "-ar", str(SAMPLE_RATE), "-ac", "1", str(REF_WAV),
        ],
        check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )


def transcribe_reference() -> str:
    res = mlx_whisper.transcribe(str(REF_WAV), path_or_hf_repo="mlx-community/whisper-base.en-mlx")
    return res["text"].strip()


def trim_silence(audio: np.ndarray, thresh: float = 0.005) -> np.ndarray:
    non_silent = np.where(np.abs(audio) > thresh)[0]
    if len(non_silent) == 0:
        return audio
    s_i = max(0, int(non_silent[0]) - int(0.03 * SAMPLE_RATE))
    e_i = min(len(audio), int(non_silent[-1]) + int(0.06 * SAMPLE_RATE))
    return audio[s_i:e_i]


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    TMP_DIR.mkdir(parents=True, exist_ok=True)

    ensure_reference_wav()
    ref_text = transcribe_reference()
    print("Ref text:", repr(ref_text))

    total_samples = int(TOTAL_DURATION_SEC * SAMPLE_RATE)
    timeline = np.zeros(total_samples, dtype=np.float32)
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
                speed=1.10,
                seed=100 + idx,
                output_path=str(seg_path),
            )

        audio, sr = sf.read(str(seg_path), dtype="float32")
        if audio.ndim > 1:
            audio = audio.mean(axis=1)
        audio = trim_silence(audio)
        dur = len(audio) / SAMPLE_RATE

        if dur > line["max_sec"]:
            ratio = min(1.5, dur / line["max_sec"] * 1.03)
            fit_path = TMP_DIR / f"{line['id']}_fit.wav"
            # Write trimmed first, then tempo-fit
            trim_path = TMP_DIR / f"{line['id']}_trim.wav"
            sf.write(str(trim_path), audio, SAMPLE_RATE)
            subprocess.run(
                [
                    "ffmpeg", "-y", "-i", str(trim_path),
                    "-filter:a", f"atempo={ratio:.4f}",
                    "-ar", str(SAMPLE_RATE), "-ac", "1", str(fit_path),
                ],
                check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            )
            audio, _ = sf.read(str(fit_path), dtype="float32")
            audio = trim_silence(audio)
            dur = len(audio) / SAMPLE_RATE

        s_idx = int(line["start_sec"] * SAMPLE_RATE)
        e_idx = min(total_samples, s_idx + len(audio))
        timeline[s_idx:e_idx] += audio[: e_idx - s_idx]
        line_timings.append({
            "id": line["id"],
            "scene": line["scene"],
            "text": line["text"],
            "startSec": round(line["start_sec"], 3),
            "endSec": round(line["start_sec"] + dur, 3),
        })
        print(f"  -> {line['id']}: {line['start_sec']:.2f}s..{line['start_sec'] + dur:.2f}s (dur={dur:.2f}s)")

    peak = float(np.max(np.abs(timeline)))
    if peak > 0:
        timeline = timeline * (0.84 / peak)

    sf.write(str(FINAL_WAV), timeline, SAMPLE_RATE)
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
            token = w.get("word", "").strip()
            if token:
                words.append({
                    "word": token,
                    "start": round(float(w["start"]), 3),
                    "end": round(float(w["end"]), 3),
                })

    manifest = {
        "audioFile": "audio/gravity_vo.mp3",
        "durationSec": TOTAL_DURATION_SEC,
        "lines": line_timings,
        "words": words,
    }
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"Done! Words: {len(words)} | Saved -> {FINAL_MP3}")


if __name__ == "__main__":
    main()
