// The screenshot scenes behind ?shot=start|play|duel|end. Each one plays the real rules
// forward from a fresh world for a fixed time, the player steered by a simple autopilot
// (chase a point ahead on the centreline, brake when the road bends hard), so the frame is
// what a short game really looks like and the same seed always gives the same frame.

import { FIELD, STEP } from './config.js';
import { SCREEN_COUNTDOWN, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 2;
const PLAY_SECONDS = 18;
const DUEL_SECONDS = 13;
const END_LIMIT_SECONDS = 600;

/** Steer the player toward a point ahead on the centreline; brake for a sharp bend. */
function autopilot(world) {
  const { state } = world;
  const player = state.cars[0];
  const line = state.line;
  const look = 26 + Math.abs(player.speed) * 0.16;
  const per = state.length / line.length;
  const targetIndex = (player.sample + Math.round(look / per)) % line.length;
  const target = line[targetIndex];
  const want = Math.atan2(target.y - player.y, target.x - player.x);
  let diff = want - player.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const ahead = line[(player.sample + 90) % line.length];
  let bend = ahead.angle - player.angle;
  while (bend > Math.PI) bend -= 2 * Math.PI;
  while (bend < -Math.PI) bend += 2 * Math.PI;
  const bendAbs = Math.abs(bend);
  const cornerSpeed = bendAbs > 1.0 ? 280 : bendAbs > 0.55 ? 380 : 540;
  const throttle = player.speed > cornerSpeed ? (player.speed - cornerSpeed > 150 ? -1 : -0.4) : 1;
  const steer = diff > 0.15 ? 1 : diff < -0.15 ? -1 : diff * 4;
  return { throttle, steer };
}

function raceFor(world, seconds, drive) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(STEP, drive(world));
    if (world.state.finished) return events;
  }
  return 0;
}

/**
 * Set `world` to the named scene (start, play, duel or end; any other name is start) and
 * return the screen to draw over it and the best lap to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'duel' && name !== 'end') {
    // Title over the grid: cars lined up behind the checkered line.
    return { screen: SCREEN_TITLE, best: 0 };
  }
  // Countdown first, then race under the autopilot.
  while (!world.state.started) world.step(STEP, { throttle: 0, steer: 0 });
  if (name === 'play') {
    raceFor(world, PLAY_SECONDS, autopilot);
    return { screen: SCREEN_PLAY, best: world.state.cars[0].bestLapMs };
  }
  if (name === 'duel') {
    raceFor(world, DUEL_SECONDS, autopilot);
    return { screen: SCREEN_PLAY, best: world.state.cars[0].bestLapMs };
  }
  raceFor(world, END_LIMIT_SECONDS, autopilot);
  return { screen: world.state.finished ? SCREEN_OVER : SCREEN_PLAY, best: world.state.cars[0].bestLapMs };
}
