"""
EP13 "Why Scrolling Makes You More Tired Than Working" — crisp micro-SFX ONLY
(click, pop, whoosh, power-down, chime — NO continuous static/noise loops).
Aligned strictly to scrollManifest.json.
"""

import json
import subprocess
from pathlib import Path

import numpy as np
import soundfile as sf

MANIFEST = Path("/Users/mzhanif/hnf/remotion/src/Shorts/data/scrollManifest.json")
OUT_WAV = Path("/Users/mzhanif/hnf/remotion/public/sfx/scroll_sfx.wav")
OUT_MP3 = Path("/Users/mzhanif/hnf/remotion/public/sfx/scroll_sfx.mp3")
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


def synth_whoosh(dur: float = 0.36, seed: int = 131) -> np.ndarray:
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    rng = np.random.default_rng(seed)
    noise = rng.normal(0, 1, n)
    smooth = np.convolve(noise, np.ones(48) / 48.0, mode="same")
    env = np.sin(np.pi * t / dur) ** 1.6
    sub = 0.24 * np.sin(2 * np.pi * (85 - 40 * (t / dur)) * t)
    return (0.40 * smooth * env + sub * env).astype(np.float32)


def synth_power_down(dur: float = 0.52) -> np.ndarray:
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    env = np.exp(-t * 4.4)
    f = 300.0 * np.exp(-t * 2.5) + 46.0
    sig = (
        0.34 * np.sin(2 * np.pi * f * t)
        + 0.16 * np.sin(2 * np.pi * 2.0 * f * t)
        + 0.08 * np.sin(2 * np.pi * 3.0 * f * t)
    )
    return (sig * env).astype(np.float32)


def synth_chime(dur: float = 0.78) -> np.ndarray:
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = np.exp(-t * 5.8)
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
    total_sec = float(data["durationSec"]) + 0.35
    buf = np.zeros(int(total_sec * SR), dtype=np.float32)

    l01a, l01b = lines["01a"], lines["01b"]
    l02a = lines["02a"]
    l03a = lines["03a"]
    l04a = lines["04a"]
    l05a, l05b = lines["05a"], lines["05b"]

    # Scene 1: whip-in + timer ticks + battery drain power-down + sprint stamp
    place(buf, synth_whoosh(0.38, 11), 0.0, 0.85)
    for sec in (0.15, 0.55, 0.95, 1.35):
        place(buf, synth_click(), sec, 0.50)
    place(buf, synth_power_down(0.55), l01a["endSec"] - 1.35, 0.65)
    place(buf, synth_click(), l01b["startSec"] + 0.10, 0.80)
    place(buf, synth_pop(580), l01b["startSec"] + 1.55, 0.55)

    # Scene 2: rapid context switch pops (joke, bad news, ad, debate)
    place(buf, synth_whoosh(0.36, 22), l02a["startSec"] - 0.08, 0.80)
    ctx_base = l02a["startSec"] + 3.8
    for idx, freq in enumerate((520, 620, 480, 680)):
        place(buf, synth_pop(freq, 0.085), ctx_base + idx * 0.95, 0.58)

    # Scene 3: isometric brain nodes tilt whoosh + blocked lock click
    place(buf, synth_whoosh(0.38, 33), l03a["startSec"] - 0.08, 0.80)
    place(buf, synth_click(), l03a["startSec"] + 3.0, 0.70)

    # Scene 4: reframe whoosh + SCREEN: OFF click & chime
    place(buf, synth_whoosh(0.34, 44), l04a["startSec"] - 0.08, 0.75)

    # Scene 5: screen-down toggle click + chime + closing beat chime
    place(buf, synth_whoosh(0.34, 55), l05a["startSec"] - 0.08, 0.70)
    place(buf, synth_click(), l05b["startSec"] + 0.15, 0.85)
    place(buf, synth_chime(0.85), l05b["startSec"] + 0.22, 0.65)
    place(buf, synth_chime(0.85), l05b["endSec"] - 1.25, 0.55)

    peak = float(np.max(np.abs(buf)))
    if peak > 0.95:
        buf = buf * (0.95 / peak)

    OUT_WAV.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(OUT_WAV), buf, SR)
    subprocess.run(
        ["ffmpeg", "-y", "-i", str(OUT_WAV), "-codec:a", "libmp3lame", "-b:a", "192k", str(OUT_MP3)],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    OUT_WAV.unlink(missing_ok=True)
    print(f"Saved -> {OUT_MP3} ({total_sec:.2f}s)")


if __name__ == "__main__":
    main()
