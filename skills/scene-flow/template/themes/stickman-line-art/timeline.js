      /* stickman-line-art. Beat and scene times come from recorded anchor words (cues.json); build.py fills them in.
         Motion is a pure function of the timeline time: no real-time CSS animation, no randomness.
         Rotations pivot in the figure's own coordinates: a head turns about the neck (0 62), a whole arm about the
         shoulder (0 0), a forearm about the elbow (0 0). Each rotated group rests at 0, so a tween sets an offset from the pose. */

      /* the soft seams: the same contract as cleanui. A slide blurs out and in; a fade dissolves with no blur. */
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

      /* caption band per scene: y 300 (top) or y 980 (mid). The band is set at the scene's start time. */
      var BANDS = @@bands@@;
      BANDS.forEach(function (b) { tl.set(".kc", { top: b[1] }, b[0]); });

      /* a head turns about the neck to an offset and holds there (a lean, a nod) */
      function tilt(sel, t, deg, d) {
        tl.to(sel, { rotation: deg, svgOrigin: "0 62", duration: d || 0.5, ease: "power2.out" }, t);
      }
      /* a head shakes: out to the offset, past it the other way, then back to rest */
      function shake(sel, t, deg) {
        tl.to(sel, { rotation: -deg, svgOrigin: "0 62", duration: 0.12, ease: "power2.out" }, t);
        tl.to(sel, { rotation: deg, svgOrigin: "0 62", duration: 0.18, ease: "power2.inOut" }, t + 0.12);
        tl.to(sel, { rotation: 0, svgOrigin: "0 62", duration: 0.3, ease: "back.out(1.6)" }, t + 0.3);
      }
      /* a figure's expression swaps on its word: the visible face hides, the hidden one shows */
      function swap(a, b, t) {
        tl.set(a, { autoAlpha: 0 }, t);
        tl.set(b, { autoAlpha: 1 }, t);
      }

      /* hook: the question mark pops at the cut, the pile of work pops on its word, the figure shakes its head at "no" */
      pop("#hook-q", @@start:hook@@, 0.4);
      pop("#hook-pile", @@t:hook-pile@@, 0.5);
      swap("#hook-fig-face-a", "#hook-fig-face-b", @@t:hook-no@@);
      shake("#hook-fig-head", @@t:hook-no@@, 8);

      /* split: the arrow is drawn on its word, the big task splits into three parts on "phần" */
      show("#split-word", @@start:split@@, 0.4, 30);
      draw("#split-arrow", @@t:split-arrow@@, 0.5);
      gone("#split-big", @@t:split-parts@@, 0.3);
      pop("#split-p0", @@t:split-parts@@, 0.4);
      pop("#split-p1", @@t:split-parts@@ + 0.08, 0.4);
      pop("#split-p2", @@t:split-parts@@ + 0.16, 0.4);

      /* first: the card pops on its word, the figure writes the number with a small hand scribble */
      pop("#first-card", @@t:first-card@@, 0.5);
      show("#first-num", @@t:first-card@@, 0.4, 20);
      tl.to("#first-fig-armR-fore", { rotation: 9, svgOrigin: "0 0", duration: 0.16, ease: "sine.inOut", yoyo: true, repeat: 3 }, @@t:first-write@@);

      /* rest: the label shows at the cut, the timer hand turns from "mười" to "xong", then the tick is drawn */
      show("#rest-word", @@start:rest@@, 0.4, 30);
      pop("#rest-clock", @@t:rest-clock@@, 0.5);
      tl.fromTo("#rest-hand", { rotation: 0 }, { rotation: 360, svgOrigin: "720 900", duration: @@t:rest-tick@@ - @@t:rest-clock@@, ease: "none" }, @@t:rest-clock@@);
      draw("#rest-check", @@t:rest-tick@@, 0.4);

      /* second: the number shows on its word, the figure leans back and smiles wider on "nghỉ" */
      show("#second-num", @@t:second-num@@, 0.4, 24);
      tilt("#second-fig-head", @@t:second-rest@@, -6, 0.6);
      swap("#second-fig-face-a", "#second-fig-face-b", @@t:second-rest@@);

      /* done: the stack shrinks toward its base on "nhỏ", the tick is drawn on "xong", the figure grins on "bạn" */
      show("#done-word", @@start:done@@, 0.4, 30);
      tl.to("#done-stack", { scale: 0.55, transformOrigin: "50% 100%", duration: 0.5, ease: "power2.inOut" }, @@t:done-shrink@@);
      draw("#done-check", @@t:done-check@@, 0.4);
      swap("#done-fig-face-a", "#done-fig-face-b", @@t:done-grin@@);

      /* three: the ticks are drawn on "ba", the figure nods along on "liền" */
      show("#three-word", @@start:three@@, 0.4, 30);
      draw("#three-ticks", @@t:three-days@@, 0.9);
      tl.fromTo("#three-fig-head", { rotation: 0 }, { rotation: -7, svgOrigin: "0 62", duration: 0.2, ease: "sine.inOut", yoyo: true, repeat: 3 }, @@t:three-cheer@@);

      /* ask: the figure's arm points at the viewer on "Bạn" and turns its head with it; the question mark pops on "chưa" */
      tl.fromTo("#ask-fig-armR", { rotation: 0 }, { rotation: -10, svgOrigin: "0 0", duration: 0.45, ease: "back.out(1.4)" }, @@t:ask-point@@);
      tilt("#ask-fig-head", @@t:ask-point@@, 5, 0.4);
      pop("#ask-q", @@t:ask-query@@, 0.5);
      swap("#ask-fig-face-a", "#ask-fig-face-b", @@t:ask-query@@);

      tl.set({}, {}, @@end@@);
