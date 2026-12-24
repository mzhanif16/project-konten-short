"""
Generates EP29 "Why Stopped Escalators Feel So Weird" audio/master.mp3 (-14 LUFS) & timings.json.
- Uses usual PlainSight female voice (blender/audio/ref_clean.wav via f5_tts_mlx).
- Starts VO at t=2.0s (after 2s S01 cold-open stumble + hat whoosh) so total video is 27.0s (<= 28s!).
- Mixes procedural foley SFX: stumble thud, hat whoosh, slow-mo whoosh, cutaway pulses, proud chime,
  and mechanical escalator startup clunk + electric motor whir!
"""

import json
import subprocess
from pathlib import Path

import mlx_whisper
import numpy as np
import soundfile as sf
from f5_tts_mlx.generate import generate

PROJ = Path(__file__).resolve().parent.parent
REF_WAV = PROJ.parent / "audio" / "ref_clean.wav"
AUDIO_DIR = PROJ / "audio"
TMP_DIR = AUDIO_DIR / "tmp_vo"
RAW_WAV = AUDIO_DIR / "vo_raw.wav"
VO_WAV = AUDIO_DIR / "vo.wav"
SFX_WAV = AUDIO_DIR / "sfx.wav"
MASTER_MP3 = AUDIO_DIR / "master.mp3"
TIMINGS_JSON = PROJ / "timings.json"
SR = 24000
TOTAL_DUR = 26.0  # 624 frames @ 24fps (S02 shortened to 2.5s, strictly <= 28s!)

# Exact user narration split into short single-clause lines (prevents F5-TTS multi-chunk hallucination!)
LINES = [
    ("01", "You know it's broken.", 0.14, 2911),
    ("02", "You can see it's not moving.", 0.22, 2912),
    ("03", "So why do you still stumble?", 0.35, 2902),
    ("04", "Your brain has a walking mode just for escalators.", 0.14, 2914),
    ("05", "Lean forward, speed up.", 0.28, 2915),
    ("06", "It switches on automatically, even when you know better.", 0.30, 2904),
    ("07", "Your eyes got the memo.", 0.18, 2917),
    ("08", "Your legs did not.", 0.20, 2918),
]

def trim_silence(audio: np.ndarray, thresh: float = 0.009) -> np.ndarray:
    nz = np.where(np.abs(audio) > thresh)[0]
    if len(nz) == 0:
        return audio
    return audio[max(0, int(nz[0]) - int(0.02 * SR)):min(len(audio), int(nz[-1]) + int(0.04 * SR))]

def main():
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    TMP_DIR.mkdir(parents=True, exist_ok=True)

    ref_text = mlx_whisper.transcribe(str(REF_WAV), path_or_hf_repo="mlx-community/whisper-base.en-mlx")["text"].strip()

    # 2.05s lead silence: S01 stumble (0-1.85s) + record scratch transition (1.82-2.08s) -> VO starts IMMEDIATELY at 2.05s!
    chunks = [np.zeros(int(2.05 * SR), dtype=np.float32)]
    for lid, txt, pause, seed in LINES:
        seg = TMP_DIR / f"v2_{lid}.wav"
        if not seg.exists():
            print(f"Cloning {lid}: {txt}")
            generate(
                generation_text=txt,
                estimate_duration=True,
                ref_audio_path=str(REF_WAV),
                ref_audio_text=ref_text,
                steps=16,
                speed=1.15,
                seed=seed,
                output_path=str(seg),
            )
        audio, _ = sf.read(str(seg), dtype="float32")
        if audio.ndim > 1:
            audio = audio.mean(axis=1)
        audio = trim_silence(audio)
        print(f"  -> {lid} duration: {len(audio)/SR:.2f}s")
        chunks.append(audio)
        chunks.append(np.zeros(int(pause * SR), dtype=np.float32))

    raw = np.concatenate(chunks)
    # Pad cleanly to TOTAL_DUR (27.0s) so S08 & S09 have full breathing room!
    target_n = int(TOTAL_DUR * SR)
    if len(raw) < target_n:
        raw = np.concatenate([raw, np.zeros(target_n - len(raw), dtype=np.float32)])
    else:
        raw = raw[:target_n]
    sf.write(str(RAW_WAV), raw, SR)

    subprocess.run([
        "ffmpeg", "-v", "error", "-y", "-i", str(RAW_WAV),
        "-af", "loudnorm=I=-14:TP=-1.5:LRA=11",
        "-ar", "44100", "-ac", "1", str(VO_WAV),
    ], check=True)
    RAW_WAV.unlink(missing_ok=True)

    vo_data, sr = sf.read(str(VO_WAV), dtype="float32")
    aligned = mlx_whisper.transcribe(str(VO_WAV), path_or_hf_repo="mlx-community/whisper-base.en-mlx", word_timestamps=True)
    words = []
    for seg in aligned.get("segments", []):
        for w in seg.get("words", []):
            tok = w.get("word", "").strip()
            if tok:
                words.append({"text": tok, "start": round(float(w["start"]), 3), "end": round(float(w["end"]), 3)})

    # Build punchy 1-2 word captions + add S01 hook text ("It's NOT EVEN MOVING!")
    captions = [
        {"text": "It's NOT EVEN MOVING!", "start": 0.45, "end": 1.92},
    ]
    i = 0
    while i < len(words):
        chunk = [words[i]]; i += 1
        while i < len(words) and len(chunk) < 2 and len(" ".join(w["text"] for w in chunk)) + len(words[i]["text"]) <= 15:
            if chunk[-1]["text"].endswith((".", ",", "?", "!", ":")):
                break
            chunk.append(words[i]); i += 1
        captions.append({
            "text": " ".join(w["text"] for w in chunk),
            "start": chunk[0]["start"],
            "end": chunk[-1]["end"],
        })

    # Procedural SFX track (stumble thud, hat whoosh, slow-mo whoosh, cutaway pulses, proud chime, escalator startup!)
    N = int(sr * TOTAL_DUR)
    out = np.zeros(N, dtype=np.float32)
    rng = np.random.default_rng(29)

    def put(sig, t, g=1.0):
        idx = int(t * sr)
        if 0 <= idx < N:
            n = min(len(sig), N - idx)
            out[idx:idx + n] += sig[:n] * g

    def lp(x, a):
        y = np.zeros_like(x); s = 0.0
        for k in range(len(x)):
            s += a * (x[k] - s); y[k] = s
        return y

    def thud(d=0.22, f0=115.0):
        n = int(d * sr); t = np.arange(n) / sr
        s = np.sin(2 * np.pi * (f0 * np.exp(-t * 14)) * t) * np.exp(-t * 18) + lp(rng.standard_normal(n).astype(np.float32), 0.12) * np.exp(-t * 25) * 0.5
        return (s / max(1e-6, np.abs(s).max())).astype(np.float32)

    def whoosh(d=0.45, pitch_a=0.14):
        n = int(d * sr); t = np.linspace(0, 1, n)
        x = rng.standard_normal(n).astype(np.float32)
        y = lp(x, pitch_a) * (np.sin(np.pi * t) ** 1.8)
        return (y / max(1e-6, np.abs(y).max())).astype(np.float32)

    def ping(freq=880.0, d=0.35):
        n = int(d * sr); t = np.arange(n) / sr
        s = np.sin(2 * np.pi * freq * t) * np.exp(-t * 10.0)
        return (s / max(1e-6, np.abs(s).max())).astype(np.float32)

    def record_scratch(d=0.28):
        """Classic comedic vinyl record scratch (fast pitch-zip down-up-down) for flashback transition!"""
        n = int(d * sr); t = np.arange(n) / sr
        u = t / d
        # Zippy frequency sweep + gritty vinyl harmonic
        freq = 920.0 * np.exp(-3.8 * u) + 520.0 * np.sin(2 * np.pi * 4.5 * u) ** 2 + 180.0
        phase = 2 * np.pi * np.cumsum(freq) / sr
        s = (np.sin(phase) + 0.45 * np.sin(2.1 * phase) + 0.25 * rng.standard_normal(n).astype(np.float32))
        env = np.sin(np.pi * u) ** 0.6
        y = lp(s.astype(np.float32), 0.35) * env
        return (y / max(1e-6, np.abs(y).max())).astype(np.float32)

    def escalator_start(d=2.55):
        """LOUD heavy metallic relay CLUNK + rising electric motor hum & chain rumble!"""
        n = int(d * sr); t = np.arange(n) / sr
        # Sharp metallic clunk transient + low-end mechanical slam
        clunk = (np.sin(2 * np.pi * 92 * t) * np.exp(-t * 24) * 1.8
                 + np.sin(2 * np.pi * 410 * t) * np.exp(-t * 48) * 0.9
                 + lp(rng.standard_normal(n).astype(np.float32), 0.22) * np.exp(-t * 35) * 1.1)
        ramp = np.minimum(1.0, t / 0.40)
        hum = (np.sin(2 * np.pi * (62 + 30 * ramp) * t) + 0.55 * np.sin(2 * np.pi * (124 + 60 * ramp) * t)) * ramp * 0.48
        rumble = lp(rng.standard_normal(n).astype(np.float32), 0.05) * ramp * 0.58
        s = clunk + hum + rumble
        return (s / max(1e-6, np.abs(s).max())).astype(np.float32)

    # S01: stumble thud (0.46s), hat whoosh (0.56s), handrail grab slap (1.38s), punch-in hit (1.50s)
    put(thud(0.24, 130), 0.46, 0.72)
    put(whoosh(0.48, 0.16), 0.56, 0.62)
    put(thud(0.16, 180), 1.38, 0.45)
    put(thud(0.22, 95),  1.50, 0.55)
    # Record scratch transition into S02 flashback (1.82s..2.10s) - ZERO dead air!
    put(record_scratch(0.28), 1.82, 0.58)
    # S03 (4.5s..8.0s): slow-mo deep whoosh
    put(whoosh(0.90, 0.05), 4.60, 0.38)
    # S04-S07 (8.0s..19.5s): cutaway alert pings & mismatch thump
    put(ping(740, 0.30), 8.10, 0.25)
    put(ping(980, 0.30), 11.10, 0.25)
    put(thud(0.26, 110), 17.40, 0.48)
    # S08 (19.5s..23.0s): careful steps & proud chime
    put(thud(0.14, 140), 20.10, 0.30)
    put(thud(0.14, 140), 21.00, 0.30)
    put(ping(659, 0.50), 21.80, 0.24)
    put(ping(880, 0.55), 21.92, 0.26)
    # S09 (23.0s..26.0s): LOUD CLUNK + HAT WHOOSH (23.42s = f11) + PUNCH-IN HIT (24.92s = f47)!
    put(escalator_start(2.55), 23.42, 0.85)
    put(whoosh(0.42, 0.17), 23.48, 0.60)
    put(thud(0.22, 95), 24.92, 0.58)

    out = np.tanh(out * 1.1) * 0.9
    sf.write(str(SFX_WAV), out, sr)

    subprocess.run([
        "ffmpeg", "-v", "error", "-y",
        "-i", str(VO_WAV), "-i", str(SFX_WAV),
        "-filter_complex", "[0:a]volume=1.0[vo];[1:a]volume=0.82[sfx];[vo][sfx]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[a]",
        "-map", "[a]", "-codec:a", "libmp3lame", "-b:a", "192k", str(MASTER_MP3),
    ], check=True)

    payload = {
        "duration": TOTAL_DUR,
        "fps": 24,
        "totalFrames": int(TOTAL_DUR * 24),
        "words": words,
        "captions": captions,
    }
    TIMINGS_JSON.write_text(json.dumps(payload, indent=2))
    print(f"EP29 Audio DONE! Duration={TOTAL_DUR:.1f}s | Words={len(words)} | Captions={len(captions)} | VO ends at {words[-1]['end'] if words else 0:.2f}s")

if __name__ == "__main__":
    main()
