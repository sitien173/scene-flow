#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { findChrome, withChrome } from "./cdp.mjs";

const require = createRequire(import.meta.url);

// references/style.md §10 defines 16:9; its 9:16 baseline uses the shared
// platform safe zone documented in the vertical guide and cleanui Contracts.
const SAFE_ZONES = {
  "1080x1920": { left: 120, top: 288, right: 888, bottom: 1248, rail: { top: 840, right: 780 } },
  "1920x1080": { left: 160, top: 80, right: 1760, bottom: 900, subtitles: { top: 960, bottom: 1024 } },
};

export function runRemotion(args, stdio = "inherit") {
  // Invoke the same installed CLI directly on Windows, where npx is a .cmd shim.
  const npmArgs = ["--offline", "--no", "remotion", ...args];
  const cli = () => join(dirname(require.resolve("@remotion/cli/package.json")), "remotion-cli.js");
  const windows = process.platform === "win32";
  const result = spawnSync(windows ? process.execPath : "npx", windows ? [cli(), ...args] : npmArgs, {
    stdio, encoding: "utf8",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`remotion ${args[0]} failed${result.stderr ? ": " + result.stderr.trim() : ""}`);
  }
}

export async function loadProject() {
  const manifest = JSON.parse(readFileSync("src/manifest.json", "utf8"));
  if (manifest.version !== 1) throw new Error("expected src/manifest.json version 1; run build.py again");
  const { toFrames } = await import("../src/lib/time.ts");
  return { ...manifest, toFrame: (seconds) => toFrames(seconds, manifest.fps) };
}

export function readTimes(at, { toFrame, end }) {
  return at.split(",").map((value) => {
    const time = Number(value);
    if (!value.trim() || !Number.isFinite(time) || time < 0 || toFrame(time) >= toFrame(end)) {
      throw new Error(`invalid time "${value}"; choose a time within the composition`);
    }
    return time;
  });
}

// Use Remotion's localhost server for public assets and local video frame extraction.
export async function withComposition(project, chrome, measure) {
  const { RenderInternals } = require("@remotion/renderer");
  const dir = mkdtempSync(join(tmpdir(), "sf-check-"));
  let server;
  try {
    const bundle = join(dir, "bundle");
    runRemotion(["bundle", `--out-dir=${bundle}`, "--disable-git-source", "--log=error"], "pipe");
    server = await RenderInternals.prepareServer({
      webpackConfigOrServeUrl: bundle, remotionRoot: process.cwd(), indent: false,
      logLevel: "error", forceIPv4: true, sampleRate: 48000,
    });
    const origin = new URL(server.serveUrl).origin;
    await withChrome(chrome, async ({ command, on, waitFor, evaluate }) => {
      // Block off-origin requests before they go out, including those routed
      // through Remotion's local video proxy. Local and embedded media still work.
      await command("Fetch.enable");
      on("Fetch.requestPaused", ({ request, requestId }) => {
        const url = new URL(request.url);
        const source = URL.parse(url.searchParams.get("src"));
        const localProxy = !url.pathname.startsWith("/proxy") ||
          (source?.origin === origin && source.pathname.startsWith("/public/"));
        const allowed = url.origin === origin && localProxy || ["data:", "blob:"].includes(url.protocol);
        void (allowed ? command("Fetch.continueRequest", { requestId })
          : command("Fetch.failRequest", { requestId, errorReason: "BlockedByClient" })).catch(() => {});
      });
      await command("Emulation.setDeviceMetricsOverride", {
        width: project.width, height: project.height, deviceScaleFactor: 1, mobile: false,
      });
      const init = {
        remotion_puppeteerTimeout: 15000, remotion_inputProps: "{}", remotion_initialFrame: 0,
        remotion_attempt: 0, remotion_proxyPort: server.offthreadPort, remotion_isMainTab: true,
        remotion_audioEnabled: false, remotion_videoEnabled: true, remotion_sampleRate: 48000,
      };
      await command("Page.addScriptToEvaluateOnNewDocument", {
        source: `Object.assign(window, ${JSON.stringify(init)});
          window.process ??= {};
          window.process.env ??= {};
          window.process.env.NODE_ENV = "production";
          window.remotion_broadcastChannel = new BroadcastChannel("remotion-video-frame-extraction");
          window.addEventListener("error", (e) => { if (e.error) window.remotion_cancelledError = e.error.message; });`,
      });
      const loaded = waitFor("Page.loadEventFired");
      await command("Page.navigate", { url: server.serveUrl });
      await loaded;
      const ready = `(${waitUntilReady})()`;
      await evaluate(`window.remotion_setBundleMode({ type: "evaluation" }); ${ready}`);
      const composition = await evaluate('window.remotion_calculateComposition("main")');
      const config = { type: "composition", compositionName: "main",
        serializedResolvedPropsWithSchema: composition.serializedResolvedPropsWithCustomSchema };
      for (const key of ["width", "height", "fps", "durationInFrames", "defaultCodec", "defaultOutName",
        "defaultVideoImageFormat", "defaultPixelFormat", "defaultProResProfile", "defaultSampleRate"]) {
        config["composition" + key[0].toUpperCase() + key.slice(1)] = composition[key];
      }
      await evaluate(`window.remotion_setBundleMode(${JSON.stringify(config)}); ${ready}`);
      const seek = async (frame) => {
        await evaluate(`window.remotion_setFrame(${frame}, "main", 0); ${ready}`);
        await evaluate("document.fonts.ready.then(() => true)");
      };
      await measure({ seek, evaluate });
    }, ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-quic"]);
  } finally {
    try {
      await server?.closeServer(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
}

async function waitUntilReady() {
  // Give React a paint after changing bundle mode or seeking before checking delayRender handles.
  const nextPaint = () => new Promise((resolve) => requestAnimationFrame(resolve));
  await nextPaint();
  const end = performance.now() + 16000;
  while (performance.now() < end) {
    if (window.remotion_cancelledError) throw new Error(window.remotion_cancelledError);
    if (window.remotion_renderReady) return;
    await nextPaint();
  }
  throw new Error("Remotion frame did not become ready");
}

function measureFrame(zone, targets) {
  const errors = [];
  const root = document.querySelector("#video-container");
  const name = (el) => el.id ? "#" + el.id : el.tagName.toLowerCase() + " " + JSON.stringify(el.textContent.trim().slice(0, 60));
  const rectsOverlap = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  const outside = (r, bounds) => r.left < bounds.left - 1 || r.top < bounds.top - 1 ||
    r.right > bounds.right + 1 || r.bottom > bounds.bottom + 1;

  // Convert computed CSS colors, including modern color syntax, to sRGB.
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const colors = new Map();
  function rgba(color) {
    if (!colors.has(color)) {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      colors.set(color, Array.from(ctx.getImageData(0, 0, 1, 1).data, (n) => n / 255));
    }
    return colors.get(color);
  }
  const over = (color, background, alpha = color[3]) => background.map(
    (channel, i) => color[i] * alpha + channel * (1 - alpha),
  );
  const luminance = (rgb) => rgb.reduce((sum, c, i) => sum +
    [0.2126, 0.7152, 0.0722][i] * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), 0);

  const chain = (el) => {
    const layers = [];
    for (let node = el; node; node = node.parentElement) layers.push([node, getComputedStyle(node)]);
    return layers;
  };
  const opacity = (layers) => layers.reduce((value, [, style]) => value * Number(style.opacity), 1);
  function contrast(layers, color) {
    let background = [0, 0, 0];
    let flat = true;
    for (const [, style] of [...layers].reverse()) {
      const layer = rgba(style.backgroundColor);
      if (layer[3] === 1 && style.opacity === "1") flat = true;
      if (style.backgroundImage !== "none") flat = false;
      background = over(layer, background, layer[3] * Number(style.opacity));
    }
    if (!flat) return null;
    const ink = rgba(color);
    const a = luminance(over(ink, background, ink[3] * opacity(layers)));
    const b = luminance(background);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  }

  const text = new Map();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement;
    if (!node.data.trim() || el.closest("script,style,defs,template")) continue;
    range.selectNodeContents(node);
    const bounds = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
    if (bounds.length) text.set(el, (text.get(el) ?? []).concat(bounds));
  }
  const visible = [];
  for (const [el, bounds] of text) {
    const layers = chain(el);
    const style = layers[0][1];
    if (style.visibility !== "visible" || opacity(layers) <= 0.01) continue;
    const svgText = el instanceof SVGElement;
    // A scrollable/clipped ancestor can overflow even when the immediate text box fits.
    const boxes = layers.filter(([node, css]) => node instanceof HTMLElement && node.clientWidth > 0 &&
      node.clientHeight > 0 && (node === el || css.overflowX !== "visible" || css.overflowY !== "visible"));
    const id = name(el);
    const fits = (r) => !outside(r, zone.rail && r.bottom > zone.rail.top ? { ...zone, right: zone.rail.right } : zone);
    const subtitle = el.closest('[data-caption="subtitle"]');
    const safe = subtitle && zone.subtitles ? { ...zone, ...zone.subtitles } : zone;
    if (bounds.some((r) => safe === zone ? !fits(r) : outside(r, safe))) errors.push([id, "safe-zone"]);
    if (boxes.some(([box]) => bounds.some((r) => outside(r, box.getBoundingClientRect())))) {
      errors.push([id, "overflow"]);
    }
    const matrix = layers.reduceRight((acc, [, css]) => {
      const transform = css.transform === "none" ? acc : acc.multiply(new DOMMatrix(css.transform));
      if (css.scale === "none") return transform;
      const [x, y = x] = css.scale.split(" ").map(parseFloat);
      return transform.scale(x, y);
    }, new DOMMatrix());
    const screen = svgText ? el.getScreenCTM?.() : matrix;
    const scale = screen ? Math.hypot(screen.c, screen.d, screen.m23 ?? 0) : 1;
    const size = parseFloat(style.fontSize) * scale;
    if (size < 40) errors.push([id, `text-size ${size.toFixed(1)}px < 40px`]);
    const ratio = contrast(layers, svgText ? style.fill : style.color);
    if (ratio !== null && ratio < 4.5) errors.push([id, `contrast ${ratio.toFixed(2)}:1 < 4.5:1`]);

    for (const other of visible) {
      if (bounds.some((box) => other.bounds.some((r) => rectsOverlap(r, box)))) {
        errors.push([id, `overlap with ${name(other.el)}`]);
      }
    }
    visible.push({ el, bounds });
  }
  for (const { id, side, selector } of targets) {
    const target = document.querySelector(selector);
    if (!target?.getClientRects().length) errors.push([selector, `seam ${id}: missing ${side} target`]);
  }
  return errors;
}

function sampleFrames(project, values) {
  const { scenes, seams, toFrame } = project;
  const selected = values.scene ? scenes.filter(({ id }) => id === values.scene) : scenes;
  if (!selected.length) throw new Error(values.scene ? `unknown scene ${values.scene}` : "no scenes in manifest");
  const samples = new Map();
  function add(frame, target) {
    if (!samples.has(frame)) samples.set(frame, []);
    if (target?.selector) samples.get(frame).push(target);
  }
  const explicitTimes = values.at !== undefined;
  if (explicitTimes) {
    for (const time of readTimes(values.at, project)) {
      const frame = toFrame(time);
      if (!values.scene || selected.some(({ start, end }) => frame >= toFrame(start) && frame < toFrame(end))) {
        add(frame);
      }
    }
    if (!samples.size) throw new Error(`no requested frames in scene ${values.scene}`);
  } else {
    for (const { start, end } of selected) {
      const last = toFrame(end) - 1;
      if (last < toFrame(start)) continue;
      add(Math.min(last, toFrame(start + 0.3)));
      add(Math.min(last, toFrame((start + end) / 2)));
    }
  }
  for (const seam of seams) {
    const cut = toFrame(seam.cut);
    for (const [side, frame] of [["exit", cut - 1], ["entry", cut]]) {
      if (frame < 0 || frame >= toFrame(project.end)) continue;
      if (explicitTimes && !samples.has(frame)) continue;
      if (!selected.some(({ start, end }) => frame >= toFrame(start) && frame < toFrame(end))) continue;
      add(frame, { id: seam.id, side, selector: seam[side]?.selector });
    }
  }
  return samples;
}

async function main() {
  const { values } = parseArgs({ options: { at: { type: "string" }, scene: { type: "string" } } });
  const project = await loadProject();
  const zone = SAFE_ZONES[`${project.width}x${project.height}`];
  if (!zone) throw new Error("unsupported composition dimensions");
  const samples = sampleFrames(project, values);
  let count = 0;
  await withComposition(project, findChrome(), async ({ seek, evaluate }) => {
    for (const [frame, targets] of [...samples].sort(([a], [b]) => a - b)) {
      await seek(frame);
      const errors = await evaluate(`(${measureFrame})(${JSON.stringify(zone)}, ${JSON.stringify(targets)})`);
      for (const [element, rule] of errors) {
        console.log(`${(frame / project.fps).toFixed(3)}s ${element}: ${rule}`);
        count++;
      }
    }
  });
  console.log(`check: ${count} error(s)`);
  process.exitCode = count ? 1 : 0;
}

if (process.argv[1] && pathToFileURL(realpathSync(process.argv[1])).href === import.meta.url) {
  try {
    await main();
  } catch (error) {
    console.error("check:", error.message);
    process.exitCode = 1;
  }
}
