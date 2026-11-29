// laptop-mockup: a laptop drawn in CSS 3D around a screen shot (measured on the reference promo: black bezel with a camera notch,
// aluminium lid edge and base lip, a soft shadow under it). The kit places the SCREEN-sized box it builds into, so
// the bezel sits around whichever screen shot fills that box. Colours come from look.json (bezel, metal).
export function laptopMockup(node, opts = {}) {
  const bezel = opts.bezel ?? 36, lip = opts.lip ?? 30, overhang = opts.overhang ?? 110;
  node.textContent = "";
  const part = (cls, style) => {
    const d = document.createElement("div");
    d.className = "lm-" + cls;
    Object.assign(d.style, style);
    node.appendChild(d);
    return d;
  };
  part("shadow", { left: -overhang + 60 + "px", right: -overhang + 60 + "px", top: 900 + bezel + lip - 10 + "px", height: "60px" });
  part("lid", { left: -bezel + "px", top: -bezel + "px", right: -bezel + "px", bottom: -bezel + "px" });
  part("notch", { left: "50%", top: -bezel + "px", height: bezel * 0.78 + "px" });
  part("glass", { left: "0px", top: "0px", right: "0px", bottom: "0px" });
  part("base", { left: -overhang + "px", right: -overhang + "px", top: 900 + bezel + "px", height: lip + "px" });
  part("hinge", { left: "50%", top: 900 + bezel + "px", height: lip * 0.34 + "px" });
  return { el: node, update() {} };
}
