      /* chatflow. Every shot, seam and effect is drawn by the kit (assets/chatflow/kit) from the seek time: stage.part
         renders each frame on the runtime's hf-seek. This list names the effects of this video; each row is
         [effect, selector, start time, ...]. Every time is a recorded anchor word (cues.json beats), filled in by build.py.
         Text: slidein, fadeout, riseout, pop, risein, blurin, blurout, swap (the element it replaces, its own exit time),
         type (characters a second), stream (seconds), words (frames apart).
         Camera and pointer: cam (zoom, target or null, frames, blur), cursor (target, frames, press 1 or 0),
         cable (from port, to port), drop (target).
         Diagram: draw, packets (seconds a lap), connect, focus. App: send, checks, checklist, count (to, from, suffix),
         scroll, panels. Rows on one cam or cursor chain in time order; cursors run before cables. */
      window.CF_FX = [
        /* intro: the headline slides in, the line under it rises, the icon tile pops */
        ["slidein", "#intro-head", @@t:intro-head@@],
        ["risein", "#intro-sub", @@t:intro-sub@@],
        ["pop", "#intro-tile", @@t:intro-tile@@],
        /* connect: the cursor walks to the port, drags the cable to the app and snaps it; the status dot turns green */
        ["cursor", "#connect-cursor", @@t:connect-cursor@@, "#connect-port", 16, 1],
        ["cursor", "#connect-cursor", @@t:connect-cable@@, "#connect-dock", 24, 0],
        ["cable", "#connect-cable", @@t:connect-cable@@, "#connect-port", "#connect-dock"],
        ["pop", "#connect-ok", @@t:connect-ok@@],
        /* flow: the shared nodes morph in (cues.json "morph"); the wires draw, packets run, the camera pushes onto Kho */
        ["draw", "#flow-wires", @@t:flow-draw@@],
        ["packets", "#flow-wires", @@t:flow-packets@@, 1.2],
        ["focus", "#flow-kho", @@t:flow-focus@@],
        ["cam", "#flow-cam", @@t:flow-focus@@, 1.35, "#flow-kho", 20, 0],
        /* chat: opens out of Kho (cues.json "zoom"); the file drops in, the question types, the cursor sends it, the reply streams */
        ["drop", "#chat-file", @@t:chat-drop@@, "#chat-composer"],
        ["pop", "#chat-attach", @@t:chat-attach@@],
        ["type", "#chat-typed", @@t:chat-type@@, 52],
        ["cursor", "#chat-cursor", @@t:chat-type@@, "#chat-send", 24, 1],
        ["send", "#chat-composer", @@t:chat-send@@],
        ["stream", "#chat-reply", @@t:chat-stream@@, 1.5],
        /* check: skeleton cells resolve into product cards */
        ["checks", "#check-grid", @@t:check-scan@@],
        /* steps: the plan's rows tick one by one, then the list scrolls to its end */
        ["checklist", "#steps-list", @@t:steps-list@@],
        ["scroll", "#steps-view", @@t:steps-scroll@@],
        /* done: the count climbs to 100 with its ring, the badge pops, the label rises */
        ["count", "#done-count", @@t:done-count@@, 100, 26, "%"],
        ["risein", "#done-label", @@t:done-label@@],
        /* board: the panels stagger in, the camera pushes in slowly, the connectors draw */
        ["panels", "#board-panels", @@t:board-panels@@],
        ["cam", "#board-cam", @@t:board-cam@@, 1.06, null, 22, 0],
        ["connect", "#board-links", @@t:board-connect@@],
        /* quiet: the kinetic words, the big word swapped in, then the closing line types; close keeps typing it on white */
        ["words", "#quiet-words", @@t:quiet-words@@, 5],
        ["swap", "#quiet-big", @@t:quiet-swap@@, "#quiet-words", @@t:quiet-type@@],
        ["type", "#quiet-type", @@t:quiet-type@@, 52],
        ["type", "#close-type", @@t:quiet-type@@, 52]
      ];

      tl.set({}, {}, @@end@@);
