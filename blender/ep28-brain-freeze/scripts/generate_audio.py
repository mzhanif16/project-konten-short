"""
EP28 "Why Brain Freeze Happens (And the 5-Second Tongue Fix)" — Blender Full 3D
Uses usual PlainSight English female voice (blender/audio/ref_clean.wav via f5_tts_mlx)
and outputs audio/master.mp3 + timings.json
"""

import json
import subprocess
from pathlib import Path

import mlx_whisper
import numpy as np
import soundfile as sf
from f5_tts_mlx.generate import generate

PROJ = Path(__file__).resolve().parent.parent
BLENDER_DIR = PROJ.parent
REF_WAV = BLENDER_DIR / "audio" / "ref_clean.wav"
AUDIO_DIR = PROJ / "audio"
TMP_DIR = AUDIO_DIR / "tmp_vo"
RAW_WAV = AUDIO_DIR / "vo_raw.wav"
VO_WAV = AUDIO_DIR / "vo.wav"
SFX_WAV = AUDIO_DIR / "sfx.wav"
MASTER_MP3 = AUDIO_DIR / "master.mp3"
TIMINGS_JSON = PROJ / "timings.json"
SR = 24000

LINES = [
    ("01", "Ever take a huge sip of an iced drink, and suddenly feel like your forehead just got stabbed?", 0.16, 2801),
    ("02", "That is not your brain freezing at all.", 0.16, 2802),
    ("03", "The second icy liquid hits the roof of your mouth, blood vessels above your throat slam shut from the cold shock.", 0.16, 2803),
    ("04", "Your body panics and rushes warm blood right back in, making that artery swell fast.", 0.16, 2804),
    ("05", "The sudden expansion presses straight on a pain nerve connected directly to your forehead, so your brain thinks the pain is up there.", 0.16, 2805),
    ("06a", "Want to stop it in five seconds?", 0.14, 2806),
    ("06b", "Press your warm tongue flat against the roof of your mouth.", 0.16, 2816),
    ("07", "It warms the spot fast, relaxes the artery, and kills the headache faster.", 0.18, 2807),
    ("08a", "What should we explain next?", 0.14, 2808),
    ("08b", "Comment below.", 0.20, 2809),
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
                speed=1.14,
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
        while i < len(words) and len(chunk) < 2 and len(" ".join(w["text"] for w in chunk)) + len(words[i]["text"]) <= 14:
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
        "stabbed": find_word("stabbed", 2.0),
        "mythBust": find_word("brain", 5.0),
        "coldShock": find_word("icy", 8.0),
        "warmRush": find_word("rushes", 14.0),
        "painNerve": find_word("nerve", 20.0),
        "fixStart": find_word("stop", 26.0),
        "relief": find_word("relaxes", 32.0),
        "outro": find_word("explain", 36.0),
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

    # Subtle cinematic foley SFX (ice slurp, cold zing, heartbeat pulse, nerve zap, warm chime)
    D = payload["duration"]
    N = int(sr * D)
    out = np.zeros(N, dtype=np.float32)
    rng = np.random.default_rng(28)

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

    def whoosh(d=0.45):
        n = int(d * sr); x = rng.standard_normal(n).astype(np.float32); t = np.linspace(0, 1, n)
        y = lp(x, 0.07) * np.sin(np.pi * t) ** 2
        return (y / max(1e-6, np.abs(y).max())).astype(np.float32)

    def heartbeat():
        n = int(0.35 * sr); t = np.arange(n) / sr
        s = np.sin(2 * np.pi * (62 + 30 * np.exp(-t * 16)) * t) * np.exp(-t * 12)
        return (s / max(1e-6, np.abs(s).max())).astype(np.float32)

    def ice_zing():
        n = int(0.6 * sr); t = np.arange(n) / sr
        s = np.sin(2 * np.pi * (1480 - 600 * t) * t) * np.exp(-t * 5.0)
        return (s / max(1e-6, np.abs(s).max())).astype(np.float32)

    def chime():
        n = int(1.3 * sr); t = np.arange(n) / sr; s = np.zeros(n, dtype=np.float32)
        for k, fr in enumerate([659, 880, 1046]):
            idx = int(k * 0.08 * sr); tt = t[:n - idx]
            s[idx:] += np.sin(2 * np.pi * fr * tt) * np.exp(-tt * 3.5)
        return (s / max(1e-6, np.abs(s).max())).astype(np.float32)

    put(ice_zing(), cues["stabbed"], 0.16)
    put(whoosh(0.5), cues["mythBust"], 0.22)
    put(ice_zing(), cues["coldShock"], 0.20)
    put(heartbeat(), cues["warmRush"], 0.45)
    put(heartbeat(), cues["warmRush"] + 0.55, 0.40)
    put(heartbeat(), cues["warmRush"] + 1.10, 0.35)
    put(ice_zing(), cues["painNerve"], 0.18)
    put(chime(), cues["fixStart"], 0.22)
    put(chime(), cues["relief"], 0.24)

    out = np.tanh(out * 1.12) * 0.9
    sf.write(str(SFX_WAV), out, sr)

    subprocess.run(
        [
            "ffmpeg", "-v", "error", "-y",
            "-i", str(VO_WAV),
            "-i", str(SFX_WAV),
            "-filter_complex", "[0:a]volume=1.0[vo];[1:a]volume=0.80[sfx];[vo][sfx]amix=inputs=2:duration=longest:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[a]",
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
