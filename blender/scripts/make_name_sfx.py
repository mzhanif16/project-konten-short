"""
EP17 "Why You Instantly Forget Someone's Name" — clean micro-SFX ONLY
(whoosh, pop, click, blink, power-down, chime — NO continuous static loops).
Aligned strictly to nameManifest.json.
"""

import json
import subprocess
from pathlib import Path

import numpy as np
import soundfile as sf

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
MANIFEST = PROJECT_ROOT / "remotion" / "src" / "Shorts" / "data" / "nameManifest.json"
OUT_WAV = PROJECT_ROOT / "remotion" / "public" / "sfx" / "name_sfx.wav"
OUT_MP3 = PROJECT_ROOT / "remotion" / "public" / "sfx" / "name_sfx.mp3"
SR = 44100


def synth_pop(freq: float = 560.0, dur: float = 0.09) -> np.ndarray:
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = np.exp(-t * 48.0)
    f = freq + 260.0 * np.exp(-t * 60.0)
    return (0.45 * np.sin(2 * np.pi * f * t) * env).astype(np.float32)


def synth_blink() -> np.ndarray:
    t = np.linspace(0, 0.055, int(SR * 0.055), endpoint=False)
    env = np.exp(-t * 85.0)
    return (0.35 * np.sin(2 * np.pi * (920 - 300 * t / 0.055) * t) * env).astype(np.float32)


def synth_click() -> np.ndarray:
    t = np.linspace(0, 0.045, int(SR * 0.045), endpoint=False)
    env = np.exp(-t * 110.0)
    sig = 0.35 * np.sin(2 * np.pi * 1650 * t) + 0.25 * np.sin(2 * np.pi * 3100 * t)
    return (sig * env).astype(np.float32)


def synth_whoosh(dur: float = 0.36, seed: int = 171) -> np.ndarray:
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    rng = np.random.default_rng(seed)
    noise = rng.normal(0, 1, n)
    smooth = np.convolve(noise, np.ones(48) / 48.0, mode="same")
    env = np.sin(np.pi * t / dur) ** 1.6
    sub = 0.24 * np.sin(2 * np.pi * (85 - 40 * (t / dur)) * t)
    return (0.40 * smooth * env + sub * env).astype(np.float32)


def synth_power_down(dur: float = 0.48) -> np.ndarray:
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    env = np.exp(-t * 4.8)
    f = 300.0 * np.exp(-t * 2.5) + 46.0
    sig = (
        0.34 * np.sin(2 * np.pi * f * t)
        + 0.16 * np.sin(2 * np.pi * 2.0 * f * t)
        + 0.08 * np.sin(2 * np.pi * 3.0 * f * t)
    )
    return (sig * env).astype(np.float32)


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

    l01a = lines["01a"]
    l02a, l02b, l02c, l02d = lines["02a"], lines["02b"], lines["02c"], lines["02d"]
    l03a, l03b = lines["03a"], lines["03b"]
    l04a = lines["04a"]

    # Scene 1: "Hi, I'm ALEX!" pop + shield bounce power-down + double-blink
    place(buf, synth_pop(620), l01a["startSec"] + 1.4, 0.72)
    place(buf, synth_power_down(0.46), l01a["startSec"] + 3.8, 0.72)
    place(buf, synth_whoosh(0.32, 171), l01a["startSec"] + 4.8, 0.68)
    place(buf, synth_blink(), l01a["endSec"] - 1.4, 0.60)
    place(buf, synth_blink(), l01a["endSec"] - 0.85, 0.60)

    # Scene 2: 2.5D Isometric Next-in-Line Bandwidth Split
    place(buf, synth_whoosh(0.38, 172), l02a["startSec"] - 0.06, 0.78)
    place(buf, synth_pop(580), l02b["startSec"] + 0.8, 0.65)
    place(buf, synth_click(), l02c["startSec"] + 1.8, 0.72)
    place(buf, synth_pop(640), l02c["startSec"] + 4.5, 0.62)
    place(buf, synth_pop(680), l02c["startSec"] + 7.2, 0.62)
    place(buf, synth_power_down(0.48), l02d["startSec"] + 1.1, 0.70)

    # Scene 3: Active Echo Fix (AUTOPILOT -> ACTIVE STORAGE + echo wave + ALEX SAVED)
    place(buf, synth_whoosh(0.36, 173), l03a["startSec"] - 0.06, 0.76)
    place(buf, synth_click(), l03a["endSec"] - 0.2, 0.85)
    place(buf, synth_chime(0.75), l03a["endSec"] - 0.1, 0.62)
    place(buf, synth_pop(620), l03b["startSec"] + 2.9, 0.66)
    place(buf, synth_chime(0.85), l03b["endSec"] - 0.8, 0.76)

    # Scene 4: Editorial Payoff Beat 2 soft chime
    place(buf, synth_whoosh(0.34, 174), l04a["startSec"] - 0.06, 0.68)
    place(buf, synth_chime(0.90), l04a["startSec"] + 4.2, 0.70)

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
