// promptcanvas kit: lays the shots out on one canvas and renders any time t. Every frame depends on t only.
// mount() reads the shot list build.py writes (cues.json scenes), the effects list in timeline.js (window.PC_FX) and
// the end card start, places each station, card and connector on the floor once, and returns render(t).
import { W, H } from "./frame.js";
import { FPS, OBLIQUE, PERSPECTIVE, VIEW_Y, activeShot, poseAt, worldTransform, motionBlur, span, ease, view } from "./camera.js";
import * as fx from "./motion.js";

export { W, H } from "./frame.js";
export * from "./camera.js";
export * from "./motion.js";

const CARDS = ["result", "ask", "reply", "publish"];
const GAP = 120;          // floor gap between a label and its cards, and between cards side by side
const LINE_RADIUS = 60;   // corner radius of the connector's steps
const DOF_MAX = 5;        // px, the depth-of-field blur on the farthest card
const COS = Math.cos((OBLIQUE * Math.PI) / 180), SIN = Math.sin((OBLIQUE * Math.PI) / 180);
const TALL = H > W;       // 9:16 stations climb the canvas; 16:9 stations run across it
const STEP = TALL ? 460 : 220;   // floor gap between one station and the next: 9:16 keeps the station above clear of the captions

// a stair of straight runs with rounded corners, as an SVG path
function stair(points, r) {
  let d = "M" + points[0].join(" ");
  for (let i = 1; i < points.length - 1; i++) {
    const [ax, ay] = points[i - 1], [bx, by] = points[i], [cx, cy] = points[i + 1];
    const l1 = Math.hypot(bx - ax, by - ay), l2 = Math.hypot(cx - bx, cy - by), q = Math.min(r, l1 / 2, l2 / 2);
    d += " L" + (bx - ((bx - ax) / l1) * q) + " " + (by - ((by - ay) / l1) * q);
    d += " Q" + bx + " " + by + " " + (bx + ((cx - bx) / l2) * q) + " " + (by + ((cy - by) / l2) * q);
  }
  return d + " L" + points[points.length - 1].join(" ");
}

export function mount({ shots, ec, fxList = [], root = document.getElementById("root") }) {
  const $ = (sel) => root.querySelector(sel);
  const cam = $("#pc-cam"), world = $("#pc-world"), blur = $("#pc-mbg");
  cam.style.perspective = PERSPECTIVE + "px";
  cam.style.perspectiveOrigin = view.cx + "px " + view.cy + "px";

  // stations: one per prompt shot, with its typed box, caret, send button and floor label; cards stand behind the label
  const stations = [], byId = {};
  shots.forEach((shot) => {
    if (shot.kind !== "prompt") return;
    const el = $("#st-" + shot.id);
    const st = { id: shot.id, shot, el, box: el.querySelector(".pc-prompt"), type: el.querySelector(".pc-type"),
      caret: el.querySelector(".pc-caret"), send: el.querySelector(".pc-send"), label: el.querySelector(".pc-label"), cards: [] };
    stations.push(st);
    byId[shot.id] = st;
  });
  const cards = shots.filter((s) => CARDS.includes(s.kind)).map((shot) => {
    const card = { shot, el: $("#c-" + shot.id), st: byId[shot.station] };
    card.st.cards.push(card);
    return card;
  });

  // floor layout: a station's box is centred on its origin; its label takes the box's place; card j stands GAP behind
  // the label and j card widths to the side
  let ox = 0, oy = 0;
  stations.forEach((st, i) => {
    st.w = st.box.offsetWidth; st.h = st.box.offsetHeight;
    st.lw = st.label.offsetWidth; st.lh = st.label.offsetHeight;
    const cw = st.cards.length ? st.cards[0].el.offsetWidth : 0, ch = st.cards.reduce((m, c) => Math.max(m, c.el.offsetHeight), 0);
    const half = Math.max(st.w, st.lw, cw) / 2;
    const right = Math.max(half, st.cards.length * (cw + GAP) - GAP - cw / 2);   // cards after the first stand to the right
    st.depth = st.h / 2 + st.lh / 2 + GAP + ch * COS;   // floor depth from the label's middle to the top of its standing cards
    if (i) {
      const prev = stations[i - 1];
      if (TALL) { oy -= prev.depth + STEP + st.h / 2; ox = i % 2 ? W * 0.22 : -W * 0.22; }
      else { ox = prev.right + STEP * 2 + half; oy = i % 2 ? -st.h * 0.8 : 0; }
    }
    st.x = ox; st.y = oy; st.left = ox - half; st.right = ox + right;
    Object.assign(st.el.style, { left: st.x + "px", top: st.y + "px" });
    st.box.style.left = -st.w / 2 + "px"; st.box.style.top = -st.h / 2 + "px";
    st.label.style.left = -st.lw / 2 + "px"; st.label.style.top = -st.lh / 2 + "px";
    st.cards.forEach((card, j) => {
      const w = card.el.offsetWidth, h = card.el.offsetHeight;
      card.w = w; card.h = h;
      card.x = st.x + j * (w + GAP);
      card.by = st.y - st.lh / 2 - GAP;   // the floor line the card stands on
      Object.assign(card.el.style, { left: card.x - w / 2 + "px", top: card.by - h + "px" });
    });
  });

  // connectors: from station i's label, around its cards, to station i + 1's box
  const svg = $("#pc-lines");
  const NS = svg.namespaceURI;
  const runs = stations.slice(1).map((st, i) => {
    const a = stations[i];
    let pts;
    if (TALL) {
      const side = st.x >= a.x ? -1 : 1;
      const edge = side < 0 ? Math.min(a.left, st.x - st.w / 2) - GAP : Math.max(a.right, st.x + st.w / 2) + GAP;
      pts = [[a.x + side * (a.lw / 2 + 30), a.y], [edge, a.y], [edge, st.y], [st.x + side * st.w / 2, st.y]];
    } else {
      const mid = (a.right + st.left) / 2;
      pts = [[a.x + a.lw / 2 + 30, a.y], [mid, a.y], [mid, st.y], [st.x - st.w / 2, st.y]];
    }
    return { st, pts };
  });
  const all = runs.flatMap((r) => r.pts);
  const x0 = Math.min(0, ...all.map((p) => p[0])) - 40, y0 = Math.min(0, ...all.map((p) => p[1])) - 40;
  const x1 = Math.max(1, ...all.map((p) => p[0])) + 40, y1 = Math.max(1, ...all.map((p) => p[1])) + 40;
  Object.assign(svg.style, { left: x0 + "px", top: y0 + "px", width: x1 - x0 + "px", height: y1 - y0 + "px" });
  svg.setAttribute("viewBox", [x0, y0, x1 - x0, y1 - y0].join(" "));
  runs.forEach((r) => {
    r.path = document.createElementNS(NS, "path");
    r.path.setAttribute("d", stair(r.pts, LINE_RADIUS));
    r.path.setAttribute("pathLength", "1");
    r.path.setAttribute("class", "pc-line");
    svg.append(r.path);
  });

  // the camera's target for each shot
  const xs = [], ys = [];
  stations.forEach((st) => { xs.push(st.left, st.right); ys.push(st.y + st.h / 2, st.y - st.depth); });
  const bx = (Math.min(...xs) + Math.max(...xs)) / 2, by = (Math.min(...ys) + Math.max(...ys)) / 2;
  const bw = Math.max(...xs) - Math.min(...xs), bh = Math.max(...ys) - Math.min(...ys);
  const targets = shots.map((shot) => {
    if (shot.kind === "prompt") { const st = byId[shot.id]; return { x: st.x, y: st.y, z: 0, s: 1, tilt: 0, rot: 0, oy: 0 }; }
    if (CARDS.includes(shot.kind)) {
      const c = cards.find((x) => x.shot === shot);
      const band = (GAP + c.st.lh) * COS;   // the label in front of the card stays in frame below it
      return { x: c.x, y: c.by - (c.h / 2) * COS, z: (c.h / 2) * SIN, s: 1, tilt: OBLIQUE, rot: 0, oy: -band / 2 };
    }
    // the overview frames every station and card; the mark collapses from it (camera.js)
    const s = Math.min((W * 0.84) / bw, (H * 0.56) / (bh * COS));
    return { x: bx, y: by, z: 0, s: Math.min(1, s), tilt: OBLIQUE, rot: 0, oy: 0 };
  });

  // effect targets
  root.querySelectorAll("[data-stream]").forEach((el) => {
    el.innerHTML = el.textContent.trim().split(/\s+/).map((w) => '<span class="pc-w">' + w + "</span>").join(" ");
  });
  const fxRows = fxList.map(([kind, sel, t0, ...args]) => ({ kind, el: $(sel), t0, args: args.map((a) => (typeof a === "string" ? $(a) : a)) }));
  const markShot = shots.find((s) => s.kind === "mark");
  const mark = { layer: $("#pc-mark"), caret: $("#pc-mcaret"), dots: [...root.querySelectorAll(".pc-mdot")], logo: $("#pc-logo"),
    name: $("#pc-name") };
  if (mark.logo && mark.logo.style.display === "none") mark.logo = null;
  mark.name.dataset.text = mark.name.textContent;
  const ecEls = { dot: $("#pc-ecdot"), line: $("#pc-ecline"), name: $("#pc-ecname"), label: $("#pc-eclabel") };
  ecEls.name.dataset.text = ecEls.name.textContent;
  const mouse = $("#pc-mouse");
  // text inside the cards: while the overview turns the floor, its axis-aligned boxes overlap though the text does not
  const cardText = cards.flatMap((c) => [...c.el.querySelectorAll("*")])
    .filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
  let turned = null;

  function render(t) {
    t = Number.isFinite(t) ? Math.max(0, t) : 0;
    const k = activeShot(shots, t);
    const pose = poseAt(shots, targets, t);
    world.style.transform = worldTransform(pose);
    if (turned !== (pose.rot !== 0)) {
      turned = pose.rot !== 0;
      cardText.forEach((el) => (turned ? el.setAttribute("data-layout-allow-overlap", "true") : el.removeAttribute("data-layout-allow-overlap")));
    }
    const [sx, sy] = motionBlur(poseAt(shots, targets, Math.max(0, t - 1 / FPS)), pose);
    if (sx + sy > 0.6) { blur.setAttribute("stdDeviation", sx.toFixed(2) + " " + sy.toFixed(2)); cam.style.filter = "url(#pc-mb)"; }
    else cam.style.filter = "none";

    // the collapse: the canvas fades into the caret over the last 40% of its move
    const collapse = markShot ? span(t, markShot.t + markShot.dur * 0.6, markShot.dur * 0.4) : 0;
    cam.style.opacity = String(1 - collapse);

    // depth of field: blur grows with floor distance from the framed point, only once the camera looks across the floor
    const dof = (x, y) => {
      const d = (Math.hypot(x - pose.x, y - pose.y) * pose.s) / Math.max(W, H);
      const b = Math.min(DOF_MAX, Math.max(0, d - 0.4) * 8) * (pose.tilt / OBLIQUE);
      return b > 0.2 ? "blur(" + b.toFixed(2) + "px)" : "none";
    };

    stations.forEach((st, i) => {
      const idx = shots.indexOf(st.shot), next = shots[idx + 1];
      const tStart = st.shot.t + st.shot.dur;
      st.el.style.opacity = t >= st.shot.t ? "1" : "0";
      const cps = Number(st.type.dataset.cps) || Math.min(45, Math.max(27,
        Array.from(st.type.dataset.text || "").length / Math.max(0.3, 0.6 * ((next ? next.t : ec) - tStart))));
      const typed = fx.typeOn(st.type, t, tStart + 2 / FPS, cps);
      const tEnd = next ? next.t : ec;
      if (st.caret) fx.caret(st.caret, t, st.shot.t, typed, tEnd);
      if (st.send) fx.press(st.send, t, tEnd - 3 / FPS);
      if (next) fx.toLabel(st.box, st.label, t, next.t);
      else { st.box.style.opacity = "1"; st.label.style.opacity = "0"; }
      st.el.style.filter = dof(st.x, st.y);
    });
    runs.forEach((r) => fx.drawLine(r.path, ease.inOut2(span(t, r.st.shot.t, Math.max(r.st.shot.dur, 1 / FPS)))));

    cards.forEach((c) => {
      const s = c.shot, u = span(t, s.t, s.dur);
      let angle = -OBLIQUE, slide = 0, alpha = t >= s.t ? 1 : 0;
      if (s.in === "tilt" || s.in === "rise") {
        angle = -OBLIQUE * (s.in === "tilt" ? ease.out4(u) : ease.out3(u));
        alpha = span(t, s.t, 4 / FPS);
      } else if (s.in === "push") {
        slide = c.h * 0.5 * (1 - ease.out3(u));
        alpha = span(t, s.t, 3 / FPS);
      } else if (s.in === "zoom") {
        alpha = span(t, s.t + s.dur * 0.4, s.dur * 0.3);
      }
      c.el.style.opacity = String(alpha);
      c.el.style.transform = "rotateX(" + angle.toFixed(3) + "deg) translateY(" + slide.toFixed(2) + "px)";
      c.el.style.filter = dof(c.x, c.by - (c.h / 2) * COS);
    });

    for (const f of fxRows) {
      if (!f.el) continue;
      const a = f.args;
      if (f.kind === "type") fx.typeOn(f.el, t, f.t0, a[0] || 30);
      else if (f.kind === "stream") fx.stream(f.el, t, f.t0, a[0] || 2);
      else if (f.kind === "choose") fx.choose(f.el, t, f.t0);
      else if (f.kind === "press") fx.press(f.el, t, f.t0);
      else if (f.kind === "cursor") { fx.cursorTo(mouse, f.el, t, f.t0, a[0], root); fx.press(f.el, t, a[0]); }
      else if (f.kind === "resolve") fx.resolve(f.el, t, f.t0, a[0] || 0.25);
      else if (f.kind === "flip") fx.flipIn(f.el, t, f.t0);
      else if (f.kind === "pop" || f.kind === "badge" || f.kind === "dialog") fx.pop(f.el, t, f.t0);
      else if (f.kind === "success") fx.success(f.el, t, f.t0, a[0]);
      else if (f.kind === "stack") fx.stackIn(f.el, t, f.t0);
      else if (f.kind === "show") fx.show(f.el, t, f.t0);
      else if (f.kind === "pill") fx.pillIn(f.el, t, f.t0);
      else throw new Error("promptcanvas: unknown effect " + f.kind);
    }

    // the mark: the caret, three dots gathering into the cluster (or the brand logo), then the name writes on
    if (markShot) {
      const c0 = markShot.t + markShot.dur;
      mark.layer.style.opacity = t >= markShot.t + markShot.dur * 0.6 ? "1" : "0";
      const whole = fx.caretToMark(mark.caret, mark.dots, mark.logo, t, c0);
      fx.wordmark(mark.name, t, whole + 1 / FPS);
    }
    fx.endCard(ecEls, t, ec);
    return { k, pose };
  }
  return { render, shots, targets, stations, cards };
}
