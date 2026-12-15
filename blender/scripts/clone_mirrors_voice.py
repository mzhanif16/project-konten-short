"""
Local Voice Cloning & Word-Timestamp Pipeline for PlainSight EP05 (Mirrors)
Calm, natural narrator pace (speed=0.96, no aggressive atempo speedup).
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
TMP_DIR = ROOT / "audio" / "tmp_mirrors_lines"
FINAL_WAV = OUT_DIR / "mirrors_vo.wav"
FINAL_MP3 = OUT_DIR / "mirrors_vo.mp3"
MANIFEST_PATH = OUT_DIR / "mirrors_manifest.json"

SAMPLE_RATE = 24000
TOTAL_DURATION_SEC = 50.0

# Sequential placement per scene with natural pauses (no aggressive speedup)
SCENE_WINDOWS = {
    "01_hook": (0.20, 4.45),
    "02_setup": (4.70, 12.85),
    "03_conflict": (13.15, 24.85),
    "04_twist": (25.15, 37.85),
    "05_payoff": (38.15, 47.80),
}

LINES = [
    {"id": "01a", "scene": "01_hook", "text": "Stand in front of a mirror and point right."},
    {"id": "01b", "scene": "01_hook", "text": "Everyone thinks mirrors flip left and right, but they don't."},

    {"id": "02a", "scene": "02_setup", "text": "Wait, if a mirror flipped things sideways, why not top and bottom?"},
    {"id": "02b", "scene": "02_setup", "text": "Your head stays on top, and your feet stay down."},
    {"id": "02c", "scene": "02_setup", "text": "Point east, and your reflection still points east."},

    {"id": "03a", "scene": "03_conflict", "text": "So why does text on your shirt look backwards?"},
    {"id": "03b", "scene": "03_conflict", "text": "Because a mirror doesn't flip left and right."},
    {"id": "03c", "scene": "03_conflict", "text": "It flips front and back."},
    {"id": "03d", "scene": "03_conflict", "text": "Along the depth axis pointing straight into the glass."},

    {"id": "04a", "scene": "04_twist", "text": "Imagine holding a clear glass card facing the mirror."},
    {"id": "04b", "scene": "04_twist", "text": "You didn't flip it sideways, you turned it around."},
    {"id": "04c", "scene": "04_twist", "text": "A mirror pushes the front straight through the back."},
    {"id": "04d", "scene": "04_twist", "text": "Like turning a glove inside out."},

    {"id": "05a", "scene": "05_payoff", "text": "So the mirror isn't reversing you at all."},
    {"id": "05b", "scene": "05_payoff", "text": "Your brain just imagines stepping inside and turning around."},
    {"id": "05c", "scene": "05_payoff", "text": "You are looking at yourself turned inside out."},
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

    # Group lines by scene and generate at natural speed=0.96
    raw_audios = {}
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
                speed=0.96,
                seed=300 + idx,
                output_path=str(seg_path),
            )
        audio, _ = sf.read(str(seg_path), dtype="float32")
        if audio.ndim > 1:
            audio = audio.mean(axis=1)
        raw_audios[line["id"]] = trim_silence(audio)

    total_samples = int(TOTAL_DURATION_SEC * SAMPLE_RATE)
    timeline = np.zeros(total_samples, dtype=np.float32)
    line_timings = []

    # Place each scene's lines sequentially within the scene window
    for scene_id, (win_start, win_end) in SCENE_WINDOWS.items():
        scene_lines = [l for l in LINES if l["scene"] == scene_id]
        gap = 0.18
        total_speech = sum(len(raw_audios[l["id"]]) / SAMPLE_RATE for l in scene_lines)
        total_needed = total_speech + gap * max(0, len(scene_lines) - 1)
        win_len = win_end - win_start

        # Gentle fit only if total_needed > win_len (at most 1.08x-1.15x, never 1.5x!)
        tempo = 1.0
        if total_needed > win_len:
            tempo = min(1.18, (total_speech / max(0.5, win_len - gap * max(0, len(scene_lines) - 1))) * 1.01)

        cursor = win_start
        for l in scene_lines:
            audio = raw_audios[l["id"]]
            if tempo > 1.01:
                trim_p = TMP_DIR / f"{l['id']}_trim.wav"
                fit_p = TMP_DIR / f"{l['id']}_fit.wav"
                sf.write(str(trim_p), audio, SAMPLE_RATE)
                subprocess.run(
                    ["ffmpeg", "-y", "-i", str(trim_p), "-filter:a", f"atempo={tempo:.4f}", "-ar", str(SAMPLE_RATE), "-ac", "1", str(fit_p)],
                    check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                )
                audio, _ = sf.read(str(fit_p), dtype="float32")
                audio = trim_silence(audio)

            dur = len(audio) / SAMPLE_RATE
            s_idx = int(cursor * SAMPLE_RATE)
            e_idx = min(total_samples, s_idx + len(audio))
            timeline[s_idx:e_idx] += audio[: e_idx - s_idx]
            line_timings.append({
                "id": l["id"],
                "scene": scene_id,
                "text": l["text"],
                "startSec": round(cursor, 3),
                "endSec": round(cursor + dur, 3),
            })
            print(f"  -> {l['id']}: {cursor:.2f}s..{cursor + dur:.2f}s (dur={dur:.2f}s, tempo={tempo:.2f}x)")
            cursor += dur + gap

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

    if words and words[0]["start"] < 0.20:
        words[0]["start"] = 0.20

    manifest = {
        "audioFile": "vo-mirrors.mp3",
        "videoFile": "PlainSight_EP05_Clean3D.mp4",
        "durationSec": TOTAL_DURATION_SEC,
        "lines": line_timings,
        "words": words,
    }
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"Done! Words: {len(words)} | Saved -> {FINAL_MP3}")


if __name__ == "__main__":
    main()
