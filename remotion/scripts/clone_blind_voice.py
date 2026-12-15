"""
Voice Cloning Pipeline for "You Go Blind for 40 Minutes Every Day" (52s / 60fps)
Places each cloned narration chunk at its exact scene timestamp in a 52.0s track
so it aligns 1:1 with MainVideo.tsx and BLIND_40MIN_CAPTIONS.
"""

import subprocess
from pathlib import Path

import numpy as np
import soundfile as sf
from f5_tts_mlx.generate import generate

ROOT = Path(__file__).resolve().parent.parent
REF_WAV = ROOT / "scripts" / "ref_clean.wav"
TMP_DIR = ROOT / "scripts" / "tmp_blind_segments"
FINAL_WAV = ROOT / "scripts" / "vo-blind-40min.wav"
FINAL_MP3 = ROOT / "public" / "vo-blind-40min.mp3"

SAMPLE_RATE = 24000
TOTAL_DURATION_SEC = 52.0
REF_TEXT = "Wait, you have never actually touched anything in your entire life."

CHUNKS = [
    ("01_hook", 0.15, 9.6, "You go completely blind for 40 minutes every single day, and you have never noticed once."),
    ("02a_setup", 4.65, 9.7, "Try this, move your eyes quickly from the left side of the room to the right."),
    ("02b_setup", 9.35, 9.3, "Feels smooth, right, like a camera panning across a scene."),
    ("03a_conflict", 14.15, 10.3, "But if your eyes actually worked like a camera, moving them that fast would turn your entire world into a nauseating, blurry smear."),
    ("03b_conflict", 19.20, 10.3, "So your brain pulls a radical trick, the millisecond your eyes move, it cuts the feed."),
    ("04a_esc", 27.15, 9.0, "Wait, if it cuts the feed, why don't you see black flashes all day?"),
    ("04b_esc", 30.80, 10.7, "Because your brain cheats, it takes what you see after your eyes land, and pastes it backward in time to fill the gap."),
    ("04c_esc", 36.85, 9.6, "That is why a ticking clock feels frozen the first second you look at it."),
    ("05a_payoff", 41.15, 10.3, "Add up every glance you make, and you spend 40 minutes a day living inside a fake, edited memory."),
    ("05b_payoff", 46.25, 9.1, "You aren't watching reality live, you are watching your brain's director's cut."),
]


def main() -> None:
    TMP_DIR.mkdir(parents=True, exist_ok=True)
    FINAL_MP3.parent.mkdir(parents=True, exist_ok=True)

    timeline = np.zeros(int(SAMPLE_RATE * TOTAL_DURATION_SEC), dtype=np.float32)

    for idx, (cid, start_sec, est_dur, text) in enumerate(CHUNKS):
        seg_path = TMP_DIR / f"{cid}.wav"
        if not seg_path.exists():
            print(f"[{idx + 1}/{len(CHUNKS)}] Cloning '{cid}': {text}")
            generate(
                generation_text=text,
                duration=est_dur,
                ref_audio_path=str(REF_WAV),
                ref_audio_text=REF_TEXT,
                steps=16,
                speed=1.06,
                seed=400 + idx,
                output_path=str(seg_path),
            )
        else:
            print(f"[{idx + 1}/{len(CHUNKS)}] Using cached '{seg_path.name}'")

        audio, sr = sf.read(str(seg_path), dtype="float32")
        if sr != SAMPLE_RATE:
            raise RuntimeError(f"Expected {SAMPLE_RATE} Hz, got {sr} Hz")
        if audio.ndim > 1:
            audio = audio.mean(axis=1)

        non_silent = np.where(np.abs(audio) > 0.004)[0]
        if len(non_silent) > 0:
            s_i = max(0, int(non_silent[0]) - int(0.03 * SAMPLE_RATE))
            e_i = min(len(audio), int(non_silent[-1]) + int(0.06 * SAMPLE_RATE))
            audio = audio[s_i:e_i]

        start_idx = int(start_sec * SAMPLE_RATE)
        end_idx = min(len(timeline), start_idx + len(audio))
        timeline[start_idx:end_idx] += audio[: end_idx - start_idx]

    peak = float(np.max(np.abs(timeline)))
    if peak > 0:
        timeline = timeline * (0.84 / peak)

    sf.write(str(FINAL_WAV), timeline, SAMPLE_RATE)
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-i",
            str(FINAL_WAV),
            "-codec:a",
            "libmp3lame",
            "-b:a",
            "192k",
            str(FINAL_MP3),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    print(f"Saved cloned VO -> {FINAL_MP3}")


if __name__ == "__main__":
    main()
