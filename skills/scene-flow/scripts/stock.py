# Free stock photos from Pexels, Pixabay and Unsplash, row 3 of "Finding a picture" in style.md §5.
#
#   python scripts/stock.py search "<english query>" [--provider pexels|pixabay|unsplash]
#                                  [--orientation portrait|landscape|any] [--count 8]
#   python scripts/stock.py get <provider>:<id> [--name <slug>]
#
# search writes research/stock/<query>/candidates.json and a numbered contact sheet, sheet.jpg. Without
# --provider it searches Pexels, then Pixabay; Unsplash runs only with --provider unsplash. Responses are
# cached in research/stock/cache/ for 24 h, as the Pixabay API requires. The orientation defaults to the
# meta.json format. get downloads one candidate to research/stock/, adds its licence and credit line to
# assets/SOURCES.md, and for Unsplash first calls the photo's download_location, as the Unsplash API
# guidelines require. Copy the file into assets/ afterwards (style.md §5).
#
# Reads PEXELS_API_KEY, PIXABAY_API_KEY and UNSPLASH_ACCESS_KEY from ~/.config/scene-flow/.env through
# settings.py. A provider without a key is skipped. Keys are never printed or written to disk.
# Standard library and Pillow only.
import argparse
import datetime
import glob
import hashlib
import io
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import settings

STOCK = "research/stock"
SOURCES = "assets/SOURCES.md"
TIMEOUT = 30
USER_AGENT = "scene-flow"
# Source: Pixabay API docs, "requests must be cached for 24 hours", checked 2026-12-01.
CACHE_SECONDS = 24 * 3600
DEFAULT_PROVIDERS = ("pexels", "pixabay")
KEYS = {"pexels": "PEXELS_API_KEY", "pixabay": "PIXABAY_API_KEY", "unsplash": "UNSPLASH_ACCESS_KEY"}
# Source: pexels.com/api/documentation (GET /v1/search, Authorization header), pixabay.com/api/docs
# (GET /api/, key parameter), unsplash.com/documentation (GET /search/photos, Client-ID), checked 2026-12-01.
API = {
    "pexels": "https://api.pexels.com/v1",
    "pixabay": "https://pixabay.com/api",
    "unsplash": "https://api.unsplash.com",
}
# Source: the same docs. Pexels and Unsplash take portrait and landscape; Pixabay takes vertical and horizontal.
ORIENTATION = {
    "pexels": {"portrait": "portrait", "landscape": "landscape"},
    "pixabay": {"portrait": "vertical", "landscape": "horizontal"},
    "unsplash": {"portrait": "portrait", "landscape": "landscape"},
}
# Source: pixabay.com/api/docs, largeImageURL is "scaled image with a maximum width/height of 1280px";
# the original needs approved full API access. Checked 2026-12-01.
PIXABAY_LARGE = 1280
# Source: unsplash.com/documentation, attribution links "should use utm parameters", checked 2026-12-01.
UTM = "utm_source=scene-flow&utm_medium=referral"
LICENCES = {
    "pexels": "Pexels License, https://www.pexels.com/license/",
    "pixabay": "Pixabay Content License, https://pixabay.com/service/license-summary/",
    "unsplash": "Unsplash License, https://unsplash.com/license",
}
SHEET_COLUMNS = 4
SHEET_CELL = 320


class RefuseRedirects(urllib.request.HTTPRedirectHandler):
    """Refuse every redirect on API calls. urllib would resend the Authorization header to the new origin."""

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        sys.exit("%s redirected an API request; scene-flow refuses API redirects." % urllib.parse.urlparse(req.full_url).netloc)


API_OPENER = urllib.request.build_opener(RefuseRedirects)
# Image downloads carry no key, so they may follow CDN redirects.
CDN_OPENER = urllib.request.build_opener()


def redact(text, keys):
    for key in keys:
        if key:
            text = text.replace(key, "<redacted>")
    return text


class RedactingStream:
    def __init__(self, stream, keys):
        self.stream, self.keys = stream, keys

    def write(self, text):
        return self.stream.write(redact(text, self.keys))

    def __getattr__(self, name):
        return getattr(self.stream, name)


def api_get(provider, url, params, key):
    """GET a provider API URL and parse JSON. Pixabay takes the key as a parameter, the others as a header."""
    headers = {"User-Agent": USER_AGENT}
    if provider == "pexels":
        headers["Authorization"] = key
    elif provider == "unsplash":
        headers["Authorization"] = "Client-ID " + key
        headers["Accept-Version"] = "v1"
    else:
        params = dict(params, key=key)
    query = urllib.parse.urlencode(params)
    request = urllib.request.Request(url + ("?" + query if query else ""), headers=headers)
    try:
        with API_OPENER.open(request, timeout=TIMEOUT) as response:
            return json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as error:
        if error.code in (401, 403):
            sys.exit("%s rejected %s (HTTP %d). Check the key in %s." % (provider, KEYS[provider], error.code, settings.PATH))
        if error.code == 429:
            sys.exit("%s rate limit reached (HTTP 429). Wait, or use another provider." % provider)
        sys.exit("%s returned HTTP %d." % (provider, error.code))
    except OSError:
        sys.exit("Could not reach %s." % provider)
    except ValueError:
        sys.exit("%s returned a response that is not JSON." % provider)


def cached_search(provider, params, key):
    """The search response for these params, from the cache when it is under CACHE_SECONDS old."""
    name = hashlib.sha1(json.dumps(params, sort_keys=True).encode("utf-8")).hexdigest()
    path = os.path.join(STOCK, "cache", "%s-%s.json" % (provider, name))
    if os.path.isfile(path):
        with open(path, encoding="utf-8") as handle:
            entry = json.load(handle)
        if time.time() - entry["time"] < CACHE_SECONDS:
            return entry["data"]
    endpoint = {"pexels": "/search", "pixabay": "/", "unsplash": "/search/photos"}[provider]
    data = api_get(provider, API[provider] + endpoint, params, key)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as handle:
        json.dump({"time": time.time(), "data": data}, handle)
    return data


def search_params(provider, query, orientation, count):
    params = {"query": query, "per_page": count}
    if provider == "pixabay":
        params = {"q": query, "per_page": count, "image_type": "photo", "safesearch": "true"}
    elif provider == "unsplash":
        params["content_filter"] = "high"
    if orientation != "any":
        params["orientation"] = ORIENTATION[provider][orientation]
    return params


def candidate(provider, item):
    """One search hit in the shape candidates.json uses."""
    if provider == "pexels":
        # Source: pexels.com/api/documentation, The Photo Resource, checked 2026-12-01.
        return {"provider": provider, "id": str(item["id"]), "width": item["width"], "height": item["height"],
                "author": item["photographer"], "author_url": item["photographer_url"], "page_url": item["url"],
                "full_url": item["src"]["original"], "preview_url": item["src"]["medium"]}
    if provider == "pixabay":
        # Source: pixabay.com/api/docs, Search Images response keys, checked 2026-12-01.
        scale = min(1.0, PIXABAY_LARGE / max(item["imageWidth"], item["imageHeight"]))
        return {"provider": provider, "id": str(item["id"]), "width": round(item["imageWidth"] * scale),
                "height": round(item["imageHeight"] * scale), "author": item["user"],
                "author_url": "https://pixabay.com/users/%s-%s/" % (item["user"], item["user_id"]),
                "page_url": item["pageURL"], "full_url": item["largeImageURL"], "preview_url": item["webformatURL"]}
    # Source: unsplash.com/documentation, Search photos and Get a photo, checked 2026-12-01.
    return {"provider": provider, "id": item["id"], "width": item["width"], "height": item["height"],
            "author": item["user"]["name"], "author_url": item["user"]["links"]["html"],
            "page_url": item["links"]["html"], "full_url": item["urls"]["full"], "preview_url": item["urls"]["small"],
            "download_location": item["links"]["download_location"]}


def hits(provider, data):
    return data.get({"pexels": "photos", "pixabay": "hits", "unsplash": "results"}[provider], [])


def fetch(url):
    """Bytes and Content-Type of an image URL, without any key."""
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with CDN_OPENER.open(request, timeout=TIMEOUT) as response:
        return response.read(), response.headers.get("Content-Type", "")


def contact_sheet(candidates, path):
    """Numbered grid of previews. A preview that fails to load leaves a grey cell."""
    rows = (len(candidates) + SHEET_COLUMNS - 1) // SHEET_COLUMNS
    sheet = Image.new("RGB", (SHEET_COLUMNS * SHEET_CELL, rows * SHEET_CELL), (40, 40, 40))
    draw = ImageDraw.Draw(sheet)
    for n, c in enumerate(candidates):
        x, y = n % SHEET_COLUMNS * SHEET_CELL, n // SHEET_COLUMNS * SHEET_CELL
        try:
            picture = Image.open(io.BytesIO(fetch(c["preview_url"])[0])).convert("RGB")
            picture.thumbnail((SHEET_CELL - 8, SHEET_CELL - 8))
            sheet.paste(picture, (x + (SHEET_CELL - picture.width) // 2, y + (SHEET_CELL - picture.height) // 2))
        except (OSError, ValueError):
            draw.text((x + 12, y + SHEET_CELL // 2), "no preview", fill=(200, 200, 200))
        label = "%d %s" % (n + 1, c["provider"])
        draw.rectangle((x, y, x + 8 + 7 * len(label), y + 18), fill=(0, 0, 0))
        draw.text((x + 4, y + 3), label, fill=(255, 255, 255))
    sheet.save(path, quality=85)


def slug(text):
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")[:60] or "query"


def default_orientation():
    try:
        with open("meta.json", encoding="utf-8") as handle:
            fmt = json.load(handle).get("format", "9x16")
    except (OSError, ValueError):
        fmt = "9x16"
    return "landscape" if fmt == "16x9" else "portrait"


def search(args, values):
    providers = [args.provider] if args.provider else list(DEFAULT_PROVIDERS)
    keyed = [p for p in providers if values.get(KEYS[p])]
    for p in providers:
        if p not in keyed:
            print("%s: %s is not set; skipped" % (p, KEYS[p]), file=sys.stderr)
    if not keyed:
        sys.exit("Set %s in %s." % (" or ".join(KEYS[p] for p in providers), settings.PATH))
    orientation = args.orientation or default_orientation()
    found = []
    for p in keyed:
        data = cached_search(p, search_params(p, args.query, orientation, args.count), values[KEYS[p]])
        found += [candidate(p, item) for item in hits(p, data)[:args.count]]
    if not found:
        sys.exit("No results for %r. Try other words, or the next source in style.md §5." % args.query)
    folder = os.path.join(STOCK, slug(args.query))
    os.makedirs(folder, exist_ok=True)
    with open(os.path.join(folder, "candidates.json"), "w", encoding="utf-8") as handle:
        json.dump({"query": args.query, "orientation": orientation, "candidates": found}, handle, indent=2, ensure_ascii=False)
    sheet = os.path.join(folder, "sheet.jpg")
    contact_sheet(found, sheet)
    for n, c in enumerate(found):
        print("%2d  %s:%s  %dx%d  %s" % (n + 1, c["provider"], c["id"], c["width"], c["height"], c["author"]))
    print("sheet: %s" % sheet)
    print("next: python scripts/stock.py get <provider>:<id>")


def find_candidate(provider, ident):
    """The newest cached candidate with this provider and id."""
    paths = sorted(glob.glob(os.path.join(STOCK, "*", "candidates.json")), key=os.path.getmtime, reverse=True)
    for path in paths:
        with open(path, encoding="utf-8") as handle:
            for c in json.load(handle)["candidates"]:
                if c["provider"] == provider and c["id"] == ident:
                    return c
    sys.exit("%s:%s is in no research/stock/*/candidates.json. Run stock.py search first." % (provider, ident))


def with_utm(url):
    return url + ("&" if "?" in url else "?") + UTM


def credit(c):
    if c["provider"] == "unsplash":
        return "Photo by %s (%s) on Unsplash (%s)" % (c["author"], with_utm(c["author_url"]), with_utm("https://unsplash.com/"))
    if c["provider"] == "pexels":
        return "Photo by %s on Pexels (%s)" % (c["author"], c["author_url"])
    return "Image by %s on Pixabay (%s), credit not required" % (c["author"], c["author_url"])


def get(args, values):
    provider, _, ident = args.ref.partition(":")
    if provider not in KEYS or not ident:
        sys.exit("Give the candidate as <provider>:<id>, for example pexels:2014422.")
    c = find_candidate(provider, ident)
    if provider == "unsplash":
        key = values.get(KEYS[provider])
        if not key:
            sys.exit("Set %s in %s." % (KEYS[provider], settings.PATH))
        # The key goes only to the Unsplash API origin, never to a URL the response names elsewhere.
        if not c["download_location"].startswith(API["unsplash"] + "/"):
            sys.exit("unsplash returned a download_location outside %s; refused." % API["unsplash"])
        api_get(provider, c["download_location"], {}, key)
    try:
        data, kind = fetch(c["full_url"])
    except urllib.error.HTTPError as error:
        sys.exit("%s returned HTTP %d for the image. The link may have expired: delete %s/cache and search again."
                 % (provider, error.code, STOCK))
    except OSError:
        sys.exit("Could not download the image from %s." % provider)
    try:
        picture = Image.open(io.BytesIO(data))
        size, fmt = picture.size, picture.format
    except (OSError, ValueError):
        sys.exit("%s returned a file that is not an image." % provider)
    ext = {"JPEG": "jpg", "PNG": "png", "WEBP": "webp"}.get(fmt, "jpg")
    out = os.path.join(STOCK, "%s.%s" % (args.name or "%s-%s" % (provider, re.sub(r"[^A-Za-z0-9_-]", "-", ident)), ext))
    os.makedirs(STOCK, exist_ok=True)
    with open(out, "wb") as handle:
        handle.write(data)
    digest = hashlib.sha256(data).hexdigest()
    existing = None
    if os.path.isfile(SOURCES):
        with open(SOURCES, encoding="utf-8") as handle:
            existing = handle.read()
    if existing is None or digest not in existing:
        os.makedirs(os.path.dirname(SOURCES), exist_ok=True)
        with open(SOURCES, "a", encoding="utf-8") as handle:
            if existing is None:
                handle.write("# Sources\n\n")
            handle.write("- %s | sha256 %s | %s | %s | %s | %s\n" % (
                out, digest, c["page_url"], LICENCES[provider], credit(c), datetime.date.today().isoformat()))
    print("file: %s (%dx%d)" % (out, size[0], size[1]))
    print("recorded in %s" % SOURCES)
    print("next: copy %s into assets/ and change its line in assets/SOURCES.md to the final assets/ path (style.md §5)" % out)


def run(argv, values):
    parser = argparse.ArgumentParser(description="Search and download free stock photos.")
    sub = parser.add_subparsers(dest="command", required=True)
    s = sub.add_parser("search", help="search and write candidates.json and sheet.jpg")
    s.add_argument("query", help="search words in English")
    s.add_argument("--provider", choices=sorted(KEYS), help="one provider; default Pexels then Pixabay")
    s.add_argument("--orientation", choices=["portrait", "landscape", "any"], help="default from meta.json format")
    # Pixabay accepts 3 to 200 per page; Unsplash documents no maximum here, so 30 bounds it.
    s.add_argument("--count", type=int, default=8, choices=range(3, 31), metavar="3..30", help="results per provider")
    g = sub.add_parser("get", help="download one candidate and record its licence")
    g.add_argument("ref", help="<provider>:<id> from the search table")
    g.add_argument("--name", help="file name without extension; default <provider>-<id>")
    args = parser.parse_args(argv)
    if args.command == "search":
        search(args, values)
    else:
        if args.name and slug(args.name) != args.name:
            sys.exit("--name takes lowercase letters, digits and hyphens only.")
        get(args, values)


def main(argv):
    values = settings.read()
    keys = [values.get(name) for name in KEYS.values()]
    stdout, stderr = sys.stdout, sys.stderr
    sys.stdout, sys.stderr = RedactingStream(stdout, keys), RedactingStream(stderr, keys)
    try:
        run(argv, values)
    except SystemExit as caught:
        # Every exit message passes here, so a message that echoes a key is redacted in one place.
        if isinstance(caught.code, str):
            sys.exit(redact(caught.code, keys))
        raise
    finally:
        sys.stdout, sys.stderr = stdout, stderr


if __name__ == "__main__":
    main(sys.argv[1:])
