"""
Langkah 1: Generate vo-magenta.mp3 at normal 1.0x pace with tight 0.2-0.3s pauses.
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
TMP_DIR = ROOT / "audio" / "tmp_magenta_v1"
FINAL_WAV = OUT_DIR / "vo-magenta.wav"
FINAL_MP3 = OUT_DIR / "vo-magenta.mp3"
MANIFEST_PATH = OUT_DIR / "magenta_manifest.json"

SAMPLE_RATE = 24000

LINES = [
    {"id": "01a", "scene": "scene1", "pause_after": 0.22, "text": "Look at this bright pink color, magenta."},
    {"id": "01b", "scene": "scene1", "pause_after": 0.22, "text": "You see it everywhere."},
    {"id": "01c", "scene": "scene1", "pause_after": 0.30, "text": "Yet in physics, magenta doesn't actually exist."},

    {"id": "02a", "scene": "scene2_2d", "pause_after": 0.22, "text": "Every real color in a rainbow has its own wavelength of light."},
    {"id": "02b", "scene": "scene2_3d", "pause_after": 0.20, "text": "Red is on one end, and violet is on the other."},
    {"id": "02c", "scene": "scene2_3d", "pause_after": 0.30, "text": "Look anywhere between them, you'll never find magenta."},

    {"id": "03a", "scene": "scene3", "pause_after": 0.25, "text": "So how are you seeing it right now?"},
    {"id": "03b", "scene": "scene3", "pause_after": 0.22, "text": "Your eyes have three color sensors, red, green, and blue."},
    {"id": "03c", "scene": "scene3", "pause_after": 0.30, "text": "When red and blue hit your eyes with no green in the middle, your brain panics."},

    {"id": "04a", "scene": "scene4", "pause_after": 0.30, "text": "Instead of seeing a mix, it literally invents a brand-new color to bridge the gap."},

    {"id": "05a", "scene": "scene5", "pause_after": 0.22, "text": "Magenta isn't a wavelength of light."},
    {"id": "05b", "scene": "scene5", "pause_after": 0.30, "text": "It's a hallucination your brain made up just to close the circle."},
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

    chunks = [np.zeros(int(0.20 * SAMPLE_RATE), dtype=np.float32)]
    cursor = 0.20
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
                speed=1.03,
                seed=600 + idx,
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
                    "start": round(float(w["start"]), 3),
                    "end": round(float(w["end"]), 3),
                })

    if words and words[0]["start"] < 0.18:
        words[0]["start"] = 0.18

    scenes = {}
    for lt in line_timings:
        sc = lt["scene"]
        if sc not in scenes:
            scenes[sc] = {"startSec": lt["startSec"], "endSec": lt["endSec"]}
        else:
            scenes[sc]["endSec"] = lt["endSec"]

    manifest = {
        "audioFile": "vo-magenta.mp3",
        "videoFile": "PlainSight_EP07_Hero3D.mp4",
        "durationSec": audio_dur,
        "scenes": scenes,
        "lines": line_timings,
        "words": words,
    }
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"Done! Audio Duration: {audio_dur}s | Words: {len(words)} | Saved -> {FINAL_MP3}")


if __name__ == "__main__":
    main()
