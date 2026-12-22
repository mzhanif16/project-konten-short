"""
EP25 Synced Usual PlainSight Female VO (blender/audio/ref_clean.wav):
- Reuses cached tmp_vo_usual/01.wav..09.wav
- Clones 10a ("What should we explain next?") + 10b ("Comment below.")
- Transcribes exact word timestamps via mlx_whisper -> public/timings.json
- Generates beat-synced tactile foley SFX + tension bed -> public/audio/master_synced.mp3 (-14 LUFS)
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
TMP_DIR = AUDIO_DIR / "tmp_vo_usual"
RAW_WAV = AUDIO_DIR / "vo_synced_raw.wav"
VO_WAV = AUDIO_DIR / "vo_synced.wav"
SFX_WAV = AUDIO_DIR / "sfx_synced.wav"
MASTER_MP3 = AUDIO_DIR / "master_synced.mp3"
TIMINGS_JSON = PROJ / "public" / "timings.json"
SR = 24000

LINES = [
    ("01", "If you slam a steel hammer onto this tiny glass teardrop, the steel actually dents.", 0.16, 2501),
    ("02", "Even a hydraulic press struggles to crush it.", 0.16, 2502),
    ("03", "This is a Prince Rupert's Drop, formed when molten glass splashes straight into freezing water.", 0.16, 2503),
    ("04", "The outside cools instantly into a rock-hard armor, trapping intense tension deep inside the core.", 0.16, 2504),
    ("05", "Every millimeter of the bulbous head is locked in massive compression, pushing inward like a microscopic shield.", 0.16, 2505),
    ("06", "That is why a speeding bullet shatters against the front.", 0.16, 2506),
    ("07", "Yet the moment you pinch its razor-thin tail, you expose that hidden tension core.", 0.16, 2507),
    ("08", "A chain-reaction crack rips through the glass at sixteen hundred meters per second,", 0.10, 2508),
    ("09", "turning an indestructible shield into fine dust in less than a millisecond.", 0.18, 2509),
    ("10a", "What should we explain next?", 0.14, 2510),
    ("10b", "Comment below.", 0.20, 2511),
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

    # Very gentle 1.06x pace for crisp natural delivery + -14 LUFS normalize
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

    # Build crisp 1-2 word pop-in captions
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
        "hammerHit": find_word("slam", 0.0),
        "steelDent": find_word("dents", 1.5),
        "pressStart": find_word("hydraulic", 4.0),
        "moltenDrop": find_word("molten", 8.0),
        "waterQuench": find_word("freezing", 10.0),
        "xrayShell": find_word("armor", 14.0),
        "tensionCore": find_word("tension", 16.0),
        "compression": find_word("compression", 21.0),
        "bulletHit": find_word("bullet", 26.0),
        "tailPinch": find_word("pinch", 30.0),
        "crackWave": find_word("crack", 35.0),
        "dustShatter": find_word("dust", 41.0),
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
    print(f"Synced timings saved! Duration: {total_dur:.2f}s | Words: {len(words)} | Captions: {len(captions)}")
    print("Cues:", json.dumps(cues, indent=2))

    # Build synced tactile SFX + tension bed
    D = payload["duration"]
    N = int(sr * D)
    out = np.zeros(N, dtype=np.float32)
    rng = np.random.default_rng(25)

    def put(sig, t, g=1.0):
        idx = int(t * sr)
        if idx < 0 or idx >= N:
            return
        n = min(len(sig), N - idx)
        out[idx:idx + n] += sig[:n] * g

    def lp(x, a):
        y = np.zeros_like(x)
        s = 0.0
        for idx in range(len(x)):
            s += a * (x[idx] - s)
            y[idx] = s
        return y

    def env(n, a=0.01, r=0.2):
        e = np.ones(n, dtype=np.float32)
        A = int(a * sr)
        R = int(r * sr)
        if A > 0:
            e[:A] = np.linspace(0, 1, A)
        if R > 0:
            e[-R:] *= np.linspace(1, 0, R)
        return e

    def metallic_clank():
        n = int(0.45 * sr); t = np.arange(n) / sr
        s = (
            np.sin(2 * np.pi * 120 * t) * np.exp(-t * 14)
            + 0.6 * np.sin(2 * np.pi * 680 * t) * np.exp(-t * 18)
            + 0.4 * np.sin(2 * np.pi * 1420 * t) * np.exp(-t * 24)
            + 0.5 * lp(rng.standard_normal(n).astype(np.float32), 0.2) * np.exp(-t * 30)
        )
        return (s / max(1e-6, np.abs(s).max())).astype(np.float32)

    def sizzle(d=1.4):
        n = int(d * sr); x = rng.standard_normal(n).astype(np.float32)
        s = x - lp(x, 0.15)
        return (s / max(1e-6, np.abs(s).max()) * env(n, 0.05, 0.5)).astype(np.float32)

    def pulse_tone(f0=180, d=0.5):
        n = int(d * sr); t = np.arange(n) / sr
        return (np.sin(2 * np.pi * f0 * t) * np.exp(-t * 6)).astype(np.float32)

    def snap_crack():
        n = int(0.18 * sr); t = np.arange(n) / sr; x = rng.standard_normal(n).astype(np.float32)
        s = x * np.exp(-t * 45) + 0.6 * np.sin(2 * np.pi * 2400 * t) * np.exp(-t * 60)
        return (s / max(1e-6, np.abs(s).max())).astype(np.float32)

    def glass_shatter(d=1.6):
        n = int(d * sr); t = np.arange(n) / sr; s = np.zeros(n, dtype=np.float32)
        burst = rng.standard_normal(n).astype(np.float32)
        s += (burst - lp(burst, 0.25)) * np.exp(-t * 7) * 0.7
        for _ in range(28):
            fr = float(rng.uniform(2200, 6800))
            st = int(rng.uniform(0.0, 0.35) * sr)
            ln = min(n - st, int(rng.uniform(0.06, 0.28) * sr))
            tt = np.arange(ln) / sr
            s[st:st + ln] += np.sin(2 * np.pi * fr * tt) * np.exp(-tt * 18) * float(rng.uniform(0.08, 0.24))
        return (s / max(1e-6, np.abs(s).max())).astype(np.float32)

    t_all = np.arange(N, dtype=np.float32) / sr
    bed = (
        0.5 * np.sin(2 * np.pi * 55 * t_all)
        + 0.3 * np.sin(2 * np.pi * 82.4 * t_all) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.5 * t_all))
    )
    out += bed * env(N, 0.6, 0.8) * 0.055

    put(metallic_clank(), cues["hammerHit"] + 0.18, 0.52)
    put(metallic_clank(), cues["pressStart"] + 0.9, 0.34)
    put(sizzle(1.4), cues["waterQuench"] + 0.1, 0.22)
    put(pulse_tone(190, 0.7), cues["xrayShell"], 0.18)
    put(pulse_tone(120, 0.8), cues["tensionCore"], 0.20)
    put(pulse_tone(240, 0.6), cues["compression"], 0.16)
    put(metallic_clank(), cues["bulletHit"] + 0.22, 0.58)
    put(snap_crack(), cues["tailPinch"] + 0.35, 0.55)
    put(glass_shatter(1.7), cues["crackWave"] + 0.12, 0.62)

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
    print(f"Saved synced master: {MASTER_MP3}")


if __name__ == "__main__":
    main()
