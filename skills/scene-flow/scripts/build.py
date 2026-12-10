# Write src/manifest.json (the timing manifest the Remotion project reads) and ledger.json.
#
# One table owns the scene cuts; every scene's start and end, the seam ledger (and so every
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
import manifest

META = json.load(io.open("meta.json", encoding="utf-8"))
THEME = META.get("theme", "neon3d")
if THEME in ("dark", "paper", "world3d", "terra3d", "atlas3d", "clips"):
    raise SystemExit("theme %s was removed; only neon3d, toon3d and cleanui are supported" % THEME)
if THEME not in ("neon3d", "toon3d", "cleanui"):
    raise SystemExit("unknown theme: " + THEME)
CUED = THEME == "cleanui"   # themes whose scenes, beats and sounds come from cues.json
VIGNETTED = THEME in ("neon3d", "toon3d")   # 3D themes whose vignettes come from vignettes.json
LOOK = look.load(THEME)   # colours and background from look.json (scripts/look.py)
FORMATS = {"9x16": (1080, 1920), "16x9": (1920, 1080)}   # meta.json "format" -> frame width, height in px
FORMAT = META.get("format", "9x16")
if FORMAT not in FORMATS:
    raise SystemExit("meta.json format must be one of %s, not %r" % (", ".join(FORMATS), FORMAT))
W, H = FORMATS[FORMAT]

# ── PER-PROJECT ──────────────────────────────────────────────────────────────────────────
SC = [("neon", 0.00), ("ec", 24.20)]   # scene id, cut (s)
EC_DUR = 2.75                     # the house end card at 2x (5.5 s -> 2.75 s)
BRAND_NAME = "Soi Repo"
BRAND_LOGO = ""                   # no logo; a channel's brand/logos file sets it
SLOGAN = "Slogan của bạn"         # the end card's line (the author's: "AI Agent Agency Việt Nam")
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


def vignette_error(problem, detail):
    raise SystemExit("vignettes.json %s: %s" % (problem, detail))


def vignette_module(vid):
    return os.path.join("src", "vignettes", vid + ".tsx")


_STRINGS_AND_COMMENTS = re.compile(r"""("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|//[^\n]*|/\*[\s\S]*?\*/""")


def exports_portal_color(source):
    """Whether a vignette module exports the name PORTAL_COLOR, as a declaration or in an export list.
    Comments are dropped first and a string keeps its text out of the match."""
    code = _STRINGS_AND_COMMENTS.sub(lambda m: '""' if m.group(1) else " ", source)
    if re.search(r"\bexport\s+(?:const|let|var)\s+PORTAL_COLOR\b", code):
        return True
    for names in re.findall(r"\bexport\s*\{([^}]*)\}", code):
        for item in names.split(","):
            parts = item.split()
            if parts and parts[-1] == "PORTAL_COLOR" and (len(parts) == 1 or parts[-2] == "as"):
                return True
    return False


def theme_sources():
    """The TSX vignettes and models in src/vignettes/."""
    files = []
    for root, _, names in sorted(os.walk(os.path.join("src", "vignettes"))):
        files += [os.path.join(root, f) for f in sorted(names) if f.endswith((".ts", ".tsx"))]
    return files


# glTF extensions whose decoders are not vendored; a GLB that declares one fails to load at render time
GLB_UNSUPPORTED = ("KHR_draco_mesh_compression", "EXT_meshopt_compression", "KHR_texture_basisu")


def check_glbs():
    for root, _, names in sorted(os.walk("assets")):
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
        tr = v.get("in", {"kind": "cut"})
        if THEME == "toon3d":
            v["in"] = toon_transition(vid, k, tr)
            sfx = v.get("sfx", [])
            if not isinstance(sfx, list) or any(not isinstance(s, dict) or s.get("beat") not in beats
                                                or s.get("sound") not in CLEANUI_SOUNDS for s in sfx):
                vignette_error("invalid sfx", "%r sfx must be a list of {beat, sound}, with a beat of this row and a sound from %s"
                               % (vid, ", ".join(CLEANUI_SOUNDS)))
            if not os.path.isfile(vignette_module(vid)):
                vignette_error("missing vignette module", "%r: %s" % (vid, vignette_module(vid)))
            continue
        if not isinstance(tr, dict) or tr.get("kind") not in NEON_KINDS:
            vignette_error("invalid transition", "%r in.kind must be one of %s" % (vid, ", ".join(NEON_KINDS)))
        if "dur" in tr and (isinstance(tr["dur"], bool) or not isinstance(tr["dur"], (int, float))
                            or not 0.2 <= tr["dur"] <= 2.0):
            vignette_error("invalid transition", "%r in.dur must be between 0.2 and 2.0 seconds" % vid)
        default = FLY_DUR if tr["kind"] == "fly" else 0.3
        v["in"] = dict(tr, dur=float(tr.get("dur", default)))
        if not os.path.isfile(vignette_module(vid)):
            vignette_error("missing vignette module", "%r: %s" % (vid, vignette_module(vid)))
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


def check_vignettes(rows, ec):
    quiet = None
    flashes = []
    for k, v in enumerate(rows):
        v["end"] = rows[k + 1]["t"] if k + 1 < len(rows) else ec
        if THEME == "toon3d" and v["in"].get("open") and v["in"]["dur"] == TOON_OPEN[0]:  # the default crane shortens to fit a short first sentence
            v["in"]["dur"] = max(TOON_OPEN[1], min(TOON_OPEN[0], int((v["end"] - v["t"]) * 60) / 100.0))
        if THEME == "toon3d" and v["in"]["kind"] != "cut" and v["in"]["dur"] > (v["end"] - v["t"]) * 0.6:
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
        if THEME == "toon3d" and kind != "cut":
            continue   # these transitions play inside the incoming vignette and need no portal or silence
        if kind == "fly":
            if not exports_portal_color(io.open(vignette_module(prev["id"]), encoding="utf-8").read()):
                vignette_error("fly without portal", "%r flies out of %r, whose %s exports no PORTAL_COLOR"
                               % (v["id"], prev["id"], vignette_module(prev["id"])))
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
    SC = [("toon" if THEME == "toon3d" else SC[0][0], 0.00), ("ec", ec)]
    START = dict(SC)
    END = round(SC[-1][1] + EC_DUR, 2)
    NEXT = {sid: (SC[k + 1][1] if k + 1 < len(SC) else END) for k, (sid, _) in enumerate(SC)}
    DUR = {sid: round(NEXT[sid] - START[sid], 2) for sid in START}
    check_vignettes(VIGNETTES, ec)

# Cued themes: a 2D flow with no vignettes. cues.json lists the scenes in order; each scene after the first opens on the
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
            table = CLEANUI_IN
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
    return {"scenes": scenes + [("ec", ec)], "in": kinds, "bands": bands, "beats": beats,
            "sfx": sorted(sfx, key=lambda c: (c["t"], c["sound"]))}


CLEANUI = resolve_cleanui() if CUED else {}
if CUED:
    SC = CLEANUI["scenes"]
    START = dict(SC)
    END = round(SC[-1][1] + EC_DUR, 2)
    NEXT = {sid: (SC[k + 1][1] if k + 1 < len(SC) else END) for k, (sid, _) in enumerate(SC)}
    DUR = {sid: round(NEXT[sid] - START[sid], 2) for sid in START}


def cleanui_seams():
    """One ledger row per scene change. A slide is a `cut` row (x, dir -1) with blur tweens in SLIDES.
    A fade and a hard cut are type "hard" rows (visibility only); a fade also gets an opacity tween in SLIDES.
    A swoosh follows the spec's swoosh flag."""
    seams, slides = [], []
    for k in range(1, len(SC)):
        a, b = SC[k - 1][0], SC[k][0]
        spec = CLEANUI_IN[CLEANUI["in"][b]]
        exit_side = {"selector": "#w-" + a, "axis": spec["axis"], "dir": spec["dir"]}
        entry_side = {"selector": "#w-" + b, "axis": spec["axis"], "dir": spec["dir"]}
        row = {"id": "%s->%s" % (a, b), "cut": SC[k][1], "swoosh": spec["swoosh"], "technique": spec["technique"]}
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
    """cleanui: a scene may show one media card, the author's muted clip or image."""
    return {row["id"]: pinned_file(row["id"], row["media"], "media")
            for row in json.load(io.open("cues.json", encoding="utf-8"))["scenes"] if "media" in row}


MEDIA = resolve_media() if THEME == "cleanui" else {}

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
ledger = {"fps": 30, "seams": seams}
if CUED:  # add-sfx.py reads these: each beat sound, at its recorded time
    ledger["cues"] = CLEANUI["sfx"]
if THEME == "toon3d":  # add-sfx.py reads these: a swoosh per hard cut and the rationed row sfx
    ledger["cues"] = toon_cues(VIGNETTES, START["ec"])
if VIGNETTED:  # vignette transitions live inside the theme's 3D scene: not seams
    ledger["vignettes"] = [{k: v[k] for k in ("id", "t", "end", "in")} for v in VIGNETTES]
io.open("ledger.json", "w", encoding="utf-8").write(json.dumps(ledger, ensure_ascii=False, indent=1))

if VIGNETTED:
    vignette_data = [{"id": v["id"], "t": v["t"], "end": v["end"], "in": v["in"], "beats": v["beats"]} for v in VIGNETTES]
    if THEME == "toon3d":
        for row, v in zip(vignette_data, VIGNETTES):
            row["light"] = v["light"]
    theme_data = {"vignettes": vignette_data}
    cue_times = {f"{row['id']}-{name}": t for row in vignette_data for name, t in row["beats"].items()}
else:
    cue_times = CLEANUI["beats"]
    theme_data = {"slides": CLEANUI_SLIDES, "bands": CLEANUI["bands"], "media": MEDIA}

manifest.write({
    "version": manifest.VERSION,
    "fps": ledger["fps"],
    "width": W,
    "height": H,
    "end": END,
    "scenes": [{"id": sid, "start": round(start, 2), "end": round(round(start, 2) + DUR[sid], 2)}
               for sid, start in SC],
    "t": cue_times,
    "seams": ledger["seams"],
    "look": LOOK,
    "brand": {"name": BRAND_NAME, "logo": BRAND_LOGO, "slogan": SLOGAN},
    "theme": theme_data,
})
print("src/manifest.json: %d scenes, %.2fs (voice %.2fs); ledger: %d seams" % (len(SC), END, VO, len(seams)))
