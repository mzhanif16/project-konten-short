"""
Procedural Editorial SFX & Ambient Pad Generator for PlainSight
Generates clean, subtle WAV/MP3 sound effects into `public/sfx/`.
"""

import subprocess
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parent.parent
SFX_DIR = ROOT / "public" / "sfx"
SR = 44100


def save_wav(name: str, samples: np.ndarray) -> None:
    peak = float(np.max(np.abs(samples)))
    if peak > 0:
        samples = samples * (0.85 / peak)
    sf.write(str(SFX_DIR / f"{name}.wav"), samples.astype(np.float32), SR)


def make_pop() -> np.ndarray:
    dur = 0.14
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    freq = 420 * np.exp(-t * 18) + 180
    phase = 2 * np.pi * np.cumsum(freq) / SR
    env = np.exp(-t * 28) * np.minimum(1, t / 0.004)
    return np.sin(phase) * env


def make_whoosh(dur: float = 0.45) -> np.ndarray:
    rng = np.random.default_rng(42)
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    noise = rng.normal(0, 1, n)
    # Simple moving-average smoothing for warm airy filter
    kernel_size = 45
    kernel = np.ones(kernel_size) / kernel_size
    filtered = np.convolve(noise, kernel, mode="same")
    env = np.sin(np.pi * (t / dur)) ** 1.6
    # Subtle low-end body
    sub = np.sin(2 * np.pi * (95 * (1 - 0.4 * t / dur)) * t) * 0.35
    return (filtered * 1.4 + sub) * env


def make_shutter() -> np.ndarray:
    rng = np.random.default_rng(7)
    dur = 0.12
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    click1 = rng.normal(0, 1, n) * np.exp(-t * 65)
    body = np.sin(2 * np.pi * 160 * t) * np.exp(-t * 35)
    return click1 * 0.7 + body * 0.5


def make_signal_cut() -> np.ndarray:
    rng = np.random.default_rng(99)
    dur = 0.32
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    snap = rng.normal(0, 1, n) * np.exp(-t * 50)
    buzz = (np.sin(2 * np.pi * 110 * t) + 0.5 * np.sin(2 * np.pi * 220 * t)) * np.exp(-t * 12)
    return snap * 0.65 + buzz * 0.55


def make_tick() -> np.ndarray:
    dur = 0.06
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = np.exp(-t * 95) * np.minimum(1, t / 0.001)
    tone = np.sin(2 * np.pi * 1350 * t) + 0.4 * np.sin(2 * np.pi * 2400 * t)
    return tone * env


def make_swell(dur: float = 1.1) -> np.ndarray:
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = np.sin(np.pi * (t / dur)) ** 1.4
    sub = np.sin(2 * np.pi * 65 * t) * 0.7 + np.sin(2 * np.pi * 130 * t) * 0.3
    return sub * env


def make_ambient_pad(dur: float = 52.0) -> None:
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    # Warm minimalist Cmaj9/Am9 drone pad
    freqs = [130.81, 196.00, 246.94, 293.66]
    pad = np.zeros_like(t)
    for idx, f in enumerate(freqs):
        lfo = 0.65 + 0.35 * np.sin(2 * np.pi * (0.08 + idx * 0.03) * t + idx)
        pad += np.sin(2 * np.pi * f * t) * lfo * (0.35 if idx == 0 else 0.2)

    fade_in = np.minimum(1.0, t / 1.5)
    fade_out = np.minimum(1.0, (dur - t) / 2.0)
    pad = pad * fade_in * fade_out
    peak = float(np.max(np.abs(pad)))
    if peak > 0:
        pad = pad * (0.7 / peak)

    wav_path = SFX_DIR / "ambient_pad.wav"
    mp3_path = SFX_DIR / "ambient_pad.mp3"
    sf.write(str(wav_path), pad.astype(np.float32), SR)
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-i",
            str(wav_path),
            "-codec:a",
            "libmp3lame",
            "-b:a",
            "160k",
            str(mp3_path),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    wav_path.unlink(missing_ok=True)


def main() -> None:
    SFX_DIR.mkdir(parents=True, exist_ok=True)
    save_wav("pop", make_pop())
    save_wav("whoosh", make_whoosh(0.45))
    save_wav("shutter", make_shutter())
    save_wav("signal_cut", make_signal_cut())
    save_wav("tick", make_tick())
    save_wav("swell", make_swell(1.1))
    make_ambient_pad(52.0)
    print(f"Generated all SFX & ambient_pad.mp3 in {SFX_DIR}")


if __name__ == "__main__":
    main()
