// EMBERFIST — combat: the fight itself.
// One job: turn two fighters and two sets of inputs into a match —
// walking, jumping, blocking, hits, combos, meter, specials and rounds.
import {
  ARENA_LEFT,
  ARENA_RIGHT,
  FLOOR_Y,
  ROUND_TIME,
  ROUNDS_TO_WIN,
  STEP,
} from './config.js';
import {
  mulberry32,
} from './random.js';

const GRAVITY = 0.55;
const BODY_GAP = 54; // closest two fighters may stand, centre to centre

// A move's timing: frames of startup before it can connect, frames it
// stays live, frames you are stuck afterwards, plus what it does.
function normalStats(kind) {
  if (kind === 'heavy') {
    return { startup: 12, active: 5, recovery: 17, range: 134, damage: 12, stun: 19, push: 6 };
  }
  return { startup: 5, active: 4, recovery: 9, range: 118, damage: 6, stun: 13, push: 2.5 };
}

// Each signature special has its own shape: projectiles fly, dashes
// lunge, uppercuts launch, spins linger, teleports reappear behind.
function specialStats(specKind, spec) {
  const base = { damage: spec.damage };
  if (specKind === 'bolt') {
    return { ...base, startup: 12, active: 2, recovery: 18, range: 0, stun: 15, push: 5 };
  }
  if (specKind === 'dash') {
    return { ...base, startup: 10, active: 12, recovery: 16, range: 150, stun: 20, push: 8 };
  }
  if (specKind === 'uppercut') {
    return { ...base, startup: 12, active: 8, recovery: 22, range: 125, stun: 22, push: 6, launch: true };
  }
  if (specKind === 'spin') {
    return { ...base, startup: 16, active: 16, recovery: 20, range: 140, stun: 20, push: 7 };
  }
  if (specKind === 'teleport') {
    return { ...base, startup: 8, active: 12, recovery: 18, range: 120, stun: 20, push: 7 };
  }
  return { ...base, startup: 14, active: 2, recovery: 20, range: 0, stun: 16, push: 5 };
}

/** Turn a list of owned upgrade ids into the multipliers a fighter runs on. */
export function modsFromUpgrades(ids) {
  const owned = new Set(ids || []);
  const mods = {
    dmgMul: 1,
    speedMul: 1,
    dmgTakenMul: 1,
    rangeMul: 1,
    meterGainMul: 1,
    heavyMul: 1,
    stunMul: 1,
    maxHpBonus: 0,
    healOnHit: 0,
    startMeter: 0,
    phoenix: false,
    counterDmg: 0,
  };
  if (owned.has('power')) mods.dmgMul *= 1.15;
  if (owned.has('swift')) mods.speedMul *= 1.12;
  if (owned.has('iron')) mods.dmgTakenMul *= 0.85;
  if (owned.has('vampire')) mods.healOnHit = 4;
  if (owned.has('surge')) mods.meterGainMul *= 1.5;
  if (owned.has('reach')) mods.rangeMul *= 1.2;
  if (owned.has('phoenix')) mods.phoenix = true;
  if (owned.has('heavy')) mods.heavyMul *= 1.25;
  if (owned.has('recover')) mods.stunMul *= 0.7;
  if (owned.has('charge')) mods.startMeter = 50;
  if (owned.has('blood')) mods.maxHpBonus = 25;
  if (owned.has('counter')) mods.counterDmg = 6;
  return mods;
}

function makeFighter(def, mods, x, facing) {
  const maxHp = def.hp + mods.maxHpBonus;
  return {
    def,
    mods,
    x,
    y: FLOOR_Y,
    vx: 0,
    vy: 0,
    facing,
    hp: maxHp,
    maxHp,
    ghostHp: maxHp,
    meter: mods.startMeter,
    state: 'idle',
    stateT: 0,
    stunT: 0,
    attack: null,
    wins: 0,
    combo: 0,
    comboT: 0,
    blocking: false,
    onGround: true,
    phoenixUsed: false,
    walkPhase: 0,
    flashT: 0,
  };
}

/** A fresh match: two fighters, round 1, intro banner counting down. */
export function createFight(def1, def2, opts = {}) {
  const fight = {
    f1: makeFighter(def1, modsFromUpgrades(opts.p1Upgrades), 420, 1),
    f2: makeFighter(def2, modsFromUpgrades(opts.p2Upgrades), 860, -1),
    phase: 'intro',
    round: 1,
    timeLeft: ROUND_TIME,
    matchWinner: -1,
    roundWinner: -1,
    roundEndHow: '',
    hitstop: 0,
    shake: 0,
    projectiles: [],
    fx: [],
    rand: mulberry32(opts.seed === undefined ? 1234 : opts.seed),
    introT: 0,
    roundEndT: 0,
  };
  return fight;
}

function resetPositions(fight) {
  const place = (f, x, facing) => {
    f.x = x;
    f.y = FLOOR_Y;
    f.vx = 0;
    f.vy = 0;
    f.facing = facing;
    f.hp = f.maxHp;
    f.ghostHp = f.maxHp;
    f.meter = f.mods.startMeter;
    f.state = 'idle';
    f.stateT = 0;
    f.attack = null;
    f.combo = 0;
    f.comboT = 0;
    f.blocking = false;
    f.onGround = true;
    f.flashT = 0;
  };
  place(fight.f1, 420, 1);
  place(fight.f2, 860, -1);
  fight.projectiles = [];
  fight.fx = [];
  fight.timeLeft = ROUND_TIME;
  fight.hitstop = 0;
  fight.shake = 0;
}

function endRound(fight, winnerIdx, how) {
  const winner = winnerIdx === 0 ? fight.f1 : fight.f2;
  winner.wins += 1;
  fight.roundWinner = winnerIdx;
  fight.roundEndHow = how;
  fight.phase = 'roundEnd';
  fight.roundEndT = 0;
}

function addFx(fight, kind, x, y, extra = {}) {
  if (fight.fx.length > 40) fight.fx.shift();
  fight.fx.push({ kind, x, y, t: 0, life: 14, ...extra });
}

// A hit lands. Blocking turns it into chip damage and a shove; a clean
// hit deals full damage, builds meter, counts the combo and may end
// the round — unless the Phoenix Charm answers instead.
function resolveHit(fight, att, foe, rawDamage, opts, attIdx, foeIdx) {
  const events = [];
  if (foe.state === 'ko' || foe.hp <= 0) return events;
  const toward = foe.x >= att.x ? 1 : -1;
  const facingFoe = (att.x - foe.x) * foe.facing > 0;
  if (foe.state === 'block' && foe.blocking && foe.onGround && facingFoe) {
    const chip = Math.max(1, Math.round(rawDamage * 0.1));
    foe.hp -= chip;
    foe.state = 'blockstun';
    foe.stateT = 0;
    foe.stunT = 11;
    foe.vx = toward * 4;
    att.meter = Math.min(100, att.meter + chip * 0.5);
    if (foe.mods.counterDmg > 0) {
      att.hp = Math.max(1, att.hp - foe.mods.counterDmg);
      addFx(fight, 'counter', att.x, att.y - 80, { life: 12 });
    }
    addFx(fight, 'block', foe.x - foe.facing * 26, foe.y - 78, { life: 10 });
    events.push({ type: 'block', attacker: attIdx, defender: foeIdx, damage: chip, x: foe.x, y: foe.y - 78 });
    if (foe.hp <= 0) {
      // Chip damage can finish a round too.
      foe.hp = 0;
      foe.state = 'ko';
      settleKnockout(fight, attIdx, foeIdx, events);
    }
    return events;
  }

  const jitter = 0.92 + fight.rand() * 0.16;
  let dmg = rawDamage * jitter * att.def.power * att.mods.dmgMul * foe.mods.dmgTakenMul;
  if (opts.heavy) dmg *= att.mods.heavyMul;
  if (opts.super) dmg *= 1.5;
  dmg = Math.max(1, Math.round(dmg));
  foe.hp -= dmg;
  foe.flashT = 6;
  foe.state = 'hit';
  foe.stateT = 0;
  foe.stunT = Math.max(6, Math.round(opts.stun * foe.mods.stunMul));
  foe.vx = toward * opts.push;
  if (opts.launch) {
    foe.vy = -8.5;
    foe.onGround = false;
  }
  att.meter = Math.min(100, att.meter + dmg * 0.9 * att.mods.meterGainMul);
  foe.meter = Math.min(100, foe.meter + dmg * 0.45 * foe.mods.meterGainMul);
  if (att.mods.healOnHit > 0) att.hp = Math.min(att.maxHp, att.hp + att.mods.healOnHit);
  att.combo += 1;
  att.comboT = 90;
  foe.combo = 0;
  foe.comboT = 0;
  fight.hitstop = opts.super ? 7 : (opts.heavy ? 5 : 3);
  fight.shake = Math.min(9, 2 + dmg * 0.25);
  const hx = foe.x - foe.facing * 22;
  const hy = foe.y - 82;
  addFx(fight, 'spark', hx, hy, { life: 14, size: opts.super ? 3 : 2 });
  if (opts.super) addFx(fight, 'ring', hx, hy, { life: 20 });
  events.push({
    type: 'hit', attacker: attIdx, defender: foeIdx, damage: dmg,
    combo: att.combo, x: hx, y: hy, super: !!opts.super,
  });

  if (foe.hp <= 0 && foe.mods.phoenix && !foe.phoenixUsed) {
    foe.phoenixUsed = true;
    foe.hp = 30;
    foe.state = 'hit';
    foe.stateT = 0;
    foe.stunT = 20;
    addFx(fight, 'phoenix', foe.x, foe.y - 60, { life: 26 });
    events.push({ type: 'phoenix', fighter: foeIdx });
    return events;
  }
  if (foe.hp <= 0) {
    foe.hp = 0;
    foe.state = 'ko';
    foe.stateT = 0;
    addFx(fight, 'burst', foe.x, foe.y - 70, { life: 24 });
    settleKnockout(fight, attIdx, foeIdx, events);
  }
  return events;
}

// A knockout settles the round — unless the winner fell in the same
// exchange (a projectile fired before dying, a trade of finishing
// blows). Then it is a draw: the win already handed out is taken
// back, and the round is fought again from the start.
function settleKnockout(fight, attIdx, foeIdx, events) {
  const att = attIdx === 0 ? fight.f1 : fight.f2;
  if (att.hp <= 0) {
    if (fight.phase === 'roundEnd' && fight.roundWinner !== -1) {
      const prev = fight.roundWinner === 0 ? fight.f1 : fight.f2;
      prev.wins -= 1;
    }
    fight.roundWinner = -1;
    resetPositions(fight);
    fight.phase = 'intro';
    fight.introT = 0;
    events.push({ type: 'draw', winner: -1 });
    return;
  }
  events.push({ type: 'ko', winner: attIdx, loser: foeIdx });
  endRound(fight, attIdx, 'ko');
}

function inMeleeRange(f, foe, move, highArc) {
  const gap = (foe.x - f.x) * f.facing;
  const vertical = Math.abs(foe.y - f.y);
  // A foe knocked into the air cannot be juggled by grounded normals:
  // the launch is a reset, not a free combo. Only an uppercut, thrown
  // as an anti-air, reaches someone off the ground.
  if (!foe.onGround && !highArc) return false;
  return gap > -24 && gap <= move.range * f.mods.rangeMul && vertical < (highArc ? 150 : 95);
}

function startAttack(fight, f, kind, foe, idx, events) {
  let move;
  let specKind = null;
  let isSuper = false;
  if (kind === 'jab') {
    move = normalStats('jab');
  } else if (kind === 'heavy') {
    move = normalStats('heavy');
  } else {
    specKind = f.def.special.kind;
    isSuper = f.meter >= 100;
    f.meter -= isSuper ? 100 : 50;
    move = specialStats(specKind, f.def.special);
  }
  f.attack = { kind, move, t: 0, hasHit: false, specKind, super: isSuper };
  f.state = 'attack';
  f.stateT = 0;
  f.vx = 0;
  if (kind === 'special') {
    events.push({ type: 'special', fighter: idx, kind: specKind, super: isSuper });
    addFx(fight, 'super', f.x, f.y - 80, { life: 12 });
  }
}

function advanceAttack(fight, f, foe, idx, events) {
  const atk = f.attack;
  const mv = atk.move;
  atk.t += 1;
  if (atk.specKind === 'dash') {
    const lunging = atk.t >= mv.startup && atk.t < mv.startup + mv.active;
    f.vx = lunging ? f.facing * 13 : 0;
  } else {
    f.vx = 0;
  }
  if (atk.specKind === 'uppercut' && atk.t === mv.startup) {
    f.vy = -9.5;
    f.onGround = false;
  }
  if (atk.specKind === 'teleport' && atk.t === 8) {
    const dir = foe.x >= f.x ? 1 : -1;
    f.x = Math.max(ARENA_LEFT + 30, Math.min(ARENA_RIGHT - 30, foe.x + dir * 72));
    f.facing = -dir;
  }
  const live = atk.t >= mv.startup && atk.t < mv.startup + mv.active;
  if (!atk.hasHit && live) {
    if (atk.specKind === 'projectile' || atk.specKind === 'bolt') {
      if (atk.t === mv.startup) {
        fight.projectiles.push({
          x: f.x + f.facing * 48,
          y: f.y - 78,
          vx: f.facing * (f.def.special.speed || 9),
          damage: f.def.special.damage,
          owner: idx,
          kind: atk.specKind,
          super: atk.super,
          life: 220,
        });
        atk.hasHit = true;
      }
    } else if (inMeleeRange(f, foe, mv, atk.specKind === 'uppercut')) {
      atk.hasHit = true;
      const opts = {
        stun: mv.stun, push: mv.push, heavy: atk.kind === 'heavy',
        super: atk.super, launch: !!mv.launch,
      };
      events.push(...resolveHit(fight, f, foe, mv.damage, opts, idx, 1 - idx));
    }
  }
  if (atk.t >= mv.startup + mv.active + mv.recovery) {
    f.attack = null;
    f.state = 'idle';
    f.stateT = 0;
  }
}

function applyPhysics(f) {
  f.x += f.vx;
  if (!f.onGround) {
    f.y += f.vy;
    f.vy += GRAVITY;
    if (f.y >= FLOOR_Y) {
      f.y = FLOOR_Y;
      f.vy = 0;
      f.onGround = true;
      if (f.state === 'jump') {
        f.state = 'idle';
        f.stateT = 0;
      }
    }
  } else {
    f.y = FLOOR_Y;
  }
  if (f.x < ARENA_LEFT) f.x = ARENA_LEFT;
  if (f.x > ARENA_RIGHT) f.x = ARENA_RIGHT;
}

// One fighter for one frame: stun ticks down, attacks play out, jumps
// arc, and neutral fighters walk, guard, leap or start a move.
function stepFighter(fight, f, foe, input, idx, events) {
  if (f.flashT > 0) f.flashT -= 1;
  if (f.state === 'ko') {
    f.vx *= 0.8;
    applyPhysics(f);
    return;
  }
  if (f.state === 'hit' || f.state === 'blockstun') {
    f.stateT += 1;
    f.vx *= 0.82;
    if (f.stateT >= f.stunT) {
      f.state = 'idle';
      f.stateT = 0;
    }
    applyPhysics(f);
    return;
  }
  if (f.state === 'attack') {
    advanceAttack(fight, f, foe, idx, events);
    applyPhysics(f);
    return;
  }
  if (f.state === 'jump') {
    const drift = f.def.speed * f.mods.speedMul * 0.85;
    if (input.left && !input.right) f.vx = -drift;
    else if (input.right && !input.left) f.vx = drift;
    applyPhysics(f);
    return;
  }

  f.facing = foe.x >= f.x ? 1 : -1;
  if (input.jumpPressed && f.onGround) {
    f.vy = -f.def.jump;
    f.onGround = false;
    f.state = 'jump';
    f.stateT = 0;
    f.blocking = false;
  } else if (input.jabPressed) {
    startAttack(fight, f, 'jab', foe, idx, events);
  } else if (input.heavyPressed) {
    startAttack(fight, f, 'heavy', foe, idx, events);
  } else if (input.specialPressed && f.meter >= 50) {
    startAttack(fight, f, 'special', foe, idx, events);
  } else if (input.block && f.onGround) {
    f.state = 'block';
    f.vx = 0;
    f.blocking = true;
  } else {
    f.blocking = false;
    const speed = f.def.speed * f.mods.speedMul;
    if (input.left && !input.right) {
      f.vx = -speed;
      f.state = 'walk';
      f.walkPhase += 1;
    } else if (input.right && !input.left) {
      f.vx = speed;
      f.state = 'walk';
      f.walkPhase += 1;
    } else {
      f.vx = 0;
      f.state = 'idle';
    }
  }
  applyPhysics(f);
}

function keepApart(fight) {
  const { f1, f2 } = fight;
  const gap = f2.x - f1.x;
  if (Math.abs(gap) >= BODY_GAP) return;
  const push = (BODY_GAP - Math.abs(gap)) / 2;
  const dir = gap >= 0 ? 1 : -1;
  f1.x = Math.max(ARENA_LEFT, f1.x - dir * push);
  f2.x = Math.min(ARENA_RIGHT, f2.x + dir * push);
}

function stepProjectiles(fight, events) {
  const keep = [];
  for (const p of fight.projectiles) {
    // A knockout or a drawn round clears the air: nothing fired before
    // it may land in the round that follows.
    if (fight.phase !== 'fight') break;
    p.x += p.vx;
    p.life -= 1;
    const foe = p.owner === 0 ? fight.f2 : fight.f1;
    const foeIdx = p.owner === 0 ? 1 : 0;
    const near = Math.abs(p.x - foe.x) < 44 && Math.abs(p.y - (foe.y - 70)) < 80;
    if (near && foe.state !== 'ko') {
      const att = p.owner === 0 ? fight.f1 : fight.f2;
      const opts = { stun: 15, push: 5, heavy: false, super: p.super, launch: false };
      events.push(...resolveHit(fight, att, foe, p.damage, opts, p.owner, foeIdx));
      continue;
    }
    if (p.life > 0 && p.x > ARENA_LEFT - 40 && p.x < ARENA_RIGHT + 40) keep.push(p);
  }
  fight.projectiles = fight.phase === 'fight' ? keep : [];
}

/** Advance the match one fixed frame. Returns the frame's events. */
export function stepFight(fight, in1, in2) {
  const events = [];
  if (fight.phase === 'matchEnd') return events;
  if (fight.hitstop > 0) {
    fight.hitstop -= 1;
    return events;
  }

  if (fight.phase === 'intro') {
    fight.introT += 1;
    if (fight.introT >= 60) {
      fight.phase = 'fight';
      fight.introT = 0;
      events.push({ type: 'roundStart', round: fight.round });
    }
  } else if (fight.phase === 'fight') {
    stepFighter(fight, fight.f1, fight.f2, in1, 0, events);
    stepFighter(fight, fight.f2, fight.f1, in2, 1, events);
    keepApart(fight);
    stepProjectiles(fight, events);
    fight.timeLeft -= STEP;
    for (const f of [fight.f1, fight.f2]) {
      if (f.comboT > 0) {
        f.comboT -= 1;
        if (f.comboT === 0) f.combo = 0;
      }
      f.meter = Math.min(100, f.meter + 0.02);
    }
    if (fight.phase === 'fight' && fight.timeLeft <= 0) {
      fight.timeLeft = 0;
      if (fight.f1.hp === fight.f2.hp) {
        resetPositions(fight);
        fight.phase = 'intro';
        fight.introT = 0;
        events.push({ type: 'timeUp', winner: -1 });
      } else {
        const winner = fight.f1.hp > fight.f2.hp ? 0 : 1;
        events.push({ type: 'timeUp', winner });
        endRound(fight, winner, 'time');
      }
    }
  } else if (fight.phase === 'roundEnd') {
    stepFighter(fight, fight.f1, fight.f2, { left: false, right: false, jump: false, block: false, jabPressed: false, heavyPressed: false, specialPressed: false, jumpPressed: false }, 0, events);
    stepFighter(fight, fight.f2, fight.f1, { left: false, right: false, jump: false, block: false, jabPressed: false, heavyPressed: false, specialPressed: false, jumpPressed: false }, 1, events);
    fight.roundEndT += 1;
    if (fight.roundEndT >= 100) {
      const winner = fight.roundWinner;
      const champ = winner === 0 ? fight.f1 : fight.f2;
      if (champ.wins >= ROUNDS_TO_WIN) {
        fight.phase = 'matchEnd';
        fight.matchWinner = winner;
        events.push({ type: 'matchEnd', winner });
      } else {
        fight.round += 1;
        resetPositions(fight);
        fight.phase = 'intro';
        fight.introT = 0;
      }
    }
  }

  for (const f of [fight.f1, fight.f2]) {
    const gap = f.hp - f.ghostHp;
    f.ghostHp += gap * 0.06;
    if (Math.abs(f.hp - f.ghostHp) < 0.5) f.ghostHp = f.hp;
  }
  for (const fx of fight.fx) fx.t += 1;
  fight.fx = fight.fx.filter((fx) => fx.t < fx.life);
  if (fight.shake > 0) fight.shake *= 0.85;
  return events;
}
