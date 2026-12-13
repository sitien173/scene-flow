// A hard-disk drive with its lid off: a dark metal base plate, one platter, and the actuator arm whose read head
// rides over the platter. The platter centre is the origin. update(t, { angle, swing }) spins the platter and swings
// the arm. hero: the platter and arm; tip: the read head's gap, for a magnifier anchor.
import { platter } from "../platter/platter.js";
import { arm } from "../arm/arm.js";

export function drive(kit, { radius = 2 } = {}) {
  const { THREE } = kit;
  const group = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.6, 0.2, radius * 3.4), kit.metal("metal", { roughness: 0.42 }));
  base.position.set(radius * 0.25, -0.1, radius * 0.45);
  const well = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.04, radius * 1.04, 0.02, 128), kit.metal("#1A1C20", { roughness: 0.6 }));
  well.position.y = 0.005;
  group.add(base, well);
  const disc = platter(kit, { radius });
  disc.group.position.y = 0.04;
  const swing = arm(kit, { length: radius * 1.25, height: 0.22 });
  swing.group.position.set(radius * 1.05, 0, radius * 0.95);
  group.add(disc.group, swing.group);
  kit.shade(group);
  return {
    group, platter: disc, arm: swing, tip: swing.tip, hero: [disc.group, swing.group],
    update(t, { angle = 0, swing: a = 0.55 } = {}) {
      disc.update(t, { angle });
      swing.update(t, { angle: a });
    },
  };
}
