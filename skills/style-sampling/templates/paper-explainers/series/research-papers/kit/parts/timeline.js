      /* paper-explainers. Every beat time below is a recorded anchor word (cues.json), filled in by build.py.
         Motion is a pure function of the timeline time: no real-time CSS animation, nothing unseeded. */

      /* ── KIT: the reusable patterns, measured on the reference (SHOTS.md). Keep this part as it is. ── */
      var FW = @@width@@, FH = @@height@@;
      var ROLES = getComputedStyle(document.documentElement);
      function role(name) { return ROLES.getPropertyValue("--" + name).trim(); }
      function groundOf(sel) {
        var w = document.querySelector(sel);
        return w.classList.contains("g-night") ? "term" : w.classList.contains("g-red") ? "accent" : "paper";
      }

      /* seams. cues.json gives every scene "in": "cut"; seam() draws the move around that cut at time t.
         dip: the outgoing scene sinks into the next ground in 0.23 s. wash: it tints, then floods, crimson in 0.20 s.
         whip: it leaves left in 0.20 s under a horizontal blur and the next scene arrives from the right in 0.27 s.
         zoom: it pushes in, blurs and fades in 0.33 s. scatter: its .piece elements fly apart in 0.33 s. cut: none. */
      function seam(a, b, kind, t) {
        var A = "#w-" + a, B = "#w-" + b, to = groundOf(B);
        var veil = document.querySelector(A + " > .veil:not(.mul)"), mul = document.querySelector(A + " > .veil.mul");
        var pat = document.querySelector(B + " > .pat");
        if (kind === "dip" || kind === "wash") {
          veil.style.background = "var(--" + to + ")";
          if (kind === "dip") {
            tl.fromTo(veil, { opacity: 0 }, { opacity: 1, duration: 0.23, ease: "none", immediateRender: false }, t - 0.23);
          } else {
            mul.style.background = "var(--" + to + ")";
            tl.fromTo(mul, { opacity: 0 }, { opacity: 1, duration: 0.13, ease: "power1.in", immediateRender: false }, t - 0.20);
            tl.fromTo(veil, { opacity: 0 }, { opacity: 1, duration: 0.10, ease: "power1.in", immediateRender: false }, t - 0.10);
          }
          if (pat) tl.fromTo(pat, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: "power1.out", immediateRender: false }, t);
          if (to === "paper") tl.fromTo("#bg", { opacity: 0 }, { opacity: 1, duration: 0.2, ease: "power1.out", immediateRender: false }, t);
        } else if (kind === "whip") {
          tl.set(A, { filter: "url(#whip)" }, t - 0.20);
          tl.fromTo(A, { x: 0 }, { x: -0.35 * FW, duration: 0.20, ease: "power3.in", immediateRender: false }, t - 0.20);
          tl.fromTo("#whip-blur", { attr: { stdDeviation: "0 0" } }, { attr: { stdDeviation: "70 0" }, duration: 0.20, ease: "power3.in", immediateRender: false }, t - 0.20);
          tl.set(B, { filter: "url(#whip)" }, t);
          tl.fromTo(B, { x: 0.35 * FW }, { x: 0, duration: 0.27, ease: "power3.out", immediateRender: false }, t);
          tl.fromTo("#whip-blur", { attr: { stdDeviation: "70 0" } }, { attr: { stdDeviation: "0 0" }, duration: 0.27, ease: "power3.out", immediateRender: false }, t);
          tl.set(B, { filter: "none" }, t + 0.27);
        } else if (kind === "zoom") {
          tl.fromTo(A, { scale: 1, filter: "blur(0px)", autoAlpha: 1, transformOrigin: "50% 50%" },
                       { scale: 1.6, filter: "blur(24px)", autoAlpha: 0, duration: 0.33, ease: "power2.in", immediateRender: false }, t - 0.33);
        } else if (kind === "scatter") {
          var ps = document.querySelectorAll(A + " .piece");
          ps.forEach(function (p, k) {
            var s = ps.length > 1 ? k / (ps.length - 1) - 0.5 : 0.5;
            tl.fromTo(p, { x: 0, y: 0, scale: 1, filter: "blur(0px)", autoAlpha: 1 },
                         { x: s * 0.9 * FW, y: (k % 2 ? 1 : -1) * 0.18 * FH, scale: 1.15, filter: "blur(12px)", autoAlpha: 0,
                           duration: 0.33, ease: "power2.in", immediateRender: false }, t - 0.33);
          });
        }
      }

      /* chips and pictograms arrive one by one, 0.10 s apart, each clearing from a small blur in 0.22 s */
      function chips(sels, t, step) {
        tl.fromTo(sels, { autoAlpha: 0, y: 16, filter: "blur(6px)" },
                        { autoAlpha: 1, y: 0, filter: "blur(0px)", duration: 0.22, ease: "power2.out", stagger: step === undefined ? 0.1 : step }, t);
      }
      /* a chip turns crimson in 0.15 s and bumps */
      function heat(sel, t) {
        tl.fromTo(sel, { backgroundColor: role("surface"), color: role("ink") },
                       { backgroundColor: role("accent"), color: role("on-accent"), duration: 0.15, ease: "none", immediateRender: false }, t);
        bump(sel, t, 1.1);
      }
      /* attention arcs: one arc from each cell in from[] to cell to, over an .eq row of n cells, drawn 0.06 s apart */
      function arcs(sel, n, to, from, t, hot) {
        var svg = document.querySelector(sel), H = 300, made = [];
        svg.setAttribute("viewBox", "0 0 " + n * 100 + " " + H);
        svg.setAttribute("preserveAspectRatio", "none");
        from.forEach(function (i) {
          var a = (i + 0.5) * 100, b = (to + 0.5) * 100, h = Math.min(H - 10, 70 + Math.abs(b - a) * 0.5);
          var p = document.createElementNS(svg.namespaceURI, "path");
          p.setAttribute("d", "M" + a + " " + H + " C" + a + " " + (H - h) + " " + b + " " + (H - h) + " " + b + " " + H);
          p.setAttribute("pathLength", "1");
          p.setAttribute("stroke-dasharray", "1");
          p.setAttribute("stroke-dashoffset", "1");
          if (!hot || hot.indexOf(i) >= 0) p.setAttribute("class", "hot");
          svg.appendChild(p);
          made.push(p);
        });
        draw(made, t, 0.4, 0.06);
      }
      /* bars grow from their base, 0.06 s apart */
      function bars(sels, t, step) {
        tl.fromTo(sels, { scaleY: 0, transformOrigin: "50% 100%" },
                        { scaleY: 1, duration: 0.4, ease: "power3.out", stagger: step === undefined ? 0.06 : step, transformOrigin: "50% 100%" }, t);
      }
      /* a hero number counts up to its value */
      function counter(sel, t, to, d, suffix) {
        var el = document.querySelector(sel), o = { v: 0 };
        tl.fromTo(o, { v: 0 }, { v: to, duration: d || 0.9, ease: "power2.out", immediateRender: false,
          onUpdate: function () { el.textContent = Math.round(o.v).toLocaleString("en-US") + (suffix || ""); } }, t);
      }
      /* the numbered step badge spins in */
      function badge(sel, t) {
        tl.fromTo(sel, { autoAlpha: 0, scale: 0.4, rotation: -30 }, { autoAlpha: 1, scale: 1, rotation: 0, duration: 0.4, ease: "back.out(1.8)" }, t);
      }
      /* an italic label is written left to right */
      function write(sel, t, d) {
        tl.fromTo(sel, { clipPath: "inset(-20% 100% -20% -10%)" }, { clipPath: "inset(-20% -10% -20% -10%)", duration: d || 0.5, ease: "power2.out" }, t);
      }
      /* a sticker drops in with a tilt and settles at rot degrees */
      function sticker(sel, t, rot) {
        tl.fromTo(sel, { autoAlpha: 0, scale: 0.6, rotation: (rot || 0) - 14 }, { autoAlpha: 1, scale: 1, rotation: rot || 0, duration: 0.45, ease: "back.out(1.5)" }, t);
      }
      /* a dark card settles from large and grey */
      function settle(sel, t) {
        tl.fromTo(sel, { autoAlpha: 0, scale: 1.3, backgroundColor: role("unread") },
                       { autoAlpha: 1, scale: 1, backgroundColor: role("term-dim"), duration: 0.4, ease: "power3.out" }, t);
      }
      /* cards are dealt into place one by one, 0.15 s apart */
      function deal(sels, t, step) {
        tl.fromTo(sels, { autoAlpha: 0, scale: 1.35, rotationY: 80 },
                        { autoAlpha: 1, scale: 1, rotationY: 0, duration: 0.35, ease: "power3.out", stagger: step === undefined ? 0.15 : step }, t);
      }
      /* a mark dims to a quarter */
      function dim(sels, t) {
        tl.to(sels, { opacity: 0.25, duration: 0.2, ease: "power1.out" }, t);
      }

      /* engine seams: a slide blurs, a fade dissolves (cues.json "in": "slide" or "fade") */
      var SLIDES = @@slides@@;
      SLIDES.forEach(function (s) {
        if (s.fade) {
          tl.fromTo(s.exit, { autoAlpha: 1 }, { autoAlpha: 0, duration: s.exDur, ease: "power1.in", immediateRender: false }, s.cut - s.exDur);
          tl.fromTo(s.entry, { autoAlpha: 0 }, { autoAlpha: 1, duration: s.enDur, ease: "power1.out", immediateRender: false }, s.cut);
          return;
        }
        tl.fromTo(s.exit, { filter: "blur(0px)" }, { filter: "blur(" + s.blur + "px)", duration: s.exDur, ease: "power3.in", immediateRender: false }, s.cut - s.exDur);
        tl.fromTo(s.entry, { filter: "blur(" + s.blur + "px)" }, { filter: "blur(0px)", duration: s.enDur, ease: "power4.out", immediateRender: false }, s.cut);
      });
      /* 9:16 caption box per scene, from build.py; a 16:9 frame has none */
      var BANDS = @@bands@@;
      BANDS.forEach(function (b) { tl.set(".kc", b[1], b[0]); });
      /* media cards (cues.json "media"): the photo sticker drops in on its scene's start */
      var MEDIA = @@media@@;
      MEDIA.forEach(function (m) { sticker(m[0], m[1], -3); });

      /* ── EPISODE: the demo's seams and beats. Replace them for each video. ── */
      var SEAMS = [
        ["hook", "idea", "whip", @@start:idea@@],
        ["idea", "memo", "zoom", @@start:memo@@],
        ["memo", "half", "wash", @@start:half@@],
        ["half", "alone", "dip", @@start:alone@@],
        ["alone", "paths", "dip", @@start:paths@@],
        ["paths", "bench", "scatter", @@start:bench@@],
        ["bench", "today", "cut", @@start:today@@]
      ];
      SEAMS.forEach(function (s) { seam(s[0], s[1], s[2], s[3]); });

      /* hook: the five authors are on screen from the first frame; the year, the city, then the paper */
      pop("#hook-year", @@t:hook-year@@, 0.45, 0.6);
      bump("#hook-people", @@t:hook-people@@, 1.08);
      write("#hook-label", @@t:hook-label@@);
      sticker("#hook-doc", @@t:hook-doc@@, -4);

      /* idea: step 1, the network, then units switch off */
      badge("#idea-badge", @@t:idea-badge@@);
      write("#idea-label", @@t:idea-badge@@ + 0.15);
      show("#idea-net", @@t:idea-net@@, 0.4, 24);
      dim(["#idea-net-n00", "#idea-net-n12", "#idea-net-n14", "#idea-net-n21"], @@t:idea-off@@);
      pop(["#idea-net-x00", "#idea-net-x12", "#idea-net-x14", "#idea-net-x21"], @@t:idea-off@@, 0.3, 0.3);

      /* memo: the sentence, its exact copy, the copy lights up, the callout */
      chips(ids("memo-a", 6), @@t:memo-a@@);
      chips(ids("memo-b", 6), @@t:memo-b@@);
      ids("memo-b", 6).forEach(function (s, k) { heat(s, @@t:memo-heat@@ + k * 0.08); });
      pop("#memo-pill", @@t:memo-pill@@, 0.4);

      /* half: the share counts up */
      pop("#half-count", @@t:half-hero@@, 0.4, 0.7);
      counter("#half-count", @@t:half-count@@, 50, 0.9, "%");
      write("#half-label", @@t:half-label@@);

      /* alone: five features, every one feeds the answer, none dominates */
      chips(ids("alone-c", 6), @@t:alone-chips@@);
      arcs("#alone-arcs", 6, 5, [0, 1, 2, 3, 4], @@t:alone-arcs@@);
      bars(ids("alone-b", 5), @@t:alone-bars@@);

      /* paths: step 2, the network, three backup paths */
      badge("#paths-badge", @@t:paths-badge@@);
      write("#paths-label", @@t:paths-badge@@ + 0.15);
      show("#paths-net", @@t:paths-net@@, 0.4, 24);
      draw(ids("paths-net-p", 3), @@t:paths-draw@@, 0.45, 0.25);

      /* bench: the axes, two curves, the low end point */
      draw("#bench-axes", @@t:bench-axes@@, 0.45);
      pop(["#bench-tipy", "#bench-tipx"], @@t:bench-axes@@ + 0.3, 0.25, 0.3);
      show(["#bench-ty", "#bench-tx"], @@t:bench-axes@@ + 0.2, 0.3, 12);
      draw("#bench-l0", @@t:bench-l0@@, 0.6);
      draw("#bench-l1", @@t:bench-l1@@, 0.6);
      pop("#bench-dot", @@t:bench-dot@@, 0.35, 0.3);
      show(["#bench-n0", "#bench-n1"], @@t:bench-dot@@, 0.35, 12);

      /* today: the dropout card settles, then four networks are dealt */
      settle("#today-card", @@t:today-card@@);
      deal(ids("today-d", 4), @@t:today-deal@@);

      tl.set({}, {}, @@end@@);
