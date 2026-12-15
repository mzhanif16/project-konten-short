"""
EP12 "Day 14" — bespoke micro-SFX track.
pop, ui-click, whoosh, power-down, rain ambience, chime — aligned to day14Manifest.json.
"""

import json
import subprocess
from pathlib import Path

import numpy as np
import soundfile as sf

MANIFEST = Path("/Users/mzhanif/hnf/remotion/src/Shorts/data/day14Manifest.json")
OUT_WAV = Path("/Users/mzhanif/hnf/remotion/public/sfx/day14_sfx.wav")
OUT_MP3 = Path("/Users/mzhanif/hnf/remotion/public/sfx/day14_sfx.mp3")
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


def synth_whoosh(dur: float = 0.38, seed: int = 111) -> np.ndarray:
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    rng = np.random.default_rng(seed)
    noise = rng.normal(0, 1, n)
    smooth = np.convolve(noise, np.ones(48) / 48.0, mode="same")
    env = np.sin(np.pi * t / dur) ** 1.6
    sub = 0.25 * np.sin(2 * np.pi * (85 - 40 * (t / dur)) * t)
    return (0.42 * smooth * env + sub * env).astype(np.float32)


def synth_power_down(dur: float = 0.55) -> np.ndarray:
    """Descending filtered saw — the moment the motivation track dies."""
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    env = np.exp(-t * 4.2)
    f = 320.0 * np.exp(-t * 2.4) + 48.0
    sig = (
        0.34 * np.sin(2 * np.pi * f * t)
        + 0.16 * np.sin(2 * np.pi * 2.0 * f * t)
        + 0.08 * np.sin(2 * np.pi * 3.0 * f * t)
    )
    return (sig * env).astype(np.float32)


def synth_chime(dur: float = 0.75) -> np.ndarray:
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = np.exp(-t * 6.0)
    sig = (
        0.28 * np.sin(2 * np.pi * 880 * t)
        + 0.20 * np.sin(2 * np.pi * 1318.5 * t)
        + 0.12 * np.sin(2 * np.pi * 1760 * t)
    )
    return (sig * env).astype(np.float32)


def synth_rain(dur: float) -> np.ndarray:
    """Soft band-passed noise rain bed with slow amplitude drift."""
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    rng = np.random.default_rng(4242)
    noise = rng.normal(0, 1, n)
    kernel = np.ones(64) / 64.0
    body = np.convolve(noise, kernel, mode="same")
    body = body - np.convolve(body, np.ones(320) / 320.0, mode="same")  # removal of rumble
    drift = 0.72 + 0.28 * np.sin(2 * np.pi * t / 3.7) * np.sin(2 * np.pi * t / 1.3)
    fade_in = np.clip(t / 0.9, 0, 1)
    fade_out = np.clip((dur - t) / 1.1, 0, 1)
    return (0.55 * body * drift * fade_in * fade_out).astype(np.float32)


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
    l03a, l03b = lines["03a"], lines["03b"]
    l04a, l04b = lines["04a"], lines["04b"]
    l05a, l05b = lines["05a"], lines["05b"]

    # SCENE 1 — card whip-in + rapid DAY ticks + fracture + badge stamp
    place(buf, synth_whoosh(0.42, 7), 0.0, 0.85)
    for i, sec in enumerate((0.10, 0.34, 0.58, 0.80, 1.02)):
        place(buf, synth_click(), sec, 0.55 - i * 0.03)
    place(buf, synth_power_down(0.60), l01a["endSec"] - 0.32, 0.55)
    place(buf, synth_click(), l01b["startSec"] + 0.35, 0.8)
    place(buf, synth_pop(610, 0.10), l01b["startSec"] + 0.38, 0.45)

    # SCENE 2 — dopamine surge
    place(buf, synth_whoosh(0.36, 12), l02a["startSec"] - 0.08, 0.75)
    place(buf, synth_pop(560, 0.10), l02a["startSec"] + 3.4, 0.6)
    place(buf, synth_pop(700, 0.09), l02a["endSec"] - 0.55, 0.7)

    # SCENE 3 — crash + rainstorm
    place(buf, synth_whoosh(0.36, 19), l03a["startSec"] - 0.08, 0.8)
    place(buf, synth_power_down(0.62), l03a["startSec"] + 1.65, 0.62)
    place(buf, synth_pop(430, 0.11), l03b["startSec"] + 0.55, 0.35)

    # SCENE 4 — biological gap / motivation dies
    place(buf, synth_whoosh(0.34, 23), l04a["startSec"] - 0.08, 0.65)
    place(buf, synth_power_down(0.48), l04b["startSec"] + 0.15, 0.5)

    # SCENE 5 — slider shrink click + reveal whooshes + chimes
    place(buf, synth_click(), l05a["startSec"] + 1.45, 0.9)
    place(buf, synth_chime(0.55), l05a["startSec"] + 1.5, 0.45)
    place(buf, synth_whoosh(0.40, 31), l05b["startSec"] - 0.10, 0.8)
    place(buf, synth_chime(0.85), l05b["startSec"] + 0.55, 0.55)

    # Rain ambience bed intentionally omitted so VO + lo-fi BGM stay crystal clear.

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
