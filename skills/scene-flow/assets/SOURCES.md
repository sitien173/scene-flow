# Bundled Asset Sources

Assets in `assets/` are shared across projects. `scripts/new-project.py` copies them into each new project.
The neon3d theme uses Be Vietnam Pro. The toon3d theme uses Be Vietnam Pro. The macro3d theme uses Montserrat and Exo 2.
No logo ships. No sound file ships except the macro3d music bed and boom and the papercraft paper foley listed below. Each project records its own source material (snapshots, clips, logos) in `assets/logos/SOURCES.md`, and the credits of its sounds in `.media/audio/sfx/CREDITS.md`.

## Fonts: `assets/fonts/`

- **Be Vietnam Pro:** from Google Fonts via Fontsource, split into latin / latin-ext / vietnamese subsets, woff2, weights 600, 700, and 800. Files: `BeVietnamPro-{latin,latin-ext,vietnamese}-{600,700,800}.woff2`. SIL Open Font License 1.1: [fonts/BeVietnamPro-OFL.txt](fonts/BeVietnamPro-OFL.txt).

## Icons

Icons in `template/parts/head.part` come from [Lucide](https://lucide.dev) (ISC license). Custom icons for PDF, laptop, teacup were drawn specifically for this project.

## Vendored GSAP

`vendor/gsap/gsap.min.js` was copied byte-identically from `dist/gsap.min.js` in the GSAP `3.14.2` npm tarball (`https://registry.npmjs.org/gsap/-/gsap-3.14.2.tgz`), so renders load it from the project instead of a CDN. GSAP ships under the Standard "No Charge" GSAP License (`https://gsap.com/standard-license`), which allows use and reproduction on websites and web apps and forbids use in no-code visual animation builders that compete with Webflow. The file keeps its licence header unaltered, as the licence requires.

## Vendored Three.js loader addons

`GLTFLoader.js`, `BufferGeometryUtils.js`, and `SkeletonUtils.js` were copied byte-identically from the Three.js `0.187.0` npm tarball (`https://registry.npmjs.org/three/-/three-0.187.0.tgz`). The package's MIT licence is `assets/vendor/three/LICENSE`.

For the neon3d theme, `addons/postprocessing/EffectComposer.js`, `Pass.js`, `RenderPass.js`, `ShaderPass.js`, `MaskPass.js`, `UnrealBloomPass.js`, `OutputPass.js` and `addons/shaders/CopyShader.js`, `LuminosityHighPassShader.js`, `OutputShader.js` were copied byte-identically from the same tarball's `examples/jsm/` folder.

## Launch kit: `assets/launch/`

`assets/launch/kit/` is original code written for this project: the camera, seams, effects, and frame layout of the launch theme. `glb.js` and `frame.js` are copied from the project's own 3D kits. The kit holds no images, fonts, or sounds; it uses Be Vietnam Pro above and the Lucide icons in `head.part`. The sample model `template/themes/launch/vignettes/laptop-mockup/` is original code that draws a laptop in CSS; its `preview.png` is a snapshot of the sample project. No file, frame, or sound from the reference video ships.

## Chatflow kit: `assets/chatflow/`

`assets/chatflow/kit/` is original code written for this project: the seams, camera, pointer, diagram, app, text, and end card effects of the chatflow theme. `glb.js` and `frame.js` are copied from the project's own 3D kits. The kit holds no images, fonts, or sounds; it uses Be Vietnam Pro above and the Lucide icons in `head.part`. The sample's cards, apps, and diagrams in `template/themes/chatflow/` are original markup drawn in CSS and SVG. No file, frame, sound, wording, or logo from the reference video ships.

## Macro3d kit, fonts, and sounds: `assets/macro3d/`

`assets/macro3d/kit/` is original code written for this project: the look, camera moves, transitions, effects, and overlays of the macro3d theme. `glb.js` and `frame.js` are copied from the project's own 3D kits. The sample models in `template/themes/macro3d/vignettes/` are original code. No frame, wording, or logo from the reference video ships.

Fonts, woff2 files split into latin, latin-ext, and vietnamese subsets, copied from the Fontsource npm packages. Both are under the SIL Open Font License 1.1, and the licence file travels with the fonts:

| Files | Source | Licence | Licence SHA-256 |
|---|---|---|---|
| `fonts/Montserrat-{latin,latin-ext,vietnamese}-{600,700,800}.woff2` | `@fontsource/montserrat@5.3.0` | [fonts/Montserrat-OFL.txt](macro3d/fonts/Montserrat-OFL.txt) | `f429f739351287574c0c3175a9222bb3e49c7cad3f568a04f2c08d74c107724e` |
| `fonts/Exo2-{latin,latin-ext,vietnamese}-{600,700}.woff2` | `@fontsource/exo-2@5.3.0` | [fonts/Exo2-OFL.txt](macro3d/fonts/Exo2-OFL.txt) | `7644b74e07215f62af4ebbfcf2b0f06a428d70d32c41e751fba93763a683c3f5` |

| File | Made from | Leak check | SHA-256 |
|---|---|---|---|
| `audio/bed.mp3` | The separated music stem, 56.7 s, unchanged in length | Coherence with the separated voice from 300 to 3000 Hz: median 0.034 against 0.013 for a shifted null and 0.969 for the original mix; least-squares voice gain in the music: -43.0 dB | `0b34709aaee2cc23d796b364cd8d922a431bca5563e3c0d56b82a9a15151b806` |
| `audio/sfx-boom.mp3` | The separated effects stem from 49.25 s for 1.40 s, low-passed at 150 Hz and high-passed at 25 Hz, with fades | From 300 to 3000 Hz: -86.1 dB against -27.1 dB for the voice, coherence 0.001; above 3000 Hz: -103.1 dB | `eaa9c36374022fb5a78bba2355b5e411c36c5fe46de73635350ff21c3a3ec0ea` |

The full effects stem does not ship, because its transcript showed sibilance from the narration.

## Papercraft kit and sounds: `assets/papercraft/`

`assets/papercraft/kit/paperkit-2d.js`, `paperkit-3d.js`, and `paper-motion.js` come from `skills/papercraft/assets/lib/` of xikhar/papercraft at commit `30e9aaff8aa244e2237f3ea8921952dcd2e8cda8`, MIT License, Copyright (c) 2026 Shikhar. The licence is `assets/papercraft/LICENSE`. `THIRD_PARTY_NOTICES.md` lists the three-line change in `paperkit-2d.js`. `index.js`, `flap.js`, and `fx.js` are original code written for this project. `frame.js` is copied from the project's own 3D kits. The sample world and vignettes in `template/themes/papercraft/vignettes/` are original code.

`scripts/paper-foley.mjs` rendered the three sounds once from the bundled skill's `assets/lib/paper-sound.js`, MIT, with fixed seeds. No recording or third-party sound is in them.

| File | Made from | SHA-256 |
|---|---|---|
| `audio/sfx-flap.mp3` | One rising flap, size 0.6, warm preset | `cc7c036a926a32a8eb0abecf68431230d722983e5f60de75f72537673cdd11cd` |
| `audio/sfx-slap.mp3` | One folding flap, size 0.7, warm preset | `b4b9f1aac68495fc3494ef80d136afed8db124f183cd6b848555c75e334cdb6e` |
| `audio/sfx-rustle.mp3` | Four small flaps within 0.27 s, warm preset | `7c4d93cec03ec03c32c67608c731d0506be6007fe1211da80016f5b46439196c` |

## Stickman assets: `assets/stickman/`

Code-drawn SVG art for the stickman theme. No image file, character likeness, or third-party artwork is used.

| File | Source | Notes | SHA-256 |
|---|---|---|---|
| `assets/stickman/kit.js` | Ported from [`skills/directing-stickman-videos/scripts/b5-art-kit.cjs`](https://github.com/kaomei/stickman-video-director/blob/7e6dd4241a73abc1e97341136c36cbff73c22458/skills/directing-stickman-videos/scripts/b5-art-kit.cjs), kaomei/stickman-video-director commit `7e6dd4241a73abc1e97341136c36cbff73c22458` | MIT License. The drawing functions are unchanged; the CommonJS export became `window.SK`, and `SK.fill` was added to draw `[data-art]` slots. | `7d79436c3deceb0d6eb4888c9b194ed56548aba8c4b3c1d6b0e84237d9356e11` |
| `assets/stickman/LICENSE` | Upstream root `LICENSE` at the same commit | The MIT notice that must travel with `kit.js` | `39db520f9483ddb84418c21d59547f39da00083bf2dae1039166299d64f715c3` |
