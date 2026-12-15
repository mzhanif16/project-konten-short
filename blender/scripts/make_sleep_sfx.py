"""
EP14 "Why Trying Harder to Fall Asleep Keeps You Awake" — clean micro-SFX ONLY
(click, pop, whoosh, soft double-thump heartbeat, chime — NO static/noise loops).
Aligned strictly to sleepManifest.json.
"""

import json
import subprocess
from pathlib import Path

import numpy as np
import soundfile as sf

MANIFEST = Path("/Users/mzhanif/hnf/remotion/src/Shorts/data/sleepManifest.json")
OUT_WAV = Path("/Users/mzhanif/hnf/remotion/public/sfx/sleep_sfx.wav")
OUT_MP3 = Path("/Users/mzhanif/hnf/remotion/public/sfx/sleep_sfx.mp3")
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


def synth_whoosh(dur: float = 0.36, seed: int = 141) -> np.ndarray:
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    rng = np.random.default_rng(seed)
    noise = rng.normal(0, 1, n)
    smooth = np.convolve(noise, np.ones(48) / 48.0, mode="same")
    env = np.sin(np.pi * t / dur) ** 1.6
    sub = 0.24 * np.sin(2 * np.pi * (85 - 40 * (t / dur)) * t)
    return (0.40 * smooth * env + sub * env).astype(np.float32)


def synth_heartbeat(dur: float = 0.45) -> np.ndarray:
    """Soft double-thump heartbeat (lub-dub) for adrenaline surge."""
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    lub = np.exp(-((t - 0.04) / 0.032) ** 2) * np.sin(2 * np.pi * 58 * t)
    dub = 0.72 * np.exp(-((t - 0.19) / 0.028) ** 2) * np.sin(2 * np.pi * 50 * t)
    return (0.62 * (lub + dub)).astype(np.float32)


def synth_chime(dur: float = 0.80) -> np.ndarray:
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

    l01a, l01c = lines["01a"], lines["01c"]
    l02a, l02b = lines["02a"], lines["02b"]
    l03a = lines["03a"]
    l04a = lines["04a"]

    # Scene 1: whip-in + clock ticks + alertness pop + performance anxiety stamp
    place(buf, synth_whoosh(0.38, 14), 0.0, 0.85)
    for sec in (0.18, 0.65, 1.15, 1.65):
        place(buf, synth_click(), sec, 0.50)
    place(buf, synth_pop(620), l01a["endSec"] - 0.85, 0.65)
    place(buf, synth_click(), l01c["startSec"] + 0.15, 0.80)

    # Scene 2: isometric threat loop whoosh + double-thump heartbeat + cortisol/adrenaline pops
    place(buf, synth_whoosh(0.38, 24), l02a["startSec"] - 0.08, 0.80)
    place(buf, synth_heartbeat(), l02a["endSec"] - 2.3, 0.72)
    place(buf, synth_pop(540), l02a["endSec"] - 1.6, 0.60)
    place(buf, synth_pop(640), l02a["endSec"] - 0.6, 0.60)
    place(buf, synth_heartbeat(), l02b["startSec"] + 0.4, 0.65)

    # Scene 3: paradoxical intention whoosh + PRESSURE: OFF click & chime
    place(buf, synth_whoosh(0.36, 34), l03a["startSec"] - 0.08, 0.78)
    place(buf, synth_click(), l03a["startSec"] + 2.8, 0.85)
    place(buf, synth_chime(0.80), l03a["startSec"] + 2.86, 0.68)

    # Scene 4: payoff whoosh + closing chime
    place(buf, synth_whoosh(0.34, 44), l04a["startSec"] - 0.08, 0.70)
    place(buf, synth_chime(0.85), l04a["endSec"] - 1.6, 0.62)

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
