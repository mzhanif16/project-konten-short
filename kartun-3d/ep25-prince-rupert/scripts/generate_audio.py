"""
EP25 "Why Crushing a Prince Rupert's Drop Needs a Bullet—Unless You Touch Its Tail"
Stage 2: Generate crisp neural TTS via edge-tts with exact WordBoundary millisecond timestamps,
then synthesize tactile foley SFX + subtle tension underscore mastered to -14 LUFS.
"""

import asyncio
import json
import subprocess
from pathlib import Path

import edge_tts
import numpy as np
import soundfile as sf

PROJ = Path(__file__).resolve().parent.parent
AUDIO_DIR = PROJ / "public" / "audio"
VO_MP3 = AUDIO_DIR / "vo.mp3"
VO_WAV = AUDIO_DIR / "vo.wav"
SFX_WAV = AUDIO_DIR / "sfx.wav"
MASTER_MP3 = AUDIO_DIR / "master.mp3"
TIMINGS_JSON = PROJ / "public" / "timings.json"

VOICE = "en-US-AndrewNeural"
RATE = "+6%"

# Ultra-tight Zack D. Films-style 42-48s script (zero fluff, crisp frame-1 hook)
SCRIPT = (
    "If you slam a steel hammer onto this tiny glass teardrop, the steel actually dents. "
    "Even a hydraulic press struggles to crush it. "
    "This is a Prince Rupert's Drop, formed when molten glass splashes straight into freezing water. "
    "The outside cools instantly into a rock-hard armor, trapping intense tension deep inside the core. "
    "Every millimeter of the bulbous head is locked in massive compression, pushing inward like a microscopic shield. "
    "That is why a speeding bullet shatters against the front. "
    "Yet the moment you pinch its razor-thin tail, you expose that hidden tension core. "
    "A chain-reaction crack rips through the glass at sixteen hundred meters per second, "
    "turning an indestructible shield into fine dust in less than a millisecond."
)


async def gen_vo():
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    comm = edge_tts.Communicate(SCRIPT, VOICE, rate=RATE, boundary="WordBoundary")
    words = []
    audio_bytes = bytearray()

    async for chunk in comm.stream():
        if chunk["type"] == "audio":
            audio_bytes.extend(chunk["data"])
        elif chunk["type"] == "WordBoundary":
            start = chunk["offset"] / 10_000_000.0
            dur = chunk["duration"] / 10_000_000.0
            text = chunk["text"].strip()
            if text:
                words.append({
                    "text": text,
                    "start": round(start, 3),
                    "end": round(start + dur, 3),
                })

    VO_MP3.write_bytes(bytes(audio_bytes))
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", str(VO_MP3), "-ar", "44100", "-ac", "1", str(VO_WAV)],
        check=True,
    )
    data, sr = sf.read(str(VO_WAV), dtype="float32")
    total_dur = len(data) / sr

    # Build crisp 1-3 word pop-in captions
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

    # Find exact beat cue timestamps from words
    def find_word(needle, after=0.0):
        low = needle.lower()
        for w in words:
            if w["start"] >= after and low in w["text"].lower():
                return w["start"]
        return after

    cues = {
        "hammerHit": find_word("slam", 0.0),
        "steelDent": find_word("dents", 1.0),
        "pressStart": find_word("hydraulic", 3.0),
        "moltenDrop": find_word("molten", 6.0),
        "waterQuench": find_word("freezing", 8.0),
        "xrayShell": find_word("armor", 11.0),
        "tensionCore": find_word("tension", 13.0),
        "compression": find_word("compression", 16.0),
        "bulletHit": find_word("bullet", 20.0),
        "tailPinch": find_word("pinch", 23.0),
        "crackWave": find_word("crack", 28.0),
        "dustShatter": find_word("dust", 32.0),
    }

    payload = {
        "voice": VOICE,
        "duration": round(total_dur + 0.6, 3),
        "audioDuration": round(total_dur, 3),
        "script": SCRIPT,
        "cues": cues,
        "words": words,
        "captions": captions,
    }
    TIMINGS_JSON.write_text(json.dumps(payload, indent=2))
    print(f"VO done! Duration: {total_dur:.2f}s | Words: {len(words)} | Captions: {len(captions)}")
    print("Cues:", json.dumps(cues, indent=2))
    return payload


def build_sfx_and_master(payload):
    sr = 44100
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
        for i in range(len(x)):
            s += a * (x[i] - s)
            y[i] = s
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
        n = int(0.45 * sr)
        t = np.arange(n) / sr
        s = (
            np.sin(2 * np.pi * 120 * t) * np.exp(-t * 14)
            + 0.6 * np.sin(2 * np.pi * 680 * t) * np.exp(-t * 18)
            + 0.4 * np.sin(2 * np.pi * 1420 * t) * np.exp(-t * 24)
            + 0.5 * lp(rng.standard_normal(n).astype(np.float32), 0.2) * np.exp(-t * 30)
        )
        return (s / max(1e-6, np.abs(s).max())).astype(np.float32)

    def sizzle(d=1.4):
        n = int(d * sr)
        x = rng.standard_normal(n).astype(np.float32)
        s = x - lp(x, 0.15)
        return (s / max(1e-6, np.abs(s).max()) * env(n, 0.05, 0.5)).astype(np.float32)

    def pulse_tone(f0=180, d=0.5):
        n = int(d * sr)
        t = np.arange(n) / sr
        s = np.sin(2 * np.pi * f0 * t) * np.exp(-t * 6)
        return s.astype(np.float32)

    def snap_crack():
        n = int(0.18 * sr)
        t = np.arange(n) / sr
        x = rng.standard_normal(n).astype(np.float32)
        s = x * np.exp(-t * 45) + 0.6 * np.sin(2 * np.pi * 2400 * t) * np.exp(-t * 60)
        return (s / max(1e-6, np.abs(s).max())).astype(np.float32)

    def glass_shatter(d=1.6):
        n = int(d * sr)
        t = np.arange(n) / sr
        s = np.zeros(n, dtype=np.float32)
        burst = rng.standard_normal(n).astype(np.float32)
        s += (burst - lp(burst, 0.25)) * np.exp(-t * 7) * 0.7
        for k in range(28):
            fr = float(rng.uniform(2200, 6800))
            st = int(rng.uniform(0.0, 0.35) * sr)
            ln = min(n - st, int(rng.uniform(0.06, 0.28) * sr))
            tt = np.arange(ln) / sr
            s[st:st + ln] += np.sin(2 * np.pi * fr * tt) * np.exp(-tt * 18) * float(rng.uniform(0.08, 0.24))
        return (s / max(1e-6, np.abs(s).max())).astype(np.float32)

    def whoosh(d=0.38):
        n = int(d * sr)
        x = rng.standard_normal(n).astype(np.float32)
        t = np.linspace(0, 1, n)
        y = lp(x, 0.06) * np.sin(np.pi * t) ** 2
        return (y / max(1e-6, np.abs(y).max())).astype(np.float32)

    c = payload["cues"]
    # Subtle dark curiosity tension bed (low pulsing sine drone)
    t_all = np.arange(N, dtype=np.float32) / sr
    bed = (
        0.5 * np.sin(2 * np.pi * 55 * t_all)
        + 0.3 * np.sin(2 * np.pi * 82.4 * t_all) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.5 * t_all))
    )
    bed *= env(N, 0.6, 0.8) * 0.055
    out += bed

    put(whoosh(0.32), max(0.0, c["hammerHit"] - 0.1), 0.18)
    put(metallic_clank(), c["hammerHit"] + 0.18, 0.52)
    put(metallic_clank(), c["pressStart"] + 0.9, 0.34)
    put(sizzle(1.4), c["waterQuench"] + 0.1, 0.22)
    put(pulse_tone(190, 0.7), c["xrayShell"], 0.18)
    put(pulse_tone(120, 0.8), c["tensionCore"], 0.20)
    put(pulse_tone(240, 0.6), c["compression"], 0.16)
    put(metallic_clank(), c["bulletHit"] + 0.22, 0.58)
    put(snap_crack(), c["tailPinch"] + 0.35, 0.55)
    put(glass_shatter(1.7), c["crackWave"] + 0.12, 0.62)

    out = np.tanh(out * 1.15) * 0.9
    sf.write(str(SFX_WAV), out, sr)

    # Mix VO + SFX + normalize cleanly to -14 LUFS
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
    print(f"Mastered audio saved to {MASTER_MP3}")


if __name__ == "__main__":
    payload = asyncio.run(gen_vo())
    build_sfx_and_master(payload)
