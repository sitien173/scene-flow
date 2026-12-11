export type MotionTarget = Element | Element[];

export function pop(
  tl: gsap.core.Timeline,
  target: MotionTarget,
  t: number,
  d = 0.5,
  s = 0.7,
): void {
  tl.fromTo(
    target,
    {autoAlpha: 0, scale: s, transformOrigin: '50% 50%'},
    {autoAlpha: 1, scale: 1, duration: d, ease: 'back.out(1.6)', transformOrigin: '50% 50%'},
    t,
  );
}

export function show(
  tl: gsap.core.Timeline,
  target: MotionTarget,
  t: number,
  d = 0.5,
  y = 36,
): void {
  tl.fromTo(
    target,
    {autoAlpha: 0, y},
    {autoAlpha: 1, y: 0, duration: d, ease: 'power3.out'},
    t,
  );
}

export function bump(
  tl: gsap.core.Timeline,
  target: MotionTarget,
  t: number,
  k: number,
  base = 1,
): void {
  tl.to(target, {scale: base * k, duration: 0.12, ease: 'power2.out'}, t);
  tl.to(target, {scale: base, duration: 0.3, ease: 'back.out(2)'}, t + 0.12);
}

export function gone(
  tl: gsap.core.Timeline,
  target: MotionTarget,
  t: number,
  d = 0.25,
): void {
  tl.to(target, {autoAlpha: 0, duration: d, ease: 'power1.out'}, t);
}

export function lift(
  tl: gsap.core.Timeline,
  target: MotionTarget,
  t: number,
): void {
  tl.to(target, {autoAlpha: 0, y: -40, duration: 0.3, ease: 'power2.in'}, t);
}

export function draw(
  tl: gsap.core.Timeline,
  target: MotionTarget,
  t: number,
  d = 0.4,
  stagger = 0,
): void {
  tl.fromTo(
    target,
    {strokeDashoffset: 1},
    {strokeDashoffset: 0, duration: d, ease: 'power2.out', stagger},
    t,
  );
}

export function sweep(
  tl: gsap.core.Timeline,
  target: MotionTarget,
  t: number,
  d = 0.45,
): void {
  tl.fromTo(
    target,
    {scaleX: 0, transformOrigin: '0% 50%'},
    {scaleX: 1, duration: d, ease: 'power2.out', transformOrigin: '0% 50%'},
    t,
  );
}

export function ring(
  tl: gsap.core.Timeline,
  target: MotionTarget,
  t: number,
  off?: number,
): void {
  tl.fromTo(
    target,
    {autoAlpha: 0, scale: 1.08, transformOrigin: '50% 50%'},
    {autoAlpha: 1, scale: 1, duration: 0.3, ease: 'power3.out', transformOrigin: '50% 50%'},
    t,
  );
  if (off !== undefined) {
    gone(tl, target, off, 0.2);
  }
}

export function fill(
  tl: gsap.core.Timeline,
  target: MotionTarget,
  t: number,
  fromFrac: number,
  toFrac: number,
  d = 0.93,
): void {
  tl.fromTo(
    target,
    {strokeDashoffset: 1 - fromFrac},
    {strokeDashoffset: 1 - toFrac, duration: d, ease: 'power3.out'},
    t,
  );
}
