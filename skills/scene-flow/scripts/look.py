# The look of a project: look.json holds every colour the theme draws with, and the cleanui, stickman, promptcanvas,
# launch and chatflow page background.
#
# A colour is #RRGGBB, or the name of a palette role. A palette role may name another role only when that
# role holds #RRGGBB itself (one step, no chains). build.py writes the roles as CSS variables, karaoke.py reads
# the caption colours, and the neon3d, toon3d, macro3d and papercraft kits read the same values in the page through window.SF_LOOK.
import io
import json
import re

HEX = re.compile(r"#[0-9A-Fa-f]{6}")
KINDS = ("dots", "grid", "plain", "gradient")

# per theme: section -> key -> how the value is read. "color?" also accepts null (the theme derives it).
SPEC = {
    "neon3d": {
        "palette": dict.fromkeys(("primary", "secondary", "accent", "highlight", "good", "bad", "ink", "muted", "soft"), "color"),
        "background": {"canvas": "color", "glow": "color", "edge": "color", "sky": "color?", "fog": "color",
                       "floor": "color?", "grid": "bool", "ground": "bool"},
        "caption": {"lit": "color", "unlit": "color"},
    },
    "toon3d": {
        "palette": dict.fromkeys(("paper", "ground", "grass", "wall", "shade", "ink", "outline", "accent", "highlight", "good",
                                  "card", "pill"), "color"),
        "background": {"sky": "color", "sky-dusk": "color", "sky-night": "color", "window": "color"},
        "caption": {"lit": "color", "unlit": "color", "key": "color"},
    },
    "macro3d": {
        "palette": dict.fromkeys(("beam", "beam-hot", "beam-deep", "green", "green-soft", "scan", "ping", "dot", "dot-hot",
                                  "panel", "metal", "mirror", "porcelain", "label-panel", "keyword", "unit", "label",
                                  "counter", "leader", "ink"), "color"),
        "background": dict.fromkeys(("top", "bottom", "floor", "macro", "space", "dark-top", "dark-bottom"), "color"),
        "caption": {"text": "color"},
    },
    # papercraft: ground and stock are the page and the card stock, leak the colour shadows let through (never grey);
    # the other palette roles print the sample valley. background holds the light; caption the paper strip.
    "papercraft": {
        "palette": dict.fromkeys(("ground", "stock", "leak", "ink", "accent", "grass", "hill", "hill-far", "leaf",
                                  "leaf-accent", "trunk", "rock", "snow", "water", "water-deep", "cloud", "cloud-dark",
                                  "sun", "sun-ray", "roof", "wall", "rain"), "color"),
        "background": dict.fromkeys(("key", "fill", "sky", "haze"), "color"),
        "caption": dict.fromkeys(("lit", "unlit", "strip", "edge"), "color"),
    },
    "cleanui": {
        "palette": dict.fromkeys(("paper", "surface", "ink", "on-ink", "on-accent", "unread", "accent", "mascot", "face",
                                  "term", "term-text", "term-dim", "line"), "color"),
        "background": {"kind": "kind", "color": "color", "to": "color", "pitch": "pitch"},
        "caption": {"lit": "color", "unlit": "color"},
    },
    "stickman": {
        "palette": dict.fromkeys(("paper", "surface", "ink", "on-ink", "unread", "accent"), "color"),
        "background": {"kind": "kind", "color": "color", "to": "color", "pitch": "pitch"},
        "caption": {"lit": "color", "unlit": "color"},
    },
    "promptcanvas": {
        "palette": dict.fromkeys(("paper", "surface", "ink", "on-ink", "unread", "accent", "tray", "shadow", "mark",
                                  "ec-dark", "ec-glow", "ec-dot"), "color"),
        "background": {"kind": "kind", "color": "color", "to": "color", "pitch": "pitch"},
        "caption": {"lit": "color", "unlit": "color"},
    },
    "launch": {
        "palette": dict.fromkeys(("paper", "ground", "recap", "canvas", "surface", "island", "on-island", "ink", "navy",
                                  "accent", "key-to", "logo-a", "logo-b", "logo-c", "pill", "idle", "good", "line",
                                  "metal", "bezel"), "color"),
        "background": {"color": "color", "to": "color"},
        "caption": {"lit": "color", "unlit": "color"},
    },
    "chatflow": {
        "palette": dict.fromkeys(("paper", "blob", "canvas", "surface", "chip", "ink", "ink-2", "muted", "line", "idle",
                                  "placeholder", "skeleton", "button", "accent", "accent-2", "teal", "key", "file-a",
                                  "file-b", "dark", "dark-glow", "pill", "kin-dim", "kin-lit", "packet"), "color"),
        "background": {"color": "color", "to": "color"},
        "caption": {"lit": "color", "unlit": "color"},
    },
}


def fail(detail):
    raise SystemExit("look.json " + detail)


def color(where, value, palette):
    if isinstance(value, str) and HEX.fullmatch(value):
        return value
    if isinstance(value, str) and value in palette:
        return palette[value]
    fail("%s is %s: use #RRGGBB or the name of a palette role" % (where, json.dumps(value, ensure_ascii=False)))


def load(theme):
    """The project's look for theme: every colour as #RRGGBB, every other value as read from look.json."""
    try:
        data = json.load(io.open("look.json", encoding="utf-8"))
    except FileNotFoundError:
        raise SystemExit("look.json missing: copy skills/scene-flow/template/themes/%s/look.json to the project root" % theme)
    except ValueError as exc:
        fail("is not valid JSON: %s" % exc)
    spec = SPEC[theme]
    if not isinstance(data, dict):
        fail("must be an object with %s" % ", ".join(spec))
    for name in list(data) + list(spec):
        if name not in data:
            fail("is missing %s" % name)
        if name not in spec:
            fail("has an unknown section %s" % name)
        if not isinstance(data[name], dict):
            fail("%s must be an object" % name)
        for key in list(data[name]) + list(spec[name]):
            if key not in data[name]:
                fail("is missing %s.%s" % (name, key))
            if key not in spec[name]:
                fail("has an unknown key %s.%s" % (name, key))

    raw = data["palette"]
    hexes = {k: v for k, v in raw.items() if isinstance(v, str) and HEX.fullmatch(v)}
    palette = dict(hexes)
    for k, v in raw.items():
        if k not in hexes:
            palette[k] = color("palette.%s" % k, v, hexes)
    out = {"palette": palette}
    for name in ("background", "caption"):
        out[name] = {}
        for key, kind in spec[name].items():
            value = data[name][key]
            where = "%s.%s" % (name, key)
            if kind == "bool":
                if not isinstance(value, bool):
                    fail("%s must be true or false" % where)
                out[name][key] = value
            elif kind == "kind":
                if value not in KINDS:
                    fail("%s is %s: use one of %s" % (where, json.dumps(value), ", ".join(KINDS)))
                out[name][key] = value
            elif kind == "pitch":
                if isinstance(value, bool) or not isinstance(value, int) or not 10 <= value <= 200:
                    fail("%s must be a whole number from 10 to 200 (pixels)" % where)
                out[name][key] = value
            elif kind == "color?" and value is None:
                out[name][key] = None
            else:
                out[name][key] = color(where, value, palette)
    return out
