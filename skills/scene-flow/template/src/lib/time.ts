export function toFrames(seconds: number, fps: number): number {
  return Math.round(seconds * fps);
}
