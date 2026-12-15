"""
Generates a styled ASS subtitle file (1080x1920) from audio/gravity_manifest.json
matching PlainSight editorial colors (Charcoal on Peach, Off-White on Navy, Burnt Orange highlights).
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MANIFEST = ROOT / "audio" / "gravity_manifest.json"
OUT_ASS = ROOT / "audio" / "gravity_captions.ass"

HIGHLIGHT_WORDS = {
    "drop", "phone", "gravity", "force", "pulling", "centuries", "invisible",
    "rope", "einstein", "shattered", "flexible", "fabric", "bend", "sliding",
    "space-time", "heavy", "ground", "accelerating", "upward", "feet",
    "chair", "pushing", "universe", "second"
}


def fmt_time(sec: float) -> str:
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = sec % 60
    return f"{h}:{m:02d}:{s:05.2f}"


def main() -> None:
    data = json.loads(MANIFEST.read_text(encoding="utf-8"))
    words = data["words"]

    header = """[Script Info]
Title: PlainSight EP04 Gravity
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: CapPeach,Helvetica Neue,66,&H0035383D,&H000000FF,&H00E0EAF5,&H00000000,-1,0,0,0,100,100,0,0,1,3,0,2,80,80,430,1
Style: CapNavy,Helvetica Neue,66,&H00F5F8FA,&H000000FF,&H002B130B,&H00000000,-1,0,0,0,100,100,0,0,1,4,0,2,80,80,430,1
Style: TitlePeach,Helvetica Neue,56,&H0035383D,&H000000FF,&H00E0EAF5,&H00000000,-1,0,0,0,100,100,0,0,1,2,0,8,90,90,190,1
Style: OutroNavy,Georgia,78,&H00F5F8FA,&H000000FF,&H002B130B,&H00000000,-1,1,0,0,100,100,1,0,1,2,0,5,80,80,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    events = []

    # Top editorial headline during Scene 1 (0.15s .. 4.35s)
    events.append(
        f"Dialogue: 1,{fmt_time(0.15)},{fmt_time(4.35)},TitlePeach,,0,0,0,,"
        r"{\fad(180,200)}Gravity Isn't Actually {\c&H336AE8&\i1}Pulling{\i0\c&H35383D&} You Down"
    )

    # Outro PlainSight wordmark (48.0s .. 50.0s)
    events.append(
        f"Dialogue: 1,{fmt_time(48.00)},{fmt_time(50.00)},OutroNavy,,0,0,0,,"
        r"{\fad(300,300)}Plain{\c&H336AE8&}Sight"
    )

    # Group words into 2-4 word snappy chunks
    chunk_size = 3
    for i in range(0, len(words), chunk_size):
        chunk = words[i : i + chunk_size]
        start = chunk[0]["start"]
        end = chunk[-1]["end"]
        # Extend slightly for readability, without overlapping next chunk
        if i + chunk_size < len(words):
            end = min(end + 0.12, words[i + chunk_size]["start"])
        else:
            end = min(end + 0.30, 47.9)

        style = "CapPeach" if start < 13.0 else "CapNavy"
        base_col = "&H35383D&" if style == "CapPeach" else "&HF5F8FA&"
        styled_parts = []
        for w in chunk:
            clean = w["word"].strip(".,!?;:\"'").lower()
            if clean in HIGHLIGHT_WORDS:
                styled_parts.append(r"{\c&H336AE8&}" + w["word"] + r"{\c" + base_col + "}")
            else:
                styled_parts.append(w["word"])
        text = " ".join(styled_parts)
        events.append(f"Dialogue: 0,{fmt_time(start)},{fmt_time(end)},{style},,0,0,0,,{text}")

    OUT_ASS.write_text(header + "\n".join(events) + "\n", encoding="utf-8")
    print(f"Generated {len(events)} subtitle events -> {OUT_ASS}")


if __name__ == "__main__":
    main()
