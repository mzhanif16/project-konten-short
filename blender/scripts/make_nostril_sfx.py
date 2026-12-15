"""
Generate bespoke micro-SFX track (pop, ui-click, whoosh, chime)
aligned strictly to nostrilManifest.json timestamps.
"""

import json
import subprocess
from pathlib import Path

import numpy as np
import soundfile as sf

MANIFEST = Path("/Users/mzhanif/hnf/remotion/src/Shorts/data/nostrilManifest.json")
OUT_WAV = Path("/Users/mzhanif/hnf/remotion/public/sfx/nostril_sfx.wav")
OUT_MP3 = Path("/Users/mzhanif/hnf/remotion/public/sfx/nostril_sfx.mp3")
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
    rng = np.random.default_rng(99)
    noise = rng.normal(0, 1, n)
    kernel = np.ones(48) / 48.0
    smooth = np.convolve(noise, kernel, mode="same")
    env = np.sin(np.pi * t / dur) ** 1.6
    sub = 0.25 * np.sin(2 * np.pi * (85 - 40 * (t / dur)) * t)
    return (0.42 * smooth * env + sub * env).astype(np.float32)


def synth_chime(dur: float = 0.65) -> np.ndarray:
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = np.exp(-t * 6.5)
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

    # Scene 1 Instant Meter pop
    place(buf, synth_pop(540), 0.05, 0.75)
    # Scene 2 Nasal Cycle status flip click + swap whoosh
    place(buf, synth_click(), lines["02a"]["startSec"], 0.85)
    place(buf, synth_whoosh(0.36), lines["02b"]["startSec"] + 3.2, 0.85)
    # Why swap? pop
    place(buf, synth_pop(620), lines["02d"]["startSec"], 0.70)
    # Scene 3 3D Hero cut whoosh + second channel pill pop
    place(buf, synth_whoosh(0.42), lines["03a"]["startSec"] - 0.10, 0.90)
    place(buf, synth_pop(520), lines["03b"]["startSec"], 0.65)
    place(buf, synth_pop(580), lines["03c"]["startSec"], 0.65)
    # Scene 4 Stereo HD pay-off whoosh + chime
    place(buf, synth_whoosh(0.35), lines["04a"]["startSec"] - 0.10, 0.80)
    place(buf, synth_chime(0.75), lines["04b"]["startSec"] + 0.8, 0.65)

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
