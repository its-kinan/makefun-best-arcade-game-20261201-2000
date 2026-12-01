// Starforge Salvage — tuning constants and palette.
// One place for every number the game balances on, so a wave or a score
// rule can be retuned without touching the simulation or the renderer.

export const VIEW = { width: 1280, height: 720 };

export const SHIP = {
  y: 636,
  halfWidth: 46,
  halfHeight: 16,
  speed: 560, // px per second, keyboard
  mouseSpeed: 14, // lerp factor per tick toward the pointer
  invulnerableTicks: 120, // 2 seconds after a mine hit
};

export const FIELD = {
  top: 96, // below the HUD band
  bottom: 700,
  shardBaseSpeed: 135,
  shardSpeedPerWave: 20,
  mineBaseSpeed: 100,
  mineSpeedPerWave: 14,
  spawnBaseTicks: 38, // ~0.63s at 60 ticks/s
  spawnMinTicks: 16,
  spawnStepPerWave: 4,
  mineChanceBase: 0.12,
  mineChancePerWave: 0.02,
  mineChanceCap: 0.30,
  coreChance: 0.06, // golden core shard instead of a plain shard
  shardsPerWave: 15, // catches that advance the wave
};

export const SCORE = {
  shard: 10,
  core: 50,
  nearMiss: 5,
  nearMissRadius: 52,
  comboStep: 5, // every 5 consecutive catches raises the multiplier
  comboMax: 5,
  pulseBonus: 25, // per mine cleared by a pulse
};

export const LIVES = 3;
export const PULSE_MAX = 3;

export const PALETTE = {
  skyTop: '#060a1d',
  skyMid: '#0d1030',
  skyBottom: '#1c0b33',
  nebulaPurple: 'rgba(124, 58, 237, 0.20)',
  nebulaTeal: 'rgba(45, 212, 191, 0.14)',
  nebulaPink: 'rgba(236, 72, 153, 0.12)',
  hudPanel: 'rgba(6, 10, 29, 0.72)',
  hudLine: 'rgba(103, 232, 249, 0.35)',
  textBright: '#e8fbff',
  textDim: '#8fb8c9',
  cyan: '#22d3ee',
  cyanSoft: '#67e8f9',
  gold: '#fbbf24',
  goldSoft: '#fde68a',
  red: '#f43f5e',
  redSoft: '#fb7185',
  violet: '#a78bfa',
  shipHull: '#dbeafe',
  shipTrim: '#22d3ee',
  shipGlow: 'rgba(34, 211, 238, 0.55)',
};
