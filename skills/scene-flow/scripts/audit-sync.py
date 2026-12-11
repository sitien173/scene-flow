# Audit every narration-bound cue against the sentence actually playing when it fires.
#
# Reading the picture against the CAPTIONS is circular: both come from the same map, so
# a shifted map looks self-consistent. This reads the cue times that build.py wrote to
# src/manifest.json (key t, in recorded seconds) and reports, for each cue, which recorded
# sentence of vo-alignment.json covers that time, how far into it the cue lands, the scene
# that holds it, and the word that the original ASR heard at that time (asr-words.json).
# The sentence windows come from the same align-asr.py run as the cue times, so they show
# where a cue sits; they cannot prove sync. The ASR word is independent evidence. A cue
# that fires in the sentence BEFORE the one it illustrates is the picture running ahead of
# the voice. The script lists rows and flags no mismatch: the reviewer must check each cue
# against the recording or the original ASR.
#
# usage: python scripts/audit-sync.py [from_seconds [to_seconds]]
# exit 0: at least one cue was listed. Exit 1: the manifest has no cue in the range, or an input
# is missing. Exit 2: the range is invalid.
import io
import json
import os
import sys

ASR_MARGIN = 0.4   # seconds either side of a cue in which an ASR word counts as heard


def load(path, what):
    if not os.path.isfile(path):
        sys.exit("audit-sync: %s not found; %s" % (path, what))
    return json.load(io.open(path, encoding="utf-8"))


def bound(position, default):
    """argv[position] as seconds; ValueError when it is not a number of 0 or more."""
    if len(sys.argv) <= position:
        return default
    value = float(sys.argv[position])
    if value != value or value < 0:
        raise ValueError("not a number of 0 or more: " + sys.argv[position])
    return value


try:
    if len(sys.argv) > 3:
        raise ValueError("too many arguments")
    lo, hi = bound(1, 0.0), bound(2, 1e9)
    if lo > hi:
        raise ValueError("from is greater than to")
except ValueError:
    print("audit-sync: invalid range; use python scripts/audit-sync.py [from_seconds [to_seconds]] with 0 <= from <= to", file=sys.stderr)
    sys.exit(2)

manifest = load(os.path.join("src", "manifest.json"), "run bash scripts/make.sh first")
align = load("vo-alignment.json", "run python scripts/align-asr.py first")
SENT = align["sentences"]
SCENES = manifest.get("scenes", [])
CUES = manifest.get("t", {})
if not isinstance(CUES, dict) or not CUES:
    sys.exit("audit-sync: src/manifest.json has no cue times (key t); check cues.json or vignettes.json, then run bash scripts/make.sh")
ASR = None   # None: asr-words.json is missing, so the heard column has no evidence
if os.path.isfile("asr-words.json"):
    ASR = json.load(io.open("asr-words.json", encoding="utf-8")).get("words", [])


def sentence_at(rt):
    for i, s in enumerate(SENT, 1):
        if s["newA"] <= rt <= s["newB"]:
            frac = (rt - s["newA"]) / max(s["newB"] - s["newA"], 1e-6)
            return i, s, frac
    return None, None, None


def scene_at(rt):
    for scene in SCENES:
        if scene["start"] <= rt < scene["end"]:
            return scene["id"]
    return "-"


def heard_at(rt):
    """The ASR word that covers rt, else the nearest one within ASR_MARGIN seconds."""
    if ASR is None:
        return "(no ASR file)"
    best, gap = None, ASR_MARGIN + 1
    for w in ASR:
        d = 0.0 if w["s"] <= rt <= w["e"] else min(abs(rt - w["s"]), abs(rt - w["e"]))
        if d < gap:
            best, gap = w, d
    return best["w"] if best is not None and gap <= ASR_MARGIN else "(none near)"


rows = sorted((at, name) for name, at in CUES.items() if lo <= at <= hi)
if not rows:
    sys.exit("audit-sync: no cue of src/manifest.json falls in the range given (from %.2f seconds to %s)"
             % (lo, "the end" if hi >= 1e9 else "%.2f seconds" % hi))
if ASR is None:
    print("audit-sync: asr-words.json not found, so the heard column has no evidence. Run python scripts/asr.py, or check each cue by listening.")

print("  time    in-sentence            scene   heard (ASR)       cue")
for rt, name in rows:
    i, s, frac = sentence_at(rt)
    where = "s%-2d %3d%%" % (i, frac * 100) if i else "(no speech)"
    txt = s["text"][:30] if s else ""
    print("  %6.2f  %-11s %-32s %-7s %-17s %s" % (rt, where, txt, scene_at(rt), heard_at(rt), name))
print("\nThe sentence windows come from the same alignment as the cue times, so they cannot prove sync.\n"
      "Check each cue against the heard word, or listen at the cue time.")
