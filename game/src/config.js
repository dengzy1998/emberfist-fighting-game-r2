// EMBERFIST — configuration: arena, timing, controls, ladder, upgrades.
// One job: every tunable number in one place.
export const W = 1280;
export const H = 720;
export const FLOOR_Y = 596; // ground line fighters stand on
export const ARENA_LEFT = 70;
export const ARENA_RIGHT = 1210;
export const STEP = 1 / 60; // fixed simulation step (seconds)
export const ROUND_TIME = 60; // seconds per round
export const ROUNDS_TO_WIN = 2; // first to 2 round wins takes the match

// P1: A/D move, W jump, S block, F jab, G heavy, H special.
// P2: arrows move/jump/block, K jab, L heavy, ; (Semicolon) special.
export const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
  jab: 'KeyF', heavy: 'KeyG', special: 'KeyH',
};
export const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
  jab: 'KeyK', heavy: 'KeyL', special: 'Semicolon',
};

// Arcade ladder: 5 stages, a boss at stage 3 and the final boss at stage 5.
export const LADDER = [
  { stage: 1, opponent: 'mira', name: 'Neon Dojo', sub: 'Stage 1 of 5' },
  { stage: 2, opponent: 'bruno', name: 'Iron Foundry', sub: 'Stage 2 of 5' },
  { stage: 3, opponent: 'goliath', name: 'Brass Colossus', sub: 'BOSS — Stage 3 of 5' },
  { stage: 4, opponent: 'lena', name: 'Moon Temple', sub: 'Stage 4 of 5' },
  { stage: 5, opponent: 'overlord', name: 'Ember Throne', sub: 'FINAL BOSS — Stage 5 of 5' },
];

// The 12 upgrades offered between arcade stages (pick 1 of 3).
export const UPGRADES = [
  { id: 'power', name: 'Power Fists', desc: '+15% damage on every hit', icon: '💥' },
  { id: 'swift', name: 'Swift Boots', desc: '+12% walk speed', icon: '💨' },
  { id: 'iron', name: 'Iron Skin', desc: 'Take 15% less damage', icon: '🛡️' },
  { id: 'vampire', name: 'Vampire Gloves', desc: 'Heal 4 HP when a hit lands', icon: '🩸' },
  { id: 'surge', name: 'Meter Surge', desc: '+50% super meter gain', icon: '⚡' },
  { id: 'reach', name: 'Long Reach', desc: '+20% attack range', icon: '📏' },
  { id: 'phoenix', name: 'Phoenix Charm', desc: 'Once per match, rise at 30 HP', icon: '🔥' },
  { id: 'heavy', name: 'Heavy Hands', desc: '+25% heavy-attack damage', icon: '🔨' },
  { id: 'recover', name: 'Quick Recovery', desc: '30% shorter hit stun', icon: '🌀' },
  { id: 'charge', name: 'Super Charge', desc: 'Start each round at 50% meter', icon: '🔋' },
  { id: 'blood', name: 'Thick Blood', desc: '+25 max HP, healed to full', icon: '❤️' },
  { id: 'counter', name: 'Counter Master', desc: 'Blocked hits deal 6 back', icon: '↩️' },
];

export const DOJO_UNLOCKS = [
  { fighter: 'ronin', cost: 300, name: 'RONIN — Shadow Edge' },
  { fighter: 'volt', cost: 600, name: 'VOLT — Thunder Fang' },
];
