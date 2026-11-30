// EMBERFIST — shots: the four staged scenes the screenshot harness shoots.
// One job: build a fixed, seeded view for each ?shot= scene — a busy
// mid-fight, the select grid, the upgrade choice, the phone Dojo.
// Nothing here plays: each scene is a single frame, posed for the camera.
import {
  LADDER,
} from './config.js';
import {
  createFight,
  stepFight,
} from './combat.js';
import {
  createDemoDriver,
  demoInputs,
} from './ai.js';
import {
  fighterById,
} from './fighters.js';
import {
  stageByIndex,
} from './stages.js';
import {
  dojoOffers,
  rollUpgrades,
} from './upgrades.js';
import {
  mulberry32,
} from './random.js';

// The cover: KAI against the final boss on the Ember Throne, driven
// forward by the demo AI until both bars are dented and the meters are
// nearly full, then frozen mid-exchange.
function fightShot(seed) {
  let attempt = seed;
  for (let retry = 0; retry < 5; retry += 1) {
    const fight = createFight(fighterById('kai'), fighterById('overlord'), { seed: attempt });
    const driver = createDemoDriver(attempt);
    for (let frame = 0; frame < 1600; frame += 1) {
      const pair = demoInputs(driver, fight);
      stepFight(fight, pair[0], pair[1]);
      const busy = fight.phase === 'fight'
        && fight.timeLeft <= 52
        && fight.f1.hp < 92
        && fight.f2.hp < 92;
      if (busy) {
        fight.f1.meter = Math.max(fight.f1.meter, 82);
        fight.f2.meter = 100;
        const throne = { ...stageByIndex(4), sub: LADDER[4].sub };
        return { screen: 'fight', fight, stage: throne, stageIndex: 4, mode: 'arcade', t: 0 };
      }
      if (fight.phase === 'matchEnd') break;
    }
    attempt += 13;
  }
  const fallback = createFight(fighterById('kai'), fighterById('overlord'), { seed });
  fallback.f1.hp = 78;
  fallback.f1.ghostHp = 78;
  fallback.f2.hp = 64;
  fallback.f2.ghostHp = 64;
  fallback.f1.meter = 82;
  fallback.f2.meter = 100;
  fallback.phase = 'fight';
  fallback.timeLeft = 47;
  const throne = { ...stageByIndex(4), sub: LADDER[4].sub };
  return { screen: 'fight', fight: fallback, stage: throne, stageIndex: 4, mode: 'arcade', t: 0 };
}

function selectShot() {
  return {
    screen: 'select', mode: 'arcade', cursor1: 0, cursor2: 0,
    picking: 'p1', picked1: null, unlocked: new Set(),
    meta: { coins: 120, unlocked: new Set(), wins: 1 }, t: 0,
  };
}

function upgradeShot(seed) {
  const rand = mulberry32(seed * 31 + 7);
  return {
    screen: 'upgrade', stageIndex: 0, coinsEarned: 105,
    offers: rollUpgrades(rand, []), selected: 1, owned: [],
    meta: { coins: 230, unlocked: new Set(), wins: 1 }, t: 0,
  };
}

function dojoShot() {
  const meta = { coins: 450, unlocked: new Set(['ronin']), wins: 3 };
  return {
    screen: 'dojo', portrait: true, offers: dojoOffers(meta), meta, t: 0,
  };
}

/** The scene for a ?shot= name. Unknown names fall back to the fight. */
export function shotScene(kind, seed) {
  const s = Number(seed) || 1;
  if (kind === 'select') return selectShot();
  if (kind === 'upgrade') return upgradeShot(s);
  if (kind === 'dojo-phone') return dojoShot();
  return fightShot(s);
}
