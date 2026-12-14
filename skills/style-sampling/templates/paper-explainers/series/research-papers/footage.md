# Footage and assets

Use author-supplied material first, then licensed or public-domain sources. Record each source and license, and credit photos in the post description, as the reference does.

## Illustrations

The reference draws its objects as engraved, cross-hatched illustrations in sepia ink with crimson accents, cut out with a white sticker border: a person at a desk, an engine, a paper, a crowd of people, a landmark. They are content of one video, so the kit ships none. For an episode:

1. Ask the author for drawings, or generate them with the project's image route in `skills/scene-flow/scripts/gen-media.py` when the author allows generated art.
2. Ask for one subject on a plain white background, cross-hatched engraving, sepia ink, one crimson accent, no text.
3. Cut out the subject, keep a white border, and place it in a `.sticker` or as a media card.
4. Record the source, the model, and the prompt in `assets/logos/SOURCES.md`.

Never generate a real person's portrait or a product mark.

## Photos

A real photo appears as a tilted sticker with a white border and a small caption, never full frame. Use a scene's `media` key for one photo per scene; the kit drops it in with `sticker()`. Prefer Wikimedia Commons photos with a license that allows reuse, and credit the author and license.

```json
{"id": "lab", "in": "cut", "at": {"sentence": 3, "word": "Google"},
 "media": {"file": "assets/img/lab.jpg", "sha256": "<hash>"}}
```

## Logos

Product marks appear as white cards with the mark and the name. Take marks from the official source only.
