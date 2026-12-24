"""
EP27 "The Mount Everest Fiberglass Peak Hoax" (Remake)
- Uses the usual PlainSight English female cloned voice (blender/audio/ref_clean.wav via f5_tts_mlx)
- Includes "What should we explain next? Comment below." outro
- Extracts exact word-level timestamps via mlx_whisper -> public/timings.json
- Synthesizes tactile foley SFX (alpine wind, wire buzz, heli rotor, hollow knock, chime) mastered to -14 LUFS -> public/audio/master.mp3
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

# Punchy single-sentence lines (no internal '?'/'.' to prevent silence hallucinations)
LINES = [
    ("01", "He climbed to the top of Mount Everest, wrapped a thick wire around the peak, and powered up the engine.", 0.16, 2701),
    ("02", "Then he drove the wire straight through, until he sliced six feet right off the mountain.", 0.16, 2702),
    ("03", "Next, a helicopter carried it down to a gallery, where he put it on display surrounded by photos and videos.", 0.16, 2703),
    ("04", "And almost everyone believed it, until a reporter tapped the glass and looked closer.", 0.16, 2704),
    ("05", "The peak was completely hollow inside, and made entirely out of fiberglass.", 0.16, 2705),
    ("06", "Everest was never shortened at all, and the whole stunt was just a test to see what people would believe.", 0.18, 2706),
    ("07a", "What should we explain next?", 0.14, 2707),
    ("07b", "Comment below.", 0.20, 2708),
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
            "-af", "atempo=1.08,loudnorm=I=-14:TP=-1.5:LRA=11",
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
        "wireWrap": find_word("wrapped", 1.0),
        "slice": find_word("drove", 4.0),
        "lift": find_word("six", 6.5),
        "heli": find_word("helicopter", 9.0),
        "gallery": find_word("gallery", 11.0),
        "reporter": find_word("reporter", 15.0),
        "hollow": find_word("hollow", 20.0),
        "fiberglass": find_word("fiberglass", 22.0),
        "neverShort": find_word("never", 24.0),
        "test": find_word("test", 27.0),
        "outro": find_word("explain", 29.0),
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

    # Build subtle cinematic foley bed
    D = payload["duration"]
    N = int(sr * D)
    out = np.zeros(N, dtype=np.float32)
    rng = np.random.default_rng(27)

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

    def wire_buzz(d=2.2):
        n = int(d * sr); t = np.arange(n) / sr
        s = 0.5 * np.sin(2 * np.pi * (140 + 40 * np.sin(2 * np.pi * 6 * t)) * t)
        s += 0.35 * rng.standard_normal(n).astype(np.float32) * 0.4
        return (lp(s, 0.12) * env(n, 0.1, 0.25)).astype(np.float32)

    def rotor(d=2.6):
        n = int(d * sr); t = np.arange(n) / sr
        thump = (0.5 + 0.5 * np.sin(2 * np.pi * 11 * t)) ** 4
        s = lp(rng.standard_normal(n).astype(np.float32), 0.08) * thump
        return (s / max(1e-6, np.abs(s).max()) * env(n, 0.15, 0.3)).astype(np.float32)

    def hollow_knock():
        n = int(0.22 * sr); t = np.arange(n) / sr
        s = np.sin(2 * np.pi * 340 * t) * np.exp(-t * 28) + 0.5 * np.sin(2 * np.pi * 680 * t) * np.exp(-t * 36)
        return (s / max(1e-6, np.abs(s).max())).astype(np.float32)

    def chime():
        n = int(1.3 * sr); t = np.arange(n) / sr; s = np.zeros(n, dtype=np.float32)
        for k, fr in enumerate([784, 988, 1175]):
            idx = int(k * 0.075 * sr); tt = t[:n - idx]
            s[idx:] += np.sin(2 * np.pi * fr * tt) * np.exp(-tt * 3.8)
        return (s / max(1e-6, np.abs(s).max())).astype(np.float32)

    # Subtle ambient alpine breeze early -> quiet gallery room tone later
    wind = lp(rng.standard_normal(N).astype(np.float32), 0.025)
    t_all = np.arange(N, dtype=np.float32) / sr
    wind_env = np.where(t_all < cues["gallery"], 0.055, 0.015).astype(np.float32)
    out += wind * wind_env

    put(wire_buzz(2.2), cues["slice"], 0.24)
    put(whoosh(0.5), cues["lift"], 0.26)
    put(rotor(2.6), cues["heli"], 0.22)
    put(whoosh(0.45), cues["gallery"], 0.20)
    put(hollow_knock(), cues["reporter"] + 0.85, 0.45)
    put(hollow_knock(), cues["reporter"] + 1.15, 0.38)
    put(chime(), cues["hollow"], 0.22)
    put(whoosh(0.4), cues["fiberglass"], 0.22)
    put(chime(), cues["test"], 0.20)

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
