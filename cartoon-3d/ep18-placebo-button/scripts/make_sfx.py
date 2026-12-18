"""
EP18 "Why Elevator Close Door Buttons Are Secretly Fake" — SFX & Audio Mix:
Synthesizes micro-SFX synced to shots.json & timeline.json, and mixes with
vo-elevator.wav (-14 LUFS) + bgm-pulse.mp3 (-22 dB ducked background).
"""

import json
import subprocess
from pathlib import Path

import numpy as np
import soundfile as sf

PROJECT_DIR = Path(__file__).resolve().parent.parent
REPO_ROOT = PROJECT_DIR.parent.parent
TIMELINE = json.loads((PROJECT_DIR / "timeline.json").read_text())
SHOTS = json.loads((PROJECT_DIR / "shots.json").read_text())["shots"]

VO_WAV = PROJECT_DIR / "audio" / "vo-elevator.wav"
BGM_MP3 = REPO_ROOT / "remotion" / "public" / "bgm-pulse.mp3"
SFX_WAV = PROJECT_DIR / "audio" / "elevator_sfx.wav"
FINAL_MIX = PROJECT_DIR / "audio" / "final_mix.wav"

SR = 44100


def synth_click() -> np.ndarray:
    t = np.linspace(0, 0.045, int(SR * 0.045), endpoint=False)
    env = np.exp(-t * 110.0)
    sig = 0.38 * np.sin(2 * np.pi * 1650 * t) + 0.25 * np.sin(2 * np.pi * 3100 * t)
    return (sig * env).astype(np.float32)


def synth_pop(freq: float = 580.0) -> np.ndarray:
    t = np.linspace(0, 0.09, int(SR * 0.09), endpoint=False)
    env = np.exp(-t * 48.0)
    f = freq + 260.0 * np.exp(-t * 60.0)
    return (0.42 * np.sin(2 * np.pi * f * t) * env).astype(np.float32)


def synth_whoosh(dur: float = 0.34, seed: int = 181) -> np.ndarray:
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    rng = np.random.default_rng(seed)
    noise = rng.normal(0, 1, n)
    smooth = np.convolve(noise, np.ones(48) / 48.0, mode="same")
    env = np.sin(np.pi * t / dur) ** 1.6
    sub = 0.22 * np.sin(2 * np.pi * (85 - 40 * (t / dur)) * t)
    return (0.38 * smooth * env + sub * env).astype(np.float32)


def synth_chime(dur: float = 0.75) -> np.ndarray:
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = np.exp(-t * 5.8)
    sig = 0.28 * np.sin(2 * np.pi * 880 * t) + 0.20 * np.sin(2 * np.pi * 1318.5 * t)
    return (sig * env).astype(np.float32)


def synth_power_down(dur: float = 0.45) -> np.ndarray:
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = np.exp(-t * 4.8)
    f = 300.0 * np.exp(-t * 2.5) + 46.0
    sig = 0.34 * np.sin(2 * np.pi * f * t) + 0.16 * np.sin(2 * np.pi * 2.0 * f * t)
    return (sig * env).astype(np.float32)


def place(buf: np.ndarray, clip: np.ndarray, sec: float, gain: float = 1.0) -> None:
    idx = max(0, int(sec * SR))
    end = min(len(buf), idx + len(clip))
    if end > idx:
        buf[idx:end] += clip[: end - idx] * gain


def main() -> None:
    total_sec = float(TIMELINE["durationSec"])
    buf = np.zeros(int(total_sec * SR), dtype=np.float32)

    # Whoosh on key shot transitions
    for idx, shot in enumerate(SHOTS):
        if idx > 0:
            place(buf, synth_whoosh(0.30, 180 + idx), max(0.0, shot["startSec"] - 0.05), 0.55)

    # Rapid button smashes in s03..s05 (6.2s..16.5s)
    for sec in [6.5, 7.2, 8.0, 9.6, 12.2, 13.4, 14.7]:
        place(buf, synth_click(), sec, 0.78)
    # Surprised pop when door stays wide open
    place(buf, synth_pop(520), 16.6, 0.65)
    # Power-down on disconnected wires
    place(buf, synth_power_down(0.45), 29.2, 0.65)
    # Chime on feeling in control + punchline elevator ding
    place(buf, synth_chime(0.75), 43.6, 0.60)
    place(buf, synth_chime(0.85), 55.2, 0.72)

    peak = float(np.max(np.abs(buf)))
    if peak > 0.9:
        buf = buf * (0.9 / peak)
    sf.write(str(SFX_WAV), buf, SR)

    # Mix VO + SFX (-10dB) + BGM (-22dB)
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-i",
            str(VO_WAV),
            "-i",
            str(SFX_WAV),
            "-stream_loop",
            "-1",
            "-i",
            str(BGM_MP3),
            "-filter_complex",
            f"[0:a]aresample={SR}[vo];"
            f"[1:a]aresample={SR},volume=0.35[sfx];"
            f"[2:a]aresample={SR},atrim=0:{total_sec:.3f},volume=0.09,"
            f"afade=t=out:st={max(0, total_sec - 0.6):.3f}:d=0.6[bgm];"
            f"[vo][sfx][bgm]amix=inputs=3:duration=first:normalize=0[out]",
            "-map",
            "[out]",
            "-ar",
            str(SR),
            "-ac",
            "2",
            str(FINAL_MIX),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    print(f"Saved final audio mix -> {FINAL_MIX}")


if __name__ == "__main__":
    main()
