# Assemble index.html from parts/ and write ledger.json.
#
# Only for the first build, before the author opens Studio: Studio re-serialises index.html on load,
# after which an author's edits in Studio are patched with scripts/edit_helpers.py, not rebuilt over.
# (A file that differs from a fresh build only in serialisation — data-hf-id, &#160; — holds no edits
# and may be rebuilt.)
#
# One table owns the scene cuts; every scene's data-start/data-duration, the seam ledger (and so every
# swoosh) and the end-card clock derive from it. Times are RECORDED seconds (syl-times.json); every cut
# sits in a silence of the recording (scripts/align-asr.py: 20 ms RMS < -45 dB).
import io
import hashlib
import json
import math
import os
import re
import struct
import subprocess
import unicodedata

import look

META = json.load(io.open("meta.json", encoding="utf-8"))
THEME = META.get("theme", "neon3d")
if THEME in ("dark", "paper", "world3d", "terra3d", "atlas3d", "clips"):
    raise SystemExit("theme %s was removed; only neon3d, toon3d, macro3d, papercraft, cleanui, stickman, promptcanvas, launch and chatflow are supported" % THEME)
if THEME not in ("neon3d", "toon3d", "macro3d", "papercraft", "cleanui", "stickman", "promptcanvas", "launch", "chatflow"):
    raise SystemExit("unknown theme: " + THEME)
CUED = THEME in ("cleanui", "stickman", "promptcanvas", "launch", "chatflow")   # themes whose scenes, beats and sounds come from cues.json
PC = THEME == "promptcanvas"   # its cues.json scenes are camera shots on one canvas, not HyperFrames scenes
LAUNCH = THEME == "launch"   # its cues.json scenes are shots of one product screen, drawn by assets/launch/kit
CHATFLOW = THEME == "chatflow"   # its cues.json scenes are shots of an app film on one canvas, drawn by assets/chatflow/kit
VIGNETTED = THEME in ("neon3d", "toon3d", "macro3d", "papercraft")   # 3D themes whose vignettes come from vignettes.json
MACRO = THEME == "macro3d"   # toon3d's vignette rules with the macro3d transitions (assets/macro3d/kit/seams.js)
PAPER = THEME == "papercraft"   # toon3d's vignette rules with hinge transitions (assets/papercraft/kit/index.js windows)
LOOK = look.load(THEME)   # colours and background from look.json (scripts/look.py)
FORMATS = {"9x16": (1080, 1920), "16x9": (1920, 1080)}   # meta.json "format" -> frame width, height in px
FORMAT = META.get("format", "9x16")
if FORMAT not in FORMATS:
    raise SystemExit("meta.json format must be one of %s, not %r" % (", ".join(FORMATS), FORMAT))
W, H = FORMATS[FORMAT]
if FORMAT != "9x16" and not os.path.isfile("parts/layout.css"):
    raise SystemExit("format %s needs parts/layout.css; rerun new-project.py with --format %s on a theme that has one"
                     % (FORMAT, FORMAT))

# ── PER-PROJECT ──────────────────────────────────────────────────────────────────────────
SC = [("neon", 0.00), ("ec", 24.20)]   # scene id, cut (s)
EC_DUR = 2.75                     # the house end card at 2x (5.5 s -> 2.75 s)
if LAUNCH:   # measured: the reference end card runs 5.52 s from the end pull to its last frame
    EC_DUR = 5.50
if CHATFLOW:   # measured: the reference end card runs 2.67 s from the hard cut to its last frame
    EC_DUR = 2.67
STEPS = ["i-laptopdl", "i-code", "i-send"]       # the step tracker's icons (sprite ids); [] for none
BRAND_NAME = "Soi Repo"
BRAND_LOGO = ""                   # no logo; a channel's brand/logos file sets it
SLOGAN = "Slogan của bạn"         # the end card's line (the author's: "AI Agent Agency Việt Nam")
PARTS = ["head.part", "scenes.part", "script.js"]
# ──────────────────────────────────────────────────────────────────────────────────────────
# A channel's brand/brand.json, the nearest one above the project, overrides BRAND_NAME, SLOGAN and BRAND_LOGO.
_d = os.getcwd()
while True:
    _b = os.path.join(_d, "brand", "brand.json")
    if os.path.isfile(_b):
        _brand = json.load(io.open(_b, encoding="utf-8"))
        BRAND_NAME = _brand.get("name") or BRAND_NAME
        SLOGAN = _brand.get("slogan") or SLOGAN
        if _brand.get("logo") and os.path.isfile("assets/logos/" + _brand["logo"]):
            BRAND_LOGO = "assets/logos/" + _brand["logo"]
        elif _brand.get("logo"):
            print("  brand: assets/logos/%s is missing; copy it from brand/logos/" % _brand["logo"])
        print("  brand: %s | %s | %s from %s" % (BRAND_NAME, SLOGAN, BRAND_LOGO, _b))
        break
    if os.path.dirname(_d) == _d:
        break
    _d = os.path.dirname(_d)

START = dict(SC)
END = round(SC[-1][1] + EC_DUR, 2)
NEXT = {sid: (SC[k + 1][1] if k + 1 < len(SC) else END) for k, (sid, _) in enumerate(SC)}
DUR = {sid: round(NEXT[sid] - START[sid], 2) for sid in START}


def probe(path):
    try:
        return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path],
                                    capture_output=True, text=True).stdout.strip())
    except ValueError:
        return None


VO = probe("assets/audio/voiceover.mp3")
assert VO, "assets/audio/voiceover.mp3 missing — run scripts/prep-voice.py first"
TITLE = json.load(io.open("meta.json", encoding="utf-8")).get("name", "Video")


def esc(t):
    return t.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def path_of(f):
    """The d of a brand file's single path — read from the file, never retyped. Empty when the file is missing."""
    if not os.path.isfile(f):
        return ""
    txt = io.open(f, encoding="utf-8").read().strip()
    m = re.search(r'\bd="([^"]+)"', txt)
    return m.group(1) if m else txt


# the step tracker: 112 px tiles, 40 px apart, centred; top 92 -> centres (TK_X + 56, 148)
TK_X = [round((W - (len(STEPS) * 112 + (len(STEPS) - 1) * 40)) / 2) + k * 152 for k in range(len(STEPS))]
syl = json.load(io.open("syl-times.json", encoding="utf-8")) if os.path.exists("syl-times.json") else []


def normalized_syllable(value):
    value = unicodedata.normalize("NFC", value).casefold().strip()
    while value and unicodedata.category(value[0]).startswith("P"):
        value = value[1:].strip()
    while value and unicodedata.category(value[-1]).startswith("P"):
        value = value[:-1].strip()
    return value


def anchor_time(anchor, who, fail):
    """Recorded start (s) of an anchor's word in syl-times.json; fail(problem, detail) when it is missing."""
    sentence = anchor["sentence"]
    entries = [entry for entry in syl if entry.get("i") == sentence]
    wanted = [token for token in (normalized_syllable(word) for word in anchor["word"].split()) if token]
    if not wanted:
        fail("anchor has no syllables", "%s sentence %d word %r normalizes to no syllables"
             % (who, sentence, anchor["word"]))
    normalized_entries = [(entry, normalized_syllable(str(entry.get("syl", "")))) for entry in entries]
    normalized_entries = [(entry, token) for entry, token in normalized_entries if token]
    syllables = [token for _, token in normalized_entries]
    found = next((i for i in range(len(syllables) - len(wanted) + 1)
                  if wanted and syllables[i:i + len(wanted)] == wanted), None)
    if found is None:
        fail("anchor not found", "%s sentence %d word %r; searched sentence text: %r"
             % (who, sentence, anchor["word"],
                " ".join(str(entry.get("syl", "")) for entry in entries) or "<no syllable timings>"))
    time = normalized_entries[found][0].get("s")
    if isinstance(time, bool) or not isinstance(time, (int, float)) or not math.isfinite(time):
        fail("invalid anchor time", "%s has no finite start in syl-times.json" % who)
    return float(time)


# neon3d: banned in vignette and kit code, so every frame is a function of seek time (comments included)
NEON_BANNED = [r"\brandom\b", r"\bDate\b", r"\bperformance\b", r"requestAnimationFrame", r"setAnimationLoop",
               r"setTimeout", r"setInterval", r"\bClock\b", r"\bTimer\b", r"getDelta", r"GlitchPass", r"FilmPass",
               r"\bfetch\b", r"XMLHttpRequest", r"WebSocket", r"\b(?:https?|wss?):"]
NEON_KINDS = ("cut", "fly", "flash")
FLY_DUR = 0.9
# toon3d: kind -> (default dur, min, max) in seconds, measured on the reference (SPEC.md section 11): a move flies the
# camera over 13-41 frames (median 25), a light change ramps over 8-36 frames, the opening crane takes 76 frames.
TOON_KINDS = {"cut": (0.0, 0.0, 0.0), "move": (25 / 30.0, 0.43, 1.37), "light": (0.6, 0.27, 1.2)}
TOON_OPEN = (76 / 30.0, 1.0, 3.0)
TOON_LIGHTS = ("day", "dusk", "night")
CLEANUI_SOUNDS = ("pop", "laser", "click")   # the beat sounds a cleanui cues.json or a toon3d vignettes.json row may name
POP_GAP = 3.0   # toon3d: seconds between two pops (style.md section 7: about one every 3 to 4 s)
# macro3d: kind -> (default dur, min, max) in seconds, measured on the reference (research SHOTS.md section 7): the
# opening pull-back about 1.5 s, a push 0.8 s, the state dissolve 9 frames, the iris 6, the zoom-through 12, the
# defocus bridge 6 + 8, the blown-out pull-back 42.
MACRO_KINDS = {"cut": (0.0, 0.0, 0.0), "open": (1.5, 1.0, 2.5), "push": (0.8, 0.4, 1.6), "dissolve": (0.3, 0.2, 0.6),
               "iris": (0.2, 0.13, 0.5), "zoom": (0.4, 0.27, 0.8), "defocus": (14 / 30.0, 0.33, 0.8),
               "blowout": (1.4, 0.8, 2.0)}
MACRO_EASES = ("inOut", "stop", "soft", "long")
MACRO_FLASHES = ("zoom", "blowout")   # a near-white full frame: at most 3 within 1 s (WCAG 2.3.1)
MACRO_SOUNDS = ("boom", "pop", "click")
BOOM_LEAD = 0.25   # the reference's booms land 0.17 to 0.43 s before the motion they mark
BOOM_GAP = 3.0     # seconds between two booms; the reference spaces them 4.5 to 9 s apart
# papercraft: kind -> (default dur, min, max) in seconds. A rise is upright after PAPER_UPRIGHT s and still after about
# 1.05 s; a fold lies flat after PAPER_LAND s (FlapSpring in assets/papercraft/kit/paper-motion.js, measured), so a fold
# needs the old pieces flat before the new ones rise.
PAPER_KINDS = {"cut": (0.0, 0.0, 0.0), "open": (1.6, 1.0, 3.0), "glide": (1.2, 0.6, 2.5), "fold": (1.4, 1.0, 2.0)}
PAPER_SOUNDS = ("flap", "slap", "rustle")
PAPER_GAP = 0.5        # seconds between two paper sounds (papercraft SKILL.md law 11: sparse, one per gesture)
PAPER_LAND = 0.68      # kit index.js LAND
PAPER_UPRIGHT = 0.23   # a rising card snaps upright this long after it starts (FlapSpring)


def vignette_error(problem, detail):
    raise SystemExit("vignettes.json %s: %s" % (problem, detail))


def theme_sources():
    """Vignette modules, model modules in vignettes/<model>/, and the theme kit."""
    files = []
    for top in ("vignettes", os.path.join("assets", THEME)):
        for root, _, names in sorted(os.walk(top)):
            files += [os.path.join(root, f) for f in sorted(names) if f.endswith(".js")]
    return files


# glTF extensions whose decoders are not vendored; a GLB that declares one fails to load at render time
GLB_UNSUPPORTED = ("KHR_draco_mesh_compression", "EXT_meshopt_compression", "KHR_texture_basisu")


def check_glbs():
    for top in ("vignettes", "assets"):
        for root, _, names in sorted(os.walk(top)):
            for name in sorted(names):
                if not name.lower().endswith(".glb"):
                    continue
                f = os.path.join(root, name)
                with open(f, "rb") as fh:
                    head = fh.read(20)
                    magic, _, _, size, kind = struct.unpack("<4sIIII", head) if len(head) == 20 else (b"", 0, 0, 0, 0)
                    if magic != b"glTF" or kind != 0x4E4F534A:
                        vignette_error("invalid GLB", "%s is not a binary glTF file" % f)
                    used = json.loads(fh.read(size).decode("utf-8")).get("extensionsUsed", [])
                bad = [e for e in used if e in GLB_UNSUPPORTED]
                if bad:
                    vignette_error("unsupported GLB compression", "%s uses %s; export it without Draco, meshopt, or KTX2"
                                   % (f, ", ".join(bad)))


def quiet_windows():
    """20 ms windows of the voice below -45 dBFS (scripts/align-asr.py's rule)."""
    import array
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", "assets/audio/voiceover.mp3", "-ac", "1", "-ar", "16000",
                          "-f", "s16le", "-"], capture_output=True, check=True).stdout
    x = array.array("h", raw[: len(raw) // 2 * 2])
    out = []
    for k in range(len(x) // 320):
        w = x[k * 320:(k + 1) * 320]
        out.append(20 * math.log10(math.sqrt(sum(v * v for v in w) / 320.0) / 32768.0 + 1e-12) < -45.0)
    return out


def toon_transition(vid, k, tr):
    """toon3d in: cut | move {dur, ease, occlude, light, open} | light {to, dur, dim}; returns it with dur filled in."""
    if not isinstance(tr, dict) or tr.get("kind") not in TOON_KINDS:
        vignette_error("invalid transition", "%r in.kind must be one of %s" % (vid, ", ".join(TOON_KINDS)))
    kind = tr["kind"]
    allowed = {"cut": {"kind"}, "move": {"kind", "dur", "ease", "occlude", "light", "open"},
               "light": {"kind", "dur", "to", "dim"}}[kind]
    extra = sorted(set(tr) - allowed)
    if extra:
        vignette_error("invalid transition", "%r in.%s has unknown fields %s" % (vid, kind, ", ".join(extra)))
    if tr.get("open") and k:
        vignette_error("invalid transition", "%r: only the first vignette opens with a crane (open)" % vid)
    default, lo, hi = TOON_OPEN if tr.get("open") else TOON_KINDS[kind]
    if kind != "cut" and "dur" in tr and (isinstance(tr["dur"], bool) or not isinstance(tr["dur"], (int, float))
                                          or not lo <= tr["dur"] <= hi):
        vignette_error("invalid transition", "%r in.dur must be between %.2f and %.2f seconds" % (vid, lo, hi))
    if "ease" in tr and tr["ease"] not in ("inOut", "stop"):
        vignette_error("invalid transition", "%r in.ease must be inOut or stop" % vid)
    if "occlude" in tr and not (isinstance(tr["occlude"], bool) or (isinstance(tr["occlude"], str) and look.HEX.fullmatch(tr["occlude"]))):
        vignette_error("invalid transition", "%r in.occlude must be true, false or a #RRGGBB fill colour" % vid)
    for f in ("light", "to"):
        if f in tr and tr[f] not in TOON_LIGHTS:
            vignette_error("invalid transition", "%r in.%s must be one of %s" % (vid, f, ", ".join(TOON_LIGHTS)))
    if "dim" in tr and (isinstance(tr["dim"], bool) or not isinstance(tr["dim"], (int, float)) or not 0.3 <= tr["dim"] <= 1.0):
        vignette_error("invalid transition", "%r in.dim must be between 0.3 and 1.0" % vid)
    if kind == "light" and "to" not in tr and "dim" not in tr:
        vignette_error("invalid transition", "%r in.light needs to (day, dusk or night) or dim" % vid)
    return dict(tr, dur=float(tr.get("dur", default)))


def macro_transition(vid, k, tr):
    """macro3d in: open (first vignette only) | cut | push {dur, ease, occlude} | dissolve | iris | zoom | defocus |
    blowout, each with an optional dur; returns it with dur filled in."""
    if not isinstance(tr, dict) or tr.get("kind") not in MACRO_KINDS:
        vignette_error("invalid transition", "%r in.kind must be one of %s" % (vid, ", ".join(MACRO_KINDS)))
    kind = tr["kind"]
    allowed = {"cut": {"kind"}, "push": {"kind", "dur", "ease", "occlude"}}.get(kind, {"kind", "dur"})
    extra = sorted(set(tr) - allowed)
    if extra:
        vignette_error("invalid transition", "%r in.%s has unknown fields %s" % (vid, kind, ", ".join(extra)))
    if (kind == "open") != (k == 0):
        vignette_error("invalid transition", "%r: the first vignette, and only the first, opens with {\"kind\": \"open\"}" % vid)
    default, lo, hi = MACRO_KINDS[kind]
    if kind != "cut" and "dur" in tr and (isinstance(tr["dur"], bool) or not isinstance(tr["dur"], (int, float))
                                          or not lo <= tr["dur"] <= hi):
        vignette_error("invalid transition", "%r in.dur must be between %.2f and %.2f seconds" % (vid, lo, hi))
    if "ease" in tr and tr["ease"] not in MACRO_EASES:
        vignette_error("invalid transition", "%r in.ease must be one of %s" % (vid, ", ".join(MACRO_EASES)))
    if "occlude" in tr and not (isinstance(tr["occlude"], bool) or (isinstance(tr["occlude"], str) and look.HEX.fullmatch(tr["occlude"]))):
        vignette_error("invalid transition", "%r in.occlude must be true, false or a #RRGGBB colour" % vid)
    return dict(tr, dur=float(tr.get("dur", default)))


def paper_transition(vid, k, tr):
    """papercraft in: open (first vignette only) | glide | fold | cut, each with an optional dur; returns it with dur filled in."""
    if not isinstance(tr, dict) or tr.get("kind") not in PAPER_KINDS:
        vignette_error("invalid transition", "%r in.kind must be one of %s" % (vid, ", ".join(PAPER_KINDS)))
    kind = tr["kind"]
    extra = sorted(set(tr) - ({"kind"} if kind == "cut" else {"kind", "dur"}))
    if extra:
        vignette_error("invalid transition", "%r in.%s has unknown fields %s" % (vid, kind, ", ".join(extra)))
    if (kind == "open") != (k == 0):
        vignette_error("invalid transition", "%r: the first vignette, and only the first, opens with {\"kind\": \"open\"}" % vid)
    default, lo, hi = PAPER_KINDS[kind]
    if kind != "cut" and "dur" in tr and (isinstance(tr["dur"], bool) or not isinstance(tr["dur"], (int, float))
                                          or not lo <= tr["dur"] <= hi):
        vignette_error("invalid transition", "%r in.dur must be between %.2f and %.2f seconds" % (vid, lo, hi))
    return dict(tr, dur=float(tr.get("dur", default)), auto="dur" not in tr)


def resolve_vignettes():
    try:
        data = json.load(io.open("vignettes.json", encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        vignette_error("load failed", str(exc))
    rows = data.get("vignettes") if isinstance(data, dict) else None
    if not isinstance(rows, list) or not rows:
        vignette_error("invalid schema", "vignettes must be a non-empty list")
    seen = set()
    start_light = data.get("light", "day")
    if THEME == "toon3d" and start_light not in TOON_LIGHTS:
        vignette_error("invalid light", "light must be one of %s" % ", ".join(TOON_LIGHTS))
    for k, v in enumerate(rows):
        if not isinstance(v, dict) or not isinstance(v.get("id"), str) or not re.fullmatch(r"[a-z0-9][a-z0-9_-]*", v["id"]):
            vignette_error("invalid id", "entry %d needs an id of lowercase letters, digits, - or _" % k)
        vid = v["id"]
        if vid in seen:
            vignette_error("duplicate vignette id", vid)
        seen.add(vid)
        anchors = [("anchor", v.get("anchor"))] if k else []
        if THEME == "toon3d" and not k and "in" in v:
            tr = v["in"]
            if not isinstance(tr, dict) or tr.get("kind") != "move" or tr.get("open") is not True:
                vignette_error("invalid transition", "%r is the first vignette; its only in is {\"kind\": \"move\", \"open\": true}" % vid)
        if k == 0 and "anchor" in v:
            vignette_error("invalid anchor", "%r is the first vignette, which starts at 0; remove its anchor" % vid)
        beats = v.get("beats", {})
        if not isinstance(beats, dict):
            vignette_error("invalid beats", "%r beats must be an object of name -> anchor" % vid)
        anchors += [("beat %r" % name, a) for name, a in beats.items()]
        for what, a in anchors:
            if not isinstance(a, dict) or isinstance(a.get("sentence"), bool) or not isinstance(a.get("sentence"), int) \
                    or a["sentence"] < 1 or not isinstance(a.get("word"), str) or not a["word"].strip():
                vignette_error("invalid anchor", "%r %s needs a positive sentence and a word" % (vid, what))
        tr = v.get("in", {"kind": "open"} if (MACRO or PAPER) and not k else {"kind": "cut"})
        if THEME in ("toon3d", "macro3d", "papercraft"):
            v["in"] = paper_transition(vid, k, tr) if PAPER else macro_transition(vid, k, tr) if MACRO else toon_transition(vid, k, tr)
            sounds = PAPER_SOUNDS if PAPER else MACRO_SOUNDS if MACRO else CLEANUI_SOUNDS
            sfx = v.get("sfx", [])
            if not isinstance(sfx, list) or any(not isinstance(s, dict) or s.get("beat") not in beats
                                                or s.get("sound") not in sounds for s in sfx):
                vignette_error("invalid sfx", "%r sfx must be a list of {beat, sound}, with a beat of this row and a sound from %s"
                               % (vid, ", ".join(sounds)))
            if not os.path.isfile(os.path.join("vignettes", vid + ".js")):
                vignette_error("missing vignette module", "%r: vignettes/%s.js" % (vid, vid))
            continue
        if not isinstance(tr, dict) or tr.get("kind") not in NEON_KINDS:
            vignette_error("invalid transition", "%r in.kind must be one of %s" % (vid, ", ".join(NEON_KINDS)))
        if "dur" in tr and (isinstance(tr["dur"], bool) or not isinstance(tr["dur"], (int, float))
                            or not 0.2 <= tr["dur"] <= 2.0):
            vignette_error("invalid transition", "%r in.dur must be between 0.2 and 2.0 seconds" % vid)
        default = FLY_DUR if tr["kind"] == "fly" else 0.3
        v["in"] = dict(tr, dur=float(tr.get("dur", default)))
        if not os.path.isfile(os.path.join("vignettes", vid + ".js")):
            vignette_error("missing vignette module", "%r: vignettes/%s.js" % (vid, vid))
    for f in theme_sources():
        text = io.open(f, encoding="utf-8").read()
        for pat in NEON_BANNED:
            m = re.search(pat, text)
            if m:
                line = text.count("\n", 0, m.start()) + 1
                vignette_error("banned API", "%s:%d uses %r; frames must depend on seek time only" % (f, line, m.group(0)))
    check_glbs()

    def fail(problem, detail):
        vignette_error(problem, detail)

    previous = None
    for k, v in enumerate(rows):
        v["t"] = anchor_time(v["anchor"], "vignette %r" % v["id"], fail) if k else 0.0
        if previous is not None and v["t"] <= previous:
            vignette_error("anchors not strictly increasing in time", "%r at %.3f is not after %.3f" % (v["id"], v["t"], previous))
        if v["t"] >= VO:
            vignette_error("anchor at or after voice end", "%r resolves to %.3f; the voice ends at %.2f"
                           % (v["id"], v["t"], VO))
        v["beats"] = {name: anchor_time(a, "vignette %r beat %r" % (v["id"], name), fail) for name, a in v.get("beats", {}).items()}
        previous = v["t"]
    if THEME == "toon3d":   # the light each vignette ramps from and to: { time: day | dusk | night, dim }
        state = {"time": start_light, "dim": 1.0}
        for v in rows:
            tr, before = v["in"], dict(state)
            if tr["kind"] == "light":
                state = {"time": tr.get("to", state["time"]), "dim": float(tr.get("dim", state["dim"]))}
            elif tr["kind"] == "move" and "light" in tr:
                state = {"time": tr["light"], "dim": state["dim"]}
            v["light"] = {"from": before, "to": dict(state)}
    return rows


def toon_cues(rows, ec):
    """toon3d ledger cues for add-sfx.py: a swoosh on each hard cut, then each row's sfx beat at its recorded time.
    Pops are rationed (style.md section 7): one per POP_GAP seconds and none within 0.5 s of a swoosh; dropped ones are printed."""
    swooshes = [v["t"] for v in rows[1:] if v["in"]["kind"] == "cut"]
    cues, last = [{"t": t, "sound": "swoosh"} for t in swooshes], None
    for t, sound in sorted((v["beats"][s["beat"]], s["sound"]) for v in rows for s in v.get("sfx", [])):
        if sound == "pop":
            near = any(abs(s - t) < 0.5 for s in swooshes + [ec])
            if near or (last is not None and t - last < POP_GAP):
                print("  sfx: pop at %.2f dropped, %s" % (t, "within 0.5 s of a swoosh" if near else "%.2f s after the last pop" % (t - last)))
                continue
            last = t
        cues.append({"t": t, "sound": sound})
    return sorted(cues, key=lambda c: (c["t"], c["sound"]))


def macro_cues(rows, ec):
    """macro3d ledger cues for add-sfx.py: a boom BOOM_LEAD before each big move (the opening, the white frame of a
    zoom-through, a blown-out cut, an iris), at least BOOM_GAP apart, then each row's sfx beat (a row may add a boom)."""
    booms = []
    for k, v in enumerate(rows):
        kind, d = v["in"]["kind"], v["in"]["dur"]
        moment = {"open": 0.10 + BOOM_LEAD, "zoom": v["t"] + round(d * 15) / 30.0, "blowout": v["t"], "iris": v["t"]}.get(kind)
        if moment is None:
            continue
        t = round(max(0.0, moment - BOOM_LEAD), 3)
        if booms and t - booms[-1] < BOOM_GAP:
            print("  sfx: boom at %.2f dropped, %.2f s after the last boom" % (t, t - booms[-1]))
            continue
        booms.append(t)
    cues = [{"t": t, "sound": "boom"} for t in booms]
    cues += [{"t": v["beats"][s["beat"]], "sound": s["sound"]} for v in rows for s in v.get("sfx", [])]
    return sorted(cues, key=lambda c: (c["t"], c["sound"]))


def paper_cues(rows, ec):
    """papercraft ledger cues for add-sfx.py: a flap when the first piece of an open snaps upright, a slap when a fold's
    first piece lands and a flap when its new pieces snap upright, then each row's sfx beat. Paper sounds keep PAPER_GAP
    apart: two author rows closer than that stop the build, an automatic cue closer than that to any other is dropped."""
    auto = []
    for v in rows:
        kind, d = v["in"]["kind"], v["in"]["dur"]
        if kind == "open":
            auto.append((v["t"] + 0.1 + PAPER_UPRIGHT, "flap"))
        elif kind == "fold":
            auto += [(v["t"] + PAPER_LAND - 0.08, "slap"), (v["t"] + 0.2 * d + PAPER_LAND + PAPER_UPRIGHT, "flap")]
    rows_sfx = sorted((v["beats"][s["beat"]], s["sound"], v["id"]) for v in rows for s in v.get("sfx", []))
    for (a, _, va), (b, _, vb) in zip(rows_sfx, rows_sfx[1:]):
        if b - a < PAPER_GAP:
            vignette_error("sfx too close", "%r at %.2f and %r at %.2f are %.2f s apart; paper sounds need %.1f s"
                           % (va, a, vb, b, b - a, PAPER_GAP))
    cues = [{"t": round(t, 3), "sound": s} for t, s, _ in rows_sfx]
    for t, sound in sorted(auto):
        t = round(t, 3)
        near = [c for c in cues if abs(c["t"] - t) < PAPER_GAP] + ([{"t": ec}] if abs(ec - t) < PAPER_GAP else [])
        if near:
            print("  sfx: %s at %.2f dropped, within %.1f s of the sound at %.2f" % (sound, t, PAPER_GAP, near[0]["t"]))
            continue
        cues.append({"t": t, "sound": sound})
    return sorted(cues, key=lambda c: (c["t"], c["sound"]))


def check_vignettes(rows, ec):
    quiet = None
    flashes = []
    for k, v in enumerate(rows):
        v["end"] = rows[k + 1]["t"] if k + 1 < len(rows) else ec
        if THEME == "toon3d" and v["in"].get("open") and v["in"]["dur"] == TOON_OPEN[0]:  # the default crane shortens to fit a short first sentence
            v["in"]["dur"] = max(TOON_OPEN[1], min(TOON_OPEN[0], int((v["end"] - v["t"]) * 60) / 100.0))
        if PAPER and v["in"].pop("auto") and v["in"]["kind"] != "cut":   # a default dur shortens to fit a short vignette
            lo = PAPER_KINDS[v["in"]["kind"]][1]
            v["in"]["dur"] = max(lo, min(v["in"]["dur"], int((v["end"] - v["t"]) * 60) / 100.0))
        if THEME in ("toon3d", "macro3d", "papercraft") and v["in"]["kind"] != "cut" and v["in"]["dur"] > (v["end"] - v["t"]) * 0.6:
            vignette_error("transition too long", "%r %s of %.2fs exceeds 60%% of the vignette (%.2fs)"
                           % (v["id"], v["in"]["kind"], v["in"]["dur"], v["end"] - v["t"]))
        for name, t in v["beats"].items():
            if not v["t"] <= t < v["end"]:
                vignette_error("beat outside its vignette", "%r beat %r at %.3f is outside %.2f-%.2f"
                               % (v["id"], name, t, v["t"], v["end"]))
        if not k:
            continue
        prev = rows[k - 1]
        kind = v["in"]["kind"]
        if THEME in ("toon3d", "papercraft") and kind != "cut":
            continue   # these transitions play inside the incoming vignette and need no portal or silence
        if MACRO and kind != "cut":
            if kind in MACRO_FLASHES:
                flashes.append((v["t"], v["id"]))
            continue   # every macro3d transition but the cut plays inside the incoming vignette
        if kind == "fly":
            if not re.search(r"\bportal\s*[:(]", io.open(os.path.join("vignettes", prev["id"] + ".js"), encoding="utf-8").read()):
                vignette_error("fly without portal", "%r flies out of %r, whose build returns no portal()" % (v["id"], prev["id"]))
            if v["in"]["dur"] > (v["t"] - prev["t"]) * 0.6:
                vignette_error("fly too long", "%r fly of %.2fs exceeds 60%% of %r (%.2fs)"
                               % (v["id"], v["in"]["dur"], prev["id"], v["t"] - prev["t"]))
        elif kind == "cut":
            if quiet is None:
                quiet = quiet_windows()
            lo, hi = max(0, int((v["t"] - 0.4) / 0.02)), int(v["t"] / 0.02)
            if not any(quiet[lo:hi + 1]):
                vignette_error("cut outside silence", "%r: no quiet 20 ms window in the 0.4 s before %.2f; "
                               "move the anchor or use another transition" % (v["id"], v["t"]))
        else:
            flashes.append((v["t"], v["id"]))
    for k in range(len(flashes) - 3):
        if flashes[k + 3][0] - flashes[k][0] < 1.0:
            vignette_error("too many flashes", "%r: more than 3 flash transitions within 1 s (WCAG 2.3.1)" % flashes[k + 3][1])
    print("%s vignette table:" % THEME)
    print("  vignette | in    | anchor                    | start | end")
    for v in rows:
        a = v.get("anchor")
        where = "sentence %d: %s" % (a["sentence"], a["word"]) if a else "(film start)"
        print("  %-8s | %-5s | %-25s | %5.2f | %5.2f" % (v["id"], v["in"]["kind"], where[:25], v["t"], v["end"]))


VIGNETTES = resolve_vignettes() if VIGNETTED else None
if VIGNETTED:
    spoken_end = max((x["e"] for x in syl), default=VO - 0.30)
    ec = round(max(VIGNETTES[-1]["t"] + 2.50, spoken_end + 0.30), 2)   # the end card waits for the last spoken syllable
    SC = [({"toon3d": "toon", "macro3d": "macro", "papercraft": "paper"}.get(THEME, SC[0][0]), 0.00), ("ec", ec)]
    START = dict(SC)
    END = round(SC[-1][1] + EC_DUR, 2)
    NEXT = {sid: (SC[k + 1][1] if k + 1 < len(SC) else END) for k, (sid, _) in enumerate(SC)}
    DUR = {sid: round(NEXT[sid] - START[sid], 2) for sid in START}
    check_vignettes(VIGNETTES, ec)

# cleanui and stickman: a 2D flow with no vignettes. cues.json lists the scenes in order; each scene after the first opens on the
# recorded time of its anchor word, with its `in` kind. A beat is a named anchor word the timeline reads as @@t:name@@;
# it is named <scene>-<what> and must sit inside its scene. Beat sounds go to the ledger as cues (add-sfx.py).
# in kind -> seam: a slide goes left (blurred), a fade dissolves (blur-free opacity), a cut is hard (type "hard": visibility only).
# A band is where the caption box sits, inside the 9:16 safe zone: "top" is y 290, x 192 to 888, centred;
# "mid" is y 980 (between a tile above and a panel below), x 120 to 780, because the safe zone ends at x 780 below y 840.
# A 16:9 frame has no bands; its subtitles always sit at the bottom.
CLEANUI_IN = {
    "slide": {"kind": "slide", "axis": "x", "dir": -1, "exit": 0.20, "dur": 0.47, "swoosh": False, "blur": 8, "technique": "slide left, blur"},
    "fade": {"kind": "fade", "axis": "x", "dir": -1, "exit": 0.23, "dur": 0.27, "swoosh": False, "blur": 0, "technique": "dissolve"},
    "cut": {"kind": "cut", "axis": "x", "dir": -1, "swoosh": True, "blur": 0, "technique": "hard cut"},
}
CLEANUI_BANDS = {"top": {"top": 290, "left": 192, "right": 192}, "mid": {"top": 980, "left": 120, "right": 300}}
# promptcanvas: each cues.json scene is a camera shot on one canvas (assets/promptcanvas/kit/camera.js moves the camera).
# in -> frames of the move at 30 fps, measured on the reference (research SPEC.md), the shot kinds it may open, whether it
# stays at the same station, and whether it plays a swoosh. tilt settles over 13 more frames after its 11.
PC_IN = {
    "tilt": {"frames": 24, "into": "card", "same": True, "swoosh": False},
    "rise": {"frames": 15, "into": "card", "same": True, "swoosh": False},
    "push": {"frames": 11, "into": "card", "same": True, "swoosh": False},
    "zoom": {"frames": 11, "into": "card", "same": True, "swoosh": True},
    "whip": {"frames": 14, "into": "station", "same": False, "swoosh": True},
    "lift": {"frames": 13, "into": "prompt", "same": False, "swoosh": False},
    "travel": {"frames": 22, "into": "prompt", "same": False, "swoosh": False},
    "overview": {"frames": 28, "into": "overview", "same": None, "swoosh": False},
    "collapse": {"frames": 15, "into": "mark", "same": None, "swoosh": False},
}
PC_CARDS = ("result", "ask", "reply", "publish")   # a card stands behind its station's floor label
PC_KINDS = ("prompt",) + PC_CARDS + ("overview", "mark")
# launch: each cues.json scene is a shot drawn by assets/launch/kit/shots.js. in -> frames of the seam at 60 fps, measured on
# the reference promo, and whether it plays a swoosh. A shrink keeps the screens before it as corner thumbnails.
LAUNCH_IN = {
    "fade": {"frames": 14, "swoosh": False},
    "rise": {"frames": 28, "swoosh": True},
    "push": {"frames": 27, "swoosh": True},
    "pull": {"frames": 39, "swoosh": True},
    "whip": {"frames": 29, "swoosh": True},
    "shrink": {"frames": 18, "swoosh": False},
    "recap": {"frames": 24, "swoosh": False},
    "cut": {"frames": 0, "swoosh": False},
}
LAUNCH_KINDS = ("title", "screen", "device", "recap")
# chatflow: each cues.json scene is a shot drawn by assets/chatflow/kit/shots.js. in -> frames of the seam at 30 fps, measured
# on the reference (research SPEC.md), and whether it plays a swoosh. wipe opens the dark kinetic shot; iris leaves it.
CHATFLOW_IN = {
    "fade": {"frames": 6, "swoosh": False},
    "slide": {"frames": 10, "swoosh": True},
    "rise": {"frames": 10, "swoosh": True},
    "morph": {"frames": 16, "swoosh": True},
    "zoom": {"frames": 7, "swoosh": False},
    "push": {"frames": 12, "swoosh": True},
    "pull": {"frames": 15, "swoosh": False},
    "whip": {"frames": 18, "swoosh": True},
    "pan": {"frames": 22, "swoosh": False},
    "wipe": {"frames": 14, "swoosh": True},
    "iris": {"frames": 8, "swoosh": False},
    "cut": {"frames": 0, "swoosh": False},
}
CHATFLOW_KINDS = ("title", "diagram", "app", "kinetic")


def cues_error(problem, detail):
    raise SystemExit("cues.json %s: %s" % (problem, detail))


def resolve_cleanui():
    data = json.load(io.open("cues.json", encoding="utf-8"))
    rows = data.get("scenes") if isinstance(data, dict) else None
    if not isinstance(rows, list) or not rows:
        cues_error("invalid scenes", "scenes must be a non-empty list")
    scenes, kinds, bands, last = [], {}, {}, 0.0
    for k, row in enumerate(rows):
        sid = row.get("id") if isinstance(row, dict) else None
        if not isinstance(sid, str) or not re.fullmatch(r"[a-z][a-z0-9]*", sid) or sid == "ec" or sid in kinds:
            cues_error("invalid scene id", "entry %d: %r needs a unique id of lowercase letters or digits, not ec" % (k, sid))
        media = THEME == "cleanui" and "media" in row   # a footage card sits above the mid band
        if PC and "band" in row:
            cues_error("invalid band", "%r has a band; promptcanvas captions always sit in the top band (bottom in 16x9)" % sid)
        if LAUNCH and "band" in row:
            cues_error("invalid band", "%r has a band; launch captions always sit under the screen (bottom in 16x9)" % sid)
        if CHATFLOW and "band" in row:
            cues_error("invalid band", "%r has a band; chatflow captions always sit in the top band (bottom in 16x9)" % sid)
        if FORMAT == "16x9":   # subtitles always sit at the bottom of a 16:9 frame
            if "band" in row:
                cues_error("invalid band", "%r has a band, but 16x9 subtitles always sit at the bottom; remove band" % sid)
        elif row.get("band", "mid" if media else "top") not in CLEANUI_BANDS:
            cues_error("invalid band", "%r band must be one of %s" % (sid, ", ".join(CLEANUI_BANDS)))
        else:
            bands[sid] = row.get("band", "mid" if media else "top")
            if media and bands[sid] != "mid":
                cues_error("invalid band", "%r shows a media card, which needs band mid" % sid)
        if k == 0:
            if "in" in row or "at" in row:
                cues_error("invalid first scene", "%r starts at 0; remove its in and at" % sid)
            t = 0.0
        else:
            table = PC_IN if PC else LAUNCH_IN if LAUNCH else CHATFLOW_IN if CHATFLOW else CLEANUI_IN
            if row.get("in") not in table:
                cues_error("invalid in", "%r in must be one of %s" % (sid, ", ".join(table)))
            if not isinstance(row.get("at"), dict):
                cues_error("invalid at", "%r needs at = {sentence, word}" % sid)
            t = anchor_time(row["at"], "scene %r" % sid, cues_error)
            if t <= last:
                cues_error("scenes not in order", "%r at %.2f is not after %.2f" % (sid, t, last))
            kinds[sid] = row["in"]
        kinds.setdefault(sid, "cut")
        scenes.append((sid, t))
        last = t
    spoken_end = max((x["e"] for x in syl), default=VO - 0.30)
    ec = round(max(last + 2.50, spoken_end + 0.30), 2)   # the end card waits for the last spoken syllable
    ids = [sid for sid, _ in scenes]
    beats = {}
    for name, anchor in (data.get("beats") or {}).items():
        if not re.fullmatch(r"[a-z][a-z0-9]*-[a-z0-9-]*", name) or name.split("-")[0] not in ids:
            cues_error("invalid beat", "%r must be <scene>-<what>, with a scene id from scenes" % name)
        if not isinstance(anchor, dict):
            cues_error("invalid beat", "%r must be {sentence, word}" % name)
        t = anchor_time(anchor, "beat %r" % name, cues_error)
        i = ids.index(name.split("-")[0])
        end = scenes[i + 1][1] if i + 1 < len(scenes) else ec
        if not scenes[i][1] <= t < end:
            cues_error("beat outside its scene", "%r at %.3f is outside %s %.2f-%.2f" % (name, t, ids[i], scenes[i][1], end))
        beats[name] = t
    sfx = []
    for row in data.get("sfx", []):
        if not isinstance(row, dict) or row.get("beat") not in beats or row.get("sound") not in CLEANUI_SOUNDS:
            cues_error("invalid sfx", "each sfx needs beat (a beat name) and sound (one of %s)" % ", ".join(CLEANUI_SOUNDS))
        sfx.append({"t": beats[row["beat"]], "sound": row["sound"]})
    kinds["ec"] = "cut"
    shots = pc_shots(rows, scenes, kinds, ec) if PC else launch_shots(rows, scenes, kinds, ec) if LAUNCH \
        else chatflow_shots(rows, scenes, kinds, ec) if CHATFLOW else []
    for shot in shots:   # a promptcanvas whip or zoom-through, a launch rise, push, pull or whip, or a chatflow seam flagged swoosh
        if (PC_IN if PC else LAUNCH_IN if LAUNCH else CHATFLOW_IN).get(shot["in"], {}).get("swoosh"):
            sfx.append({"t": shot["t"], "sound": "swoosh"})
    return {"scenes": scenes + [("ec", ec)], "in": kinds, "bands": bands, "beats": beats, "shots": shots,
            "sfx": sorted(sfx, key=lambda c: (c["t"], c["sound"]))}


def pc_shots(rows, scenes, kinds, ec):
    """promptcanvas: the shot list the kit reads. A prompt opens a station; a card stands at the latest station, or at the
    earlier prompt its station names. Each shot's move must fit what it opens and where it goes (PC_IN)."""
    shots, prompts = [], []
    for k, (row, (sid, t)) in enumerate(zip(rows, scenes)):
        kind = row.get("kind")
        if kind not in PC_KINDS:
            cues_error("invalid kind", "%r kind must be one of %s" % (sid, ", ".join(PC_KINDS)))
        if k == 0 and kind != "prompt":
            cues_error("invalid first scene", "%r must be a prompt: the video opens on a typed sentence" % sid)
        station = None
        if kind == "prompt":
            if "station" in row:
                cues_error("invalid station", "%r is a prompt, which opens its own station; remove station" % sid)
            station = sid
            prompts.append(sid)
        elif kind in PC_CARDS:
            station = row.get("station", prompts[-1])
            if station not in prompts:
                cues_error("invalid station", "%r station must name an earlier prompt: %s" % (sid, ", ".join(prompts)))
        elif "station" in row:
            cues_error("invalid station", "%r is %s, which has no station; remove station" % (sid, kind))
        frames = 0
        if k:
            spec, prev = PC_IN[kinds[sid]], shots[-1]
            into = {"card": PC_CARDS, "prompt": ("prompt",), "station": ("prompt",) + PC_CARDS}.get(spec["into"], (spec["into"],))
            if kind not in into:
                cues_error("invalid in", "%r in %s opens %s, not %s" % (sid, kinds[sid], " or ".join(into), kind))
            if spec["same"] is not None and (station == prev["station"]) != spec["same"]:
                cues_error("invalid in", "%r in %s %s; it is at %s after %s" % (
                    sid, kinds[sid], "stays at one station" if spec["same"] else "moves to another station",
                    station, prev["station"] or prev["kind"]))
            if kinds[sid] in ("tilt", "rise") and prev["kind"] != "prompt":
                cues_error("invalid in", "%r in %s raises the result of the prompt just before it; %r is %s"
                           % (sid, kinds[sid], prev["id"], prev["kind"]))
            if kind == "mark" and prev["kind"] != "overview":
                cues_error("invalid in", "%r is the mark: it collapses out of the overview, so an overview comes just before it" % sid)
            if kind == "overview" and any(s["kind"] == "overview" for s in shots):
                cues_error("invalid kind", "%r: one overview per video" % sid)
            frames = spec["frames"]
        if shots and shots[-1]["kind"] == "mark":
            cues_error("invalid kind", "%r follows the mark; the mark is the last shot" % sid)
        shots.append({"id": sid, "kind": kind, "in": kinds[sid] if k else "open", "t": t,
                      "dur": round(frames / 30.0, 4), "station": station})
    for a, b in zip(shots, shots[1:] + [{"t": ec}]):
        a["end"] = b["t"]
        if a["dur"] > a["end"] - a["t"]:
            cues_error("shot too short", "%r lasts %.2fs, shorter than its %s move of %.2fs" % (a["id"], a["end"] - a["t"], a["in"], a["dur"]))
    return shots


def launch_shots(rows, scenes, kinds, ec):
    """launch: the shot list the kit reads. A shrink opens a screen and keeps the screens before it as corner thumbnails,
    at most four in a row; a recap lays those screens out as a grid, so it follows a screen. Each seam fits its shot."""
    shots, run = [], 0
    for k, (row, (sid, t)) in enumerate(zip(rows, scenes)):
        kind, move = row.get("kind"), kinds[sid] if k else "open"
        if kind not in LAUNCH_KINDS:
            cues_error("invalid kind", "%r kind must be one of %s" % (sid, ", ".join(LAUNCH_KINDS)))
        if move in ("shrink", "recap") and shots[-1]["kind"] != "screen":
            cues_error("invalid in", "%r in %s keeps the screen before it, but %r is %s" % (sid, move, shots[-1]["id"], shots[-1]["kind"]))
        if move == "shrink" and kind != "screen":
            cues_error("invalid in", "%r in shrink opens a screen, not %s" % (sid, kind))
        if (kind == "recap") != (move == "recap"):
            cues_error("invalid in", "%r: a recap opens with in recap, and in recap opens a recap" % sid)
        run = run + 1 if move == "shrink" else 0
        if run > 4:
            cues_error("invalid in", "%r is the fifth shrink in a row; the screen has four corners" % sid)
        shots.append({"id": sid, "kind": kind, "in": move, "t": t, "dur": round(LAUNCH_IN[move]["frames"] / 60.0, 4) if k else 0.0})
    for a, b in zip(shots, shots[1:] + [{"t": ec}]):
        a["end"] = b["t"]
        if a["dur"] > a["end"] - a["t"]:
            cues_error("shot too short", "%r lasts %.2fs, shorter than its %s seam of %.2fs" % (a["id"], a["end"] - a["t"], a["in"], a["dur"]))
    return shots


def chatflow_shots(rows, scenes, kinds, ec):
    """chatflow: the shot list the kit reads. wipe opens the dark kinetic shot, iris opens a light shot out of it, and zoom
    grows an element of the shot before it, so it follows a diagram or an app. Each seam fits its shot (CHATFLOW_IN)."""
    shots = []
    for k, (row, (sid, t)) in enumerate(zip(rows, scenes)):
        kind, move = row.get("kind"), kinds[sid] if k else "open"
        if kind not in CHATFLOW_KINDS:
            cues_error("invalid kind", "%r kind must be one of %s" % (sid, ", ".join(CHATFLOW_KINDS)))
        if move == "wipe" and kind != "kinetic":
            cues_error("invalid in", "%r in wipe slides the dark panel in, so it opens a kinetic shot, not %s" % (sid, kind))
        if move == "iris" and (shots[-1]["kind"] != "kinetic" or kind == "kinetic"):
            cues_error("invalid in", "%r in iris opens a light shot out of a kinetic one; %r is %s" % (sid, shots[-1]["id"], shots[-1]["kind"]))
        if move == "zoom" and shots[-1]["kind"] not in ("diagram", "app"):
            cues_error("invalid in", "%r in zoom grows an element of a diagram or app shot; %r is %s" % (sid, shots[-1]["id"], shots[-1]["kind"]))
        shots.append({"id": sid, "kind": kind, "in": move, "t": t, "dur": round(CHATFLOW_IN[move]["frames"] / 30.0, 4) if k else 0.0})
    for a, b in zip(shots, shots[1:] + [{"t": ec}]):
        a["end"] = b["t"]
        if a["dur"] > a["end"] - a["t"]:
            cues_error("shot too short", "%r lasts %.2fs, shorter than its %s seam of %.2fs" % (a["id"], a["end"] - a["t"], a["in"], a["dur"]))
    return shots


CLEANUI = resolve_cleanui() if CUED else {}
if CUED:
    SC = CLEANUI["scenes"]
    if PC or LAUNCH or CHATFLOW:   # one canvas clip carries every shot; the camera, not a HyperFrames seam, moves between them
        SC = [("canvas", 0.00), SC[-1]]
    START = dict(SC)
    END = round(SC[-1][1] + EC_DUR, 2)
    NEXT = {sid: (SC[k + 1][1] if k + 1 < len(SC) else END) for k, (sid, _) in enumerate(SC)}
    DUR = {sid: round(NEXT[sid] - START[sid], 2) for sid in START}
    if LAUNCH:   # the laptop pulls back under the end card, so the canvas lasts to the end
        DUR["canvas"] = round(END - START["canvas"], 2)


def cleanui_seams():
    """One ledger row per scene change. A slide is a seam-stamp `cut` row (x, dir -1) with blur tweens in SLIDES.
    A fade and a hard cut are type "hard" rows (visibility only); a fade also gets an opacity tween in SLIDES.
    A swoosh follows the spec's swoosh flag."""
    seams, slides = [], []
    for k in range(1, len(SC)):
        a, b = SC[k - 1][0], SC[k][0]
        spec = CLEANUI_IN[CLEANUI["in"][b]]
        if PC or CHATFLOW:   # the cut into the end card is silent (measured)
            spec = dict(spec, swoosh=False)
        if CHATFLOW:   # the kit blurs the last shot for 4 frames before the cut
            spec = dict(spec, technique="blur cut")
        exit_side = {"selector": "#w-" + a, "axis": spec["axis"], "dir": spec["dir"]}
        entry_side = {"selector": "#w-" + b, "axis": spec["axis"], "dir": spec["dir"]}
        row = {"id": "%s->%s" % (a, b), "cut": SC[k][1], "swoosh": spec["swoosh"], "technique": spec["technique"]}
        if LAUNCH:   # the end pull: the canvas stays on screen under the end card, so the seam hides nothing
            del exit_side["selector"]
            row["technique"] = "end pull"
        if spec["kind"] in ("fade", "cut"):
            row["type"] = "hard"
        if spec["kind"] != "cut":
            exit_side["dur"], entry_side["dur"] = spec["exit"], spec["dur"]
            slides.append({"exit": exit_side["selector"], "entry": entry_side["selector"], "cut": SC[k][1],
                           "exDur": spec["exit"], "enDur": spec["dur"], "blur": spec["blur"], "fade": spec["kind"] == "fade"})
        row["exit"], row["entry"] = exit_side, entry_side
        seams.append(row)
    return seams, slides


if CUED:
    CLEANUI_SEAMS, CLEANUI_SLIDES = cleanui_seams()



MEDIA_IMAGES = (".png", ".jpg", ".jpeg", ".webp")


def pinned_file(sid, clip, what):
    """A scene's media card (what "media") file: a pinned input under assets/ whose sha256 must match. A video must
    last at least from + the scene's duration; a media image has no from. Returns (file, from), with from None for an
    image."""
    if not isinstance(clip, dict) or not isinstance(clip.get("file"), str) or not clip["file"].startswith("assets/"):
        cues_error("invalid " + what, "%r needs %s = {file, sha256}, with file under assets/" % (sid, what))
    if not os.path.isfile(clip["file"]):
        cues_error("missing " + what, "%r: %s" % (sid, clip["file"]))
    digest = hashlib.sha256(open(clip["file"], "rb").read()).hexdigest()
    if clip.get("sha256") != digest:
        cues_error(what + " hash mismatch", "%r: %s hashes to %s; set %s.sha256 to it after checking the %s is "
                   "the one the scene needs" % (sid, clip["file"], digest, what, what))
    if what == "media" and clip["file"].lower().endswith(MEDIA_IMAGES):
        if "from" in clip:
            cues_error("invalid media", "%r media is an image; remove from" % sid)
        return clip["file"], None
    start = clip.get("from", 0)
    if isinstance(start, bool) or not isinstance(start, (int, float)) or start < 0:
        cues_error("invalid " + what, "%r %s.from must be a second count of 0 or more" % (sid, what))
    length = probe(clip["file"])
    if length is None or length - start < DUR[sid] - 1 / 30:
        cues_error(what + " too short", "%r needs %.2fs from %.2fs, but %s lasts %ss; use a longer clip, an earlier from, "
                   "or a shorter scene" % (sid, DUR[sid], start, clip["file"], length))
    return clip["file"], float(start)


def resolve_media():
    """cleanui: a scene may show one media card, the author's muted clip or image, filled into its @@media:<id>@@ slot."""
    return {row["id"]: pinned_file(row["id"], row["media"], "media")
            for row in json.load(io.open("cues.json", encoding="utf-8"))["scenes"] if "media" in row}


MEDIA = resolve_media() if THEME == "cleanui" else {}

PC_FILES = sorted(os.path.join("assets/promptcanvas/kit", f) for f in os.listdir("assets/promptcanvas/kit")
                  if f.endswith(".js")) if PC and os.path.isdir("assets/promptcanvas/kit") else []
if PC and not PC_FILES:
    raise SystemExit("assets/promptcanvas/kit is missing; copy it from the skill's assets/promptcanvas")
LAUNCH_FILES = sorted(os.path.join("assets/launch/kit", f) for f in os.listdir("assets/launch/kit")
                      if f.endswith(".js") and f != "glb.js") if LAUNCH and os.path.isdir("assets/launch/kit") else []
if LAUNCH and not LAUNCH_FILES:
    raise SystemExit("assets/launch/kit is missing; copy it from the skill's assets/launch")
CHATFLOW_FILES = sorted(os.path.join("assets/chatflow/kit", f) for f in os.listdir("assets/chatflow/kit")
                        if f.endswith(".js") and f != "glb.js") if CHATFLOW and os.path.isdir("assets/chatflow/kit") else []
if CHATFLOW and not CHATFLOW_FILES:
    raise SystemExit("assets/chatflow/kit is missing; copy it from the skill's assets/chatflow")
if THEME in ("stickman", "promptcanvas", "launch", "chatflow"):   # the kit and the timeline must draw from seek time only, as neon3d's vignettes do
    for f in {"stickman": ["assets/stickman/kit.js", "parts/timeline.js"],
              "promptcanvas": PC_FILES + ["parts/timeline.js", "parts/stage.part"],
              "launch": LAUNCH_FILES + ["parts/timeline.js", "parts/stage.part"],
              "chatflow": CHATFLOW_FILES + ["parts/timeline.js", "parts/stage.part"]}.get(THEME, ["parts/timeline.js"]):
        text = io.open(f, encoding="utf-8").read()
        for pat in NEON_BANNED:
            m = re.search(pat, text)
            if m:
                cues_error("banned API", "%s:%d uses %r; frames must depend on seek time only"
                           % (f, text.count("\n", 0, m.start()) + 1, m.group(0)))

def look_css():
    """The look as CSS: --<role> per palette colour, --bg-<key> per background colour, --caption-<key> per caption colour.
    cleanui and stickman also get their page pattern (#bg) from background.kind; neon3d draws its background from --bg-* in theme.css."""
    def vars_of(section, prefix=""):
        return " ".join("--%s%s:%s;" % (prefix, k, v) for k, v in LOOK[section].items() if isinstance(v, str) and look.HEX.fullmatch(v))
    rules = ["      :root {", "        " + vars_of("palette"), "        " + vars_of("background", "bg-"),
             "        " + vars_of("caption", "caption-"), "      }"]
    if CUED and not LAUNCH and not CHATFLOW:   # launch and chatflow draw their #bg in theme.css
        bg, pitch = LOOK["background"], LOOK["background"]["pitch"]
        if bg["kind"] == "dots":
            body = ("background-image:radial-gradient(circle, var(--bg-color) 3px, transparent 3.5px); "
                    "background-size:%dpx %dpx; background-position:%gpx %gpx;" % (pitch, pitch, pitch / 2, pitch / 2))
        elif bg["kind"] == "grid":
            body = ("background-image:linear-gradient(var(--bg-color) 1px, transparent 1px), "
                    "linear-gradient(90deg, var(--bg-color) 1px, transparent 1px); background-size:%dpx %dpx;" % (pitch, pitch))
        elif bg["kind"] == "gradient":
            body = "background:linear-gradient(180deg, var(--bg-color), var(--bg-to));"
        else:
            body = "background:var(--bg-color);"
        rules.append("      #bg { %s }" % body)
    return "\n".join(rules)


html = "".join(io.open("parts/" + f, encoding="utf-8").read() for f in PARTS)
ff = io.open("parts/fontfaces.txt", encoding="utf-8").read().rstrip("\n")
assert html.count("      /* @fontfaces */") == 1
html = html.replace("      /* @fontfaces */", ff, 1)
for ph, f in (("      /* @theme */", "parts/theme.css"), ("      <!-- @stage -->", "parts/stage.part"),
              ("      /* @timeline */", "parts/timeline.js")):
    assert html.count(ph) == 1, ph
    text = io.open(f, encoding="utf-8").read().rstrip("\n")
    if ph == "      /* @theme */":
        text = look_css() + "\n" + text
        if os.path.isfile("parts/layout.css"):   # the theme's overrides for a frame other than 9:16
            text += "\n" + io.open("parts/layout.css", encoding="utf-8").read().rstrip("\n")
    html = html.replace(ph, text, 1)
for name, f in (("openai", "assets/logos/openai-path.txt"), ("claude", "assets/logos/claude.svg"),
                ("github", "assets/logos/github-mark.svg")):
    if "#mk-%s" % name in html and not os.path.isfile(f):
        print("  logo: %s is missing; the %s mark stays empty (take it from the official source)" % (f, name))
    html = html.replace("@@path:%s@@" % name, path_of(f))
if not BRAND_LOGO:   # no brand logo: the end card and the watermarks show the name only
    html = re.sub(r'(<img\b[^>]*?)src="@@logo@@"', r'\1style="display:none"', html)
blocks = {"@@width@@": str(W), "@@height@@": str(H), "@@title@@": esc(TITLE), "@@brand@@": esc(BRAND_NAME), "@@slogan@@": esc(SLOGAN), "@@logo@@": BRAND_LOGO}
for tok, val in blocks.items():
    html = html.replace(tok, val)
html = html.replace("/* @geo */", "var GEO = %s;" % json.dumps({"tk": TK_X}), 1)
if VIGNETTED:
    assert html.count("@@vignettes@@") == 1
    vignette_data = [{"id": v["id"], "t": v["t"], "end": v["end"], "in": v["in"], "beats": v["beats"]} for v in VIGNETTES]
    if THEME == "toon3d":
        for row, v in zip(vignette_data, VIGNETTES):
            row["light"] = v["light"]
    html = html.replace("@@vignettes@@", json.dumps(vignette_data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c"), 1)
    assert html.count("@@look@@") == 1
    html = html.replace("@@look@@", json.dumps(LOOK, separators=(",", ":")), 1)   # the kit's colours (kit/look.js)
for sid in START:
    html = html.replace("@@start:%s@@" % sid, "%.2f" % START[sid])
    html = html.replace("@@dur:%s@@" % sid, "%.2f" % DUR[sid])
for sid, (f, start) in MEDIA.items():   # the scene that holds a video stays untimed; the video is the timed clip
    if html.count("@@media:%s@@" % sid) != 1:
        cues_error("missing media slot", "%r has media, but parts/scenes.part needs exactly one @@media:%s@@" % (sid, sid))
    card = ('<img id="m-%s" class="media" src="%s" alt="">' % (sid, esc(f)) if start is None else
            '<video id="m-%s" class="clip media" data-start="%.2f" data-duration="%.2f" data-media-start="%.2f" '
            'data-track-index="2" src="%s" muted playsinline></video>' % (sid, START[sid], DUR[sid], start, esc(f)))
    html = html.replace("@@media:%s@@" % sid, card)
if "@@media@@" in html:
    html = html.replace("@@media@@", json.dumps([["#m-" + s, START[s]] for s in MEDIA], separators=(",", ":")), 1)
elif MEDIA:
    cues_error("invalid media", "parts/ has no @@media@@ token; copy timeline.js from the cleanui template")
html = html.replace("@@vo@@", "%.2f" % min(VO, START["ec"])).replace("@@end@@", "%.2f" % END)   # trailing silence stops at the end card
if CUED:
    for name, t in CLEANUI["beats"].items():
        html = html.replace("@@t:%s@@" % name, "%.3f" % t)
if PC:
    for shot in CLEANUI["shots"]:   # every shot needs its element: a station for a prompt, a card for a card
        el = "st-" if shot["kind"] == "prompt" else "c-" if shot["kind"] in PC_CARDS else None
        if el and html.count('id="%s%s"' % (el, shot["id"])) != 1:
            cues_error("missing shot element", "%r is a %s, so parts/scenes.part needs exactly one id=\"%s%s\""
                       % (shot["id"], shot["kind"], el, shot["id"]))
    assert html.count("@@shots@@") == 1
    html = html.replace("@@shots@@", json.dumps(CLEANUI["shots"], ensure_ascii=False, separators=(",", ":")), 1)
elif LAUNCH or CHATFLOW:
    for shot in CLEANUI["shots"]:   # every shot needs its element
        if html.count('id="s-%s"' % shot["id"]) != 1:
            cues_error("missing shot element", "%r needs exactly one id=\"s-%s\" in parts/scenes.part" % (shot["id"], shot["id"]))
    assert html.count("@@shots@@") == 1
    html = html.replace("@@shots@@", json.dumps(CLEANUI["shots"], ensure_ascii=False, separators=(",", ":")), 1)
elif CUED:
    assert html.count("@@slides@@") == 1
    html = html.replace("@@slides@@", json.dumps(CLEANUI_SLIDES, separators=(",", ":")))
    assert html.count("@@bands@@") == 1
    html = html.replace("@@bands@@", json.dumps([[START[s], CLEANUI_BANDS[v]] for s, v in CLEANUI["bands"].items()],
                                                separators=(",", ":")))
assert "@@" not in html, "unfilled token: " + html[html.index("@@") - 40: html.index("@@") + 40]
assert "<!-- @" not in html and "/* @" not in html, "unfilled placeholder"
io.open("index.html", "w", encoding="utf-8").write(html)

# the seam ledger: every cut is a Z blur push, except cleanui's slides and hard cuts (cleanui_seams)
seams = []
if CUED:
    seams = CLEANUI_SEAMS
else:
    for k in range(1, len(SC)):
        a, b = SC[k - 1][0], SC[k][0]
        seams.append({"id": "%s->%s" % (a, b), "cut": SC[k][1], "technique": "blur push", "blur": 10,
                      "exit": {"selector": "#w-" + a, "axis": "z", "dir": 1},
                      "entry": {"selector": "#w-" + b, "axis": "z", "dir": 1}})
if MACRO:   # the kit fades the last shot to black (seams.js fadeOut, P29); the end card then cuts in, silent
    for s in seams:
        s.update(swoosh=False, type="hard", technique="fade to black")
        s["exit"]["axis"] = s["entry"]["axis"] = "x"   # a hard switch: seam-stamp gives a z row a blurred, scaled entry
ledger = {"fps": 30, "seams": seams}
if CUED:  # add-sfx.py reads these: each beat sound, at its recorded time
    ledger["cues"] = CLEANUI["sfx"]
if THEME == "toon3d":  # add-sfx.py reads these: a swoosh per hard cut and the rationed row sfx
    ledger["cues"] = toon_cues(VIGNETTES, START["ec"])
if MACRO:  # add-sfx.py reads these: a boom per big move and the row sfx
    ledger["cues"] = macro_cues(VIGNETTES, START["ec"])
if PAPER:  # add-sfx.py reads these: a flap or slap per hinge move and the row sfx
    ledger["cues"] = paper_cues(VIGNETTES, START["ec"])
if PC:  # camera moves between shots live inside the canvas: not HyperFrames seams
    ledger["shots"] = [{k: s[k] for k in ("id", "kind", "in", "t", "end", "dur", "station")} for s in CLEANUI["shots"]]
if LAUNCH or CHATFLOW:  # shot seams live inside the canvas: not HyperFrames seams
    ledger["shots"] = [{k: s[k] for k in ("id", "kind", "in", "t", "end", "dur")} for s in CLEANUI["shots"]]
if VIGNETTED:  # vignette transitions live inside the theme's 3D scene: not HyperFrames seams
    ledger["vignettes"] = [{k: v[k] for k in ("id", "t", "end", "in")} for v in VIGNETTES]
io.open("ledger.json", "w", encoding="utf-8").write(json.dumps(ledger, ensure_ascii=False, indent=1))
print("index.html: %d scenes, %.2fs (voice %.2fs); ledger: %d seams" % (len(SC), END, VO, len(seams)))
