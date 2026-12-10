# Word-level transcription of the voiceover.
#
# This replaces guessing. The heuristic aligner had to infer sentence boundaries from
# pause lengths, and on this recording it kept cutting at 0.09-0.16s gaps while skipping
# 0.50-0.60s gaps a few hundred milliseconds later — boundaries landing early, which is
# exactly the "picture slightly ahead of the voice" the author heard. Raising the seam
# weight to 10x moved nothing, because the rate band was the binding constraint, and
# both candidate assignments were self-consistent. Without hearing the audio there is no
# way to arbitrate between them.
#
# Transcribes audio on Google Colab using OpenAI Whisper via colab/server.py.
# Needs a server from colab-session.py up, or COLAB_URL and COLAB_TOKEN in ~/.config/scene-flow/.env. Output is words with start/end
# times, which the map can then be built from as measurement instead of inference.
#
# --local runs whisper-cli on this machine instead; gpu-check.py says
# when that is worth it. The words then carry no confidence, which nothing downstream reads.
# Set WHISPER_CLI_PATH in that .env to use a specific build. A model name such as "small"
# uses models/ggml-small.bin; pass the path to a multilingual .bin file to use another location.
#   python scripts/asr.py [model] [audio] [--local]
import io
import json
import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path
import wave

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import colab
import settings

LOCAL = "--local" in sys.argv
ARGS = [x for x in sys.argv[1:] if x != "--local"]
MODEL = ARGS[0] if ARGS else "small"
AUDIO = ARGS[1] if len(ARGS) > 1 else "assets/audio/src/voiceover-master.wav"

if not LOCAL:
    colab.get_config()

if not os.path.isfile(AUDIO):
    sys.exit("audio file not found: %s" % AUDIO)

if LOCAL:
    whisper = settings.get("WHISPER_CLI_PATH") or "whisper-cli"
    model_path = Path(MODEL) if MODEL.endswith(".bin") else Path("models") / f"ggml-{MODEL.removesuffix('.en')}.bin"
    with tempfile.TemporaryDirectory(prefix="asr-") as tmp:
        wav = Path(tmp) / "voice.wav"
        output = Path(tmp) / "transcript"
        try:
            subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.abspath(AUDIO), "-vn",
                            "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", str(wav)],
                           check=True, capture_output=True, text=True, encoding="utf-8", errors="replace")
            with wave.open(str(wav), "rb") as audio:
                duration = round(audio.getnframes() / audio.getframerate(), 3)
            # With word splitting, each JSON transcription segment is one timed word.
            subprocess.run([whisper, "--model", str(model_path), "--file", str(wav), "--language", "vi",
                            "--max-len", "1", "--split-on-word", "--suppress-nst",
                            "--output-json", "--output-file", str(output)],
                           check=True, capture_output=True, text=True, encoding="utf-8", errors="replace")
            transcript = json.loads(output.with_suffix(".json").read_text(encoding="utf-8"))
        except subprocess.CalledProcessError as exc:
            sys.exit("local ASR failed: %s" % (exc.stderr.strip()[-500:] or str(exc)))
        except (OSError, ValueError, EOFError, wave.Error) as exc:
            sys.exit("local ASR failed: %s" % exc)
    words = [{"w": row["text"].strip(), "s": row["offsets"]["from"] / 1000, "e": row["offsets"]["to"] / 1000}
             for row in transcript["transcription"] if row["text"].strip()]
    result = {"model": MODEL, "language": "vi", "duration": duration, "segments": [], "words": words}
    with io.open("asr-words.json", "w", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False, indent=1)
    print("%d words -> asr-words.json" % len(words))
    sys.exit(0)

with io.open(AUDIO, "rb") as f:
    audio_bytes = f.read()

print("transcribing ...", flush=True)
try:
    job_id = colab.submit_asr(audio_bytes, model=MODEL, language="vi")
except colab.ColabHttpError as e:
    sys.exit("ASR submission failed: %s" % e)

deadline = time.time() + 15 * 60
result = None
consecutive_transient = 0

while time.time() < deadline:
    time.sleep(3)
    try:
        status, data = colab.get_asr(job_id)
    except colab.ColabTransientError:
        consecutive_transient += 1
        if consecutive_transient >= 5:
            sys.exit("Could not connect to Colab: the Colab session probably ended or the URL changed.")
        continue
    except colab.ColabHttpError as e:
        if e.status_code == 404:
            sys.exit("ASR job failed: %s (the Colab session probably restarted)" % e)
        sys.exit("ASR job failed: %s" % e)

    consecutive_transient = 0
    if status == 200:
        result = data
        break
    if status == 500:
        err_msg = data.get("error", "ASR transcription failed") if isinstance(data, dict) else str(data)
        sys.exit(err_msg)

if result is None:
    sys.exit("ASR job timed out after 15 minutes")

segments = result.get("segments", [])
words = result.get("words", [])

for s in segments:
    print("  %6.2f-%6.2f  %s" % (s["start"], s["end"], s.get("text", "").strip()[:78]), flush=True)

json.dump(result, io.open("asr-words.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("\n%d words, %d segments -> asr-words.json" % (len(words), len(segments)))
