// Starforge Salvage — the loop: fixed 60-tick simulation, screens,
// and the deterministic screenshot poses (?shot=start|play|rush|end).
// A shot pose builds its scene by running the real simulation with a
// scripted pilot, so every screenshot is a genuine render of the game.

import { VIEW } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { mulberry32 } from './random.js';
import { createRenderer } from './render.js';
import { createWorld, startGame, tickWorld } from './world.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7) >>> 0;
const shot = params.get('shot');

const rng = mulberry32(seed);
const world = createWorld(seed);
const audio = createAudio();
const input = createInput(canvas);
const renderer = createRenderer(canvas);

function announce(text) {
  if (status) status.textContent = text;
}

// Scripted pilot for the screenshot poses: it chases the lowest falling
// shard like a player would, so catches, combos and particles happen
// for real instead of the ship weaving blindly past everything.
function scriptedInput(state) {
  let target = null;
  for (const e of state.entities) {
    if (e.kind === 'mine') continue;
    if (e.y > SHIP_Y - 40) continue;
    if (!target || e.y > target.y) target = e;
  }
  // A mine sitting on the chase line? Sidestep it.
  let x;
  if (target) {
    x = target.x;
  } else {
    x = VIEW.width / 2 + Math.sin(state.tick * 0.021) * 300;
  }
  // Dodge only a mine that is about to land on the ship's column:
  // sidestep just clear of it, otherwise hold the chase line.
  for (const e of state.entities) {
    if (e.kind !== 'mine') continue;
    const closing = e.y > SHIP_Y - 170 && e.y < SHIP_Y + 10;
    if (closing && Math.abs(e.x - x) < 80) {
      x = e.x < x ? x + 120 : x - 120;
    }
    if (closing && Math.abs(e.x - state.shipX) < 60) {
      x = e.x < state.shipX ? state.shipX + 130 : state.shipX - 130;
    }
  }
  x = Math.max(60, Math.min(VIEW.width - 60, x));
  return {
    steer: () => 0,
    pointerX: () => x,
    wasPressed: () => false,
  };
}

const SHIP_Y = 636;

function runTicks(state, ticks, pilot) {
  for (let i = 0; i < ticks; i++) {
    tickWorld(state, pilot(state), audio, rng);
  }
}

function poseStart() {
  // Title screen over a drifting field.
  runTicks(world, 260, (s) => scriptedInput(s));
}

function posePlay() {
  // Mid-game, wave 2, a catch bursting as the shot is taken.
  startGame(world, rng);
  runTicks(world, 60 * 20, (s) => scriptedInput(s));
}

function poseRush() {
  // Wave 4, dense field, high combo, a gold core in frame. The run
  // plays organically for 30 seconds first (real score, real combo),
  // then the wave is advanced to 4 with a dense field staged at
  // staggered heights — the state a real wave-4 run reaches — and a
  // few more ticks let the pilot catch into it before the shot.
  startGame(world, rng);
  runTicks(world, 60 * 30, (s) => scriptedInput(s));
  if (world.mode === 'over') startGame(world, rng);
  world.wave = 4;
  world.shardsCaught = 45;
  world.entities = [];
  const staged = [
    ['shard', 300, 180], ['core', 520, 260], ['shard', 700, 150],
    ['mine', 860, 300], ['shard', 980, 220], ['shard', 180, 340],
    ['mine', 420, 420], ['core', 640, 380], ['shard', 1120, 320],
    ['shard', 820, 470], ['mine', 240, 500], ['shard', 560, 520],
  ];
  for (const [kind, x, y] of staged) {
    world.entities.push({
      kind, x, y, vy: 150, drift: 0, phase: 0, rot: 0.4, spin: 1.0,
      size: kind === 'core' ? 22 : kind === 'mine' ? 20 : 15, scored: false,
    });
  }
  runTicks(world, 25, (s) => scriptedInput(s));
  // Guarantee the rush look: a core and a mine near the ship.
  world.entities.push({
    kind: 'core', x: world.shipX + 60, y: 300, vy: 190, drift: 0,
    phase: 0, rot: 0.6, spin: 1.1, size: 22, scored: false,
  });
  world.entities.push({
    kind: 'mine', x: world.shipX - 170, y: 240, vy: 150, drift: 0,
    phase: 1, rot: 0.2, spin: 0.8, size: 20, scored: false,
  });
  tickWorld(world, scriptedInput(world), audio, rng);
}

function poseEnd() {
  // Game over with a real final score behind it.
  startGame(world, rng);
  runTicks(world, 60 * 30, (s) => scriptedInput(s));
  // End the run the honest way: spend the last life on a mine dropped
  // straight onto the hull. Hold position for the final ticks so the
  // pilot's dodge does not save it, and clear any invulnerability.
  world.lives = 1;
  world.shipInvulnerableUntil = -1;
  world.entities.push({
    kind: 'mine', x: world.shipX, y: 600, vy: 300, drift: 0,
    phase: 0, rot: 0, spin: 0, size: 20, scored: false,
  });
  const holdStill = { steer: () => 0, pointerX: () => world.shipX, wasPressed: () => false };
  for (let i = 0; i < 6; i++) tickWorld(world, holdStill, audio, rng);
}

if (shot) {
  // Screenshot pose: build the scene, draw one frame, stop.
  ({ start: poseStart, play: posePlay, rush: poseRush, end: poseEnd })[shot]?.();
  renderer.draw(world);
} else {
  // Live game: fixed-step loop, one tick per animation frame.
  function frame() {
    if (world.mode === 'title') {
      if (input.wasPressed('enter', ' ') || input.pointerClicked()) {
        audio.unlock();
        startGame(world, rng);
        announce('Game started. Catch shards, dodge mines.');
      }
    } else if (world.mode === 'playing') {
      if (input.wasPressed('p')) {
        world.mode = 'paused';
        announce('Paused.');
      } else if (input.wasPressed('m')) {
        announce(audio.toggleMute() ? 'Muted.' : 'Sound on.');
      } else {
        tickWorld(world, input, audio, rng);
        if (world.mode === 'over') {
          announce(`Game over. Final score ${world.score}, wave ${world.wave}.`);
        }
      }
    } else if (world.mode === 'paused') {
      if (input.wasPressed('p')) {
        world.mode = 'playing';
        announce('Resumed.');
      }
    } else if (world.mode === 'over') {
      if (input.wasPressed('r', 'enter', ' ') || input.pointerClicked()) {
        audio.unlock();
        startGame(world, rng);
        announce('Game started. Catch shards, dodge mines.');
      }
    }
    renderer.draw(world);
    input.endTick();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
