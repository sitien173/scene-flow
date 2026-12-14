# Models and assets

Use the sample models as a starting point or replace them with original or licensed assets. Find reusable neon models in `<channel>/library/neon3d/<model>/` and copy the folder into `vignettes/<model>/`; never import the library copy. Do not use a toon3d library model: its kit is incompatible. Save a new or changed model to the channel library only with the author's agreement. Record asset sources and permissions in the project.

Each kebab-case model folder contains `<model>.js`, `model.json`, `preview.png`, and an optional GLB. The metadata names `name`, `theme` (`neon3d`), `kind`, `factory`, `glb`, `clips`, `opts`, and `scene_flow_version`. Colour options name palette roles. Export a factory `factory(kit, opts = {})` that returns `group`, `hero`, and `update(t, state)`; add `portal()` when the model provides a fly target. Take dependencies from `kit`, not kit imports, and make updates safe for out-of-order seeks. Use `kit.neon()` for bodies, `kit.glow()` for emissive details, and `kit.halo()` for ground light. Never use `kit.toon` or `kit.ink`.

For GLB, use `kit.loadGlb`, `kit.cloneGlb`, and `kit.clipPose`; pose clips from time in `update`. The build rejects Draco, meshopt and KTX2. Import model factories from their project folders in vignette modules, not in `vignettes.json`.
