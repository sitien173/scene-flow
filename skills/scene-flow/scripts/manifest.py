"""Read and write the generated timing manifest.

A caption unit is {"text", "t"}, plus "key": true on a toon3d key word. karaoke.py writes the captions key."""
import json
import os
from pathlib import Path
import tempfile

PATH = "src/manifest.json"
VERSION = 1


def write(data: dict) -> None:
    path = Path(PATH)
    path.parent.mkdir(parents=True, exist_ok=True)
    # mkstemp makes an unpredictable name with O_EXCL, so a planted link is never followed. It also sets mode 0600,
    # so the mode becomes the normal 0666 minus the umask before the file replaces the manifest.
    descriptor, name = tempfile.mkstemp(prefix=f".{path.name}.", suffix=".tmp", dir=path.parent)
    tmp = Path(name)
    try:
        with os.fdopen(descriptor, "w", encoding="utf-8", newline="\n") as out:
            json.dump(data, out, ensure_ascii=False, sort_keys=True, indent=2)
            out.write("\n")
        umask = os.umask(0)
        os.umask(umask)
        os.chmod(tmp, 0o666 & ~umask)
        os.replace(tmp, path)
    finally:
        tmp.unlink(missing_ok=True)


def load() -> dict:
    try:
        return json.loads(Path(PATH).read_text(encoding="utf-8"))
    except FileNotFoundError:
        raise SystemExit(f"{PATH} is missing: run build.py first") from None


def update(key: str, value: object) -> None:
    data = load()
    data[key] = value
    write(data)
