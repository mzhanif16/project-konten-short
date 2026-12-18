"""
EP16 "The Sidewalk Dance" — clean micro-SFX ONLY
(whoosh, dodge pop, blink, lock click, sync chime — NO continuous static loops).
Aligned strictly to sidewalkManifest.json.
"""

import json
import subprocess
from pathlib import Path

import numpy as np
import soundfile as sf

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
MANIFEST = PROJECT_ROOT / "remotion" / "src" / "Shorts" / "data" / "sidewalkManifest.json"
OUT_WAV = PROJECT_ROOT / "remotion" / "public" / "sfx" / "sidewalk_sfx.wav"
OUT_MP3 = PROJECT_ROOT / "remotion" / "public" / "sfx" / "sidewalk_sfx.mp3"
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


def synth_whoosh(dur: float = 0.36, seed: int = 161) -> np.ndarray:
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    rng = np.random.default_rng(seed)
    noise = rng.normal(0, 1, n)
    smooth = np.convolve(noise, np.ones(48) / 48.0, mode="same")
    env = np.sin(np.pi * t / dur) ** 1.6
    sub = 0.24 * np.sin(2 * np.pi * (85 - 40 * (t / dur)) * t)
    return (0.40 * smooth * env + sub * env).astype(np.float32)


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

    l01a, l01b, l01c = lines["01a"], lines["01b"], lines["01c"]
    l02a = lines["02a"]
    l03a, l03b = lines["03a"], lines["03b"]
    l04a, l04b = lines["04a"], lines["04b"]
    l05a, l05b = lines["05a"], lines["05b"]

    # Scene 1: Sidewalk dance dodges + awkward freeze blink
    place(buf, synth_pop(520), l01a["startSec"] + 2.3, 0.65)
    place(buf, synth_pop(560), l01a["startSec"] + 3.3, 0.65)
    place(buf, synth_pop(620), l01b["startSec"] + 0.15, 0.65)
    place(buf, synth_pop(660), l01b["startSec"] + 1.1, 0.65)
    place(buf, synth_blink(), l01c["startSec"] + 1.6, 0.60)
    place(buf, synth_blink(), l01c["endSec"] - 0.5, 0.55)

    # Scene 2: Blame a mirror prediction loop
    place(buf, synth_whoosh(0.36, 162), l02a["startSec"] - 0.06, 0.78)
    place(buf, synth_pop(640), l02a["startSec"] + 0.85, 0.70)

    # Scene 3: Eye contact signal + nervous system sync
    place(buf, synth_whoosh(0.38, 163), l03a["startSec"] - 0.06, 0.75)
    place(buf, synth_click(), l03a["endSec"] - 1.8, 0.82)
    place(buf, synth_chime(0.70), l03b["endSec"] - 2.3, 0.52)

    # Scene 4: Break the loop -> stop looking at eyes
    place(buf, synth_whoosh(0.34, 164), l04a["startSec"] - 0.06, 0.78)
    place(buf, synth_click(), l04b["startSec"] + 0.12, 0.85)

    # Scene 5: Gaze past shoulder -> clean pass payoff
    place(buf, synth_whoosh(0.36, 165), l05a["startSec"] - 0.06, 0.80)
    place(buf, synth_click(), l05a["startSec"] + 0.35, 0.78)
    place(buf, synth_chime(0.80), l05b["startSec"] + 0.35, 0.72)
    place(buf, synth_chime(0.85), l05b["endSec"] - 1.2, 0.65)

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
