# Footage and assets

Use author-supplied material first, then licensed or public-domain sources. Record each source and license, and credit photos in the post description, as the reference does.

## Illustrations

The reference draws its objects as engraved, cross-hatched illustrations in sepia ink with crimson accents, cut out with a white sticker border: a person at a desk, an engine, a paper, a crowd of people, a landmark. They are content of one video, so the kit ships none. For an episode:

1. Ask the author for drawings, or generate them with the project's image route in `skills/scene-flow/scripts/gen-media.py` when the author allows generated art.
2. Ask for one subject on a plain white background, cross-hatched engraving, sepia ink, one crimson accent, no text.
3. Cut out the subject, keep a white border, and place it in a `.sticker` or as a media card.
4. Record the source, the model, and the prompt in `assets/logos/SOURCES.md`.

Never generate a real person's portrait or a product mark.

## Photos and clips

A real photo appears as a tilted sticker with a white border, never full frame. Use a scene's `media` key for one
photo or one muted clip per scene; the kit drops it in with `sticker()` on the scene's start. Prefer Wikimedia
Commons photos with a license that allows reuse, and credit the author and license.

1. Put the file under `assets/` and add the scene to `cues.json` with the file's sha256. A clip also takes
   `from`, the second of the clip where the scene starts; a photo takes no `from`.

   ```json
   {"id": "lab", "in": "cut", "at": {"sentence": 3, "word": "Google"},
    "media": {"file": "assets/img/lab.jpg", "sha256": "<hash>"}}
   ```

2. Add the scene to `parts/scenes.part` with exactly one `@@media:<id>@@` slot. `build.py` replaces the slot
   with an `<img class="media">` or a timed `<video class="clip media">`. A video must not sit inside a timed
   element, so the media scene has class `scene` and no `clip`, start or duration:

   ```html
   <div class="scene" id="sc-lab">
     <div class="wrap" id="w-lab">@@media:lab@@<div class="veil"></div><div class="veil mul"></div></div>
   </div>
   ```

3. Add the scene's seams to the `SEAMS` table in `timeline.js`, as for any other scene.

In 9:16 a media scene uses the `mid` caption band, under the card; `build.py` sets it and rejects `top`. In
16:9 the scene takes no `band`. `build.py` errors: `invalid media`, `missing media`, `media hash mismatch`,
`media too short`, `needs band mid`, and `missing media slot` when `scenes.part` lacks exactly one
`@@media:<id>@@` for the scene.

## Logos

Product marks appear as white cards with the mark and the name. Take marks from the official source only.
