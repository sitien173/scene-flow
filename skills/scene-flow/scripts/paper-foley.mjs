// Render the papercraft theme's paper foley once, from the bundled papercraft skill's sound kit (skills/papercraft/
// assets/lib/paper-sound.js, MIT), into skills/scene-flow/assets/papercraft/audio/: sfx-flap.mp3 (a card rising),
// sfx-slap.mp3 (a card folding flat onto the page) and sfx-rustle.mp3 (a few small flaps close together). Every flap
// comes from fixed seeds, so a rerun gives the same samples. Needs Node 22 or later and ffmpeg.
// Run from the repository root: node skills/scene-flow/scripts/paper-foley.mjs
// This script does not ship to video projects; new-project.py copies only the MP3 files.
import { writeFileSync, mkdirSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { synthFlap, flapParams, hashSeed, FLAP_PRESETS } from "../../papercraft/assets/lib/paper-sound.js";

const SR = 48000;
const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, "..", "assets", "papercraft", "audio");
const F = FLAP_PRESETS.warm;

function flap(size, up, key) {
  const p = flapParams({ size, up, seed: hashSeed("scene-flow", key) }, F);
  const buf = synthFlap({ size, up, pitch: p.pitch, dur: p.dur, seed: p.synthSeed, sr: SR }, F);
  return { buf, level: p.level };
}

// mix [{ t, size, up, key, gain }] into one mono buffer with 80 ms of tail, peak-normalised to 0.5 (-6 dBFS)
function mix(events) {
  const parts = events.map(e => ({ ...e, ...flap(e.size, e.up, e.key) }));
  const n = Math.ceil((Math.max(...parts.map(p => p.t + p.buf.length / SR)) + 0.08) * SR);
  const out = new Float32Array(n);
  for (const p of parts) { const a = Math.round(p.t * SR); for (let i = 0; i < p.buf.length; i++) out[a + i] += p.buf[i] * p.level * (p.gain ?? 1); }
  let peak = 0;
  for (const x of out) peak = Math.max(peak, Math.abs(x));
  for (let i = 0; i < n; i++) out[i] *= 0.5 / (peak || 1);
  return out;
}

function wav16(samples) {
  const b = Buffer.alloc(44 + samples.length * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + samples.length * 2, 4); b.write("WAVE", 8);
  b.write("fmt ", 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write("data", 36); b.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((x, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x)) * 32767), 44 + i * 2));
  return b;
}

const SOUNDS = {
  flap: [{ t: 0, size: 0.6, up: true, key: "flap" }],
  slap: [{ t: 0, size: 0.7, up: false, key: "slap" }],
  rustle: [
    { t: 0, size: 0.25, up: true, key: "rustle-1" }, { t: 0.07, size: 0.2, up: false, key: "rustle-2", gain: 0.7 },
    { t: 0.16, size: 0.3, up: true, key: "rustle-3", gain: 0.55 }, { t: 0.27, size: 0.2, up: false, key: "rustle-4", gain: 0.4 },
  ],
};

mkdirSync(OUT, { recursive: true });
for (const [name, events] of Object.entries(SOUNDS)) {
  const wav = join(OUT, "sfx-" + name + ".wav"), mp3 = join(OUT, "sfx-" + name + ".mp3");
  writeFileSync(wav, wav16(mix(events)));
  execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", wav, "-c:a", "libmp3lame", "-q:a", "2", "-ac", "1", mp3]);
  rmSync(wav);
  console.log("wrote " + mp3);
}
