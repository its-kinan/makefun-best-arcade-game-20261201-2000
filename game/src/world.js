// Starforge Salvage — the simulation: field, ship, waves, scoring.
// Pure fixed-tick logic (60 ticks a second). Every spawn, drift and
// collision comes from the seeded generator, so the same seed and the
// same inputs play the same game. No clocks, no wall time.

import { FIELD, LIVES, PULSE_MAX, SCORE, SHIP, VIEW } from './config.js';
import { mulberry32, rangeFloat } from './random.js';

const TICK = 1 / 60;

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const state = {
    tick: 0,
    mode: 'title', // title | playing | paused | over
    score: 0,
    lives: LIVES,
    wave: 1,
    combo: 0,
    bestCombo: 0,
    shardsCaught: 0,
    coresCaught: 0,
    minesDodged: 0,
    nearMisses: 0,
    pulses: PULSE_MAX,
    pulseUsed: 0,
    shipX: VIEW.width / 2,
    shipInvulnerableUntil: -1,
    shake: 0,
    spawnIn: 30,
    entities: [], // {kind:'shard'|'core'|'mine', x, y, vy, drift, phase, rot, spin, size, scored}
    particles: [], // {x, y, vx, vy, life, maxLife, color, size}
    floaters: [], // {x, y, text, life, color}
    banner: null, // {text, sub, until}
    stars: buildStars(rng),
    planetSeed: rng(),
  };
  return state;
}

// Three parallax star layers, fixed at world creation.
function buildStars(rng) {
  const layers = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = [70, 46, 26][layer];
    const stars = [];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: rangeFloat(rng, 0, VIEW.width),
        y: rangeFloat(rng, 0, VIEW.height),
        r: rangeFloat(rng, 0.6, 1.1 + layer * 0.7),
        tw: rangeFloat(rng, 0, Math.PI * 2),
        speed: [6, 14, 26][layer],
      });
    }
    layers.push(stars);
  }
  return layers;
}

export function comboMultiplier(combo) {
  return Math.min(1 + Math.floor(combo / SCORE.comboStep), SCORE.comboMax);
}

function waveOf(state) {
  return 1 + Math.floor(state.shardsCaught / FIELD.shardsPerWave);
}

function spawnIntervalTicks(wave) {
  return Math.max(
    FIELD.spawnMinTicks,
    FIELD.spawnBaseTicks - (wave - 1) * FIELD.spawnStepPerWave,
  );
}

function mineChance(wave) {
  return Math.min(
    FIELD.mineChanceCap,
    FIELD.mineChanceBase + (wave - 1) * FIELD.mineChancePerWave,
  );
}

function spawnEntity(state, rng) {
  const wave = state.wave;
  const roll = rng();
  const kind = roll < mineChance(wave)
    ? 'mine'
    : roll < mineChance(wave) + FIELD.coreChance ? 'core' : 'shard';
  const baseSpeed = kind === 'mine'
    ? FIELD.mineBaseSpeed + (wave - 1) * FIELD.mineSpeedPerWave
    : FIELD.shardBaseSpeed + (wave - 1) * FIELD.shardSpeedPerWave;
  state.entities.push({
    kind,
    x: rangeFloat(rng, 40, VIEW.width - 40),
    y: -30,
    vy: baseSpeed * rangeFloat(rng, 0.9, 1.25),
    drift: rangeFloat(rng, -28, 28),
    phase: rangeFloat(rng, 0, Math.PI * 2),
    rot: rangeFloat(rng, 0, Math.PI * 2),
    spin: rangeFloat(rng, -1.4, 1.4),
    size: kind === 'core' ? 22 : kind === 'mine' ? 20 : 15,
    scored: false,
  });
}

function burst(state, x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + state.tick * 0.01;
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * speed * (0.5 + (i % 3) * 0.25),
      vy: Math.sin(angle) * speed * (0.5 + (i % 3) * 0.25) - 30,
      life: 28, maxLife: 28,
      color, size: 3 + (i % 3),
    });
  }
}

function floater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, life: 55, color });
}

function setBanner(state, text, sub, ticks) {
  state.banner = { text, sub, until: state.tick + ticks };
}

function catchEntity(state, e, audio) {
  const mult = comboMultiplier(state.combo);
  if (e.kind === 'core') {
    state.coresCaught += 1;
    state.score += SCORE.core * mult;
    floater(state, e.x, e.y - 18, `+${SCORE.core * mult} CORE`, '#fde68a');
    burst(state, e.x, e.y, '#fbbf24', 16, 190);
    audio.catchCore();
  } else {
    state.score += SCORE.shard * mult;
    floater(state, e.x, e.y - 14, `+${SCORE.shard * mult}`, '#67e8f9');
    burst(state, e.x, e.y, '#22d3ee', 10, 140);
    audio.catchShard(state.combo);
  }
  state.combo += 1;
  state.bestCombo = Math.max(state.bestCombo, state.combo);
  state.shardsCaught += 1;
  const wave = waveOf(state);
  if (wave > state.wave) {
    state.wave = wave;
    state.pulses = Math.min(PULSE_MAX, state.pulses + 1);
    setBanner(state, `WAVE ${wave}`, 'faster field · +1 pulse', 110);
    audio.waveUp();
  }
}

function mineHit(state, e, audio) {
  state.lives -= 1;
  state.combo = 0;
  state.shake = 14;
  state.shipInvulnerableUntil = state.tick + SHIP.invulnerableTicks;
  burst(state, state.shipX, SHIP.y, '#f43f5e', 26, 260);
  burst(state, e.x, e.y, '#fb7185', 18, 200);
  audio.mineHit();
  if (state.lives <= 0) {
    state.mode = 'over';
    audio.gameOver();
  }
}

function firePulse(state, audio) {
  if (state.pulses <= 0) return;
  state.pulses -= 1;
  state.pulseUsed += 1;
  let cleared = 0;
  state.entities = state.entities.filter((e) => {
    if (e.kind === 'mine') {
      burst(state, e.x, e.y, '#fb7185', 12, 180);
      cleared += 1;
      return false;
    }
    return true;
  });
  if (cleared > 0) {
    state.score += cleared * SCORE.pulseBonus;
    floater(state, state.shipX, SHIP.y - 60, `PULSE +${cleared * SCORE.pulseBonus}`, '#a78bfa');
  }
  state.shake = Math.max(state.shake, 6);
  audio.pulse();
}

// One fixed tick of play. `input` carries steer (-1/0/1), pointerX and
// the edge-triggered actions; `audio` is the synth. Shot scripts call
// this directly with scripted input.
export function tickWorld(state, input, audio, rng) {
  state.tick += 1;
  if (state.banner && state.tick > state.banner.until) state.banner = null;

  // Starfield always drifts, even on the title screen.
  for (const layer of state.stars) {
    for (const s of layer) {
      s.y += (s.speed * TICK) % VIEW.height;
      if (s.y > VIEW.height) s.y -= VIEW.height;
      s.tw += 0.03;
    }
  }

  // Particles and floaters age in every mode.
  state.particles = state.particles.filter((p) => {
    p.x += p.vx * TICK;
    p.y += p.vy * TICK;
    p.vy += 60 * TICK;
    p.life -= 1;
    return p.life > 0;
  });
  state.floaters = state.floaters.filter((f) => {
    f.y -= 0.7;
    f.life -= 1;
    return f.life > 0;
  });
  if (state.shake > 0) state.shake -= 1;

  if (state.mode === 'title') {
    // Ambient drift: a few shards and one mine wander the title screen.
    if (state.entities.length < 9 && state.tick % 40 === 0) spawnEntity(state, rng);
    driftEntities(state);
    return;
  }
  if (state.mode !== 'playing') return;

  // Steering: keys win over the pointer when both are present.
  const steer = input.steer();
  if (steer !== 0) {
    state.shipX += steer * SHIP.speed * TICK;
  } else if (input.pointerX() !== null) {
    const target = input.pointerX();
    state.shipX += (target - state.shipX) * 0.18;
  }
  state.shipX = Math.max(SHIP.halfWidth, Math.min(VIEW.width - SHIP.halfWidth, state.shipX));

  if (input.wasPressed(' ', 'spacebar')) firePulse(state, audio);

  // Spawning: one entity per interval, plus a second one a third of the
  // time once the field is busy (wave 3+), so later waves feel dense.
  state.spawnIn -= 1;
  if (state.spawnIn <= 0) {
    spawnEntity(state, rng);
    if (state.wave >= 3 && rng() < 0.35) spawnEntity(state, rng);
    state.spawnIn = spawnIntervalTicks(state.wave);
  }

  // Falling, catching, dodging.
  const shipTop = SHIP.y - SHIP.halfHeight;
  const invulnerable = state.tick < state.shipInvulnerableUntil;
  const kept = [];
  for (const e of state.entities) {
    e.y += e.vy * TICK;
    e.x += Math.sin(state.tick * 0.02 + e.phase) * e.drift * TICK;
    e.rot += e.spin * TICK;
    const dx = Math.abs(e.x - state.shipX);
    const dy = Math.abs(e.y - SHIP.y);
    const caught = dy < SHIP.halfHeight + e.size && dx < SHIP.halfWidth + e.size * 0.6;
    if (caught && e.kind !== 'mine') {
      catchEntity(state, e, audio);
      continue;
    }
    if (caught && e.kind === 'mine' && !invulnerable) {
      mineHit(state, e, audio);
      if (state.mode === 'over') return;
      continue;
    }
    if (e.y > FIELD.bottom + 40) {
      if (e.kind === 'mine') {
        state.minesDodged += 1;
      }
      // A shard that slips past is simply lost: the combo survives,
      // so a run keeps building instead of stalling on one miss.
      continue;
    }
    // Near miss: a mine slides past the hull close enough to feel.
    if (e.kind === 'mine' && !e.scored && e.y > SHIP.y + 30 && dx < SCORE.nearMissRadius) {
      e.scored = true;
      state.nearMisses += 1;
      state.score += SCORE.nearMiss;
      floater(state, e.x, SHIP.y - 40, `CLOSE +${SCORE.nearMiss}`, '#fda4af');
      audio.nearMiss();
    }
    kept.push(e);
  }
  state.entities = kept;
}

function driftEntities(state) {
  for (const e of state.entities) {
    e.y += e.vy * TICK * 0.6;
    e.x += Math.sin(state.tick * 0.02 + e.phase) * e.drift * TICK;
    e.rot += e.spin * TICK;
    if (e.y > FIELD.bottom + 40) {
      e.y = -30;
      e.x = 60 + ((e.x * 7 + 130) % (VIEW.width - 120));
    }
  }
}

export function startGame(state, rng) {
  // Reset the run in place; the starfield and the generator keep their
  // state so a fresh run still plays a fresh field.
  state.tick = 0;
  state.mode = 'playing';
  state.score = 0;
  state.lives = LIVES;
  state.wave = 1;
  state.combo = 0;
  state.bestCombo = 0;
  state.shardsCaught = 0;
  state.coresCaught = 0;
  state.minesDodged = 0;
  state.nearMisses = 0;
  state.pulses = PULSE_MAX;
  state.pulseUsed = 0;
  state.shipX = VIEW.width / 2;
  state.shipInvulnerableUntil = -1;
  state.shake = 0;
  state.spawnIn = 45;
  state.entities = [];
  state.particles = [];
  state.floaters = [];
  setBanner(state, 'WAVE 1', 'catch the shards · dodge the mines', 130);
}
