#!/usr/bin/env python3
"""GigaByte Blender — planning side (runs in Claude's workspace; needs python3 + numpy + ffmpeg for align).

  gb.py init    <project>          folders + starter story.json
  gb.py script  <project>          voice-over script for ElevenLabs   -> build/vo_script.txt
  gb.py estimate <project>         timing without a voice-over         -> build/timing.json
  gb.py align   <project>          timing from audio/vo.mp3            -> build/timing.json
                [--alignment el.json | --srt subs.srt]   (exact word times if you have them)
  gb.py story   <project>          story.json + timing -> build/story_compiled.json (what Blender runs)
                                   + build/shots.txt (proof table) + warnings
  gb.py kit                        prints the kit install snippet (for execute_blender_code)
  gb.py check   <project>          validate story.json only (names, spots, actions)

Blender side:  gb.story.run(<build/story_compiled.json>) — see SKILL.md.
"""
import json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SKILL = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import bs  # timing (estimate / align) shared with the other GigaByte skills

ACTIONS = {"walk", "run", "sneak", "march", "drive", "turn", "face", "look", "jump", "float", "land", "fall", "getup",
           "spin", "shake", "hide", "show", "base", "wave", "point", "cheer", "shrug", "think", "facepalm", "clap",
           "hands_up", "scared", "crossed", "hips", "reach", "throw", "punch", "kneel", "slam", "dance", "laugh",
           "look_down", "look_up", "salute", "bow", "guard", "fist_up", "carry", "hold", "act"}
EXPRS = {"neutral", "smile", "happy", "laugh", "grin", "smirk", "shock", "scared", "angry", "furious", "sad", "cry",
         "determined", "sleep", "wink", "confused", "evil"}
LOOKS = {"golden", "morning", "noon", "dusk", "night", "overcast", "storm", "inferno", "frost", "interior"}

STARTER = {
    "title": "My Short", "look": "golden", "format": {"w": 1080, "h": 1920, "fps": 30}, "engine": "EEVEE",
    "caption_mode": "word",
    "cast": {"mo": {"kid": True, "skin": "light", "shirt": "#f2c14e", "pants": "#3a4a6b", "hair": "spiky", "hair_color": "#2a1a10", "face": "smile"}},
    "shots": [
        {"lines": ["In this town,", "nobody ever *sleeps*."], "camera": {"pos": [-40, -70, 26], "look": [0, -5, 2], "shot": "establishing", "move": "drone"}},
        {"lines": ["Except me."], "place": {"mo": "h1_door"}, "camera": {"on": "mo", "shot": "medium", "move": "push"},
         "do": [{"a": "mo", "d": "face", "expr": "smirk", "at": 0.2}]}
    ]
}


def die(m): sys.exit("gb.py: " + m)


def load(proj):
    p = os.path.join(proj, "story.json")
    if not os.path.exists(p): die("no story.json in " + proj)
    with open(p, encoding="utf-8") as f: return json.load(f)


def plain(t): return (t or "").replace("*", "")


# ------------------------------------------------------------------ timing
def timeline(proj, st):
    tp = os.path.join(proj, "build", "timing.json")
    if not os.path.exists(tp): die("no build/timing.json: run  gb.py estimate  or  gb.py align  first")
    tj = json.load(open(tp)); tl = tj["lines"]; words = tj.get("words", [])
    L = bs.lines_of(st)
    if len(tl) != len(L): die("timing has %d lines but story.json has %d: run estimate/align again" % (len(tl), len(L)))
    lead = float(st.get("lead", 0.0))
    shots, li = [], 0
    for sh in st["shots"]:
        ls = []
        for l in sh.get("lines", []):
            o = {"text": l if isinstance(l, str) else l.get("text", ""), "start": tl[li]["start"] + lead, "end": tl[li]["end"] + lead, "index": li}
            o["nocap"] = (not isinstance(l, str)) and l.get("nocap", False)
            o["words"] = [dict(w, start=w["start"] + lead, end=w["end"] + lead) for w in words if w.get("line") == li]
            ls.append(o); li += 1
        shots.append({"lines": ls, "dur": sh.get("dur")})
    t = 0.0
    for si, s in enumerate(shots):
        s["t0"] = s["lines"][0]["start"] if s["lines"] else t
        if si == 0: s["t0"] = 0.0
        if si > 0 and s["t0"] < shots[si - 1]["t0"] + 0.3: s["t0"] = shots[si - 1]["t0"] + 0.3
        t = s["t0"] + (s["dur"] or (s["lines"][-1]["end"] - s["t0"] if s["lines"] else 1.0))
    tail = float(st.get("tail", 1.2))
    last_end = max([l["end"] for s in shots for l in s["lines"]] + [0])
    for si, s in enumerate(shots):
        nxt = shots[si + 1]["t0"] if si + 1 < len(shots) else None
        s["t1"] = nxt if nxt is not None else max(last_end + tail, s["t0"] + (s["dur"] or 1.0))
    return shots, shots[-1]["t1"]


def T(ref, shot):
    """time reference -> seconds: number (from shot start) | start | mid | end | end-0.3 | #1 | ~word | line text"""
    if ref is None: return shot["t0"]
    if isinstance(ref, (int, float)): return shot["t0"] + float(ref)
    m = re.match(r"^(.*?)\s*([+-]\s*\d*\.?\d+)?$", str(ref).strip())
    key, off = m.group(1).strip(), float(m.group(2).replace(" ", "")) if m.group(2) else 0.0
    if key in ("", "start"): return shot["t0"] + off
    if key == "end": return shot["t1"] + off
    if key == "mid": return (shot["t0"] + shot["t1"]) / 2 + off
    if key.startswith("#"):
        i = int(key[1:]); ls = shot["lines"]
        return (ls[i]["start"] if i < len(ls) else shot["t0"]) + off
    if key.startswith("~"):
        w = key[1:].lower().strip("*.,!?")
        for l in shot["lines"]:
            for x in l["words"]:
                if x["w"].lower().strip("*.,!?…") == w: return x["start"] + off
            if w in plain(l["text"]).lower(): return l["start"] + off
        return shot["t0"] + off
    k = plain(key).lower()
    for l in shot["lines"]:
        if k in plain(l["text"]).lower(): return l["start"] + off
    print('  warning: time "%s" not found in shot, using shot start' % ref)
    return shot["t0"] + off


# ------------------------------------------------------------------ captions
def captions(st, shots, mode):
    out = []
    for si, s in enumerate(shots):
        for k, l in enumerate(s["lines"]):
            if l["nocap"] or not plain(l["text"]).strip(): continue
            ws = l["words"]
            hl_words = set()
            for w in re.findall(r"\*([^*]+)\*", l["text"]):
                for x in w.split(): hl_words.add(re.sub(r"[^\w']", "", x.lower()))
            if mode == "word" and not ws:
                toks = plain(l["text"]).split()
                dur = max(l["end"] - l["start"], 0.2)
                ws = [{"w": w, "start": l["start"] + dur * j / len(toks), "end": l["start"] + dur * (j + 1) / len(toks)} for j, w in enumerate(toks)]
            if mode == "word" and ws:
                toks = plain(l["text"]).split()
                for j, w in enumerate(ws):
                    txt = toks[j] if j < len(toks) else w["w"]
                    t1 = ws[j + 1]["start"] if j + 1 < len(ws) else max(w["end"], w["start"] + 0.25)
                    out.append({"t0": round(w["start"], 3), "t1": round(min(t1, w["start"] + 1.2), 3), "text": txt.strip(",.;:"),
                                "hl": re.sub(r"[^\w']", "", txt.lower()) in hl_words})
            else:
                t0 = s["t0"] if k == 0 else l["start"]
                t1 = s["lines"][k + 1]["start"] if k + 1 < len(s["lines"]) else s["t1"]
                out.append({"t0": round(t0, 3), "t1": round(t1, 3), "text": plain(l["text"]), "hl": "*" in l["text"]})
    # no overlaps
    for i in range(len(out) - 1):
        if out[i]["t1"] > out[i + 1]["t0"]: out[i]["t1"] = out[i + 1]["t0"]
    return out


# ------------------------------------------------------------------ compile
def cmd_story(proj, opt):
    st = load(proj)
    shots, total = timeline(proj, st)
    cast = st.get("cast") or {}
    movers = set(st.get("movers", []))
    warn, out_shots, sfx, flashes = [], [], [], []
    for si, (sh, tm) in enumerate(zip(st["shots"], shots)):
        o = {"t0": round(tm["t0"], 3), "t1": round(tm["t1"], 3)}
        if sh.get("look"):
            if sh["look"] not in LOOKS: warn.append("shot %d: unknown look '%s'" % (si + 1, sh["look"]))
            o["look"] = sh["look"]
        cam = dict(sh.get("camera") or {})
        if cam: o["cam"] = cam
        if sh.get("place"):
            o["place"] = sh["place"]
            for n in sh["place"]:
                if n not in cast and n not in movers: warn.append("shot %d: '%s' is not in cast/movers" % (si + 1, n))
        acts = []
        for a in sh.get("do", []) or []:
            d = a.get("d") or a.get("do")
            if d not in ACTIONS: warn.append("shot %d: unknown action '%s'" % (si + 1, d)); continue
            if d == "face" and (a.get("expr") or a.get("name")) not in EXPRS:
                warn.append("shot %d: unknown face '%s'" % (si + 1, a.get("expr")))
            x = {k: v for k, v in a.items() if k not in ("at", "do")}
            x["d"] = d; x["t"] = round(T(a.get("at"), tm), 3)
            if a.get("a") not in cast and a.get("a") not in movers: warn.append("shot %d: actor '%s' not in cast" % (si + 1, a.get("a")))
            acts.append(x)
        if acts: o["acts"] = acts
        fx = []
        for f in sh.get("fx", []) or []:
            t = round(T(f.get("at"), tm), 3)
            if f.get("flash"): flashes.append({"t": t, "dur": f.get("dur", 0.25), "color": f.get("color", "#ffffff")})
            else: fx.append(dict({k: v for k, v in f.items() if k != "at"}, t=t))
        if fx: o["fx"] = fx
        for s in sh.get("sfx", []) or []:
            sfx.append({"t": round(T(s.get("at"), tm), 3), "file": s["sfx"], "gain_db": s.get("db", -6)})
        out_shots.append(o)
    fps = (st.get("format") or {}).get("fps", 30)
    snap = lambda t: round(round(t * fps) / fps, 4)
    for o in out_shots:
        o["t0"], o["t1"] = snap(o["t0"]), snap(o["t1"])
        for a in o.get("acts", []): a["t"] = snap(a["t"])
        for f in o.get("fx", []): f["t"] = snap(f["t"])
    total = snap(total)
    comp = {"title": st.get("title", "Short"), "look": st.get("look", "golden"), "format": st.get("format", {"w": 1080, "h": 1920, "fps": 30}),
            "engine": st.get("engine", "EEVEE"), "total": round(total, 3), "cast": cast, "movers": sorted(movers), "shots": out_shots,
            "captions": captions(st, shots, st.get("caption_mode", "word")), "caption_style": st.get("caption_style", {}),
            "sfx": sorted(sfx, key=lambda x: x["t"]), "flashes": flashes}
    B = os.path.join(proj, "build"); os.makedirs(B, exist_ok=True)
    with open(os.path.join(B, "story_compiled.json"), "w", encoding="utf-8") as f: json.dump(comp, f, separators=(",", ":"))
    rows = []
    for si, (sh, tm) in enumerate(zip(st["shots"], shots)):
        c = sh.get("camera") or {}
        on = c.get("on"); on = "+".join(on) if isinstance(on, list) else (on or ("pos" if c.get("pos") else "-"))
        rows.append("%3d  %6.2f-%6.2f  %-8s %-12s %-14s %s" % (si + 1, tm["t0"], tm["t1"], sh.get("look", st.get("look", "golden")),
                    c.get("shot", "medium"), on, " / ".join(plain(l["text"]) for l in tm["lines"])[:60]))
    open(os.path.join(B, "shots.txt"), "w").write("\n".join(rows) + "\n")
    size = os.path.getsize(os.path.join(B, "story_compiled.json"))
    print("story_compiled.json: %d shots, %.2fs, %d actions, %d captions, %d KB"
          % (len(out_shots), total, sum(len(s.get("acts", [])) for s in out_shots), len(comp["captions"]), size // 1024 + 1))
    for w in warn[:30]: print("  warning: " + w)
    print("next (Blender): gb.story.run(<the JSON>)   then gb.render.proof()")


def cmd_check(proj, opt):
    st = load(proj)
    n = 0
    for si, sh in enumerate(st["shots"]):
        if not sh.get("lines") and not sh.get("dur"): print("shot %d: no lines and no dur" % (si + 1)); n += 1
        for a in sh.get("do", []) or []:
            if (a.get("d") or a.get("do")) not in ACTIONS: print("shot %d: unknown action %s" % (si + 1, a.get("d"))); n += 1
    print("ok" if n == 0 else "%d problems" % n)


def cmd_init(proj):
    for d in ("audio", "build", "sfx", "out"): os.makedirs(os.path.join(proj, d), exist_ok=True)
    p = os.path.join(proj, "story.json")
    if not os.path.exists(p): json.dump(STARTER, open(p, "w"), indent=1)
    print("project ready: %s (story.json, audio/, sfx/, build/, out/)" % proj)


def cmd_kit():
    print("Install once in Blender: Edit > Preferences > Add-ons > Install from Disk > gigabyte_kit.zip (separate download next to the skill).\n"
          "Then in execute_blender_code:  import gigabyte_kit as gb")


def main():
    if len(sys.argv) < 2: print(__doc__); return
    cmd = sys.argv[1]; pos, opt = bs.args_of(sys.argv[2:])
    if cmd == "kit": return cmd_kit()
    if not pos: die("which project folder?")
    proj = pos[0]
    if cmd == "init": return cmd_init(proj)
    if cmd == "script": return bs.cmd_script(proj)
    if cmd == "estimate": return bs.cmd_estimate(proj, opt)
    if cmd == "align": return bs.cmd_align(proj, opt)
    if cmd == "story": return cmd_story(proj, opt)
    if cmd == "check": return cmd_check(proj, opt)
    die("unknown command " + cmd)


if __name__ == "__main__":
    main()
