"""
Generate audio/vo.mp3 for ep19_walk_circles using local F5-TTS cloning (ref_clean.wav).
"""

import subprocess
from pathlib import Path
import mlx_whisper
import numpy as np
import soundfile as sf
from f5_tts_mlx.generate import generate

PROJ = Path(__file__).resolve().parent.parent
REPO_ROOT = PROJ.parent.parent
REF_WAV = REPO_ROOT / "blender" / "audio" / "ref_clean.wav"
OUT_DIR = PROJ / "audio"
TMP_DIR = OUT_DIR / "tmp_vo"
FINAL_WAV = OUT_DIR / "vo.wav"
FINAL_MP3 = OUT_DIR / "vo.mp3"
SR = 24000

CHUNKS = [
    ("01", "In this town, when the fog rolls in, nobody can walk straight.", 0.20, 1901),
    ("02", "Not even the mayor.", 0.22, 1902),
    ("03", "Every morning, people leave for work, and somehow arrive back at their own front door.", 0.22, 1903),
    ("04", "Everyone blamed a curse.", 0.20, 1904),
    ("05", "But here's the secret.", 0.18, 1905),
    ("06", "Without a visible landmark, your legs never match.", 0.20, 1906),
    ("07", "A tiny two-centimeter bias bends every step into a twenty-meter circle.", 0.24, 1907),
    ("08a", "Want out?", 0.16, 1918),
    ("08b", "Lock your eyes on one distant point.", 0.22, 1928),
    ("09a", "Milo made it to school.", 0.18, 1919),
    ("09b", "The mayor?", 0.16, 1929),
    ("09c", "Still circling that trash can.", 0.20, 1939),
]


def trim_silence(audio: np.ndarray, thresh: float = 0.009) -> np.ndarray:
    non_silent = np.where(np.abs(audio) > thresh)[0]
    if len(non_silent) == 0:
        return audio
    s_i = max(0, int(non_silent[0]) - int(0.02 * SR))
    e_i = min(len(audio), int(non_silent[-1]) + int(0.04 * SR))
    return audio[s_i:e_i]


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    TMP_DIR.mkdir(parents=True, exist_ok=True)
    res = mlx_whisper.transcribe(str(REF_WAV), path_or_hf_repo="mlx-community/whisper-base.en-mlx")
    ref_text = res["text"].strip()

    parts = [np.zeros(int(0.08 * SR), dtype=np.float32)]
    for cid, txt, pause, seed in CHUNKS:
        seg = TMP_DIR / f"{cid}.wav"
        if not seg.exists():
            print(f"Cloning {cid}: {txt}")
            generate(
                generation_text=txt,
                estimate_duration=True,
                ref_audio_path=str(REF_WAV),
                ref_audio_text=ref_text,
                steps=16,
                speed=1.08,
                seed=seed,
                output_path=str(seg),
            )
        audio, _ = sf.read(str(seg), dtype="float32")
        if audio.ndim > 1:
            audio = audio.mean(axis=1)
        parts.append(trim_silence(audio))
        parts.append(np.zeros(int(pause * SR), dtype=np.float32))

    full = np.concatenate(parts)
    peak = float(np.max(np.abs(full)))
    if peak > 0:
        full = full * (0.85 / peak)
    sf.write(str(FINAL_WAV), full, SR)
    subprocess.run(
        ["ffmpeg", "-y", "-i", str(FINAL_WAV), "-codec:a", "libmp3lame", "-b:a", "192k", str(FINAL_MP3)],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    print(f"Saved -> {FINAL_MP3} ({len(full) / SR:.2f}s)")


if __name__ == "__main__":
    main()
