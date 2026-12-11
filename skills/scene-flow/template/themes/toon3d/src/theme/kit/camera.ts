// Camera poses and moves, measured on the reference. A pose is { pos, look, fov }. Every function returns a pose from
// the time passed in only, so any frame renders alone.
import * as THREE from 'three';
import {clamp01, FLIGHT_PEAK, flight, lerp, progress} from './motion';
import {manifest} from '../../lib/manifest';

export type Vec3 = [number, number, number];
export type Pose = {pos: Vec3; look?: Vec3; fov?: number};

const DEFAULT_FOV = 40; // the reference's vertical FOV is 35-45 degrees
const DEFAULT_LOOK: Vec3 = [0, 1, 0];
const scratch = new THREE.PerspectiveCamera();

/** A camera state that a flight blends and a dive moves: position, rotation, and field of view. */
export type Cam = {position: THREE.Vector3; quaternion: THREE.Quaternion; fov: number};

export function camOf(pose: Pose): Cam {
  scratch.position.set(...pose.pos);
  scratch.up.set(0, 1, 0);
  scratch.lookAt(new THREE.Vector3(...(pose.look ?? DEFAULT_LOOK)));
  scratch.updateMatrixWorld();
  return {position: scratch.position.clone(), quaternion: scratch.quaternion.clone(), fov: pose.fov ?? DEFAULT_FOV};
}

/** Puts the canvas camera at cam. */
export function applyCam(camera: THREE.PerspectiveCamera, cam: Cam): void {
  camera.position.copy(cam.position);
  camera.quaternion.copy(cam.quaternion);
  if (camera.fov !== cam.fov) {
    camera.fov = cam.fov;
  }
  camera.aspect = manifest.width / manifest.height;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

/** The state between a and b at x in 0..1. */
export function placeCam(a: Cam, b: Cam, x: number): Cam {
  return {
    position: new THREE.Vector3().lerpVectors(a.position, b.position, x),
    quaternion: new THREE.Quaternion().slerpQuaternions(a.quaternion, b.quaternion, x),
    fov: a.fov + (b.fov - a.fov) * x,
  };
}

/** The state of cam moved `amount` units along its line of sight. */
export function diveCam(cam: Cam, amount: number): Cam {
  const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
  return {position: cam.position.clone().addScaledVector(forward, amount), quaternion: cam.quaternion.clone(), fov: cam.fov};
}

/** A camera that looks along the camera line of sight from `from` and then looks at a point. Used by the opening crane. */
export function lookCam(position: THREE.Vector3, target: THREE.Vector3, fov: number): Cam {
  const look = new THREE.Camera();
  look.position.copy(position);
  look.lookAt(target);
  return {position: position.clone(), quaternion: look.quaternion.clone(), fov};
}

/** Blend of two poses at x in 0..1, the look point blended too, with an optional lift of arc units at mid-flight. */
export function blendPose(a: Pose, b: Pose, x: number, arc = 0): Pose {
  const lift = arc * Math.sin(Math.PI * clamp01(x));
  const pos = a.pos.map((p, i) => lerp(p, b.pos[i], x) + (i === 1 ? lift : 0)) as Vec3;
  const la = a.look ?? DEFAULT_LOOK;
  const lb = b.look ?? DEFAULT_LOOK;
  return {pos, look: la.map((p, i) => lerp(p, lb[i], x)) as Vec3, fov: lerp(a.fov ?? DEFAULT_FOV, b.fov ?? DEFAULT_FOV, x)};
}

export type FlyOptions = {from: Pose; to: Pose; start?: number; dur?: number; ease?: string; arc?: number};

/**
 * Fly from pose `from` to pose `to` between start and start + dur seconds.
 * ease: "inOut" (common flight, speed peak at 45 %), "stop" (hard stop, peak at 70 %), "open" (the opening crane,
 * peak at 10 %, long slowdown), "drift" (slow in-shot move).
 */
export function fly(t: number, {from, to, start = 0, dur = 25 / 30, ease = 'inOut', arc = 0}: FlyOptions): Pose {
  const x = flight(progress(t, start, dur), FLIGHT_PEAK[ease] ?? FLIGHT_PEAK.inOut);
  return blendPose(from, to, x, arc);
}

/** Crane: rise or fall by height while looking at look; a drift with a vertical move. */
export function crane(
  t: number,
  {pos, look = DEFAULT_LOOK, height = 3, start = 0, dur = 40 / 30, fov}: {pos: Vec3; look?: Vec3; height?: number; start?: number; dur?: number; fov?: number},
): Pose {
  const to: Pose = {pos: [pos[0], pos[1] + height, pos[2]], look, fov};
  return fly(t, {from: {pos, look, fov}, to, start, dur, ease: 'drift'});
}

/** Push in (amount > 0) or pull back (amount < 0) along the line of sight by amount units. */
export function push(
  t: number,
  {pos, look = DEFAULT_LOOK, amount = 2, start = 0, dur = 40 / 30, fov, ease = 'drift'}: {pos: Vec3; look?: Vec3; amount?: number; start?: number; dur?: number; fov?: number; ease?: string},
): Pose {
  const d = new THREE.Vector3(look[0] - pos[0], look[1] - pos[1], look[2] - pos[2]).normalize().multiplyScalar(amount);
  const to: Pose = {pos: [pos[0] + d.x, pos[1] + d.y, pos[2] + d.z], look, fov};
  return fly(t, {from: {pos, look, fov}, to, start, dur, ease});
}

/** Orbit around center at radius and height, starting at angle (radians), turning speed radians per second. */
export function orbit(
  t: number,
  {center = DEFAULT_LOOK, radius = 8, height = 3, angle = 0, speed = 0.1, look, fov}: {center?: Vec3; radius?: number; height?: number; angle?: number; speed?: number; look?: Vec3; fov?: number},
): Pose {
  const a = angle + speed * t;
  return {pos: [center[0] + radius * Math.sin(a), center[1] + height, center[2] + radius * Math.cos(a)], look: look ?? center, fov};
}
