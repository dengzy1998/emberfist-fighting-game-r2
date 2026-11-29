// EMBERFIST — combat: fighter physics, hitboxes, blocking, meter, rounds.
// One job: the fight simulation. No drawing, no input devices, no AI here.
import { ARENA_LEFT, ARENA_RIGHT, FLOOR_Y, ROUND_TIME, ROUNDS_TO_WIN, STEP } from './config.js';

const GRAVITY = 0.55;
const BODY_W = 64;
const BODY_H = 128;

/** Move table, scaled by the fighter's own stats. */
export function moveTable(def, mods) {
  const p = def.power * mods.dmgMul;
  return {
    jab: {
      kind: 'jab', startup: 5, active: 4, recovery: 9,
      range: 62 * def.range * mods.rangeMul, damage: Math.round(6 * p),
      knockback: 3, stun: 12, meter: 8,
    },
    heavy: {
      kind: 'heavy', startup: 11, active: 5, recovery: 17,
      range: 84 * def.range * mods.rangeMul, damage: Math.round(12 * p * mods.heavyMul),
      knockback: 7, stun: 18, meter: 13,
    },
    special: {
      kind: 'special', startup: 14, active: 6, recovery: 22,
      range: specialRange(def), damage: Math.round(def.special.damage * p),
      knockback: 10, stun: 24, meter: 16, cost: 50,
    },
  };
}

function specialRange(def) {
  switch (def.special.kind) {
    case 'projectile': case 'bolt': return 0; // the projectile carries the range
    case 'spin': return 110 * def.range;
    case 'dash': return 130 * def.range;
    default: return 95 * def.range;
  }
}

/** Fold an upgrade id list into numeric modifiers. */
export function modsFromUpgrades(ids) {
  const m = {
    dmgMul: 1, speedMul: 1, dmgTakenMul: 1, meterMul: 1, rangeMul: 1,
    heavyMul: 1, stunMul: 1, maxHpBonus: 0, startMeter: 0,
    vampire: 0, phoenix: false, counter: 0,
  };
  for (const id of ids) {
    if (id === 'power') m.dmgMul *= 1.15;
    else if (id === 'swift') m.speedMul *= 1.12;
    else if (id === 'iron') m.dmgTakenMul *= 0.85;
    else if (id === 'vampire') m.vampire += 4;
    else if (id === 'surge') m.meterMul *= 1.5;
    else if (id === 'reach') m.rangeMul *= 1.2;
    else if (id === 'phoenix') m.phoenix = true;
    else if (id === 'heavy') m.heavyMul *= 1.25;
    else if (id === 'recover') m.stunMul *= 0.7;
    else if (id === 'charge') m.startMeter = 50;
    else if (id === 'blood') m.maxHpBonus += 25;
    else if (id === 'counter') m.counter += 6;
  }
  return m;
}

export function createFighter(def, x, facing, upgradeIds) {
  const mods = modsFromUpgrades(upgradeIds || []);
  const maxHp = def.hp + mods.maxHpBonus;
  return {
    def, mods, x, y: FLOOR_Y, vx: 0, vy: 0, facing,
    hp: maxHp, maxHp, meter: mods.startMeter,
    state: 'idle', stateT: 0, attack: null, blocking: false,
    onGround: true, wins: 0, combo: 0, comboTimer: 0,
    phoenixUsed: false, flashT: 0, walkPhase: 0, superActive: false,
  };
}

export function createFight(p1def, p2def, opts = {}) {
  const f1 = createFighter(p1def, 420, 1, opts.p1Upgrades || []);
  const f2 = createFighter(p2def, 860, -1, opts.p2Upgrades || []);
  return {
    f1, f2, round: 1, phase: 'intro', phaseT: 0,
    timerFrames: ROUND_TIME * 60, hitstop: 0, shake: 0,
    projectiles: [], particles: [], roundWinner: -1, matchWinner: -1,
    banner: '', bannerSub: '', events: [], seed: opts.seed || 1,
    stageIndex: opts.stageIndex || 0, isBoss: !!p2def.boss,
  };
}

function addParticles(fight, x, y, color, n, speed) {
  for (let i = 0; i < n; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const s = (0.3 + Math.random() * 0.7) * speed;
    fight.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1,
      life: 14 + Math.random() * 14, maxLife: 28, color,
      size: 2 + Math.random() * 4,
    });
  }
}

function bodyRect(f) {
  return { x: f.x - BODY_W / 2, y: f.y - BODY_H, w: BODY_W, h: BODY_H };
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function attackRect(f, move) {
  const front = f.x + (f.facing * BODY_W) / 2;
  const x0 = f.facing === 1 ? front : front - move.range;
  return { x: x0, y: f.y - 118, w: move.range, h: 96 };
}

function startAttack(f, kind, fight) {
  const moves = moveTable(f.def, f.mods);
  const move = moves[kind];
  if (!move) return false;
  if (kind === 'special') {
    const superMode = f.meter >= 100;
    const cost = superMode ? 100 : 50;
    if (f.meter < cost) return false;
    f.meter -= cost;
    f.superActive = superMode;
    if (superMode) {
      fight.shake = Math.max(fight.shake, 8);
      addParticles(fight, f.x, f.y - 70, '#ffe93a', 24, 7);
      fight.events.push({ type: 'super', fighter: f });
    }
  }
  f.attack = { move, t: 0, hasHit: false, kind };
  f.state = 'attack';
  f.stateT = 0;
  f.vx = 0;
  return true;
}

function resolveHit(fight, attacker, defender, move) {
  const atkRect = attackRect(attacker, move);
  if (!rectsOverlap(atkRect, bodyRect(defender))) return false;
  const isBlocking = defender.blocking && defender.onGround
    && defender.state !== 'hit' && defender.state !== 'ko'
    && Math.sign(attacker.x - defender.x) === defender.facing;
  let damage = move.damage * (attacker.superActive ? 1.6 : 1);
  damage = Math.round(damage);
  if (isBlocking) {
    const chip = Math.max(1, Math.round(damage * 0.1));
    defender.hp = Math.max(1, defender.hp - chip);
    defender.state = 'blockstun';
    defender.stateT = 0;
    defender.vx = defender.facing * -2;
    defender.meter = Math.min(100, defender.meter + 4);
    attacker.meter = Math.min(100, attacker.meter + move.meter * 0.5);
    addParticles(fight, defender.x - defender.facing * 30, defender.y - 70, '#7fd4ff', 10, 4);
    fight.events.push({ type: 'block', defender });
    if (defender.mods.counter > 0) {
      attacker.hp = Math.max(1, attacker.hp - defender.mods.counter);
      addParticles(fight, attacker.x, attacker.y - 70, '#ff9d00', 6, 3);
    }
    return true;
  }
  defender.hp -= damage;
  defender.state = 'hit';
  defender.stateT = 0;
  defender.vx = attacker.facing * move.knockback;
  defender.flashT = 6;
  attacker.combo += 1;
  attacker.comboTimer = 60;
  attacker.meter = Math.min(100, attacker.meter + move.meter * attacker.mods.meterMul);
  defender.meter = Math.min(100, defender.meter + move.meter * 0.4);
  if (attacker.mods.vampire > 0) {
    attacker.hp = Math.min(attacker.maxHp, attacker.hp + attacker.mods.vampire);
  }
  fight.hitstop = move.kind === 'special' ? 6 : 4;
  fight.shake = Math.max(fight.shake, move.kind === 'special' ? 7 : 4);
  const hy = defender.y - 70;
  const hx = defender.x - defender.facing * 20;
  addParticles(fight, hx, hy, '#ffd23a', 16, 6);
  addParticles(fight, hx, hy, attacker.def.color, 10, 5);
  if (move.kind === 'special' && move.damage >= 18) {
    fight.events.push({ type: 'heavyhit', defender });
  }
  if (defender.def.special.kind === 'uppercut' || move.kind === 'special') {
    // uppercut-style specials launch the victim
    if (attacker.def.special.kind === 'uppercut' && move.kind === 'special') {
      defender.vy = -9;
      defender.onGround = false;
    }
  }
  fight.events.push({ type: 'hit', attacker, defender, damage });
  return true;
}

function fireProjectile(fight, f, move) {
  const sp = f.def.special;
  const speed = sp.speed * f.facing;
  fight.projectiles.push({
    x: f.x + f.facing * 50, y: f.y - 78, vx: speed, vy: 0,
    damage: Math.round(move.damage * (f.superActive ? 1.6 : 1)),
    owner: f, kind: sp.kind, color: f.def.accent, core: f.def.color, life: 90,
  });
  fight.events.push({ type: 'projectile', fighter: f });
}

function stepAttack(fight, f, foe) {
  const atk = f.attack;
  if (!atk) { f.state = 'idle'; return; }
  atk.t += 1;
  const { move } = atk;
  if (atk.t === move.startup + 1) {
    // Active frame begins: resolve the strike (or launch the projectile).
    if (atk.kind === 'special' && (f.def.special.kind === 'projectile' || f.def.special.kind === 'bolt')) {
      fireProjectile(fight, f, move);
      atk.hasHit = true;
    } else if (atk.kind === 'special' && f.def.special.kind === 'teleport') {
      // Vanish behind the foe, then strike from there.
      f.x = foe.x - foe.facing * 70;
      f.facing = -foe.facing;
      addParticles(fight, f.x, f.y - 70, '#8f7bff', 18, 6);
      atk.hasHit = resolveHit(fight, f, foe, move);
    } else if (atk.kind === 'special' && f.def.special.kind === 'dash') {
      f.vx = f.facing * 13;
      atk.hasHit = resolveHit(fight, f, foe, move);
    } else {
      atk.hasHit = resolveHit(fight, f, foe, move);
    }
  } else if (atk.t > move.startup && atk.t <= move.startup + move.active && !atk.hasHit) {
    atk.hasHit = resolveHit(fight, f, foe, move);
  }
  if (atk.t >= move.startup + move.active + move.recovery) {
    f.attack = null;
    f.state = 'idle';
    f.stateT = 0;
    f.superActive = false;
  }
}

function stepFighter(fight, f, foe, input) {
  f.stateT += 1;
  if (f.flashT > 0) f.flashT -= 1;
  if (f.comboTimer > 0) {
    f.comboTimer -= 1;
    if (f.comboTimer === 0) f.combo = 0;
  }
  // Face the opponent while standing free on the ground.
  if (f.onGround && (f.state === 'idle' || f.state === 'walk' || f.state === 'block')) {
    f.facing = foe.x >= f.x ? 1 : -1;
  }
  if (f.state === 'ko' || f.state === 'win') {
    f.vx *= 0.8;
  } else if (f.state === 'hit') {
    const stun = Math.round(14 * f.mods.stunMul);
    if (f.stateT >= stun) { f.state = 'idle'; f.stateT = 0; }
  } else if (f.state === 'blockstun') {
    if (f.stateT >= 8) { f.state = 'idle'; f.stateT = 0; }
  } else if (f.state === 'attack') {
    stepAttack(fight, f, foe);
  } else if (f.onGround) {
    // Grounded, free to act.
    const wantBlock = input.block && !input.left && !input.right;
    if (input.jabPressed) startAttack(f, 'jab', fight);
    else if (input.heavyPressed) startAttack(f, 'heavy', fight);
    else if (input.specialPressed) startAttack(f, 'special', fight);
    else if (input.jumpPressed) {
      f.vy = -f.def.jump;
      f.onGround = false;
      f.state = 'jump';
      f.stateT = 0;
      addParticles(fight, f.x, FLOOR_Y, '#cccccc', 5, 2);
    } else if (wantBlock) {
      f.state = 'block';
      f.blocking = true;
    } else if (input.left || input.right) {
      f.state = 'walk';
      f.walkPhase += 1;
      const dir = input.left ? -1 : 1;
      // Holding away from the foe while standing also blocks (classic).
      f.blocking = dir !== f.facing && input.block;
      f.vx = dir * f.def.speed * f.mods.speedMul;
    } else {
      f.state = 'idle';
      f.blocking = false;
      f.vx = 0;
    }
    if (f.state !== 'block') f.blocking = input.block && f.onGround && f.state !== 'attack';
  } else {
    // Airborne: keep horizontal drift, allow a jump attack via jab.
    if (input.jabPressed && !f.attack) startAttack(f, 'jab', fight);
    if (input.left) f.vx = -f.def.speed * f.mods.speedMul * 0.8;
    else if (input.right) f.vx = f.def.speed * f.mods.speedMul * 0.8;
  }
  // Physics.
  f.vy += GRAVITY;
  f.x += f.vx;
  f.y += f.vy;
  if (f.y >= FLOOR_Y) {
    f.y = FLOOR_Y;
    f.vy = 0;
    if (!f.onGround) {
      f.onGround = true;
      if (f.state === 'jump') { f.state = 'idle'; f.stateT = 0; }
      addParticles(fight, f.x, FLOOR_Y, '#bbbbbb', 4, 2);
    }
  }
  if (f.state !== 'attack' && f.state !== 'hit' && f.state !== 'blockstun') f.vx *= 0.7;
  // Arena walls and body push-apart.
  f.x = Math.max(ARENA_LEFT + 30, Math.min(ARENA_RIGHT - 30, f.x));
  const overlap = BODY_W - Math.abs(f.x - foe.x);
  if (f.y > FLOOR_Y - BODY_H && foe.y > FLOOR_Y - BODY_H && overlap > 0 && Math.abs(f.y - foe.y) < 60) {
    const push = overlap / 2 + 0.5;
    if (f.x < foe.x) { f.x -= push; foe.x += push; }
    else { f.x += push; foe.x -= push; }
    f.x = Math.max(ARENA_LEFT + 30, Math.min(ARENA_RIGHT - 30, f.x));
    foe.x = Math.max(ARENA_LEFT + 30, Math.min(ARENA_RIGHT - 30, foe.x));
  }
}

function stepProjectiles(fight) {
  for (const p of fight.projectiles) {
    p.x += p.vx;
    p.life -= 1;
    const foe = p.owner === fight.f1 ? fight.f2 : fight.f1;
    if (foe.state !== 'ko' && rectsOverlap(
      { x: p.x - 14, y: p.y - 12, w: 28, h: 24 }, bodyRect(foe))) {
      if (foe.blocking && foe.onGround && Math.sign(p.owner.x - foe.x) === foe.facing) {
        foe.hp = Math.max(1, foe.hp - Math.max(1, Math.round(p.damage * 0.1)));
        foe.state = 'blockstun';
        foe.stateT = 0;
        addParticles(fight, p.x, p.y, '#7fd4ff', 8, 4);
      } else {
        foe.hp -= p.damage;
        foe.state = 'hit';
        foe.stateT = 0;
        foe.vx = Math.sign(p.vx) * 6;
        foe.flashT = 6;
        p.owner.meter = Math.min(100, p.owner.meter + 10);
        fight.hitstop = 4;
        fight.shake = Math.max(fight.shake, 5);
        addParticles(fight, p.x, p.y, p.color, 16, 6);
        fight.events.push({ type: 'hit', attacker: p.owner, defender: foe, damage: p.damage });
      }
      p.life = 0;
    }
    if (p.x < ARENA_LEFT || p.x > ARENA_RIGHT) p.life = 0;
  }
  fight.projectiles = fight.projectiles.filter((p) => p.life > 0);
}

function checkRoundEnd(fight) {
  const { f1, f2 } = fight;
  for (const [f, foe] of [[f1, f2], [f2, f1]]) {
    if (f.hp <= 0 && f.state !== 'ko') {
      if (f.mods.phoenix && !f.phoenixUsed) {
        f.phoenixUsed = true;
        f.hp = 30;
        f.state = 'idle';
        f.stateT = 0;
        fight.shake = 10;
        addParticles(fight, f.x, f.y - 70, '#ff7b00', 30, 8);
        fight.events.push({ type: 'phoenix', fighter: f });
        continue;
      }
      f.hp = 0;
      f.state = 'ko';
      f.stateT = 0;
      f.vy = -7;
      f.onGround = false;
      foe.state = 'win';
      foe.stateT = 0;
      foe.wins += 1;
      fight.roundWinner = foe === f1 ? 0 : 1;
      fight.phase = 'roundEnd';
      fight.phaseT = 0;
      fight.banner = 'K.O.!';
      fight.bannerSub = `${foe.def.name} takes round ${fight.round}`;
      fight.shake = 12;
      addParticles(fight, f.x, f.y - 70, '#ff3838', 34, 9);
      fight.events.push({ type: 'ko', winner: foe, loser: f });
      return;
    }
  }
}

function endRoundByTime(fight) {
  const { f1, f2 } = fight;
  if (f1.hp === f2.hp) {
    fight.banner = 'DRAW';
    fight.bannerSub = 'Round replayed — nobody takes it';
    fight.phase = 'roundEnd';
    fight.phaseT = 0;
    fight.roundWinner = -1;
    return;
  }
  const winner = f1.hp > f2.hp ? f1 : f2;
  const loser = winner === f1 ? f2 : f1;
  winner.wins += 1;
  winner.state = 'win';
  loser.state = 'idle';
  fight.roundWinner = winner === f1 ? 0 : 1;
  fight.phase = 'roundEnd';
  fight.phaseT = 0;
  fight.banner = 'TIME UP';
  fight.bannerSub = `${winner.def.name} takes round ${fight.round} on health`;
  fight.events.push({ type: 'timeout', winner });
}

export function resetRound(fight) {
  fight.f1.x = 420; fight.f1.y = FLOOR_Y; fight.f1.vx = 0; fight.f1.vy = 0;
  fight.f1.facing = 1; fight.f1.hp = fight.f1.maxHp; fight.f1.state = 'idle';
  fight.f1.stateT = 0; fight.f1.attack = null; fight.f1.onGround = true;
  fight.f1.combo = 0; fight.f1.flashT = 0;
  fight.f2.x = 860; fight.f2.y = FLOOR_Y; fight.f2.vx = 0; fight.f2.vy = 0;
  fight.f2.facing = -1; fight.f2.hp = fight.f2.maxHp; fight.f2.state = 'idle';
  fight.f2.stateT = 0; fight.f2.attack = null; fight.f2.onGround = true;
  fight.f2.combo = 0; fight.f2.flashT = 0;
  fight.timerFrames = ROUND_TIME * 60;
  fight.projectiles = [];
  fight.phase = 'intro';
  fight.phaseT = 0;
  fight.roundWinner = -1;
  fight.banner = '';
  fight.bannerSub = '';
}

/** Advance the fight one 1/60s step. Inputs are held/pressed key sets. */
export function stepFight(fight, in1, in2) {
  fight.events = [];
  if (fight.shake > 0) fight.shake -= 0.5;
  for (const p of fight.particles) {
    p.x += p.vx; p.y += p.vy; p.vy += 0.15; p.life -= 1;
  }
  fight.particles = fight.particles.filter((p) => p.life > 0);

  if (fight.phase === 'intro') {
    fight.phaseT += 1;
    if (fight.phaseT === 1) fight.banner = `ROUND ${fight.round}`;
    if (fight.phaseT === 45) fight.banner = 'FIGHT!';
    if (fight.phaseT >= 70) {
      fight.phase = 'fight';
      fight.phaseT = 0;
      fight.banner = '';
    }
    return fight.events;
  }
  if (fight.phase === 'roundEnd') {
    fight.phaseT += 1;
    if (fight.hitstop > 0) { fight.hitstop -= 1; return fight.events; }
    stepFighter(fight, fight.f1, fight.f2, { left: false, right: false, jump: false, block: false, jabPressed: false, heavyPressed: false, specialPressed: false, jumpPressed: false });
    stepFighter(fight, fight.f2, fight.f1, { left: false, right: false, jump: false, block: false, jabPressed: false, heavyPressed: false, specialPressed: false, jumpPressed: false });
    if (fight.phaseT >= 110) {
      if (fight.f1.wins >= ROUNDS_TO_WIN || fight.f2.wins >= ROUNDS_TO_WIN) {
        fight.matchWinner = fight.f1.wins >= ROUNDS_TO_WIN ? 0 : 1;
        fight.phase = 'matchEnd';
        fight.phaseT = 0;
        fight.banner = fight.matchWinner === 0 ? `${fight.f1.def.name} WINS!` : `${fight.f2.def.name} WINS!`;
        fight.bannerSub = fight.f1.wins >= ROUNDS_TO_WIN
          ? `${fight.f1.wins} rounds to ${fight.f2.wins}` : `${fight.f2.wins} rounds to ${fight.f1.wins}`;
      } else {
        fight.round += 1;
        resetRound(fight);
      }
    }
    return fight.events;
  }
  if (fight.phase === 'matchEnd') {
    fight.phaseT += 1;
    return fight.events;
  }
  // phase 'fight'
  fight.timerFrames -= 1;
  if (fight.timerFrames <= 0) {
    endRoundByTime(fight);
    return fight.events;
  }
  if (fight.hitstop > 0) {
    fight.hitstop -= 1;
    return fight.events;
  }
  stepFighter(fight, fight.f1, fight.f2, in1);
  stepFighter(fight, fight.f2, fight.f1, in2);
  stepProjectiles(fight);
  checkRoundEnd(fight);
  return fight.events;
}

export { BODY_W, BODY_H, STEP };
