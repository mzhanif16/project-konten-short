"""
Poin 1: Generate vo-mirrors-v2.mp3 at normal 1.0x pace with 0.3-0.5s natural pauses.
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
TMP_DIR = ROOT / "audio" / "tmp_mirrors_v2"
FINAL_WAV = OUT_DIR / "vo-mirrors-v2.wav"
FINAL_MP3 = OUT_DIR / "vo-mirrors-v2.mp3"
MANIFEST_PATH = OUT_DIR / "mirrors_v2_manifest.json"

SAMPLE_RATE = 24000

# Dense script broken into clean single-sentence chunks (1.0x natural pace, 0.30-0.45s pauses)
LINES = [
    {"id": "01a", "scene": "scene1", "pause_after": 0.30, "text": "Point to your right in a mirror."},
    {"id": "01b", "scene": "scene1", "pause_after": 0.30, "text": "Your reflection points to its left."},
    {"id": "01c", "scene": "scene1", "pause_after": 0.42, "text": "Everyone thinks mirrors flip left and right, but they don't."},

    {"id": "02a", "scene": "scene2", "pause_after": 0.32, "text": "Think about it."},
    {"id": "02b", "scene": "scene2", "pause_after": 0.32, "text": "If a mirror flipped sideways, why wouldn't it flip top and bottom?"},
    {"id": "02c", "scene": "scene2", "pause_after": 0.30, "text": "Your head stays up, and your feet stay down."},
    {"id": "02d", "scene": "scene2", "pause_after": 0.45, "text": "Point east, and your reflection still points east."},

    {"id": "03a", "scene": "scene3", "pause_after": 0.30, "text": "So why does text look backwards?"},
    {"id": "03b", "scene": "scene3", "pause_after": 0.45, "text": "Because mirrors don't flip left and right, they flip front and back, straight into the glass."},

    {"id": "04a_1", "scene": "scene4a", "pause_after": 0.30, "text": "Imagine holding a clear glass card with an arrow."},
    {"id": "04a_2", "scene": "scene4a", "pause_after": 0.42, "text": "You didn't flip it sideways, you just turned it around."},

    {"id": "04b_1", "scene": "scene4b", "pause_after": 0.42, "text": "A mirror pushes the front straight through the back, like turning a glove inside out."},

    {"id": "05a", "scene": "scene5", "pause_after": 0.35, "text": "Your brain just imagines stepping inside and turning around."},
    {"id": "05b", "scene": "scene5", "pause_after": 0.35, "text": "You aren't flipped, you're turned inside out."},
]


def trim_silence(audio: np.ndarray, thresh: float = 0.008) -> np.ndarray:
    non_silent = np.where(np.abs(audio) > thresh)[0]
    if len(non_silent) == 0:
        return audio
    s_i = max(0, int(non_silent[0]) - int(0.025 * SAMPLE_RATE))
    e_i = min(len(audio), int(non_silent[-1]) + int(0.055 * SAMPLE_RATE))
    return audio[s_i:e_i]


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    TMP_DIR.mkdir(parents=True, exist_ok=True)

    res = mlx_whisper.transcribe(str(REF_WAV), path_or_hf_repo="mlx-community/whisper-base.en-mlx")
    ref_text = res["text"].strip()
    print("Ref text:", repr(ref_text))

    chunks = [np.zeros(int(0.25 * SAMPLE_RATE), dtype=np.float32)]
    cursor = 0.25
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
                seed=400 + idx,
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

    if words and words[0]["start"] < 0.22:
        words[0]["start"] = 0.22

    # Compute scene start/end windows directly from lines
    scenes = {}
    for lt in line_timings:
        sc = lt["scene"]
        if sc not in scenes:
            scenes[sc] = {"startSec": lt["startSec"], "endSec": lt["endSec"]}
        else:
            scenes[sc]["endSec"] = lt["endSec"]

    manifest = {
        "audioFile": "vo-mirrors-v2.mp3",
        "videoFile": "PlainSight_EP05_Clean3D_V2.mp4",
        "durationSec": audio_dur,
        "scenes": scenes,
        "lines": line_timings,
        "words": words,
    }
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"Done! Audio Duration: {audio_dur}s | Words: {len(words)} | Saved -> {FINAL_MP3}")


if __name__ == "__main__":
    main()
