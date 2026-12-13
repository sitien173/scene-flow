// Transitions between vignettes, measured on the reference (research SHOTS.md section 7). seam() is a pure function
// of the transition and the local time since the incoming vignette's start; the stage turns its state into pixels.
import { clamp01, ease, flight, FLIGHT_PEAK, frames, progress } from "./motion.js";

export const SEAM = {
  lightUp: frames(30),   // P01: black to the studio gradient
  openPull: 2.5,         // P07: world units the opening camera pulls back
  pushDive: 3,           // P03: world units the outgoing camera pushes in before the dissolve
  pushDissolve: frames(6),
  wipe: frames(7),       // P06: the near edge crosses the lens
  zoomDive: 0.92,        // P24: fraction of the way to the portal the outgoing camera flies
  rack: frames(20),      // P25: the new shot opens out of focus and racks into focus
  rackBlur: 16,
  defocusOut: frames(6), // P27: tilt up and lose focus, then a blurred plate, then the cut
  defocusBlur: 28,
  defocusTilt: 6,        // degrees
  blowRise: frames(6),   // P28: the cut lands on a near-white frame that brightens, then clears as the camera pulls back
  blowFlash: frames(30),
  blowDive: 2.5,
  fade: frames(23),      // P29: the loop close, the last shot darkens to black before the end card
};
// Transitions that put a bright full frame on screen; build.py caps them at 3 per second (WCAG 2.3.1).
export const FLASHES = ["zoom", "blowout"];

// State of transition tr ({ kind, dur, ease, occlude }) at local time s (seconds since the incoming vignette starts).
// Returns { prev, mix, mode, wipe, prevDive, prevTilt, curDive, fly, flash, fade, blur, iris } or null when the
// transition is over. prev: the outgoing vignette is drawn; mode: 0 current only, 1 dissolve by mix, 2 iris of
// radius iris (0..1 of the frame diagonal), 3 wipe at position wipe; fly: the same-world flight fraction.
export function seam(tr, s, { first = false, sameWorld = false } = {}) {
  const st = { prev: false, mix: 1, mode: 0, wipe: 0, prevDive: 0, prevTilt: 0, curDive: 0, fly: 1, flash: 0, fade: 0, blur: 0, iris: 0 };
  const d = tr.dur || 0;
  const u = progress(s, 0, d);
  const f = Math.floor(s * 30 + 1e-6);
  switch (tr.kind) {
    case "open": {
      if (!first || s >= Math.max(d, SEAM.lightUp)) return null;
      st.fade = 1 - progress(s, 0, SEAM.lightUp) ** 2;   // measured: slow from black, then fast
      st.curDive = SEAM.openPull * (1 - flight(u, FLIGHT_PEAK.reveal));
      return st;
    }
    case "push": {
      if (s >= d) return null;
      const occl = tr.occlude ? progress(s, d / 2 - SEAM.wipe / 2, SEAM.wipe) : null;
      if (sameWorld) {
        st.fly = flight(u, FLIGHT_PEAK[tr.ease] ?? FLIGHT_PEAK.inOut);
        if (occl !== null && occl > 0 && occl < 1) { st.mode = 3; st.wipe = occl; st.prev = false; }
        return st;
      }
      st.prev = true;
      st.prevDive = SEAM.pushDive * ease(u, "in");
      if (occl !== null) {
        st.mode = 3; st.wipe = occl; st.mix = occl >= 1 ? 1 : 0;
        st.prev = occl < 1;
        return st;
      }
      st.mode = 1;
      st.mix = ease(progress(s, d - SEAM.pushDissolve, SEAM.pushDissolve), "inOut");
      return st;
    }
    case "dissolve": {
      if (s >= d) return null;
      st.prev = true; st.mode = 1; st.mix = ease(u, "inOut");
      return st;
    }
    case "iris": {
      if (s >= d) return null;
      st.prev = true; st.mix = 0; st.mode = 2; st.iris = ease(u, "in");
      return st;
    }
    case "zoom": {
      const mid = Math.round(d * 30 / 2);
      if (f > mid + 1 + SEAM.rack * 30) return null;
      if (f < mid) { st.prev = true; st.mode = 1; st.mix = 0; st.prevDive = SEAM.zoomDive * ease(f / mid, "in"); return st; }
      if (f === mid) { st.prev = true; st.mode = 1; st.mix = 0; st.prevDive = SEAM.zoomDive; st.flash = 1; return st; }
      if (f === mid + 1) { st.fade = 0.85; }
      st.blur = SEAM.rackBlur * (1 - ease(progress(s, (mid + 1) / 30, SEAM.rack), "inOut"));
      return st;
    }
    case "defocus": {
      if (s >= d) return null;
      if (s < SEAM.defocusOut) {
        const x = ease(progress(s, 0, SEAM.defocusOut), "in");
        st.prev = true; st.mode = 1; st.mix = 0; st.prevTilt = SEAM.defocusTilt * Math.PI / 180 * x; st.blur = SEAM.defocusBlur * x;
        return st;
      }
      st.blur = SEAM.defocusBlur;
      return st;
    }
    case "blowout": {
      if (s >= d) return null;
      st.curDive = SEAM.blowDive * (1 - flight(u, FLIGHT_PEAK.reveal));
      st.flash = s < SEAM.blowRise ? 0.65 + 0.25 * progress(s, 0, SEAM.blowRise)
        : 0.9 * (1 - progress(s, SEAM.blowRise, Math.min(SEAM.blowFlash, d - SEAM.blowRise))) ** 2;
      return st;
    }
    default:
      return null;
  }
}

// P29 loop close: darkness at film time t for a film whose end card starts at ec.
export const fadeOut = (t, ec) => ease(clamp01((t - (ec - SEAM.fade)) / SEAM.fade), "out");   // measured: a fast first drop
