"""
Generate bespoke micro-SFX track (click, pop, whoosh, bass-thump, chime)
aligned strictly to voiceManifest.json timestamps.
"""

import json
import subprocess
from pathlib import Path

import numpy as np
import soundfile as sf

MANIFEST = Path("/Users/mzhanif/hnf/remotion/src/Shorts/data/voiceManifest.json")
OUT_WAV = Path("/Users/mzhanif/hnf/remotion/public/sfx/voice_sfx.wav")
OUT_MP3 = Path("/Users/mzhanif/hnf/remotion/public/sfx/voice_sfx.mp3")
SR = 44100


def synth_pop(freq: float = 540.0, dur: float = 0.09) -> np.ndarray:
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = np.exp(-t * 48.0)
    f = freq + 260.0 * np.exp(-t * 60.0)
    return (0.45 * np.sin(2 * np.pi * f * t) * env).astype(np.float32)


def synth_click() -> np.ndarray:
    t = np.linspace(0, 0.045, int(SR * 0.045), endpoint=False)
    env = np.exp(-t * 110.0)
    sig = 0.35 * np.sin(2 * np.pi * 1650 * t) + 0.25 * np.sin(2 * np.pi * 3100 * t)
    return (sig * env).astype(np.float32)


def synth_whoosh(dur: float = 0.38) -> np.ndarray:
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    rng = np.random.default_rng(111)
    noise = rng.normal(0, 1, n)
    kernel = np.ones(48) / 48.0
    smooth = np.convolve(noise, kernel, mode="same")
    env = np.sin(np.pi * t / dur) ** 1.6
    sub = 0.25 * np.sin(2 * np.pi * (85 - 40 * (t / dur)) * t)
    return (0.42 * smooth * env + sub * env).astype(np.float32)


def synth_bass_thump(dur: float = 0.48) -> np.ndarray:
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = np.exp(-t * 7.5)
    f = 95.0 - 45.0 * (t / dur)
    return (0.65 * np.sin(2 * np.pi * f * t) * env).astype(np.float32)


def synth_chime(dur: float = 0.75) -> np.ndarray:
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = np.exp(-t * 6.0)
    sig = (
        0.28 * np.sin(2 * np.pi * 880 * t)
        + 0.20 * np.sin(2 * np.pi * 1318.5 * t)
        + 0.12 * np.sin(2 * np.pi * 1760 * t)
    )
    return (sig * env).astype(np.float32)


def place(buf: np.ndarray, clip: np.ndarray, sec: float, gain: float = 1.0) -> None:
    idx = max(0, int(sec * SR))
    end = min(len(buf), idx + len(clip))
    if end > idx:
        buf[idx:end] += clip[: end - idx] * gain


def main() -> None:
    data = json.loads(MANIFEST.read_text())
    lines = {l["id"]: l for l in data["lines"]}
    total_sec = float(data["durationSec"]) + 0.5
    buf = np.zeros(int(total_sec * SR), dtype=np.float32)

    # Scene 1: Voice Memo click + "instant cringe" pop + "MIC: 100% FINE" click
    place(buf, synth_click(), 0.12, 0.85)
    place(buf, synth_pop(580), 3.45, 0.75)
    place(buf, synth_click(), lines["01b"]["startSec"] + 0.4, 0.85)

    # Scene 2: Isometric paths tilt whoosh + air wave pop + bone wave pop
    place(buf, synth_whoosh(0.40), lines["02a"]["startSec"] - 0.10, 0.90)
    place(buf, synth_pop(520), lines["02b"]["startSec"] + 0.3, 0.70)
    place(buf, synth_pop(460), lines["02c"]["startSec"] + 0.3, 0.75)

    # Scene 3: EQ zoom whoosh + "+12 dB" bass-thump
    place(buf, synth_whoosh(0.36), lines["03a"]["startSec"] - 0.10, 0.85)
    place(buf, synth_bass_thump(), lines["03a"]["startSec"] + 5.2, 0.90)

    # Scene 4: Recording toggle click + whoosh drop to 0 dB
    place(buf, synth_click(), lines["04a"]["startSec"] + 0.35, 0.85)
    place(buf, synth_whoosh(0.36), lines["04a"]["startSec"] + 0.45, 0.85)

    # Scene 5: Payoff whoosh + chime
    place(buf, synth_whoosh(0.34), lines["05a"]["startSec"] - 0.10, 0.75)
    place(buf, synth_chime(0.80), lines["05b"]["startSec"] + 0.8, 0.70)

    peak = float(np.max(np.abs(buf)))
    if peak > 0.95:
        buf = buf * (0.95 / peak)

    OUT_WAV.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(OUT_WAV), buf, SR)
    subprocess.run(
        ["ffmpeg", "-y", "-i", str(OUT_WAV), "-codec:a", "libmp3lame", "-b:a", "192k", str(OUT_MP3)],
        check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    OUT_WAV.unlink(missing_ok=True)
    print(f"Saved -> {OUT_MP3}")


if __name__ == "__main__":
    main()
