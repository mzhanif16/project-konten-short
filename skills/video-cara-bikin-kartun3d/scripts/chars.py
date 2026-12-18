"""Karakter v2: kepala bulat putih, badan kapsul berwarna, tangan & kaki garis hitam."""
import os, sys, subprocess, copy

K = "#1a1a1a"
SW = 6


def dk(h, f=0.78):
    h = h.lstrip("#"); r, g, b = (int(h[i:i + 2], 16) for i in (0, 2, 4))
    return "#%02x%02x%02x" % (int(r * f), int(g * f), int(b * f))


HX, HY, HR = 200, 150, 92   # kepala


def head():
    return (f'<circle cx="{HX}" cy="{HY}" r="{HR}" fill="#fff" stroke="{K}" stroke-width="{SW}"/>'
            f'<path d="M{HX-80},{HY+40} A{HR-6},{HR-6} 0 0 0 {HX+80},{HY+40} A{HR+30},{HR+30} 0 0 1 {HX-80},{HY+40} Z" fill="#e9edf2"/>')


def face(eyes, mouth, brow=None, sweat=False):
    s = ""
    for cx in (166, 234):
        if eyes == "blink":
            s += f'<path d="M{cx-12},150 q12,8 24,0" fill="none" stroke="{K}" stroke-width="6" stroke-linecap="round"/>'
        elif eyes == "shock":
            s += f'<ellipse cx="{cx}" cy="142" rx="17" ry="20" fill="#fff" stroke="{K}" stroke-width="5"/><circle cx="{cx}" cy="144" r="6" fill="{K}"/>'
        elif eyes == "happy":
            s += f'<path d="M{cx-13},152 q13,-16 26,0" fill="none" stroke="{K}" stroke-width="7" stroke-linecap="round"/>'
        elif eyes == "smug":
            s += f'<ellipse cx="{cx}" cy="150" rx="10" ry="8" fill="{K}"/><path d="M{cx-15},143 L{cx+15},143" stroke="{K}" stroke-width="6" stroke-linecap="round"/>'
        else:
            s += f'<ellipse cx="{cx}" cy="146" rx="10" ry="14" fill="{K}"/><circle cx="{cx+3}" cy="140" r="3.5" fill="#fff"/>'
    b = brow or {"shock": "up", "smug": "flat", "worry": "worry"}.get(eyes, "normal")
    if b == "up":
        s += f'<path d="M148,108 q18,-12 34,-2 M218,106 q16,-10 34,2" fill="none" stroke="{K}" stroke-width="7" stroke-linecap="round"/>'
    elif b == "flat":
        s += f'<path d="M150,124 l32,4 M218,128 l32,-6" fill="none" stroke="{K}" stroke-width="7" stroke-linecap="round"/>'
    elif b == "worry":
        s += f'<path d="M150,124 l30,-10 M220,114 l30,10" fill="none" stroke="{K}" stroke-width="7" stroke-linecap="round"/>'
    else:
        s += f'<path d="M152,118 q14,-8 28,-2 M220,116 q14,-6 28,2" fill="none" stroke="{K}" stroke-width="7" stroke-linecap="round"/>'
    if mouth == "grin":
        s += (f'<path d="M168,180 Q200,184 232,180 Q228,214 200,215 Q172,214 168,180 Z" fill="#5b1a1a" stroke="{K}" stroke-width="5" stroke-linejoin="round"/>'
              f'<path d="M172,182 Q200,186 228,182 L227,190 Q200,194 173,190 Z" fill="#fff"/>'
              f'<ellipse cx="203" cy="206" rx="15" ry="6" fill="#ef6f6f"/>')
    elif mouth == "smile":
        s += f'<path d="M176,186 Q200,204 224,186" fill="none" stroke="{K}" stroke-width="6" stroke-linecap="round"/>'
    elif mouth == "o":
        s += f'<ellipse cx="200" cy="198" rx="12" ry="15" fill="#5b1a1a" stroke="{K}" stroke-width="5"/>'
    elif mouth == "smirk":
        s += f'<path d="M180,196 Q206,200 226,184" fill="none" stroke="{K}" stroke-width="6" stroke-linecap="round"/>'
    elif mouth == "flat":
        s += f'<path d="M184,194 L216,194" stroke="{K}" stroke-width="6" stroke-linecap="round"/>'
    if sweat:
        s += f'<path d="M284,108 q10,16 0,22 q-10,-6 0,-22 Z" fill="#8fd3ff" stroke="{K}" stroke-width="3"/>'
    return s


def mustache():
    return f'<path d="M176,178 q12,-10 24,-4 q12,-6 24,4 q-12,6 -24,0 q-12,6 -24,0 Z" fill="{K}"/>'


# ---- penutup kepala ----
def hardhat(c):
    return (f'<path d="M116,118 C116,50 158,32 200,32 C242,32 284,50 284,118 Z" fill="{c}" stroke="{K}" stroke-width="{SW}" stroke-linejoin="round"/>'
            f'<path d="M190,36 L190,116 M210,36 L210,116" stroke="{dk(c)}" stroke-width="6"/>'
            f'<rect x="98" y="110" width="204" height="20" rx="10" fill="{c}" stroke="{K}" stroke-width="{SW}"/>'
            f'<path d="M142,64 q12,-16 30,-20" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".6"/>')


def cap(c):
    return (f'<path d="M116,116 C116,56 156,40 200,40 C244,40 284,56 284,116 Q200,100 116,116 Z" fill="{c}" stroke="{K}" stroke-width="{SW}" stroke-linejoin="round"/>'
            f'<path d="M160,108 Q230,96 300,110 Q326,118 330,128 Q262,124 200,120 Z" fill="{dk(c)}" stroke="{K}" stroke-width="{SW}" stroke-linejoin="round"/>'
            f'<circle cx="200" cy="42" r="7" fill="{dk(c)}" stroke="{K}" stroke-width="3"/>')


def bandana(c):
    s = (f'<path d="M110,128 C108,62 150,50 200,50 C250,50 292,62 290,128 Q200,104 110,128 Z" fill="{c}" stroke="{K}" stroke-width="{SW}" stroke-linejoin="round"/>'
         f'<path d="M288,112 q28,-2 40,16 q-24,4 -38,-4 M288,116 q20,14 18,34 q-16,-10 -22,-26" fill="{dk(c)}" stroke="{K}" stroke-width="4" stroke-linejoin="round"/>')
    for x, y in ((150, 92), (186, 76), (224, 78), (258, 96), (170, 112), (240, 112)):
        s += f'<circle cx="{x}" cy="{y}" r="5" fill="#fff"/>'
    return s


def hijab_back(c):
    return f'<path d="M200,46 C268,46 304,96 304,156 C304,214 292,250 314,292 L86,292 C108,250 96,214 96,156 C96,96 132,46 200,46 Z" fill="{c}" stroke="{K}" stroke-width="{SW}" stroke-linejoin="round"/>'


def caping(c):
    s = (f'<path d="M64,126 L200,30 L336,126 Q200,150 64,126 Z" fill="{c}" stroke="{K}" stroke-width="{SW}" stroke-linejoin="round"/>')
    for k in range(1, 6):
        x = 64 + k * 136 / 6
        s += f'<path d="M200,34 L{x:.0f},{126 + 6*abs(3-k)/3:.0f} M200,34 L{400-x:.0f},{126 + 6*abs(3-k)/3:.0f}" stroke="{dk(c, 0.7)}" stroke-width="3"/>'
    s += f'<path d="M100,112 Q200,96 300,112" fill="none" stroke="{dk(c, 0.7)}" stroke-width="3"/>'
    return s


def hair_spiky():
    return f'<path d="M126,100 l12,-34 l18,22 l14,-38 l18,30 l16,-36 l14,34 l20,-26 l6,36 l18,-14" fill="none" stroke="{K}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>'


# ---- badan ----
BODY = "M144,250 C144,226 256,226 256,250 L262,370 C262,402 138,402 138,370 Z"


def limbs(arms, legs="stand"):
    s = ""
    if legs == "stand":
        s += f'<path d="M178,392 L170,560 M222,392 L230,560" stroke="{K}" stroke-width="8" stroke-linecap="round"/>'
        s += f'<path d="M170,560 l-26,0 M230,560 l26,0" stroke="{K}" stroke-width="12" stroke-linecap="round"/>'
    arm_paths = []
    for side, pose in ((-1, arms[0]), (1, arms[1])):
        sx = 200 + 54 * side
        p = {
            "hip": f"M{sx},270 L{200+104*side},322 L{200+60*side},356",
            "down": f"M{sx},270 L{200+82*side},330 L{200+88*side},384",
            "up": f"M{sx},270 L{200+96*side},212 L{200+104*side},150",
            "point": f"M{sx},270 L{200+118*side},252 L{200+176*side},232",
            "wave": f"M{sx},270 L{200+110*side},220 L{200+96*side},160",
        }[pose]
        s += f'<path d="{p}" fill="none" stroke="{K}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>'
        end = p.split("L")[-1].split(",")
        s += f'<circle cx="{end[0]}" cy="{end[1]}" r="11" fill="{K}"/>'
    return s


def body(c, detail):
    s = f'<path d="{BODY}" fill="{c}" stroke="{K}" stroke-width="{SW}" stroke-linejoin="round"/>'
    if detail == "vest":
        s += (f'<path d="M152,300 L248,300 M150,334 L250,334" stroke="#f4f4f4" stroke-width="10"/>'
              f'<path d="M152,300 L248,300 M150,334 L250,334" stroke="#bdbdbd" stroke-width="2" opacity=".5"/>'
              f'<path d="M200,240 L200,392" stroke="{dk(c)}" stroke-width="4"/>')
    elif detail == "shirt":
        s += f'<path d="M176,236 L200,262 L224,236" fill="none" stroke="{K}" stroke-width="4" stroke-linejoin="round"/>'
        for y in (290, 320, 350):
            s += f'<circle cx="200" cy="{y}" r="5" fill="#fff" stroke="{K}" stroke-width="2"/>'
        s += f'<rect x="216" y="276" width="26" height="22" rx="4" fill="{dk(c)}" stroke="{K}" stroke-width="3"/>'
    elif detail == "overall":
        s += (f'<path d="M150,316 L250,316 L258,370 C258,398 142,398 142,370 Z" fill="#3c64a8" stroke="{K}" stroke-width="4" stroke-linejoin="round"/>'
              f'<path d="M166,240 L170,318 M234,240 L230,318" stroke="#3c64a8" stroke-width="10"/>'
              f'<circle cx="170" cy="318" r="5" fill="#ffd23a"/><circle cx="230" cy="318" r="5" fill="#ffd23a"/>'
              f'<rect x="184" y="334" width="32" height="24" rx="4" fill="{dk("#3c64a8")}"/>')
    elif detail == "dress":
        s += f'<path d="M150,330 Q200,346 250,330" fill="none" stroke="{dk(c)}" stroke-width="5"/>'
    elif detail == "tee":
        s += f'<path d="M184,240 Q200,256 216,240" fill="none" stroke="{K}" stroke-width="4"/><path d="M186,300 l14,-22 l14,22 l-14,22 Z" fill="#ffd23a" stroke="{K}" stroke-width="3"/>'
    s += f'<path d="M150,252 C152,240 170,236 176,240" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".35"/>'
    return s


CHARS = [
    dict(id="raka", name="Raka", role="Tukang utama", body="#ff8a1f", detail="vest", hat="hardhat", hatc="#ffd23a"),
    dict(id="darto", name="Pak Darto", role="Mandor", body="#2f6fd0", detail="shirt", hat="hardhat", hatc="#ffffff", mustache=True),
    dict(id="ucup", name="Ucup", role="Tukang kedua", body="#ffd23a", detail="overall", hat="bandana", hatc="#d9412f"),
    dict(id="lastri", name="Bu Lastri", role="Pemilik rumah", body="#a463d6", detail="dress", hat="hijab", hatc="#3fb39a"),
    dict(id="tejo", name="Pak Tejo", role="Petani", body="#5aa84a", detail="shirt", hat="caping", hatc="#e6c27a", mustache=True),
    dict(id="kiki", name="Kiki", role="Anak kecil", body="#ef4b5f", detail="tee", hat="spiky", hatc=None, scale=0.72),
]

EXPR = {  # eyes, mouth, sweat
    "smile": ("normal", "smile", False), "grin": ("happy", "grin", False), "shock": ("shock", "o", False),
    "smug": ("smug", "smirk", False), "worry": ("normal", "flat", True), "blink": ("blink", "smile", False),
}
POSE = {"hip": ("hip", "hip"), "point": ("hip", "point"), "wave": ("down", "wave"), "cheer": ("up", "up"), "down": ("down", "down")}


def character(c, expr="smile", pose="hip"):
    ey, mo, sw = EXPR[expr]
    s = limbs(POSE[pose])
    s += body(c["body"], c["detail"])
    if c["hat"] == "hijab":
        s += hijab_back(c["hatc"])
        s += f'<circle cx="{HX}" cy="{HY+6}" r="{HR-14}" fill="#fff" stroke="{K}" stroke-width="{SW}"/>'
        s += f'<path d="M126,118 Q200,64 274,118" fill="none" stroke="{dk(c["hatc"])}" stroke-width="10" stroke-linecap="round"/>'
        s += limbs(POSE[pose])
    else:
        s += head()
    s += face(ey, mo)
    if c.get("mustache"):
        s += mustache()
    if c["hat"] == "hardhat": s += hardhat(c["hatc"])
    elif c["hat"] == "cap": s += cap(c["hatc"])
    elif c["hat"] == "bandana": s += bandana(c["hatc"])
    elif c["hat"] == "spiky": s += hair_spiky()
    elif c["hat"] == "caping": s += caping(c["hatc"])
    if sw: s += f'<path d="M282,128 q12,18 0,26 q-12,-8 0,-26 Z" fill="#8fd3ff" stroke="{K}" stroke-width="3"/>'
    return s


def svg(inner, w=480, h=600, vb="-40 0 480 600", bg=None):
    b = f'<rect x="-1000" y="-1000" width="5000" height="5000" fill="{bg}"/>' if bg else ""
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="{vb}">{b}{inner}</svg>'


if __name__ == "__main__":
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    mode = sys.argv[2] if len(sys.argv) > 2 else "tex"
    if mode == "sheet":
        inner = ""
        for i, c in enumerate(CHARS):
            sc = c.get("scale", 1)
            g = character(c, ["grin", "smug", "smile", "smile", "worry", "grin"][i], ["point", "hip", "hip", "wave", "hip", "cheer"][i])
            inner += f'<g transform="translate({i*400},{40 + 560*(1-sc)}) translate(200,0) scale({sc}) translate(-200,0)">{g}</g>'
            inner += f'<text x="{i*400+200}" y="660" text-anchor="middle" font-family="Montserrat" font-weight="800" font-size="34" fill="{K}">{c["name"]}</text>'
            inner += f'<text x="{i*400+200}" y="698" text-anchor="middle" font-family="Montserrat" font-weight="500" font-size="24" fill="#666">{c["role"]}</text>'
        W = 400 * len(CHARS)
        open(f"{out}/sheet.svg", "w").write(svg(inner, W, 740, f"0 0 {W} 740", "#f4efe6"))
        subprocess.run(["rsvg-convert", f"{out}/sheet.svg", "-o", f"{out}/karakter_v2.png"], check=True)
        # sheet ekspresi tokoh utama
        inner = ""
        for i, e in enumerate(EXPR):
            inner += f'<g transform="translate({i*400},20)">{character(CHARS[0], e, list(POSE)[i % 5])}</g>'
            inner += f'<text x="{i*400+200}" y="640" text-anchor="middle" font-family="Montserrat" font-weight="800" font-size="30" fill="{K}">{e}</text>'
        W = 400 * len(EXPR)
        open(f"{out}/expr.svg", "w").write(svg(inner, W, 680, f"0 0 {W} 680", "#f4efe6"))
        subprocess.run(["rsvg-convert", f"{out}/expr.svg", "-o", f"{out}/ekspresi_v2.png"], check=True)
    else:
        for c in CHARS:
            for e in EXPR:
                for p in POSE:
                    f = f"{out}/{c['id']}_{e}_{p}.svg"
                    open(f, "w").write(svg(character(c, e, p)))
                    subprocess.run(["rsvg-convert", "-w", "480", f, "-o", f[:-3] + "png"], check=True); os.remove(f)
    print("ok")
