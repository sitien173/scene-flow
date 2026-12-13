      /* promptcanvas. The camera and every effect are drawn by the kit (assets/promptcanvas/kit) from the seek time:
         stage.part renders each frame on the runtime's hf-seek. This list names the effects of this video; each row is
         [effect, selector, start time, ...]. Every time is a recorded anchor word (cues.json beats), filled in by build.py.
         Effects: type (cps), stream (words a frame), choose, press, cursor (click time), resolve (seconds a block),
         flip, pop, badge, dialog, success (the dialog it replaces), stack, show, pill. */
      window.PC_FX = [
        /* hook: the page is made; its status badge pops, the phone version stacks on */
        ["badge", "#hookres-badge", @@t:hookres-badge@@],
        ["stack", "#hookres-stack", @@t:hookres-stack@@],
        /* size: the assistant asks first; the chosen size lights */
        ["choose", "#size-a4", @@t:size-choose@@],
        ["press", "#size-go", @@t:size-choose@@ + 0.4],
        /* menures: the printed menu's lines show */
        ["show", "#menures-items", @@t:menures-items@@],
        /* planres: the week's plan streams in; the pointer clicks Approve */
        ["stream", "#planres-text", @@t:planres-stream@@, 2],
        ["cursor", "#planres-ok", @@t:planres-cursor@@, @@t:planres-click@@],
        /* orderres: the order page resolves block by block; the phone frame flips in */
        ["resolve", "#orderres-page", @@t:orderres-resolve@@, 0.25],
        ["flip", "#orderres-phone", @@t:orderres-flip@@],
        /* live: the publish dialog pops, its name types, the pointer clicks, the success card replaces it */
        ["dialog", "#live-dialog", @@t:live-dialog@@],
        ["type", "#live-name", @@t:live-dialog@@ + 0.1, 30],
        ["cursor", "#live-go", @@t:live-dialog@@, @@t:live-click@@],
        ["success", "#live-success", @@t:live-success@@, "#live-dialog"],
        /* mark: the tagline, then the slogan pill */
        ["show", "#pc-tag", @@t:mark-tag@@],
        ["pill", "#pc-pill", @@t:mark-pill@@]
      ];

      tl.set({}, {}, @@end@@);
