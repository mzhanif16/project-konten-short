"""
EP22 "Why Traffic Jams Happen for Literally NO Reason (Phantom Traffic Jam)" — English PlainSight VO:
Generate audio/vo.mp3 using local F5-TTS cloning (ref_clean.wav), normalize to -14 LUFS,
and transcribe word-level timestamps with mlx-whisper -> words_raw.json & captions.json.
"""

import json
import subprocess
from pathlib import Path

import mlx_whisper
import numpy as np
import soundfile as sf
from f5_tts_mlx.generate import generate

PROJ = Path(__file__).resolve().parent.parent
REPO_ROOT = PROJ.parent.parent
REF_WAV = REPO_ROOT / "blender" / "audio" / "ref_clean.wav"
AUDIO_DIR = PROJ / "audio"
TMP_DIR = AUDIO_DIR / "tmp_vo"
RAW_WAV = AUDIO_DIR / "vo_raw.wav"
FINAL_WAV = AUDIO_DIR / "vo.wav"
FINAL_MP3 = AUDIO_DIR / "vo.mp3"
SR = 24000

# Single-sentence segments (clean commas only) to prevent F5-TTS pause hallucinations
LINES = [
    ("01", "Imagine twelve cars cruising smoothly around an empty loop with zero accidents, zero red lights, and zero lane changes.", 0.18, 2201),
    ("02", "Then one sleepy driver taps the brake for half a second because a single pigeon crossed near their bumper.", 0.18, 2202),
    ("03", "The car behind reacts slightly slower and brakes a little harder.", 0.16, 2203),
    ("04", "Each driver amplifies the slowdown until the last car comes to a complete dead stop.", 0.18, 2204),
    ("05", "This is called a Phantom Traffic Jam.", 0.22, 2205),
    ("06", "Even creepier, the cars move forward, yet that glowing red traffic wave actually travels backward around the entire highway.", 0.18, 2206),
    ("07", "So even after the pigeon flies away, you are stuck in traffic caused by literally nothing.", 0.18, 2207),
    ("08", "Want to kill the wave?", 0.16, 2208),
    ("09", "Instead of riding the bumper ahead, leave a steady buffer gap and glide at a constant speed.", 0.16, 2209),
    ("10", "That tiny cushion absorbs the brake ripple like a sponge, turning a dead stop back into smooth green flow.", 0.20, 2210),
    ("11", "Congrats, you just deleted a phantom traffic jam.", 0.18, 2211),
    ("12", "Sometimes slowing down a little helps everyone move faster.", 0.18, 2212),
    ("13a", "What should we explain next?", 0.14, 2213),
    ("13b", "Comment below.", 0.15, 2214),
]


def trim_silence(audio: np.ndarray, thresh: float = 0.009) -> np.ndarray:
    non_silent = np.where(np.abs(audio) > thresh)[0]
    if len(non_silent) == 0:
        return audio
    s_i = max(0, int(non_silent[0]) - int(0.02 * SR))
    e_i = min(len(audio), int(non_silent[-1]) + int(0.04 * SR))
    return audio[s_i:e_i]


def main() -> None:
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    TMP_DIR.mkdir(parents=True, exist_ok=True)

    res = mlx_whisper.transcribe(str(REF_WAV), path_or_hf_repo="mlx-community/whisper-base.en-mlx")
    ref_text = res["text"].strip()

    chunks = [np.zeros(int(0.08 * SR), dtype=np.float32)]
    for lid, txt, pause, seed in LINES:
        seg = TMP_DIR / f"{lid}.wav"
        if not seg.exists():
            print(f"Cloning {lid}: {txt}")
            generate(
                generation_text=txt,
                estimate_duration=True,
                ref_audio_path=str(REF_WAV),
                ref_audio_text=ref_text,
                steps=16,
                speed=1.10,
                seed=seed,
                output_path=str(seg),
            )
        audio, _ = sf.read(str(seg), dtype="float32")
        if audio.ndim > 1:
            audio = audio.mean(axis=1)
        chunks.append(trim_silence(audio))
        chunks.append(np.zeros(int(pause * SR), dtype=np.float32))

    raw = np.concatenate(chunks)
    sf.write(str(RAW_WAV), raw, SR)
    subprocess.run(
        ["ffmpeg", "-y", "-i", str(RAW_WAV), "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", str(SR), str(FINAL_WAV)],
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

    aligned = mlx_whisper.transcribe(str(FINAL_WAV), path_or_hf_repo="mlx-community/whisper-base.en-mlx", word_timestamps=True)
    words = []
    for seg in aligned.get("segments", []):
        for w in seg.get("words", []):
            tok = w.get("word", "").strip()
            if tok:
                words.append({"word": tok, "start": round(float(w["start"]), 3), "end": round(float(w["end"]), 3)})

    (PROJ / "words_raw.json").write_text(json.dumps(words, indent=2))

    captions = []
    i = 0
    while i < len(words):
        w0 = words[i]
        w1 = words[i + 1] if i + 1 < len(words) else None
        if w1 and not w0["word"].endswith((".", "?", "!")) and len(w0["word"]) + len(w1["word"]) <= 12:
            captions.append({"text": f"{w0['word']} {w1['word']}", "s": w0["start"], "e": w1["end"]})
            i += 2
        else:
            captions.append({"text": w0["word"], "s": w0["start"], "e": w0["end"]})
            i += 1

    (PROJ / "captions.json").write_text(json.dumps(captions, indent=2))
    dur = len(sf.read(str(FINAL_WAV))[0]) / SR
    print(f"Done! Duration: {dur:.2f}s | Words: {len(words)} | Captions: {len(captions)}")


if __name__ == "__main__":
    main()
