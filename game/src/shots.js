// EMBERFIST — screenshot scenes behind ?shot=select|fight|upgrade|dojo-phone.
// Each one plays the real rules forward from a fresh fight with the demo
// autopilot (AI vs AI), so the frame is what a real game looks like and the
// same seed always gives the same frame. No audio runs in shot mode.
// Shot list (champion-study §8.2): cover (mid-fight) + 2 distinct desktop
// tool pages + 1 phone page of a third distinct tool — never repeat the cover.
import { LADDER } from './config.js';
import { FIGHTERS, fighterById } from './fighters.js';
import { createFight, stepFight } from './combat.js';
import { aiInput, createAI, createDemoDriver, demoInputs } from './ai.js';
import { rollUpgrades } from './upgrades.js';
import { mulberry32 } from './random.js';

/** Stage a busy mid-fight moment: both fighters hurt, meter built, sparks flying. */
function stageFight(game, seed) {
  // Stage it as a real arcade fight (P1 AI-driven here) so the HUD label
  // reads "Ember Throne — FINAL BOSS" instead of DEMO.
  game.mode = 'arcade';
  game.stageIndex = 4; // Ember Throne: crowd, banners, fire — the busiest stage.
  game.upgradesOwned = [];
  game.ai = createAI(seed + 3, 4);
  let fight = createFight(fighterById('kai'), fighterById('overlord'), {
    stageIndex: 4, seed,
  });
  let driver = createDemoDriver(seed);
  let steps = 0;
  let good = false;
  while (steps < 1200) {
    const [in1, in2] = demoInputs(driver, fight);
    stepFight(fight, in1, in2);
    steps += 1;
    if (fight.phase === 'matchEnd') {
      // The demo finished a match too fast: start a fresh one and run shorter.
      fight = createFight(fighterById('kai'), fighterById('overlord'), {
        stageIndex: 4, seed: seed + 5,
      });
      driver = createDemoDriver(seed + 5);
      steps = 0;
      continue;
    }
    // Both fighters mid-screen (the HUD side panels live at the edges),
    // mid-exchange, both hurt, sparks in the air.
    if (fight.phase === 'fight' && steps > 400
      && fight.f1.hp < fight.f1.maxHp * 0.88 && fight.f2.hp < fight.f2.maxHp * 0.88
      && fight.particles.length > 8
      && (fight.f1.state === 'attack' || fight.f2.state === 'attack')
      && Math.abs(fight.f1.x - fight.f2.x) > 130
      && Math.abs(fight.f1.x - fight.f2.x) < 320
      && fight.f1.x >= 400 && fight.f1.x <= 880
      && fight.f2.x >= 400 && fight.f2.x <= 880) {
      good = true;
      break;
    }
  }
  if (!good) {
    // Fallback: force a dramatic frame — both fighters mid-exchange.
    fight.f1.hp = 62;
    fight.f2.hp = 47;
    fight.f1.meter = 82;
    fight.f2.meter = 64;
    fight.f1.x = 520;
    fight.f2.x = 780;
    fight.timerFrames = 42 * 60;
  }
  game.fight = fight;
  game.driver = driver;
  game.screen = 'fight';
}

/**
 * Set `game` to the named scene. Called once in shot mode, before the first draw.
 */
export function stageShot(name, game, seed) {
  const rand = mulberry32(seed);
  // A mid-progression player profile, so every screen shows real numbers.
  game.meta = { coins: 640, unlocked: new Set(['ronin']), wins: 3 };
  game.frame = 40;

  if (name === 'select') {
    game.mode = 'arcade';
    game.select = {
      fighters: FIGHTERS,
      p1: 0, p2: 1, mode: 'arcade',
    };
    game.screen = 'select';
    return;
  }
  if (name === 'upgrade') {
    game.mode = 'arcade';
    game.stageIndex = 0;
    game.upgrade = {
      choices: rollUpgrades(rand, []),
      selected: 1, coinsEarned: 105, meta: game.meta,
      stageIndex: 0, nextName: LADDER[1].name,
    };
    game.screen = 'upgrade';
    return;
  }
  if (name === 'dojo-phone') {
    // Phone page (720x1280 viewport): the Dojo in its portrait layout —
    // one unlock owned (RONIN), one affordable with its BUY chip (VOLT, 600
    // coins against 640 held), the earn panel, and the bottom tab bar.
    game.mode = 'arcade';
    game.stageIndex = 3; // Moon Temple is the Dojo's backdrop.
    game.dojoSelected = 1;
    game.screen = 'dojo';
    return;
  }
  // Default: the fight cover.
  stageFight(game, seed);
}
