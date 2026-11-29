// EMBERFIST — AI: ladder opponents, boss brains, and the demo autopilot.
// One job: turn a fight state into keyboard-style inputs, like a player would.
import { mulberry32 } from './random.js';

/** Difficulty ladder: reaction frames, aggression, blocking, special use. */
export const DIFFICULTY = [
  { think: 14, aggression: 0.55, block: 0.10, special: 0.25, jumpIn: 0.10 }, // stage 1
  { think: 11, aggression: 0.65, block: 0.16, special: 0.35, jumpIn: 0.14 }, // stage 2
  { think: 9, aggression: 0.72, block: 0.22, special: 0.45, jumpIn: 0.12 }, // boss 1
  { think: 8, aggression: 0.78, block: 0.26, special: 0.50, jumpIn: 0.18 }, // stage 4
  { think: 8, aggression: 0.80, block: 0.28, special: 0.55, jumpIn: 0.18 }, // final boss
];

export function createAI(seed, difficultyIndex) {
  return {
    rand: mulberry32(seed),
    diff: DIFFICULTY[Math.max(0, Math.min(DIFFICULTY.length - 1, difficultyIndex))],
    nextThink: 0,
    plan: { move: 0, block: false, attack: null, jump: false },
    frame: 0,
  };
}

function emptyInput() {
  return {
    left: false, right: false, jump: false, block: false,
    jabPressed: false, heavyPressed: false, specialPressed: false, jumpPressed: false,
  };
}

/** One AI step: returns the input object stepFight expects this frame. */
export function aiInput(ai, me, foe) {
  ai.frame += 1;
  const out = emptyInput();
  if (me.state === 'ko' || me.state === 'hit' || me.state === 'blockstun') return out;
  const dist = Math.abs(foe.x - me.x);
  const toward = foe.x > me.x ? 1 : -1;
  const { rand, diff } = ai;

  // Punish: a foe reeling from a hit is a free opening — strike at once,
  // and close the gap first when just out of reach. This is what makes the
  // demo fights look like real reads instead of two statues trading air.
  const meFree = me.state === 'idle' || me.state === 'walk' || me.state === 'block';
  if (meFree && (foe.state === 'hit' || foe.state === 'blockstun')) {
    if (dist <= 115) {
      out.jabPressed = true;
      return out;
    }
    if (dist <= 260) {
      if (toward === 1) out.right = true; else out.left = true;
      return out;
    }
  }

  if (ai.frame >= ai.nextThink) {
    ai.nextThink = ai.frame + diff.think + Math.floor(rand() * 6);
    const plan = { move: 0, block: false, attack: null, jump: false };
    const foeAttacking = foe.state === 'attack' && foe.attack
      && foe.attack.t >= foe.attack.move.startup - 2;
    if (foeAttacking && rand() < diff.block) {
      plan.block = true;
    } else if (dist > 300) {
      plan.move = toward;
      if (me.meter >= 50 && rand() < diff.special * 0.7
        && (me.def.special.kind === 'projectile' || me.def.special.kind === 'bolt')) {
        plan.attack = 'special';
      } else if (rand() < diff.jumpIn) {
        plan.jump = true;
        plan.move = toward;
      }
    } else if (dist > 105) {
      // Too far for a jab to land (jab reaches ~118 px centre to centre):
      // keep walking in instead of swinging at air.
      plan.move = toward;
      if (me.meter >= 50 && rand() < diff.special * 0.4
        && (me.def.special.kind === 'projectile' || me.def.special.kind === 'bolt')) {
        plan.attack = 'special';
      }
    } else {
      // In range: strike, or back off, or block.
      const roll = rand();
      if (roll < diff.aggression * 0.6) {
        plan.attack = rand() < 0.65 ? 'jab' : 'heavy';
      } else if (roll < diff.aggression * 0.6 + 0.12) {
        plan.attack = 'special';
      } else if (roll < diff.aggression * 0.6 + 0.22) {
        plan.move = -toward; // spacing step back
      } else {
        plan.block = true;
      }
      if (me.meter >= 100 && rand() < 0.5) plan.attack = 'special';
    }
    ai.plan = plan;
    // Edge-trigger the chosen attack / jump exactly once, on the think frame.
    if (plan.attack === 'jab') out.jabPressed = true;
    if (plan.attack === 'heavy') out.heavyPressed = true;
    if (plan.attack === 'special') out.specialPressed = true;
    if (plan.jump) out.jumpPressed = true;
  }
  const { plan } = ai;
  if (plan.move === 1) out.right = true;
  if (plan.move === -1) out.left = true;
  out.block = plan.block;
  out.jump = plan.jump;
  return out;
}

/** Demo autopilot: both fighters driven by mid-ladder AI (used by ?shot= scenes). */
export function createDemoDriver(seed) {
  return {
    ai1: createAI(seed, 2),
    ai2: createAI(seed + 77, 2),
  };
}

export function demoInputs(driver, fight) {
  return [
    aiInput(driver.ai1, fight.f1, fight.f2),
    aiInput(driver.ai2, fight.f2, fight.f1),
  ];
}
