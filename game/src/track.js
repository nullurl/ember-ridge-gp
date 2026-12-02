// The circuit: a closed loop through control points, sampled into a dense centreline
// polyline. Everything about position on track — nearest point, lap progress, off-track,
// the finish line — is read off that polyline, so the world, the AI and the renderer all
// agree on where the road is.

import { TRACK_HALF } from './config.js';

/** Control points of the Ember Ridge circuit, clockwise from the start straight. */
export const CONTROL_POINTS = [
  { x: 250, y: 585 },
  { x: 560, y: 610 },
  { x: 900, y: 595 },
  { x: 1105, y: 500 },
  { x: 1120, y: 330 },
  { x: 990, y: 195 },
  { x: 760, y: 140 },
  { x: 520, y: 155 },
  { x: 360, y: 230 },
  { x: 275, y: 330 },
  { x: 185, y: 375 },
  { x: 175, y: 495 },
];

/** Samples per control-point span: the polyline is dense enough that nearest-sample is exact. */
const SAMPLES_PER_SPAN = 48;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x:
      0.5 *
      (2 * p1.x +
        (-p0.x + p2.x) * t +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y:
      0.5 *
      (2 * p1.y +
        (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

/** Build the sampled centreline: [{x, y, angle}] with angle the driving direction. */
export function buildCentreline() {
  const pts = CONTROL_POINTS;
  const n = pts.length;
  const line = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SPAN; s += 1) {
      line.push(catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SPAN));
    }
  }
  for (let i = 0; i < line.length; i += 1) {
    const a = line[i];
    const b = line[(i + 1) % line.length];
    a.angle = Math.atan2(b.y - a.y, b.x - a.x);
  }
  return line;
}

/** Total length of the centreline, in pixels. */
export function trackLength(line) {
  let total = 0;
  for (let i = 0; i < line.length; i += 1) {
    const a = line[i];
    const b = line[(i + 1) % line.length];
    total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return total;
}

/**
 * Nearest centreline sample to (x, y), searching outward from a hint index so a full scan
 * is only needed once. Returns {index, dist, lateral} where lateral is the signed offset
 * from the centreline (positive to the left of the driving direction).
 */
export function nearestSample(line, x, y, hint) {
  const n = line.length;
  let best = hint;
  let bestDist = Infinity;
  // Coarse sweep every 8th sample, then refine around the winner: the car moves little
  // per step, so the hint is almost always right and the sweep stays cheap.
  for (let i = 0; i < n; i += 8) {
    const dx = line[i].x - x;
    const dy = line[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  for (let k = -8; k <= 8; k += 1) {
    const i = (best + k + n) % n;
    const dx = line[i].x - x;
    const dy = line[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  const p = line[best];
  const dx = x - p.x;
  const dy = y - p.y;
  const lateral = -Math.sin(p.angle) * dx + Math.cos(p.angle) * dy;
  return { index: best, dist: Math.sqrt(bestDist), lateral };
}

/** True when the point is on the asphalt (inside the half-width, with a small margin). */
export function onTrack(sample) {
  return sample.dist <= TRACK_HALF + 4;
}

/** True when the car sits on a boost pad: its centreline progress falls in a pad range. */
export function onBoostPad(line, index, pads) {
  const progress = index / line.length;
  for (const pad of pads) {
    if (progress >= pad.from && progress <= pad.to) return true;
  }
  return false;
}

/**
 * Advance unwrapped progress: given the previous sample index and the new one, return the
 * new unwrapped sample count (grows past line.length as laps are completed, so lap = floor
 * of progress / line.length). Backwards movement across the line counts back.
 */
export function advanceProgress(line, prevIndex, nextIndex, unwrapped) {
  const n = line.length;
  let delta = nextIndex - prevIndex;
  if (delta > n / 2) delta -= n;
  else if (delta < -n / 2) delta += n;
  return unwrapped + delta;
}
