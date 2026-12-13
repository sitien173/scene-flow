      /* launch. Every shot, seam and effect is drawn by the kit (assets/launch/kit) from the seek time: stage.part
         renders each frame on the runtime's hf-seek. This list names the effects of this video; each row is
         [effect, selector, start time, ...]. Every time is a recorded anchor word (cues.json beats), filled in by build.py.
         Effects: logo, letters, exit, roll (seconds it waits), shine, spread, pill (the text it replaces), island (close time), status,
         burst, focus, rows, pops (seconds apart), converge (fly time), dot (rise in screen pixels), tilt (a device shot). */
      window.LK_FX = [
        /* intro: the mark pops, the name rises letter by letter, the mark leaves left, then the words roll, the last one shines */
        ["logo", "#intro-logo", @@t:intro-logo@@],
        ["letters", "#intro-name", @@t:intro-name@@],
        ["exit", "#intro-mark", @@t:intro-roll@@],
        ["roll", "#intro-roll", @@t:intro-roll@@, 0.37],
        ["shine", "#intro-shine", @@t:intro-shine@@],
        /* spark: the letters drift apart, then fold into the island pill */
        ["spread", "#spark-text", @@t:spark-spread@@],
        ["pill", "#spark-pill", @@t:spark-pill@@, "#spark-text"],
        /* panel: the island opens into its tool panel and folds back */
        ["island", "#panel-island", @@t:panel-open@@, @@t:panel-close@@],
        /* the tools, one screen each; the history shrinks into the corners between them (cues.json "shrink") */
        ["burst", "#photos-grid", @@t:photos-burst@@],
        ["focus", "#cutout-card", @@t:cutout-focus@@],
        ["rows", "#compress-rows", @@t:compress-rows@@],
        ["pops", "#resize-row", @@t:resize-pop@@, 0.2],
        ["status", "#send-island", @@t:send-done@@],
        ["pops", "#send-team", @@t:send-team@@, 0.12],
        /* dot: the cards gather into a dot, which rises into the island */
        ["converge", "#dot-cards", @@t:dot-pop@@, @@t:dot-fly@@],
        ["dot", "#dot-island", @@t:dot-island@@, 360],
        /* home: the camera tracks along the bezel into the front view */
        ["tilt", "#s-home", @@t:home-tilt@@]
      ];

      tl.set({}, {}, @@end@@);
