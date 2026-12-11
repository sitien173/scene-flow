#!/usr/bin/env node
// Tests the glb.ts of the neon3d and toon3d kits against a tiny GLB built here: one cached load per URL, clip-name errors that
// name the model and the vignette, clones, and clip poses that match after seeking a, b, a.
// It loads kit/glb.ts as it is, with three 0.187.0, react, and remotion from npm. The first run installs them into a
// temporary folder with npm, so it needs the network or a warm npm cache. Set SF_GLB_DEPS to a folder that holds
// node_modules with those packages to skip the install. Node 22.18 or newer runs the .ts file without a flag.
import { registerHooks } from "node:module";
import { createServer } from "node:http";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import assert from "node:assert/strict";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const kitPath = theme => join(ROOT, "skills", "scene-flow", "template", "themes", theme, "src", "theme", "kit", "glb.ts");
const PACKAGES = ["three@0.187.0", "react@19.3.1", "remotion@4.0.549", "react-test-renderer@19.3.1"];

let scratch;
let deps = process.env.SF_GLB_DEPS;
if (!deps) {
  scratch = mkdtempSync(join(tmpdir(), "sf-glb-test-"));
  deps = scratch;
  execFileSync(process.platform === "win32" ? "npm.cmd" : "npm",
    ["install", "--prefix", scratch, "--no-audit", "--no-fund", "--ignore-scripts", "--no-save", ...PACKAGES],
    { stdio: ["ignore", "ignore", "inherit"], shell: process.platform === "win32" });
}
// A bare import in the kit resolves from the folder that holds the npm packages, not from this repository.
const parentURL = pathToFileURL(join(deps, "noop.mjs")).href;
registerHooks({
  resolve(specifier, context, next) {
    const bare = !/^(\.|\/|node:|file:|data:)/.test(specifier);
    return next(specifier, bare ? { ...context, parentURL } : context);
  },
});

// FileLoader reports progress with a browser-only event class.
globalThis.ProgressEvent ??= class extends Event {
  constructor(type, init = {}) { super(type); Object.assign(this, init); }
};

// Scene 0 (the default) holds one triangle under node "Box", a points object "Dots", and a line "Strip". Scene 1 holds the
// camera node "Cam". Clip "Move" slides Box from x = 0 to x = 2 over 1 s.
function makeGlb() {
  const floats = [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 2, 0, 0];
  const bin = Buffer.alloc(floats.length * 4);
  floats.forEach((v, i) => bin.writeFloatLE(v, i * 4));
  const gltf = {
    asset: { version: "2.0" },
    scene: 0,
    scenes: [{ nodes: [0, 1, 2] }, { nodes: [3] }],
    cameras: [{ type: "perspective", perspective: { yfov: 0.8, znear: 0.1, zfar: 50 } }],
    nodes: [{ name: "Box", mesh: 0 }, { name: "Dots", mesh: 1 }, { name: "Strip", mesh: 2 }, { name: "Cam", camera: 0 }],
    meshes: [
      { primitives: [{ attributes: { POSITION: 0 } }] },
      { primitives: [{ attributes: { POSITION: 0 }, mode: 0 }] },
      { primitives: [{ attributes: { POSITION: 0 }, mode: 1 }] },
    ],
    buffers: [{ byteLength: bin.length }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: 36 },
      { buffer: 0, byteOffset: 36, byteLength: 8 },
      { buffer: 0, byteOffset: 44, byteLength: 24 },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: "VEC3", min: [0, 0, 0], max: [1, 1, 0] },
      { bufferView: 1, componentType: 5126, count: 2, type: "SCALAR", min: [0], max: [1] },
      { bufferView: 2, componentType: 5126, count: 2, type: "VEC3" },
    ],
    animations: [{
      name: "Move",
      samplers: [{ input: 1, output: 2, interpolation: "LINEAR" }],
      channels: [{ sampler: 0, target: { node: 0, path: "translation" } }],
    }],
  };
  let json = Buffer.from(JSON.stringify(gltf));
  json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)]);
  const header = Buffer.alloc(12);
  header.write("glTF", 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + 8 + json.length + 8 + bin.length, 8);
  const chunk = (type, data) => {
    const head = Buffer.alloc(8);
    head.writeUInt32LE(data.length, 0);
    head.writeUInt32LE(type, 4);
    return Buffer.concat([head, data]);
  };
  return Buffer.concat([header, chunk(0x4e4f534a, json), chunk(0x004e4942, bin)]);
}

const glb = makeGlb();
let requests = 0;
const requested = [];
// A URL with "missing" in it is answered with a 404 only when the test calls failMissing(), so a test can unmount first.
const waiting = [];
const failMissing = async () => {
  for (let i = 0; i < 250 && !waiting.length; i++) await new Promise((ok) => setTimeout(ok, 20));
  for (const res of waiting.splice(0)) res.writeHead(404).end("not found");
};
const server = createServer((req, res) => {
  requests++;
  requested.push(req.url);
  if (req.url.includes("missing")) { waiting.push(res); return; }
  res.writeHead(200, { "Content-Type": "model/gltf-binary", "Content-Length": glb.length }).end(glb);
});
await new Promise(ok => server.listen(0, "127.0.0.1", ok));
const base = "http://127.0.0.1:" + server.address().port + "/";

try {
  for (const theme of ["neon3d", "toon3d"]) {
    const kit = await import(pathToFileURL(kitPath(theme)).href);
    assert.equal(typeof kit.useGlb, "function", theme + ": glb.ts exports useGlb");
    const url = base + theme + "/box.glb";
    const before = requests;
    const first = kit.loadGlb(url);
    assert.equal(kit.loadGlb(url), first, theme + ": loadGlb must return one cached promise per URL");
    const gltf = await first;
    assert.equal(requests - before, 1, theme + ": loadGlb must fetch each URL once");

    const names = gltf.animations.map(a => a.name);
    assert.deepEqual(names, ["Move"], theme + ": fixture clips");
    kit.validateClip("box.glb", "Move", "v1", names);
    assert.throws(() => kit.validateClip("box.glb", "Jump", "v1", names),
      e => e.message.includes("box.glb") && e.message.includes("v1") && e.message.includes("Jump"),
      theme + ": validateClip must name the model, the vignette, and the clip");

    const a = kit.cloneGlb(gltf);
    const b = kit.cloneGlb(gltf);
    assert.notEqual(a, b);
    assert.ok(a.getObjectByName("Box") && b.getObjectByName("Box"), theme + ": clones keep their nodes");

    const box = a.getObjectByName("Box");
    const anim = kit.clipPose(a, gltf, "Move");
    anim.pose(0.25);
    const x1 = box.position.x;
    anim.pose(0.8);
    const x2 = box.position.x;
    anim.pose(0.25);
    assert.ok(Math.abs(x1 - 0.5) < 1e-5, theme + ": pose(0.25) puts Box at x = 0.5, got " + x1);
    assert.ok(Math.abs(x2 - 1.6) < 1e-5, theme + ": pose(0.8) puts Box at x = 1.6, got " + x2);
    assert.equal(box.position.x, x1, theme + ": seeking 0.25, 0.8, 0.25 must give the same pose");
    assert.throws(() => kit.clipPose(b, gltf, "Jump"), /Jump/, theme + ": clipPose must reject an unknown clip");

    // Two consumers of one cached load must not see each other's changes.
    const one = kit.isolateGlb(gltf);
    const two = kit.isolateGlb(gltf);
    assert.notEqual(one.scene, two.scene, theme + ": each consumer gets its own scene");
    const m1 = one.scene.getObjectByName("Box");
    const m2 = two.scene.getObjectByName("Box");
    const src = gltf.scene.getObjectByName("Box");
    assert.notEqual(m1.material, m2.material, theme + ": each consumer gets its own materials");
    assert.equal(m1.geometry, src.geometry, theme + ": geometry stays shared with the cache");
    m1.material.color.set(0xff0000);
    m1.visible = false;
    m1.position.x = 9;
    assert.notEqual(m2.material.color.getHex(), 0xff0000, theme + ": a material change in one consumer must not reach another");
    assert.notEqual(src.material.color.getHex(), 0xff0000, theme + ": a material change must not reach the cache");
    assert.equal(m2.visible, true, theme + ": visibility is per consumer");
    assert.equal(m2.position.x, 0, theme + ": transforms are per consumer");
    assert.equal(src.position.x, 0, theme + ": the cached scene keeps its transforms");
    const posed = kit.clipPose(one.scene, gltf, "Move");
    posed.pose(0.5);
    assert.equal(m2.position.x, 0, theme + ": posing one consumer must not move another");
    assert.equal(kit.loadGlb(url), first, theme + ": isolating copies must not replace the cached load");
    kit.disposeGlbClone(one.scene);

    // A project asset path resolves through staticFile(), so it loads from the static base and not the page URL.
    // The test page is the server origin: a fetch of a root-relative path goes to that origin, as in a browser.
    // The browser globals stay set for the whole block, so both path forms see the same static base.
    assert.equal(kit.resolveGlbUrl(url), url, theme + ": an absolute http URL stays as it is");
    const RealRequest = globalThis.Request;
    globalThis.Request = class extends RealRequest {
      constructor(input, init) { super(typeof input === "string" && input.startsWith("/") ? base.slice(0, -1) + input : input, init); }
    };
    globalThis.window = { remotion_staticBase: "/static", remotion_delayRenderHandles: [], remotion_delayRenderTimeouts: {} };
    try {
      assert.equal(kit.resolveGlbUrl("models/box.glb"), "/static/models/box.glb", theme + ": a bare project path must resolve through staticFile");
      assert.equal(kit.resolveGlbUrl("/static/models/box.glb"), "/static/models/box.glb", theme + ": a URL under the static base must stay as it is");
      assert.equal(kit.resolveGlbUrl("data:model/gltf-binary;base64,AA=="), "data:model/gltf-binary;base64,AA==", theme + ": a data URL must stay as it is");
      assert.equal(kit.resolveGlbUrl("blob:http://x/1"), "blob:http://x/1", theme + ": a blob URL must stay as it is");
      const relative = kit.loadGlb("models/box.glb");
      assert.equal(kit.loadGlb("/static/models/box.glb"), relative, theme + ": both path forms share one cache entry");
      const loaded = await relative;
      assert.equal(loaded.animations.length, 1, theme + ": relative path must load");
      assert.ok(requested.includes("/static/models/box.glb"), theme + ": the request goes to the static base, got " + requested.join(", "));

      // Isolation of every renderable, every scene, and the cameras.
      assert.equal(loaded.scenes.length, 2, theme + ": fixture has 2 scenes");
      assert.equal(loaded.cameras.length, 1, theme + ": fixture has 1 camera");
      const own = kit.isolateGlb(loaded);
      const other = kit.isolateGlb(loaded);
      assert.equal(own.scenes.length, 2, theme + ": every scene is copied");
      assert.equal(own.scene, own.scenes[0], theme + ": scene is the copy of the default scene");
      assert.notEqual(own.scene, loaded.scene, theme + ": scene is not the cached scene");
      assert.notEqual(own.scenes[1], loaded.scenes[1], theme + ": a non-default scene is copied");
      assert.equal(own.cameras.length, 1, theme + ": cameras are kept");
      assert.notEqual(own.cameras[0], loaded.cameras[0], theme + ": the camera is not the cached camera");
      assert.notEqual(own.cameras[0], other.cameras[0], theme + ": each consumer gets its own camera");
      assert.equal(own.scenes[1].getObjectByName("Cam"), own.cameras[0], theme + ": the camera sits in the copied scene");
      assert.notEqual(own.cameras, loaded.cameras, theme + ": the cameras array is not shared");
      own.cameras[0].position.x = 5;
      assert.equal(loaded.cameras[0].position.x, 0, theme + ": moving a copied camera must not move the cached one");
      assert.equal(other.cameras[0].position.x, 0, theme + ": moving a copied camera must not move another copy");
      for (const name of ["Box", "Dots", "Strip"]) {
        const mine = own.scene.getObjectByName(name);
        const theirs = other.scene.getObjectByName(name);
        const cached = loaded.scene.getObjectByName(name);
        assert.ok(mine && theirs && cached, theme + ": " + name + " exists in every copy");
        assert.notEqual(mine.material, theirs.material, theme + ": " + name + " gets its own material");
        assert.notEqual(mine.material, cached.material, theme + ": " + name + " does not share the cached material");
        assert.equal(mine.geometry, cached.geometry, theme + ": " + name + " keeps the shared geometry");
      }
      assert.ok(own.scene.getObjectByName("Dots").isPoints && own.scene.getObjectByName("Strip").isLine, theme + ": fixture has a points object and a line");

      // Cleanup frees the copy: materials, bone textures, and instance buffers. Geometry and textures stay.
      let disposed = 0;
      for (const name of ["Box", "Dots", "Strip"]) {
        own.scene.getObjectByName(name).material.addEventListener("dispose", () => disposed++);
      }
      let geometryDisposed = false;
      loaded.scene.getObjectByName("Box").geometry.addEventListener("dispose", () => { geometryDisposed = true; });
      kit.disposeGlb(own);
      assert.equal(disposed, 3, theme + ": disposeGlb frees the material of every renderable");
      assert.equal(geometryDisposed, false, theme + ": disposeGlb must not free a cached geometry");
    } finally {
      globalThis.Request = RealRequest;
    }

    // A copy of a skinned mesh and an instanced mesh frees its own bone texture and instance buffer.
    {
      const THREE = await import("three");
      const bone = new THREE.Bone();
      const skinned = new THREE.SkinnedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
      skinned.add(bone);
      skinned.bind(new THREE.Skeleton([bone]));
      const instanced = new THREE.InstancedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial(), 2);
      const scene = new THREE.Group();
      scene.add(skinned, instanced);
      const fake = { scene, scenes: [scene], cameras: [], animations: [], asset: {}, parser: {}, userData: {} };
      const mine = kit.isolateGlb(fake);
      const sk = mine.scene.children[0];
      const im = mine.scene.children[1];
      assert.notEqual(sk.skeleton, skinned.skeleton, theme + ": a skinned copy gets its own skeleton");
      assert.notEqual(sk.material, skinned.material, theme + ": a skinned copy gets its own material");
      assert.notEqual(im.material, instanced.material, theme + ": an instanced copy gets its own material");
      assert.notEqual(im.instanceMatrix, instanced.instanceMatrix, theme + ": an instanced copy gets its own instance buffer");
      let skeletonDisposed = 0;
      let instancesDisposed = 0;
      let sourceDisposed = 0;
      sk.skeleton.dispose = () => { skeletonDisposed++; };
      im.addEventListener("dispose", () => { instancesDisposed++; });
      instanced.addEventListener("dispose", () => { sourceDisposed++; });
      kit.disposeGlb(mine);
      assert.equal(skeletonDisposed, 1, theme + ": disposeGlb frees the skeleton of a copy");
      assert.equal(instancesDisposed, 1, theme + ": disposeGlb frees the instance buffers of a copy");
      assert.equal(sourceDisposed, 0, theme + ": disposeGlb must not free the cached instanced mesh");
    }

    // One delayRender() hold per mount: re-renders never open another, release closes it once, unmount closes it.
    {
      const React = (await import("react")).default;
      const TestRenderer = (await import("react-test-renderer")).default;
      globalThis.IS_REACT_ACT_ENVIRONMENT = true;
      globalThis.window = { remotion_delayRenderHandles: [], remotion_delayRenderTimeouts: {} };
      const open = () => globalThis.window.remotion_delayRenderHandles.length;
      let release;
      const Probe = ({ n }) => { release = kit.useRenderHold("probe " + n); return null; };
      let tree;
      await TestRenderer.act(async () => { tree = TestRenderer.create(React.createElement(Probe, { n: 0 })); });
      assert.equal(open(), 1, theme + ": mounting opens one hold");
      for (const n of [1, 2, 3]) {
        await TestRenderer.act(async () => { tree.update(React.createElement(Probe, { n })); });
      }
      assert.equal(open(), 1, theme + ": a re-render must not open another hold");
      await TestRenderer.act(async () => { release(); });
      assert.equal(open(), 0, theme + ": release closes the hold");
      for (const n of [4, 5]) {
        await TestRenderer.act(async () => { tree.update(React.createElement(Probe, { n })); });
      }
      assert.equal(open(), 0, theme + ": a re-render after release must not open a hold");
      await TestRenderer.act(async () => { tree.unmount(); });
      assert.equal(open(), 0, theme + ": unmount leaves no hold");
      await TestRenderer.act(async () => { tree = TestRenderer.create(React.createElement(Probe, { n: 6 })); });
      assert.equal(open(), 1, theme + ": a second mount opens one hold");
      await TestRenderer.act(async () => { tree.unmount(); });
      assert.equal(open(), 0, theme + ": unmount closes a hold that was not released");
    }

    // A render that React abandons never commits. A sibling that suspends on the first mount discards the render of the
    // hold owner, and that render must leave no hold open. After the sibling resolves, the owner mounts and holds once.
    {
      const React = (await import("react")).default;
      const TestRenderer = (await import("react-test-renderer")).default;
      const open = () => globalThis.window.remotion_delayRenderHandles.length;
      let release;
      const Owner = () => { release = kit.useRenderHold("owner"); return null; };
      let ready = false;
      let resolveSibling;
      const sibling = new Promise((ok) => { resolveSibling = ok; }).then(() => { ready = true; });
      const Sibling = () => { if (!ready) throw sibling; return null; };
      let tree;
      await TestRenderer.act(async () => {
        tree = TestRenderer.create(React.createElement(React.Suspense, { fallback: null },
          React.createElement(Owner), React.createElement(Sibling)));
      });
      assert.equal(open(), 0, theme + ": a render that suspends and never commits must leave no hold open");
      await TestRenderer.act(async () => { resolveSibling(); await sibling; });
      assert.equal(open(), 1, theme + ": after the sibling resolves, the committed owner holds once");
      await TestRenderer.act(async () => { tree.unmount(); });
      assert.equal(open(), 0, theme + ": after unmount no hold stays open");
      await TestRenderer.act(async () => { release(); });
      assert.equal(open(), 0, theme + ": release after unmount opens nothing and does not throw");
    }
    // A load that fails after its caller unmounted must close its hold once, must not cancel the render, and must not
    // leave an unhandled rejection. A caller that still waits gets an error that names the model and the vignette.
    {
      const React = (await import("react")).default;
      const TestRenderer = (await import("react-test-renderer")).default;
      const open = () => globalThis.window.remotion_delayRenderHandles.length;
      const unhandled = [];
      const onUnhandled = (e) => unhandled.push(e);
      process.on("unhandledRejection", onUnhandled);
      const Loader = ({ url, vignette }) => { kit.useGlb(url, vignette); return null; };
      class Boundary extends React.Component {
        constructor(p) { super(p); this.state = { error: null }; }
        static getDerivedStateFromError(error) { return { error }; }
        render() { return this.state.error ? React.createElement("failed", { message: this.state.error.message }) : this.props.children; }
      }
      const base0 = open();
      // Waits for a condition instead of a fixed time, because the answer of a failed fetch takes a varying time.
      const until = async (done) => {
        for (let i = 0; i < 250 && !done(); i++) {
          await TestRenderer.act(async () => { await new Promise((ok) => setTimeout(ok, 20)); });
        }
      };
      let tree;
      await TestRenderer.act(async () => {
        tree = TestRenderer.create(React.createElement(React.Suspense, { fallback: null },
          React.createElement(Loader, { url: base + theme + "/missing-a.glb", vignette: "gone" })));
      });
      assert.equal(open(), base0 + 1, theme + ": a pending load holds the render");
      await TestRenderer.act(async () => { tree.unmount(); });
      await failMissing();
      await until(() => open() === base0);
      await new Promise((ok) => setTimeout(ok, 100));
      assert.equal(open(), base0, theme + ": a failed load must close its hold once, got " + open());
      assert.equal(globalThis.window.remotion_cancelledError, undefined, theme + ": a failed load of an unmounted caller must not cancel the render");
      assert.deepEqual(unhandled.map(String), [], theme + ": a failed load must leave no unhandled rejection");

      await TestRenderer.act(async () => {
        tree = TestRenderer.create(React.createElement(Boundary, null, React.createElement(React.Suspense, { fallback: null },
          React.createElement(Loader, { url: base + theme + "/missing-b.glb", vignette: "stay" }))));
      });
      await failMissing();
      await until(() => tree.root.findAllByType("failed").length > 0);
      const failed = tree.root.findAllByType("failed");
      assert.equal(failed.length, 1, theme + ": a mounted caller must get the error");
      assert.ok(failed[0].props.message.includes("stay") && failed[0].props.message.includes("missing-b.glb"),
        theme + ": the error names the vignette and the model, got " + failed[0].props.message);
      assert.equal(open(), base0, theme + ": the hold is closed after a failure that a caller received");
      await TestRenderer.act(async () => { tree.unmount(); });
      process.off("unhandledRejection", onUnhandled);
    }
    delete globalThis.window;
    console.log(theme + " glb.ts ok");
  }
} finally {
  server.close();
  if (scratch) rmSync(scratch, { recursive: true, force: true });
}
