# Align the recording to SCRIPT.md in one pass: sentence and scene windows, a time for every
# syllable, and the silent stretch at every sentence gap, where each scene cut belongs.
#
# The script is aligned to the RECOGNISED WORDS by edit distance, so a boundary is the timestamp of
# an actual word rather than a guess about a gap (references/alignment.md). ASR gets Vietnamese
# wrong in predictable ways — diacritics dropped, syllables merged or split, homophones swapped — so
# the matcher scores a diacritic-insensitive match almost as well as an exact one and tolerates
# insertions and deletions on both sides.
#
# Writes vo-alignment.json and syl-times.json: [{"i": sentence, "k": index in sentence, "syl": text
# as written in SCRIPT.md (with its punctuation), "s": start, "e": end, "m": 1 if matched}].
# Unmatched syllables (none on a clean take) are interpolated between their matched neighbours.
#
#   python scripts/align-asr.py [-q]        -q skips the per-syllable listing
import io
import json
import re
import subprocess
import sys
import unicodedata

import numpy as np


def fold(s):
    """Fold diacritics so 'nghiệp' and 'nghiep' compare as near-equal. Vietnamese đ/Đ
    is a distinct letter, not a combining mark, so it is handled explicitly."""
    s = s.replace("đ", "d").replace("Đ", "D")
    return "".join(c for c in unicodedata.normalize("NFD", s)
                   if unicodedata.category(c) != "Mn")


def clean(tok):
    return re.sub(r"[^\w]", "", tok).lower()


# ── inputs ─────────────────────────────────────────────────────────────────
beats = json.load(io.open("beats.json", encoding="utf-8"))
asr = json.load(io.open("asr-words.json", encoding="utf-8"))

SCRIPT = []            # (clean, raw token, sentence, index in sentence)
for s in beats["sentences"]:
    toks = [t for t in s["text"].split() if clean(t)]
    for k, t in enumerate(toks):
        SCRIPT.append((clean(t), t, s["i"], k))

# ASR side: whisper sometimes emits several syllables in one token; split them and
# divide the token's span proportionally so every syllable carries a time.
HEARD = []
for w in asr["words"]:
    parts = [p for p in (clean(x) for x in re.split(r"[\s\-]+", w["w"])) if p]
    if not parts:
        continue
    span = (w["e"] - w["s"]) / len(parts)
    for k, p in enumerate(parts):
        HEARD.append((p, w["s"] + k * span, w["s"] + (k + 1) * span))

print("  script %d syllables · heard %d syllables · audio %.2fs"
      % (len(SCRIPT), len(HEARD), asr["duration"]))

# ── edit-distance alignment ────────────────────────────────────────────────
SUB_EXACT, SUB_FOLDED, SUB_BAD, GAP = 0.0, 0.25, 1.0, 0.7
sf = [fold(x[0]) for x in SCRIPT]
hf = [fold(x[0]) for x in HEARD]
n, m = len(SCRIPT), len(HEARD)
INF = float("inf")
prev = [j * GAP for j in range(m + 1)]
back = [[2] * (m + 1)] + [[1] + [0] * m for _ in range(n)]   # 2: ASR insertion, 1: script deletion
for i in range(1, n + 1):
    cur = [i * GAP] + [INF] * m
    for j in range(1, m + 1):
        if SCRIPT[i - 1][0] == HEARD[j - 1][0]:
            c = SUB_EXACT
        elif sf[i - 1] == hf[j - 1]:
            c = SUB_FOLDED
        else:
            c = SUB_BAD
        best, bk = prev[j - 1] + c, 0
        if prev[j] + GAP < best:
            best, bk = prev[j] + GAP, 1
        if cur[j - 1] + GAP < best:
            best, bk = cur[j - 1] + GAP, 2
        cur[j], back[i][j] = best, bk
    prev = cur

# walk back, recording for each script syllable which heard syllable it matched
match = [None] * n
i, j = n, m
while i > 0 and j > 0:
    b = back[i][j]
    if b == 0:
        match[i - 1] = j - 1
        i, j = i - 1, j - 1
    elif b == 1:
        i -= 1
    else:
        j -= 1

matched = sum(1 for x in match if x is not None)
exact = sum(1 for k, x in enumerate(match)
            if x is not None and SCRIPT[k][0] == HEARD[x][0])
print("  matched %d/%d syllables (%.1f%%), %d exact (%.1f%%)"
      % (matched, n, 100.0 * matched / n, exact, 100.0 * exact / n))
if matched < 0.6 * n:
    print("\n  TOO FEW MATCHES — the transcription does not resemble the script well")
    print("  enough to align against. Try a larger model before trusting this.")
    raise SystemExit(3)

# ── sentence windows from matched word times ───────────────────────────────
SENT = []
for s in beats["sentences"]:
    idx = [k for k in range(n) if SCRIPT[k][2] == s["i"] and match[k] is not None]
    if not idx:
        print("  sentence %d matched nothing" % s["i"])
        raise SystemExit(3)
    SENT.append({"i": s["i"], "text": s["text"], "syl": s["syl"],
                 "firstHeard": HEARD[match[idx[0]]][1],
                 "lastHeard": HEARD[match[idx[-1]]][2]})

# A boundary sits midway through the silence between one sentence's last word and the
# next sentence's first word, so neither cue fires while the previous line is still
# being said nor after the next has begun.
for k, x in enumerate(SENT):
    x["newA"] = round(x["firstHeard"] if k == 0
                      else (SENT[k - 1]["lastHeard"] + x["firstHeard"]) / 2, 4)
for k, x in enumerate(SENT):
    x["newB"] = round(SENT[k + 1]["newA"] if k + 1 < len(SENT) else x["lastHeard"], 4)

sceneOf = {}
for sc in beats["scenes"]:
    for i in range(sc["sentences"][0], sc["sentences"][1] + 1):
        sceneOf[i] = sc["id"]

print()
print("  #  scene  syl   recorded        syl/s  line")
for x in SENT:
    d = x["newB"] - x["newA"]
    print("  %2d  %-5s  %3d   %6.2f-%-6.2f  %5.2f  %s"
          % (x["i"], sceneOf[x["i"]], x["syl"], x["newA"], x["newB"], x["syl"] / d, x["text"][:34]))

tail = asr["duration"] - SENT[-1]["newB"]
print()
print("  script ends %.2fs · audio %.2fs · unscripted tail %.2fs"
      % (SENT[-1]["newB"], asr["duration"], tail))

scenes = {}
for sc in beats["scenes"]:
    inS = [x for x in SENT if sceneOf[x["i"]] == sc["id"]]
    scenes[sc["id"]] = [inS[0]["newA"], inS[-1]["newB"]]
print("\n  scene windows:")
for k, v in scenes.items():
    print("    %-4s %6.2f-%.2f" % (k, v[0], v[1]))

json.dump({"source": "asr", "model": asr["model"], "duration": asr["duration"],
           "scriptEndsAt": SENT[-1]["newB"], "scenes": scenes, "sentences": SENT},
          io.open("vo-alignment.json", "w", encoding="utf-8"), ensure_ascii=False, indent=2)

# ── a time for every syllable ──────────────────────────────────────────────
WIN = {x["i"]: (x["newA"], x["newB"]) for x in SENT}
out = []
for k, (c, raw, si, sk) in enumerate(SCRIPT):
    if match[k] is not None:
        h = HEARD[match[k]]
        out.append({"i": si, "k": sk, "syl": raw, "s": round(h[1], 3), "e": round(h[2], 3), "m": 1})
    else:
        out.append({"i": si, "k": sk, "syl": raw, "s": None, "e": None, "m": 0})

# interpolate the unmatched ones inside their sentence window
for k, x in enumerate(out):
    if x["s"] is None:
        a = next((out[q]["e"] for q in range(k - 1, -1, -1) if out[q]["s"] is not None), WIN[x["i"]][0])
        b = next((out[q]["s"] for q in range(k + 1, len(out)) if out[q]["s"] is not None), WIN[x["i"]][1])
        x["s"], x["e"] = round(a, 3), round(b, 3)

# ── silence of the recording: 20 ms RMS < -45 dBFS, the rule build.py checks cuts against ──
SR = 16000
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", "assets/audio/voiceover.mp3", "-ac", "1", "-ar", str(SR),
                      "-f", "s16le", "-"], capture_output=True, check=True).stdout
a = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
W = int(0.02 * SR)
nq = len(a) // W
quiet = 20 * np.log10(np.sqrt(np.mean(a[: nq * W].reshape(nq, W) ** 2, axis=1) + 1e-12)) < -45.0

# Whisper sometimes stamps the first word after a pause at the START of the pause
# ("Tiếp" at 27.70 when the voice resumes at 28.21). A caption lit on that stamp lights up
# to half a second before it is heard, so a start inside silence moves to the end of it.
moved = []
for x in out:
    i = int(round(x["s"] / 0.02))
    if i < nq and quiet[i]:
        j = i
        while j < nq and quiet[j]:
            j += 1
        t = round(j * 0.02, 2)
        if t - x["s"] >= 0.06 and t < x["e"] - 0.04:
            moved.append((x["i"], x["syl"], x["s"], t))
            x["s"] = t
            continue
    # the other failure: the stamp sits on the previous word's tail and the syllable's
    # own span swallows the whole pause ("Tiếp" 27.70-28.36 around a 27.76-28.22 gap)
    i0, i1 = int(round(x["s"] / 0.02)), int(round(x["e"] / 0.02))
    k = i0
    while k < min(i1, nq):
        if quiet[k]:
            j = k
            while j < nq and quiet[j]:
                j += 1
            t = round(j * 0.02, 2)
            if (j - k) * 0.02 >= 0.2 and t < x["e"] - 0.06:
                moved.append((x["i"], x["syl"], x["s"], t))
                x["s"] = t
                break
            k = j
        k += 1

json.dump(out, io.open("syl-times.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("\n  %d syllables, %d matched, %d starts moved out of silence"
      % (len(out), sum(x["m"] for x in out), len(moved)))
for mv in moved:
    print("    sent %2d  %-10s %6.2f -> %6.2f" % mv)

if "-q" not in sys.argv:
    cur = None
    line = ""
    for x in out:
        if x["i"] != cur:
            if line:
                print(line)
            cur = x["i"]
            line = "  %2d |" % cur
        line += " %s@%.2f" % (x["syl"], x["s"])
    print(line)

# ── cut points: the silent stretch around every sentence gap ───────────────
lines = {}
for x in out:
    lo, hi = lines.get(x["i"], (1e9, -1e9))
    lines[x["i"]] = (min(lo, x["s"]), max(hi, x["e"]))
ids = sorted(lines)
print("\n  cut points:")
for k in range(len(ids) - 1):
    e, s = lines[ids[k]][1], lines[ids[k + 1]][0]
    mid = (int(e / 0.02) + int(s / 0.02)) // 2
    if mid >= nq or not quiet[mid]:
        print("  %2d|%2d  gap %.2f-%.2f  middle NOT quiet" % (ids[k], ids[k + 1], e, s))
        continue
    lo = hi = mid
    while lo > 0 and quiet[lo - 1]:
        lo -= 1
    while hi + 1 < nq and quiet[hi + 1]:
        hi += 1
    print("  %2d|%2d  words %.2f-%.2f   silence %.2f-%.2f   mid %.2f"
          % (ids[k], ids[k + 1], e, s, lo * 0.02, (hi + 1) * 0.02, (lo + hi + 1) * 0.01))
print("\n  wrote vo-alignment.json and syl-times.json")
