"""
EP26 "What Happens Inside a Falling Elevator When You Jump Right Before Impact"
- Uses the usual PlainSight English female cloned voice (blender/audio/ref_clean.wav via f5_tts_mlx)
- Includes "What should we explain next? Comment below." outro
- Extracts exact word-level timestamps via mlx_whisper -> public/timings.json
- Synthesizes tactile foley SFX + subtle tension bed mastered to -14 LUFS -> public/audio/master.mp3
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
AUDIO_DIR = PROJ / "public" / "audio"
TMP_DIR = AUDIO_DIR / "tmp_vo"
RAW_WAV = AUDIO_DIR / "vo_raw.wav"
VO_WAV = AUDIO_DIR / "vo.wav"
SFX_WAV = AUDIO_DIR / "sfx.wav"
MASTER_MP3 = AUDIO_DIR / "master.mp3"
TIMINGS_JSON = PROJ / "public" / "timings.json"
SR = 24000

# Ultra-tight, gripping, character-driven 45-52s script (no internal '?'/'.' inside segments)
LINES = [
    ("01", "If your elevator cable snaps and you jump right before it hits the bottom, will you survive?", 0.16, 2601),
    ("02", "Movies say yes, yet physics gives a brutal answer.", 0.16, 2602),
    ("03", "As the cabin free-falls, both you and the floor accelerate straight down at eighty kilometers per hour.", 0.16, 2603),
    ("04", "Even with perfect timing, a human jump only pushes upward at around ten kilometers per hour.", 0.16, 2604),
    ("05", "Subtract that from eighty, and you still slam the ground at seventy kilometers per hour.", 0.16, 2605),
    ("06", "Even worse, jumping inside a closed box can launch your head straight into the ceiling.", 0.16, 2606),
    ("07", "So what actually boosts your odds?", 0.14, 2607),
    ("08", "Drop completely flat on your back, spread your arms, and cover your face.", 0.16, 2608),
    ("09", "That spreads the brutal impact force evenly across your entire body instead of crushing your legs.", 0.18, 2609),
    ("10a", "What should we explain next?", 0.14, 2610),
    ("10b", "Comment below.", 0.20, 2611),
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
                speed=1.12,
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
        [
            "ffmpeg", "-v", "error", "-y", "-i", str(RAW_WAV),
            "-af", "atempo=1.06,loudnorm=I=-14:TP=-1.5:LRA=11",
            "-ar", "44100", "-ac", "1", str(VO_WAV),
        ],
        check=True,
    )
    RAW_WAV.unlink(missing_ok=True)

    vo_data, sr = sf.read(str(VO_WAV), dtype="float32")
    total_dur = len(vo_data) / sr

    aligned = mlx_whisper.transcribe(str(VO_WAV), path_or_hf_repo="mlx-community/whisper-base.en-mlx", word_timestamps=True)
    words = []
    for seg in aligned.get("segments", []):
        for w in seg.get("words", []):
            tok = w.get("word", "").strip()
            if tok:
                words.append({"text": tok, "start": round(float(w["start"]), 3), "end": round(float(w["end"]), 3)})

    captions = []
    i = 0
    while i < len(words):
        chunk = [words[i]]
        i += 1
        while i < len(words) and len(chunk) < 2 and len(" ".join(w["text"] for w in chunk)) + len(words[i]["text"]) <= 13:
            if chunk[-1]["text"].endswith((".", ",", "?", "!")):
                break
            chunk.append(words[i])
            i += 1
        captions.append({
            "text": " ".join(w["text"] for w in chunk),
            "start": chunk[0]["start"],
            "end": chunk[-1]["end"],
        })

    def find_word(needle, after=0.0):
        low = needle.lower()
        for w in words:
            if w["start"] >= after and low in w["text"].lower():
                return w["start"]
        return after

    cues = {
        "cableSnap": find_word("snaps", 0.0),
        "freeFall": find_word("free", 5.0),
        "jumpTry": find_word("jump", 12.0),
        "subtract70": find_word("seventy", 18.0),
        "ceilingBonk": find_word("ceiling", 22.0),
        "lieFlat": find_word("flat", 27.0),
        "spreadForce": find_word("spreads", 33.0),
        "outro": find_word("explain", 38.0),
    }

    payload = {
        "voice": "ref_clean.wav (f5_tts_mlx)",
        "duration": round(total_dur + 0.55, 3),
        "audioDuration": round(total_dur, 3),
        "cues": cues,
        "words": words,
        "captions": captions,
    }
    TIMINGS_JSON.write_text(json.dumps(payload, indent=2))
    print(f"VO done! Duration: {total_dur:.2f}s | Words: {len(words)} | Captions: {len(captions)}")
    print("Cues:", json.dumps(cues, indent=2))

    # Build kinetic foley SFX + subtle tension bed
    D = payload["duration"]
    N = int(sr * D)
    out = np.zeros(N, dtype=np.float32)
    rng = np.random.default_rng(26)

    def put(sig, t, g=1.0):
        idx = int(t * sr)
        if idx < 0 or idx >= N:
            return
        n = min(len(sig), N - idx)
        out[idx:idx + n] += sig[:n] * g

    def lp(x, a):
        y = np.zeros_like(x); s = 0.0
        for idx in range(len(x)):
            s += a * (x[idx] - s); y[idx] = s
        return y

    def env(n, a=0.01, r=0.2):
        e = np.ones(n, dtype=np.float32)
        A = int(a * sr); R = int(r * sr)
        if A > 0: e[:A] = np.linspace(0, 1, A)
        if R > 0: e[-R:] *= np.linspace(1, 0, R)
        return e

    def cable_snap():
        n = int(0.32 * sr); t = np.arange(n) / sr
        s = (
            rng.standard_normal(n).astype(np.float32) * np.exp(-t * 35)
            + 0.8 * np.sin(2 * np.pi * (820 - 1800 * t) * t) * np.exp(-t * 18)
        )
        return (s / max(1e-6, np.abs(s).max())).astype(np.float32)

    def thud():
        n = int(0.55 * sr); t = np.arange(n) / sr
        s = np.sin(2 * np.pi * (55 + 45 * np.exp(-t * 12)) * t) * np.exp(-t * 7)
        s += lp(rng.standard_normal(n).astype(np.float32), 0.1) * np.exp(-t * 14) * 0.6
        return (s / max(1e-6, np.abs(s).max())).astype(np.float32)

    def whoosh(d=0.4):
        n = int(d * sr); x = rng.standard_normal(n).astype(np.float32); t = np.linspace(0, 1, n)
        y = lp(x, 0.06) * np.sin(np.pi * t) ** 2
        return (y / max(1e-6, np.abs(y).max())).astype(np.float32)

    def alarm_beep():
        n = int(0.22 * sr); t = np.arange(n) / sr
        return (np.sin(2 * np.pi * 880 * t) * env(n, 0.01, 0.04)).astype(np.float32)

    def chime():
        n = int(1.4 * sr); t = np.arange(n) / sr; s = np.zeros(n, dtype=np.float32)
        for k, fr in enumerate([784, 988, 1175]):
            idx = int(k * 0.08 * sr); tt = t[:n - idx]
            s[idx:] += np.sin(2 * np.pi * fr * tt) * np.exp(-tt * 3.5)
        return (s / max(1e-6, np.abs(s).max())).astype(np.float32)

    t_all = np.arange(N, dtype=np.float32) / sr
    bed = (
        0.5 * np.sin(2 * np.pi * 55 * t_all)
        + 0.3 * np.sin(2 * np.pi * 82.4 * t_all) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.6 * t_all))
    )
    out += bed * env(N, 0.5, 0.8) * 0.055

    put(cable_snap(), cues["cableSnap"], 0.65)
    put(alarm_beep(), cues["cableSnap"] + 0.3, 0.14)
    put(alarm_beep(), cues["cableSnap"] + 0.8, 0.12)
    put(whoosh(0.55), cues["freeFall"], 0.25)
    put(whoosh(0.35), cues["jumpTry"], 0.28)
    put(thud(), cues["subtract70"], 0.58)
    put(thud(), cues["ceilingBonk"], 0.45)
    put(chime(), cues["lieFlat"], 0.22)
    put(chime(), cues["spreadForce"], 0.20)

    out = np.tanh(out * 1.15) * 0.9
    sf.write(str(SFX_WAV), out, sr)

    subprocess.run(
        [
            "ffmpeg", "-v", "error", "-y",
            "-i", str(VO_WAV),
            "-i", str(SFX_WAV),
            "-filter_complex", "[0:a]volume=1.0[vo];[1:a]volume=0.82[sfx];[vo][sfx]amix=inputs=2:duration=longest:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[a]",
            "-map", "[a]",
            "-codec:a", "libmp3lame",
            "-b:a", "192k",
            str(MASTER_MP3),
        ],
        check=True,
    )
    print(f"Saved mastered audio: {MASTER_MP3}")


if __name__ == "__main__":
    main()
