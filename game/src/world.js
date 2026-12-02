// The race: four cars on the Ember Ridge circuit, arcade physics, lap counting and the
// race clock. The player drives with throttle and steering; the three rivals follow the
// centreline with their own top speeds and racing lines, so the field stays close for a
// whole race. Crossing the checkered line advances the lap; three laps end the race.

import { BOOST_PADS, BOOST_FORCE, BOOST_TIME, CAR, KMH, LAPS, RACERS, STEP, TRACK_HALF } from './config.js';
import { advanceProgress, buildCentreline, nearestSample, onBoostPad, onTrack, trackLength } from './track.js';

export const EVENT_FINISH = 1;
export const EVENT_LAP = 2;
export const EVENT_BOOST = 4;
export const EVENT_OFFTRACK = 8;

const RIVAL_NAMES = ['Vex', 'Mira', 'Juno'];
const RIVAL_SPEEDS = [0.94, 0.97, 1.0];
const RIVAL_LANES = [-16, 14, 2];
const RIVAL_WOBBLE = [0.5, 0.9, 0.7];

/** Countdown seconds before the green light. */
export const COUNTDOWN = 3;

function makeCar(name, color, dark, isPlayer, x, y, angle) {
  return {
    name,
    color,
    dark,
    isPlayer,
    x,
    y,
    angle,
    speed: 0,
    drift: 0,
    sample: 0,
    progress: 0,
    lap: 1,
    lapStart: 0,
    lastLapMs: 0,
    bestLapMs: 0,
    finished: false,
    finishMs: 0,
    /** The first crossing of the line starts lap 1; only later crossings complete a lap. */
    started: false,
    boost: 0,
    offTrack: false,
    steer: 0,
    throttle: 0,
  };
}

export function createWorld(random) {
  const line = buildCentreline();
  const length = trackLength(line);
  const state = {
    line,
    length,
    cars: [],
    raceMs: 0,
    countdown: COUNTDOWN,
    started: false,
    finished: false,
    position: 1,
    skids: [],
    sparks: [],
    seed: random,
  };

  function gridSpot(slot) {
    // Grid slots behind the line: two rows of two, player last so the pack is ahead.
    const back = 32 + Math.floor(slot / 2) * 42;
    const side = slot % 2 === 0 ? -22 : 22;
    const p = line[0];
    const nx = -Math.sin(p.angle);
    const ny = Math.cos(p.angle);
    return {
      x: p.x - Math.cos(p.angle) * back + nx * side,
      y: p.y - Math.sin(p.angle) * back + ny * side,
      angle: p.angle,
    };
  }

  function reset() {
    state.cars = [];
    const slots = [3, 0, 1, 2]; // player starts last, rivals ahead
    for (let i = 0; i < RACERS; i += 1) {
      const spot = gridSpot(slots[i]);
      if (i === 0) {
        state.cars.push(makeCar('You', '#ff7a1a', '#c85a08', true, spot.x, spot.y, spot.angle));
      } else {
        const r = i - 1;
        state.cars.push(
          makeCar(RIVAL_NAMES[r], ['#19b8c4', '#8b5cf6', '#a3c614'][r], ['#0e7d87', '#5b34b3', '#748d0c'][r], false, spot.x, spot.y, spot.angle),
        );
      }
    }
    for (const car of state.cars) {
      const s = nearestSample(line, car.x, car.y, 0);
      car.sample = s.index;
      car.progress = s.index - line.length; // grid sits just behind the line: lap 1 starts at 0
      car.lap = 1;
      car.lapStart = 0;
      car.lastLapMs = 0;
      car.bestLapMs = 0;
      car.finished = false;
      car.finishMs = 0;
      car.started = false;
      car.speed = 0;
      car.drift = 0;
      car.boost = 0;
    }
    state.raceMs = 0;
    state.countdown = COUNTDOWN;
    state.started = false;
    state.finished = false;
    state.position = RACERS;
    state.skids = [];
    state.sparks = [];
  }

  function driveCar(car, dt, throttle, steer, topScale) {
    const sample = nearestSample(line, car.x, car.y, car.sample);
    car.sample = sample.index;
    car.offTrack = !onTrack(sample);
    const top = CAR.topSpeed * topScale * (car.offTrack ? CAR.offTrackTop : 1);
    if (throttle > 0) {
      car.speed += CAR.accel * throttle * dt;
      if (car.boost > 0) car.speed += BOOST_FORCE * dt;
    } else if (throttle < 0) {
      car.speed += (car.speed > 20 ? -CAR.brake : CAR.accel * 0.5) * dt;
    } else {
      car.speed -= Math.sign(car.speed) * 140 * dt;
      if (Math.abs(car.speed) < 5) car.speed = 0;
    }
    // Rolling drag grows with speed; grass drags harder.
    car.speed -= car.speed * (car.offTrack ? 0.9 : 0.22) * dt;
    if (car.speed > top) car.speed = top;
    if (car.speed < -CAR.reverseMax) car.speed = -CAR.reverseMax;
    if (car.boost > 0) car.boost -= dt;

    // Steering bites harder the faster the car goes, then eases off near the top end.
    const grip = car.offTrack ? CAR.offTrackGrip : CAR.grip;
    const steerAuthority = Math.min(1, Math.abs(car.speed) / 160) * (1 - Math.abs(car.speed) / (CAR.topSpeed * 2.4));
    car.angle += steer * grip * steerAuthority * dt * Math.sign(car.speed || 1);
    car.steer = steer;
    car.throttle = throttle;

    // Drift: hard steering at speed slides the tail out, leaves skid marks and scrubs speed.
    const drifting = Math.abs(steer) > 0.6 && Math.abs(car.speed) > 300;
    const targetDrift = drifting ? steer * 0.35 : 0;
    car.drift += (targetDrift - car.drift) * Math.min(1, 6 * dt);
    if (drifting) car.speed -= 26 * dt;

    const heading = car.angle + car.drift;
    car.x += Math.cos(heading) * car.speed * dt;
    car.y += Math.sin(heading) * car.speed * dt;

    if (drifting && state.skids.length < 240) {
      const bx = car.x - Math.cos(car.angle) * 12;
      const by = car.y - Math.sin(car.angle) * 12;
      state.skids.push({ x: bx, y: by, angle: car.angle, life: 1 });
    }
    if (car.boost > 0 && state.sparks.length < 120) {
      const bx = car.x - Math.cos(car.angle) * 20;
      const by = car.y - Math.sin(car.angle) * 20;
      state.sparks.push({ x: bx + (random() - 0.5) * 14, y: by + (random() - 0.5) * 14, life: 0.5 });
    }
    return sample;
  }

  function driveRival(car, index, dt) {
    // Off the road: forget the racing line and steer straight back to the nearest
    // centreline point, gently, until the asphalt is under the car again.
    if (car.offTrack) {
      const p = line[car.sample];
      const want = Math.atan2(p.y - car.y, p.x - car.x);
      let diff = want - car.angle;
      while (diff > Math.PI) diff -= 2 * Math.PI;
      while (diff < -Math.PI) diff += 2 * Math.PI;
      driveCar(car, dt, 0.7, diff > 0.15 ? 1 : diff < -0.15 ? -1 : diff * 4, RIVAL_SPEEDS[index]);
      return;
    }
    // Chase a point ahead on the centreline, offset onto the rival's racing line.
    const look = 26 + Math.abs(car.speed) * 0.16;
    const targetIndex = (car.sample + Math.round(look / (length / line.length))) % line.length;
    const target = line[targetIndex];
    const lane = RIVAL_LANES[index] + Math.sin(state.raceMs / 1000 + index * 2.1) * 6 * RIVAL_WOBBLE[index];
    const tx = target.x - Math.sin(target.angle) * lane;
    const ty = target.y + Math.cos(target.angle) * lane;
    const want = Math.atan2(ty - car.y, tx - car.x);
    let diff = want - car.angle;
    while (diff > Math.PI) diff -= 2 * Math.PI;
    while (diff < -Math.PI) diff += 2 * Math.PI;
    // Brake early for a sharp corner ahead: look further and cap the speed by the bend.
    const ahead = line[(car.sample + 90) % line.length];
    let bend = ahead.angle - car.angle;
    while (bend > Math.PI) bend -= 2 * Math.PI;
    while (bend < -Math.PI) bend += 2 * Math.PI;
    const bendAbs = Math.abs(bend);
    const cornerSpeed = bendAbs > 1.0 ? 280 : bendAbs > 0.55 ? 380 : CAR.topSpeed * RIVAL_SPEEDS[index];
    const throttle = car.speed > cornerSpeed ? (car.speed - cornerSpeed > 150 ? -1 : -0.4) : 1;
    const steer = diff > 0.18 ? 1 : diff < -0.18 ? -1 : diff * 4;
    driveCar(car, dt, throttle, steer, RIVAL_SPEEDS[index]);
  }

  function collideCars() {
    // Positional separation only: cars lean on each other and slide past, they do not
    // drain each other's speed — a speed swap every frame while two cars overlap
    // collapses both to a crawl and the pack never recovers.
    for (let i = 0; i < state.cars.length; i += 1) {
      for (let j = i + 1; j < state.cars.length; j += 1) {
        const a = state.cars[i];
        const b = state.cars[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const min = 30;
        if (dist > 0.01 && dist < min) {
          const push = (min - dist) / 2;
          const nx = dx / dist;
          const ny = dy / dist;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
  }

  function lapProgress(car, prevIndex) {
    const before = Math.floor(car.progress / line.length);
    car.progress = advanceProgress(line, prevIndex, car.sample, car.progress);
    const after = Math.floor(car.progress / line.length);
    return after - before;
  }

  function racePosition() {
    const order = [...state.cars].sort((a, b) => b.progress - a.progress);
    return order.indexOf(state.cars[0]) + 1;
  }

  reset();

  return {
    state,
    reset,
    /**
     * Advance the world one fixed step. `drive` is {throttle, steer} for the player; the
     * countdown runs first, then the race. Returns event flags (EVENT_*).
     */
    step(dt, drive) {
      let events = 0;
      if (!state.started) {
        state.countdown -= dt;
        if (state.countdown <= 0) {
          state.started = true;
          state.raceMs = 0;
          for (const car of state.cars) car.lapStart = 0;
        }
        return events;
      }
      state.raceMs += dt * 1000;
      const player = state.cars[0];
      const prevSamples = state.cars.map((car) => car.sample);
      const beforeBoost = player.boost > 0;
      driveCar(player, dt, drive.throttle, drive.steer, 1);
      if (!beforeBoost && player.boost <= 0 && onBoostPad(line, player.sample, BOOST_PADS) && player.speed > 60) {
        player.boost = BOOST_TIME;
        events |= EVENT_BOOST;
      }
      for (let i = 1; i < state.cars.length; i += 1) driveRival(state.cars[i], i - 1, dt);
      collideCars();

      for (let ci = 0; ci < state.cars.length; ci += 1) {
        const car = state.cars[ci];
        const crossed = lapProgress(car, prevSamples[ci]);
        if (crossed > 0 && !car.finished) {
          if (!car.started) {
            // The grid sits behind the line: this first crossing starts lap 1, it does
            // not complete one, so the opening stub never counts as a lap time.
            car.started = true;
            car.lapStart = state.raceMs;
            continue;
          }
          const lapMs = state.raceMs - car.lapStart;
          car.lastLapMs = lapMs;
          if (car.bestLapMs === 0 || lapMs < car.bestLapMs) car.bestLapMs = lapMs;
          car.lapStart = state.raceMs;
          car.lap += crossed;
          if (car.isPlayer) events |= EVENT_LAP;
          if (car.lap > LAPS) {
            car.finished = true;
            car.finishMs = state.raceMs;
          }
        }
      }
      state.position = racePosition();
      if (player.finished && !state.finished) {
        state.finished = true;
        events |= EVENT_FINISH;
      }
      for (const skid of state.skids) skid.life -= dt * 0.25;
      state.skids = state.skids.filter((s) => s.life > 0);
      for (const spark of state.sparks) spark.life -= dt;
      state.sparks = state.sparks.filter((s) => s.life > 0);
      return events;
    },
    /** Kilometres per hour for the speedometer. */
    speedKmh(car) {
      return Math.round(Math.abs(car.speed) * KMH);
    },
    trackLength: length,
  };
}
