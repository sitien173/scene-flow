#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { findChrome } from "./cdp.mjs";
import { loadProject, readTimes, runRemotion, withComposition } from "./check.mjs";

async function cropBoxes(project, chrome, frames, selector) {
  const boxes = new Map();
  await withComposition(project, chrome, async ({ seek, evaluate }) => {
    for (const frame of frames) {
      await seek(frame);
      const rect = await evaluate(
        `document.querySelector(${JSON.stringify(selector)})?.getBoundingClientRect().toJSON()`,
      );
      if (!rect) throw new Error(`zoom selector ${selector} not found at frame ${frame}`);
      const x = Math.max(0, Math.floor(rect.left));
      const y = Math.max(0, Math.floor(rect.top));
      const width = Math.min(project.width, Math.ceil(rect.right)) - x;
      const height = Math.min(project.height, Math.ceil(rect.bottom)) - y;
      if (width <= 0 || height <= 0) {
        throw new Error(`zoom selector ${selector} has no visible box at frame ${frame}`);
      }
      boxes.set(frame, `crop=${width}:${height}:${x}:${y}:exact=1`);
    }
  });
  return boxes;
}

async function main() {
  const { values } = parseArgs({ options: {
    at: { type: "string" }, zoom: { type: "string" }, out: { type: "string", short: "o" },
  } });
  if (values.at === undefined || !values.out) {
    throw new Error("usage: node scripts/snapshot.mjs --at <s,...> [--zoom <selector>] -o <dir>");
  }
  const project = await loadProject();
  const chrome = findChrome();
  const times = [...new Set(readTimes(values.at, project))];
  const frames = new Set(times.map(project.toFrame));
  const zoom = values.zoom !== undefined;
  const boxes = zoom ? await cropBoxes(project, chrome, frames, values.zoom) : null;
  const out = resolve(values.out);
  mkdirSync(out, { recursive: true });
  const temp = zoom ? mkdtempSync(join(tmpdir(), "sf-snapshot-")) : null;
  try {
    for (const time of times) {
      const frame = project.toFrame(time);
      const path = join(out, `${time}.png`);
      const still = zoom ? join(temp, "frame.png") : path;
      runRemotion(["still", "main", still, `--frame=${frame}`, `--browser-executable=${chrome}`,
        "--image-format=png", "--scale=1", "--gl=swangle", "--overwrite", "--log=error"]);
      if (zoom) {
        const crop = spawnSync("ffmpeg", ["-v", "error", "-y", "-i", still, "-vf", boxes.get(frame),
          "-frames:v", "1", "-threads", "1", "-update", "1", path], { stdio: "inherit" });
        if (crop.error) throw crop.error;
        if (crop.status !== 0) throw new Error(`ffmpeg could not crop ${time}s`);
      }
      console.log(path);
    }
  } finally {
    if (temp) rmSync(temp, { recursive: true, force: true });
  }
}

try {
  await main();
} catch (error) {
  console.error("snapshot:", error.message);
  process.exitCode = 1;
}
