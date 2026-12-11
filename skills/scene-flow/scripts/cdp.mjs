// Own captures of PUBLIC pages, no page assets saved: drives chrome-headless-shell over raw CDP
// (node >= 22, zero dependencies — the same approach as motion-doctrine's seam-gate.mjs).
//
//   shot <url> <out.png> [--w 1920] [--h 1080] [--dpr 1] [--wait 3000] [--js "<expr>"] [--clip "<css selector>"] [--pad 0]
//   eval <url> <out.txt> --expr "<js expression returning a string>" [--wait 3000]
//   page <url> <out.webp> --targets "name=selector,..." [--json <out.json>] [--max-h 2000] [--wait 3000]
//
// `eval` writes a page value straight to disk (e.g. a logo's inline <svg> outerHTML), so nothing is
// ever transcribed by hand. The browser runs with its own default user agent: no bot-check evasion.
import { spawn } from "node:child_process";
import { accessSync, constants, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir, homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

// One NAME=value from ~/.config/scene-flow/.env, the file settings.py reads; never the environment.
// Like settings.py, it refuses a file that group or other users can read (POSIX only).
function setting(name) {
  const file = join(homedir(), ".config", "scene-flow", ".env");
  let text;
  try {
    if (process.platform !== "win32" && (statSync(file).mode & 0o077)) {
      throw Object.assign(new Error(`${file} is readable by other users. Run: chmod 600 ${file}`), { unsafe: true });
    }
    text = readFileSync(file, "utf8");
  } catch (error) {
    if (error.unsafe) throw error;
    return null;
  }
  let value = null;
  for (const line of text.split(/\r?\n/)) {
    const [key, ...rest] = line.trim().replace(/^export /, "").split("=");
    if (rest.length && key.trim() === name) value = rest.join("=").trim().replace(/^["']+|["']+$/g, "") || null;
  }
  return value;
}

function executable(path) {
  try {
    accessSync(path, constants.X_OK);
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

export function findChrome() {
  // CHROME_PATH from ~/.config/scene-flow/.env, else the Remotion browser cache.
  const configured = setting("CHROME_PATH");
  if (configured) {
    const path = resolve(configured);
    if (!executable(path)) throw new Error("CHROME_PATH in ~/.config/scene-flow/.env must point to a Chrome executable");
    return path;
  }
  const names = new Set(process.platform === "win32"
    ? ["headless_shell.exe", "chrome-headless-shell.exe", "chrome.exe"]
    : ["headless_shell", "chrome-headless-shell", "chrome", "Google Chrome for Testing"]);
  function walk(dir, depth) {
    let entries;
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return []; }
    return entries.flatMap((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory() && depth > 0) return walk(path, depth - 1);
      return names.has(entry.name) && executable(path) ? [path] : [];
    });
  }

  let root = process.cwd();
  while (!existsPackage(root) && dirname(root) !== root) root = dirname(root);
  const cacheDirs = [
    existsPackage(root) ? join(root, "node_modules", ".remotion") : join(process.cwd(), ".remotion"),
  ];
  for (const dir of cacheDirs) {
    const hits = walk(dir, 8).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
    if (hits.length) return hits[0];
  }
  throw new Error("no Chrome found; set CHROME_PATH in ~/.config/scene-flow/.env or run npx remotion browser ensure before checking");
}

function existsPackage(dir) {
  try { return statSync(join(dir, "package.json")).isFile(); } catch { return false; }
}

export async function withChrome(chrome, work, extraFlags = []) {
  const profile = mkdtempSync(join(tmpdir(), "cdp-"));
  const child = spawn(chrome, ["--remote-debugging-port=0", "--headless", "--no-first-run",
    "--hide-scrollbars", "--mute-audio", "--disable-background-networking", ...extraFlags,
    "--user-data-dir=" + profile, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const closed = new Promise((resolve) => child.once("close", resolve));
  let ws;
  try {
    const wsUrl = await new Promise((resolve, reject) => {
      let stderr = "";
      const timer = setTimeout(() => reject(new Error("no DevTools endpoint")), 20000);
      child.once("error", reject);
      child.once("close", (code) => reject(new Error(`Chrome exited (${code}): ${stderr}`)));
      child.stderr.on("data", (chunk) => {
        stderr = (stderr + chunk).slice(-4000);
        const match = stderr.match(/DevTools listening on (ws:\/\/\S+)/);
        if (match) {
          clearTimeout(timer);
          resolve(match[1]);
        }
      });
      closed.then(() => clearTimeout(timer));
    });
    ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
      ws.onopen = resolve;
      ws.onerror = () => reject(new Error("could not connect to Chrome DevTools"));
    });

    let id = 0;
    const pending = new Map();
    const listeners = new Set();
    ws.onmessage = ({ data }) => {
      const message = JSON.parse(data);
      if (message.id) {
        const { resolve, reject } = pending.get(message.id);
        pending.delete(message.id);
        if (message.error) reject(new Error(message.error.message));
        else resolve(message.result);
      } else {
        for (const listener of listeners) listener(message);
      }
    };
    ws.onclose = () => {
      for (const { reject } of pending.values()) reject(new Error("Chrome DevTools disconnected"));
      pending.clear();
    };
    const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
      if (ws.readyState !== WebSocket.OPEN) {
        reject(new Error("Chrome DevTools disconnected"));
        return;
      }
      const requestId = ++id;
      pending.set(requestId, { resolve, reject });
      ws.send(JSON.stringify({ id: requestId, method, params, sessionId }));
    });
    const { targetId } = await send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
    const command = (method, params) => send(method, params, sessionId);
    await command("Page.enable");
    await command("Runtime.enable");
    const on = (method, callback) => {
      const listener = (message) => {
        if (message.method === method && message.sessionId === sessionId) callback(message.params);
      };
      listeners.add(listener);
      return () => listeners.delete(listener);
    };
    const waitFor = (method) => new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        remove();
        reject(new Error("timeout " + method));
      }, 30000);
      const remove = on(method, (params) => {
        clearTimeout(timer);
        remove();
        resolve(params);
      });
    });
    const evaluate = async (expression) => {
      const result = await command("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
      if (result.exceptionDetails) {
        throw new Error("page: " + (result.exceptionDetails.exception?.description || result.exceptionDetails.text));
      }
      return result.result.value;
    };
    await work({ command, on, waitFor, evaluate });
  } finally {
    ws?.close();
    child.kill();
    await closed;
    rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
  }
}

async function capture() {
  const [mode, url, out, ...rest] = process.argv.slice(2);
  const flag = (name, fallback) => {
    const index = rest.indexOf("--" + name);
    return index >= 0 ? rest[index + 1] : fallback;
  };
  await withChrome(findChrome(), async ({ command, waitFor, evaluate: ev }) => {
    const page = mode === "page";
    const W = page ? 1280 : +flag("w", 1920), H = page ? +flag("max-h", 2000) : +flag("h", 1080), DPR = page ? 2 : +flag("dpr", 1);
    await command("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: DPR, mobile: false });
    if (page) await command("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "dark" }] });
    const loaded = waitFor("Page.loadEventFired");
    await command("Page.navigate", { url });
    await loaded.catch(() => {});
    await new Promise((r) => setTimeout(r, +flag("wait", 3000)));
    if (flag("js")) { await ev(flag("js")); await new Promise((r) => setTimeout(r, 1200)); }
    if (mode === "eval") {
      const v = await ev(flag("expr"));
      writeFileSync(out, String(v), "utf8");
      console.log("wrote", out, String(v).length, "chars");
    } else if (page) {
      if (!flag("targets")) throw new Error("page needs --targets name=selector,...");
      const pairs = flag("targets").split(",").map((t) => { const [name, ...sel] = t.split("="); return [name, sel.join("=")]; });
      const selectors = Object.fromEntries(pairs);
      // The consent banner is removed after the settle wait; measure and capture follow without scroll or re-layout.
      const found = await ev(`(() => {
        document.getElementById("ghcc")?.remove();
        const out = {};
        for (const [name, sel] of ${JSON.stringify(pairs)}) {
          const els = [...document.querySelectorAll(sel)];
          const boxes = els.map((e) => { const b = e.getBoundingClientRect(), x = Math.round(b.left), y = Math.round(b.top); return [x, y, Math.round(b.right) - x, Math.round(b.bottom) - y]; });
          const live = boxes.filter(([, , w, h]) => w > 0 && h > 0);
          const hit = live.find(([x, y, w, h]) => x >= 0 && y >= 0 && x + w <= ${W} && y + h <= ${H});
          out[name] = hit ? { rect: hit } : { err: !els.length ? "missing" : !live.length ? "zero-size" : "outside" };
        }
        return out;
      })()`);
      const bad = pairs.filter(([name]) => found[name].err);
      if (bad.length) throw new Error(bad.map(([name]) => `${name}: ${found[name].err} (${selectors[name]})`).join("; "));
      const { data } = await command("Page.captureScreenshot", { format: "webp" });
      const json = flag("json", out.replace(/\.[^./]*$/, "") + ".json");
      writeFileSync(out, Buffer.from(data, "base64"));
      writeFileSync(json, JSON.stringify({ w: W, h: H, dpr: DPR, rects: Object.fromEntries(pairs.map(([name]) => [name, found[name].rect])) }));
      console.log("wrote", out, json);
    } else {
      let clip;
      if (flag("clip")) {
        const pad = +flag("pad", 0);
        const r = await ev(`(() => { const e = document.querySelector(${JSON.stringify(flag("clip"))}); if (!e) return null; e.scrollIntoView({block:"center"}); const b = e.getBoundingClientRect(); return {x:b.left+scrollX, y:b.top+scrollY, w:b.width, h:b.height}; })()`);
        if (!r) throw new Error("clip selector not found");
        await new Promise((r2) => setTimeout(r2, 800));
        clip = { x: Math.max(0, r.x - pad), y: Math.max(0, r.y - pad), width: r.w + 2 * pad, height: r.h + 2 * pad, scale: 1 };
      }
      const { data } = await command("Page.captureScreenshot", { format: "png", captureBeyondViewport: !!clip, ...(clip ? { clip } : {}) });
      writeFileSync(out, Buffer.from(data, "base64"));
      console.log("wrote", out);
    }
  });
}

if (process.argv[1] && pathToFileURL(realpathSync(process.argv[1])).href === import.meta.url) {
  try {
    await capture();
  } catch (error) {
    console.error("ERROR", error.message);
    process.exitCode = 1;
  }
}
