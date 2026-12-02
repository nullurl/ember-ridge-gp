// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between five screens: title, countdown, play, paused and results.
//
// ?seed=N fixes the track variation. ?shot=start|play|duel|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot.
import { BEST_KEY, CAR, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BOOST, EVENT_FINISH, EVENT_LAP } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_COUNTDOWN, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best lap then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, world.state.countdown);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let lastCount = 4;

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startRace() {
    world.reset();
    lastCount = 4;
    screen = SCREEN_COUNTDOWN;
    audio.unlock();
    announce('Countdown. Three, two, one, go.');
  }

  function endRace() {
    screen = SCREEN_OVER;
    const player = world.state.cars[0];
    if (player.bestLapMs > 0 && (best === 0 || player.bestLapMs < best)) {
      best = player.bestLapMs;
      saveBest(best);
    }
    const place = ['1st', '2nd', '3rd', '4th'][world.state.position - 1];
    announce(`Finished ${place}. Best lap ${player.bestLapMs} milliseconds.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startRace();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Racing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) return;
    if (screen === SCREEN_COUNTDOWN) {
      const before = Math.ceil(world.state.countdown);
      const events = world.step(STEP, { throttle: 0, steer: 0 });
      const after = Math.ceil(world.state.countdown);
      if (after < before && after >= 0) audio.count(after === 0);
      if (world.state.started) {
        screen = SCREEN_PLAY;
        announce('Go! Race.');
      }
      return events;
    }
    if (screen !== SCREEN_PLAY) return;
    const player = world.state.cars[0];
    const drive = {
      throttle: input.throttle(),
      steer: input.steer(player.angle, player.x, player.y),
    };
    const events = world.step(STEP, drive);
    audio.engine(Math.abs(player.speed) / CAR.topSpeed, Math.abs(player.drift) > 0.2);
    if (events & EVENT_LAP) {
      audio.lap();
      announce(`Lap ${Math.min(player.lap, 3)} of 3. Position ${world.state.position}.`);
    }
    if (events & EVENT_BOOST) audio.boost();
    if (events & EVENT_FINISH) {
      audio.finish();
      endRace();
    }
    return events;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_COUNTDOWN || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_COUNTDOWN || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, world.state.countdown);
  }

  // Leaving the tab pauses a running race rather than letting rivals pull away unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Ridge GP. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
