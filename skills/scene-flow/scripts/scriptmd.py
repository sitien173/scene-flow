# Reads SCRIPT.md for plan-beats.py and tts.py, and a provider copy voice/<provider>.md for tts.py.
#
# SCRIPT.md knows no TTS provider. One sentence per plain line, exactly as spoken. Three optional
# marks state intent only; they are kept out of the aligner, the captions, and the plain TTS text:
#   [tense] / [normal] / [calm] at the start of a line   delivery tone of that sentence
#   [pause:0.6s] alone on a line                         silence after the sentence above it
#   [laugh] / [sigh] / [clear-throat] inside a sentence  non-verbal cue; [cười] / [thở dài] /
#                                                        [hắng giọng] are read as the same three
# Any other line starting with # - > | is a note and is skipped.
#
# A provider copy holds the same sentences in one provider's native markup, one line per sentence,
# written from references/voice-providers/<provider>.md. read_voice() checks it word by word
# against SCRIPT.md, so the voice still says what alignment and captions expect.
#
# A script written elsewhere, such as a chatbot's table or labelled prose, must be normalized first
# (SKILL.md step 2). read() stops on what normalization removes: markdown, timestamps, beat labels,
# list numbers, and a table that holds every sentence.
#
#   python scriptmd.py [SCRIPT.md]     prints the sentences, or stops on the first problem lines
import io
import re

TONE = re.compile(r"^\[(tense|normal|calm)\]\s*")
PAUSE = re.compile(r"^\[pause:\s*(\d+(?:\.\d+)?)\s*s?\]$")
CUE = re.compile(r"\s*\[(laugh|sigh|clear-throat|cười|thở dài|hắng giọng)\]")
NOT_SPOKEN = [
    (re.compile(r"[*`]"), "markdown"),
    (re.compile(r"(?<![\d,.])\d{1,2}:\d{2}(?!\d)"), "timestamp"),
    (re.compile(r"^\d+[.)]\s"), "list number"),
    (re.compile(r"^(hook|setup|bối cảnh|leo thang|escalation|cao trào|climax|twist|payoff|kết thúc|ending|loop"
                r"|cta|voiceover|vo|lời thoại|lời đọc|narrator|người dẫn|(cảnh|scene|nhịp|beat)\s*\d+)\b[^:]{0,20}:",
                re.I), "label"),
]


def read(path="SCRIPT.md"):
    # -> sentences: {"text", "tone", "pause"}; text drops every mark, pause is in seconds or None
    sentences, problems, table = [], [], False
    for n, line in enumerate(io.open(path, encoding="utf-8").read().split("\n"), 1):
        line = line.strip()
        table = table or line.startswith("|")
        if not line or line.startswith(("#", "-", ">", "|")):
            continue
        m = PAUSE.match(line)
        if m:
            if sentences:
                sentences[-1]["pause"] = float(m.group(1))
            continue
        m = TONE.match(line)
        text = CUE.sub("", line[m.end():] if m else line).strip()
        bad = re.search(r"\[[^\]]*\]", text)
        if bad or not text:
            raise SystemExit("%s:%d: %s; use [tense], [normal], [calm], [pause:0.6s], or [laugh], [sigh], "
                             "[clear-throat] inside a sentence" % (path, n, "unknown mark " + bad.group() if bad else "cue without a sentence"))
        problems += ["%s:%d: %s in %r" % (path, n, why, text) for rx, why in NOT_SPOKEN if rx.search(text)]
        if text:
            sentences.append({"text": text, "tone": m.group(1) if m else None, "pause": None})
    if table and not sentences:
        problems.append("%s: every sentence sits in a table" % path)
    if problems:
        raise SystemExit("\n".join(problems[:10]) + "\nnot a spoken script yet; normalize it first (SKILL.md step 2)")
    return sentences


def words(text):
    # the spoken words of a line: markup in [ ] or < > dropped, case and punctuation ignored
    return re.findall(r"\w+", re.sub(r"\[[^\]]*\]|<[^>]*>", " ", text).lower())


def read_voice(path, sentences):
    # -> one provider line per SCRIPT.md sentence, in order; blank lines and # lines are skipped
    lines = [l.strip() for l in io.open(path, encoding="utf-8").read().split("\n")]
    lines = [l for l in lines if l and not l.startswith("#")]
    if len(lines) != len(sentences):
        raise SystemExit("%s has %d lines, SCRIPT.md has %d sentences; write one line per sentence"
                         % (path, len(lines), len(sentences)))
    for n, (line, s) in enumerate(zip(lines, sentences), 1):
        if words(line) != words(s["text"]):
            raise SystemExit("%s: line %d does not say sentence %d of SCRIPT.md\n  copy:   %s\n  script: %s\n"
                             "change only markup in the copy; respell words in pronounce.json"
                             % (path, n, n, line, s["text"]))
    return lines


if __name__ == "__main__":
    import sys
    lines = read(sys.argv[1] if len(sys.argv) > 1 else "SCRIPT.md")
    for i, s in enumerate(lines, 1):
        print("%2d %s%s" % (i, "[%s] " % s["tone"] if s["tone"] else "", s["text"]))
    print("%d sentences, %d syllables" % (len(lines), sum(len(s["text"].split()) for s in lines)))
