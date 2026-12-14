# Bundled Asset Sources

Assets in `assets/` are shared across projects. `skills/style-sampling/scripts/new-episode.py` copies them into each new project.
The Everyday Science and Tech Explainers templates use Be Vietnam Pro. The Paper Explainers template uses Noto Serif Display and Montserrat.
No logo or sound file ships. Each project records its own source material (snapshots, clips, logos) in `assets/logos/SOURCES.md`, and the credits of its sounds in `.media/audio/sfx/CREDITS.md`.

## Fonts: `assets/fonts/`

- **Be Vietnam Pro:** from Google Fonts via Fontsource, split into latin / latin-ext / vietnamese subsets, woff2, weights 600, 700, and 800. Files: `BeVietnamPro-{latin,latin-ext,vietnamese}-{600,700,800}.woff2`. SIL Open Font License 1.1: [fonts/BeVietnamPro-OFL.txt](fonts/BeVietnamPro-OFL.txt).
- **Noto Serif Display:** variable font (axes `wdth` 62.5 to 100 and `wght` 100 to 900), from `@fontsource-variable/noto-serif-display` 5.3.1 on npm, files `noto-serif-display-{latin,latin-ext,vietnamese}-standard-{normal,italic}.woff2`, renamed to `NotoSerifDisplay-{latin,latin-ext,vietnamese}-{normal,italic}.woff2`. SIL Open Font License 1.1: [fonts/NotoSerifDisplay-OFL.txt](fonts/NotoSerifDisplay-OFL.txt).
- **Montserrat:** weight 800, from `@fontsource/montserrat` 5.2.8 on npm, files `{latin,latin-ext,vietnamese}-800-normal.woff2`, renamed to `Montserrat-{latin,latin-ext,vietnamese}-800.woff2`. SIL Open Font License 1.1: [fonts/Montserrat-OFL.txt](fonts/Montserrat-OFL.txt).

## Icons

Icons in `template/parts/head.part` come from [Lucide](https://lucide.dev) (ISC license). Custom icons for PDF, laptop, teacup were drawn specifically for this project.

## Vendored GSAP

`vendor/gsap/gsap.min.js` was copied byte-identically from `dist/gsap.min.js` in the GSAP `3.14.2` npm tarball (`https://registry.npmjs.org/gsap/-/gsap-3.14.2.tgz`), so renders load it from the project instead of a CDN. GSAP ships under the Standard "No Charge" GSAP License (`https://gsap.com/standard-license`), which allows use and reproduction on websites and web apps and forbids use in no-code visual animation builders that compete with Webflow. The file keeps its licence header unaltered, as the licence requires.

## Vendored Three.js loader addons

`GLTFLoader.js`, `BufferGeometryUtils.js`, and `SkeletonUtils.js` were copied byte-identically from the Three.js `0.187.0` npm tarball (`https://registry.npmjs.org/three/-/three-0.187.0.tgz`). The package's MIT licence is `assets/vendor/three/LICENSE`.

`addons/postprocessing/EffectComposer.js`, `Pass.js`, `RenderPass.js`, `ShaderPass.js`, `MaskPass.js`, `UnrealBloomPass.js`, `OutputPass.js` and `addons/shaders/CopyShader.js`, `LuminosityHighPassShader.js`, `OutputShader.js` were copied byte-identically from the same tarball's `examples/jsm/` folder.

## Paper kit

The Paper Explainers kit, its circuit-trace tile, its pictograms and its demo diagrams are original project code, drawn after measurements of a reference video. They copy no reference artwork.

## Neon kit

The Tech Explainers neon kit and its sample models are original project code. The model previews are snapshots of the sample project.
