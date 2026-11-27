# Audit every narration-bound cue against the sentence actually playing when it fires.
#
# Reading the picture against the CAPTIONS is circular — both come from the same map, so
# a shifted map looks self-consistent. This instead reports which recorded sentence covers
# each cue's time, plus how far into that sentence it lands. A cue that fires in the
# sentence BEFORE the one it illustrates is the picture running ahead of the voice.
import io
import json
import re
import sys

align = json.load(io.open("vo-alignment.json", encoding="utf-8"))
SENT = align["sentences"]


def sentence_at(rt):
    for i, s in enumerate(SENT, 1):
        if s["newA"] <= rt <= s["newB"]:
            frac = (rt - s["newA"]) / max(s["newB"] - s["newA"], 1e-6)
            return i, s, frac
    return None, None, None


src = io.open("index.html", encoding="utf-8").read()
lo = float(sys.argv[1]) if len(sys.argv) > 1 else 0.0
hi = float(sys.argv[2]) if len(sys.argv) > 2 else 1e9

rows = []
# show(...) / hide(...) helpers
for m in re.finditer(r'\b(show|hide)\("([^"]+)",\s*([\d.]+)', src):
    kind, sel, at = m.group(1), m.group(2), float(m.group(3))
    if lo <= at <= hi:
        rows.append((at, ("%s %s" % (kind, sel))))
# cam(k, t, d)
for m in re.finditer(r'\bcam\((\d+),\s*([\d.]+)', src):
    k, at = m.group(1), float(m.group(2))
    if lo <= at <= hi:
        rows.append((at, "CAMERA -> scene %s" % k))

rows.sort()
if not rows:   # clips, cleanui and stickman cues are anchored to words in cues.json, so they carry no authored times
    print("audit-sync: nothing to audit; index.html has no authored cue times (show, hide, cam)%s"
          % (" in the range given" if len(sys.argv) > 1 else ""))
    sys.exit(0)
seen = set()
print("  time    in-sentence            cue")
for rt, sel in rows:
    if sel.startswith("#cue") or " #cue" in sel:
        continue                      # captions come from the same map; not evidence
    key = (round(rt, 2), sel)
    if key in seen:
        continue
    seen.add(key)
    i, s, frac = sentence_at(rt)
    where = "s%-2d %3d%%" % (i, frac * 100) if i else "(no speech)"
    txt = s["text"][:30] if s else ""
    print("  %6.2f  %-11s %-32s %s" % (rt, where, txt, sel))
