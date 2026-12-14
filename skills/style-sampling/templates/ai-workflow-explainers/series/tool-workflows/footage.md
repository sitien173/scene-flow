# Footage and assets

Use author-supplied material first, then licensed official or stock sources. Record each source and license. Do not invent product marks; use official assets when permitted. Avoid real people or hands in procedural scenes unless the author supplies the asset.

## Media cards: talking heads, live action, and AI footage

A scene may show one media card: the author's talking head, live-action b-roll, AI-generated clip, screen
recording, or still. The look comes from reference video 01 of `@ayaichonguoidilam` (2026-11-21), at 8 to 14 s
and 46 to 48 s. The card is a 16:9 rounded frame with the tile shadow, class `.media`, which holds its size and
place above the mid band. On its scene's start it slides in from the right, tilted, a little enlarged, and blurred,
then settles. The `MEDIA` list in `timeline.js` plays this entry. The seam blurs the card out with its scene. The
entry was read by eye from 15 fps frames, not measured per pixel. The caption reads under the card in the mid band,
as in the reference.

```json
{"id": "talk", "in": "slide", "at": {"sentence": 3, "word": "Tên"},
 "media": {"file": "assets/video/talk.mp4", "sha256": "<hash>", "from": 1.5}}
```

| Key | Meaning |
|---|---|
| `file` | Path under `assets/`. `.png`, `.jpg`, `.jpeg` and `.webp` are stills; any other file is a muted video. |
| `sha256` | The file's SHA-256. A swapped file fails the build, and the message prints the actual hash. |
| `from` | Videos only. Second inside the clip where the scene starts. Default `0`. |

A media scene defaults to `band` `mid`; `top` fails with `needs band mid`. Its markup in `scenes.part` is an
untimed scene, because a video must not sit inside a timed element. `build.py` fills the slot with a timed
`<video class="clip media">` or an `<img class="media">`:

```html
<div class="scene" id="sc-talk">
  <div class="wrap" id="w-talk">@@media:talk@@</div>
</div>
```

Use landscape footage. The card is cover-fit, so a vertical clip loses its top and bottom. The video plays muted; the voiceover stays the only voice track.

`build.py` errors: `invalid media`, `missing media`, `media hash mismatch`, `media too short`, and
`missing media slot` when `scenes.part` lacks exactly one `@@media:<id>@@` for the scene.


## Original assets and what this template does not use

Cleanui uses only redistributable or original assets. Every file is listed in
`skills/scene-flow/assets/SOURCES.md`.

- Mascot: an original teal squircle with two dot eyes and a smile. `stage.part` draws it inline, so `mascot` and
  `face` colour it.
- Starburst: an original six-ray accent. `stage.part` draws it inline, so `accent` colours it.
- Product marks: the project's `assets/logos/` (Claude and OpenAI), from the official source, through the
  `mk-claude` and `mk-openai` symbols in `head.part`, used under style.md section 6.

Not used: any character, mascot, or hoodie from the reference video, any third-party app or site
screenshot, any stock photo, any footage or person from the reference videos, and the reference's music or
sound effects. Media cards hold only files the author supplies and may publish. Terminal and chat panels are
drawn in CSS. Screenshot slots stay empty until the author supplies an image.

