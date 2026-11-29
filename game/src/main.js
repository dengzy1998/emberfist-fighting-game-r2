// EMBERFIST — main: the game loop and the screen state machine.
// One job: own the screens (title, select, fight, upgrade, dojo, match end)
// and wire combat + AI + audio + render together. The fight rules live in
// combat.js, the opponents in ai.js, the drawing in render.js.
import { LADDER, W, H } from './config.js';
import { FIGHTERS, fighterById } from './fighters.js';
import { createFight, stepFight } from './combat.js';
import { aiInput, createAI, createDemoDriver, demoInputs } from './ai.js';
import { buyUnlock, dojoOffers, loadMeta, rollUpgrades, saveMeta, stageCoins, upgradeById } from './upgrades.js';
import { stageByIndex } from './stages.js';
import { sfx, startMusic, stopMusic, toggleMute, unlockAudio } from './audio.js';
import { attachInput, anyKeyPressed, consumeClick, endFrame, playerInputs, wasPressed } from './input.js';
import {
  drawDojo, drawFight, drawMatchEnd, drawSelect, drawTitle, drawUpgrade,
} from './render.js';
import { mulberry32 } from './random.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SEED = Number(params.get('seed') || 1);

export const game = {
  screen: 'title', // title | select | fight | upgrade | dojo | end
  mode: 'arcade', // arcade | versus | demo
  meta: loadMeta(),
  stageIndex: 0,
  fight: null,
  ai: null,
  driver: null,
  upgradesOwned: [],
  select: null,
  upgrade: null,
  dojoSelected: 0,
  end: null,
  frame: 0,
  rand: mulberry32(SEED),
  shotMode: Boolean(SHOT),
};

/**
 * The Dojo has a real phone layout: on a portrait viewport it renders
 * portrait (720x1280, bottom tab bar, tappable cards); every other screen
 * stays 1280x720. Called every frame; the size only changes when it must.
 */
function fitCanvasForScreen() {
  const portrait = window.innerWidth < window.innerHeight;
  if (game.screen === 'dojo' && portrait) {
    if (canvas.width !== 720 || canvas.height !== 1280) {
      canvas.width = 720;
      canvas.height = 1280;
    }
  } else if (canvas.width !== 1280 || canvas.height !== 720) {
    canvas.width = 1280;
    canvas.height = 720;
  }
}

function labelForFight() {
  if (game.mode === 'arcade') {
    const s = LADDER[game.stageIndex];
    return `${s.name} — ${s.sub} · Upgrades: ${game.upgradesOwned.length}`;
  }
  if (game.mode === 'demo') return 'DEMO — AI vs AI · press any key for the title';
  return `${stageByIndex(game.stageIndex).name} — VERSUS · first to 2 rounds`;
}

function startArcade() {
  game.mode = 'arcade';
  game.stageIndex = 0;
  game.upgradesOwned = [];
  openSelect();
}

function startVersus() {
  game.mode = 'versus';
  game.stageIndex = 0;
  game.upgradesOwned = [];
  openSelect();
}

function openSelect() {
  // Show all 8 fighters; locked ones display greyed with their Dojo cost.
  game.select = { fighters: FIGHTERS, p1: 0, p2: 1, mode: game.mode, confirmed: false };
  game.screen = 'select';
  sfx.select();
}

function beginFight() {
  const p1def = game.select.fighters[game.select.p1];
  let p2def;
  if (game.mode === 'arcade') {
    p2def = fighterById(LADDER[game.stageIndex].opponent);
  } else {
    p2def = game.select.fighters[game.select.p2];
  }
  game.fight = createFight(p1def, p2def, {
    stageIndex: game.stageIndex,
    p1Upgrades: game.upgradesOwned,
    seed: SEED + game.stageIndex,
  });
  game.ai = game.mode === 'arcade' ? createAI(SEED * 31 + game.stageIndex * 17, game.stageIndex) : null;
  game.driver = game.mode === 'demo' ? createDemoDriver(SEED) : null;
  game.screen = 'fight';
  startMusic(game.stageIndex);
  sfx.round();
}

function beginDemo() {
  game.mode = 'demo';
  game.stageIndex = 2;
  game.select = {
    fighters: FIGHTERS, p1: 0, p2: 4, mode: 'demo',
  };
  beginFight();
}

function onMatchEnd() {
  const fight = game.fight;
  const p1Won = fight.matchWinner === 0;
  stopMusic();
  if (p1Won) sfx.win(); else sfx.ko();
  if (game.mode === 'arcade') {
    if (p1Won) {
      const coins = stageCoins(game.stageIndex, fight.f1);
      game.meta.coins += coins;
      if (game.stageIndex === LADDER.length - 1) {
        game.meta.wins += 1;
        saveMeta(game.meta);
        game.end = {
          won: true, ladderComplete: true, stageIndex: game.stageIndex,
          winnerName: fight.f1.def.name,
          rows: [
            `Coins earned this stage: +${coins}  ·  total ${game.meta.coins}`,
            'Ladder wins: ' + game.meta.wins,
            'You unlocked nothing new — you beat the whole ladder. Play versus to spend the coins.',
          ],
        };
      } else {
        saveMeta(game.meta);
        const choices = rollUpgrades(game.rand, game.upgradesOwned);
        game.upgrade = {
          choices, selected: 1, coinsEarned: coins, meta: game.meta,
          stageIndex: game.stageIndex,
          nextName: LADDER[game.stageIndex + 1].name,
        };
        game.screen = 'upgrade';
        sfx.coin();
        return;
      }
    } else {
      game.end = {
        won: false, stageIndex: game.stageIndex,
        loserName: fight.f1.def.name,
        detail: `${fight.f2.def.name} stops your ladder at stage ${game.stageIndex + 1}`,
        rows: [
          `You reached stage ${game.stageIndex + 1} of 5 — ${LADDER[game.stageIndex].name}`,
          `Coins banked so far: ${game.meta.coins}`,
          'Tip: spend coins in the Dojo to unlock RONIN or VOLT, then climb again.',
        ],
      };
    }
  } else if (game.mode === 'versus') {
    const coins = p1Won ? 20 : 10;
    game.meta.coins += coins;
    if (p1Won) game.meta.wins += 1;
    saveMeta(game.meta);
    game.end = {
      won: p1Won, stageIndex: game.stageIndex,
      winnerName: p1Won ? fight.f1.def.name : fight.f2.def.name,
      loserName: p1Won ? fight.f2.def.name : fight.f1.def.name,
      score: `${Math.max(fight.f1.wins, fight.f2.wins)} rounds to ${Math.min(fight.f1.wins, fight.f2.wins)}`,
      detail: p1Won ? 'P1 takes the match' : 'P2 takes the match',
      rows: [
        `Coins earned: +${coins}  ·  total ${game.meta.coins}`,
        `Match score: ${fight.f1.wins} – ${fight.f2.wins}`,
        'Rematch with the same fighters, or pick a new match-up on the select screen.',
      ],
    };
  } else {
    // Demo ends: back to the title.
    game.screen = 'title';
    return;
  }
  game.screen = 'end';
}

function stepTitle() {
  const click = consumeClick();
  if (wasPressed('Digit1') || wasPressed('Enter') || (click && click.y >= 296 && click.y < 346)) startArcade();
  else if (wasPressed('Digit2') || (click && click.y >= 358 && click.y < 408)) startVersus();
  else if (wasPressed('Digit3') || (click && click.y >= 420 && click.y < 470)) {
    game.screen = 'dojo';
    game.dojoSelected = 0;
    sfx.select();
  } else if (wasPressed('Digit4') || (click && click.y >= 482 && click.y < 532)) beginDemo();
  if (wasPressed('KeyM')) toggleMute();
}

function moveCursor(sel, player, dir) {
  const n = sel.fighters.length;
  if (player === 1) sel.p1 = (sel.p1 + dir + n) % n;
  else sel.p2 = (sel.p2 + dir + n) % n;
}

function stepSelect() {
  const sel = game.select;
  const click = consumeClick();
  if (wasPressed('Escape')) { game.screen = 'title'; return; }
  if (sel.mode === 'versus') {
    if (wasPressed('KeyA')) moveCursor(sel, 1, -1);
    if (wasPressed('KeyD')) moveCursor(sel, 1, 1);
    if (wasPressed('ArrowLeft')) moveCursor(sel, 2, -1);
    if (wasPressed('ArrowRight')) moveCursor(sel, 2, 1);
  } else {
    if (wasPressed('KeyA') || wasPressed('ArrowLeft')) moveCursor(sel, 1, -1);
    if (wasPressed('KeyD') || wasPressed('ArrowRight')) moveCursor(sel, 1, 1);
  }
  if (click) {
    // Click a card to move P1's cursor there.
    const col = Math.floor((click.x - 110) / 280);
    const row = Math.floor((click.y - 130) / 250);
    if (col >= 0 && col < 4 && row >= 0 && row < 2) {
      const idx = row * 4 + col;
      if (idx < sel.fighters.length) sel.p1 = idx;
    }
  }
  const p1def = sel.fighters[sel.p1];
  const locked = p1def.locked && !game.meta.unlocked.has(p1def.id);
  if ((wasPressed('KeyF') || wasPressed('KeyK') || wasPressed('Enter')) && !locked) {
    if (sel.mode === 'versus' && sel.p1 === sel.p2) {
      // Versus needs two different fighters.
      sel.p2 = (sel.p2 + 1) % sel.fighters.length;
    }
    beginFight();
  }
}

function stepUpgrade() {
  const upg = game.upgrade;
  const click = consumeClick();
  if (wasPressed('ArrowLeft')) upg.selected = (upg.selected + 2) % 3;
  if (wasPressed('ArrowRight')) upg.selected = (upg.selected + 1) % 3;
  let pick = -1;
  if (wasPressed('Digit1')) pick = 0;
  if (wasPressed('Digit2')) pick = 1;
  if (wasPressed('Digit3')) pick = 2;
  if (click && click.y >= 260 && click.y < 500) {
    pick = Math.floor((click.x - 190) / 310);
    if (pick < 0 || pick > 2) pick = -1;
  }
  if (pick >= 0) {
    const chosen = upg.choices[pick];
    game.upgradesOwned.push(chosen.id);
    sfx.select();
    game.stageIndex += 1;
    openSelectForNextStage();
  }
}

function openSelectForNextStage() {
  // Keep the same fighter for the next stage; only the opponent changes.
  const keepIdx = Math.max(0, FIGHTERS.findIndex((f) => f.id === game.fight.f1.def.id));
  game.select = { fighters: FIGHTERS, p1: keepIdx, p2: 1, mode: 'arcade', confirmed: true };
  // Skip re-picking: go straight into the next fight with the same fighter.
  game.select.p1 = keepIdx;
  beginFight();
}

function stepDojo() {
  const offers = dojoOffers(game.meta);
  const click = consumeClick();
  if (wasPressed('Escape')) { game.screen = 'title'; return; }
  if (wasPressed('ArrowUp')) game.dojoSelected = (game.dojoSelected + offers.length - 1) % offers.length;
  if (wasPressed('ArrowDown')) game.dojoSelected = (game.dojoSelected + 1) % offers.length;
  // Buy the selected offer: B always works; a card click buys it on desktop.
  if (wasPressed('KeyB')) {
    const offer = offers[game.dojoSelected];
    if (buyUnlock(game.meta, offer.fighter)) {
      sfx.win();
      game.meta = loadMeta();
    }
  } else if (click && canvas.height <= canvas.width && click.y >= 250 && click.y < 510) {
    const offer = offers[game.dojoSelected];
    if (buyUnlock(game.meta, offer.fighter)) {
      sfx.win();
      game.meta = loadMeta();
    }
  }
  // Phone layout (portrait canvas only): the bottom tab bar navigates, and
  // tapping a card selects it while tapping its BUY chip buys that offer.
  if (click && canvas.height > canvas.width) {
    const tabH = 130;
    if (click.y >= canvas.height - tabH) {
      const tab = Math.floor(click.x / (canvas.width / 5));
      if (tab === 0) game.screen = 'title';
      else if (tab === 1) startArcade();
      else if (tab === 2) startVersus();
      else if (tab === 4) beginDemo();
      return;
    }
    for (let i = 0; i < offers.length; i++) {
      const y = 250 + i * 250;
      if (click.y >= y && click.y < y + 220) {
        game.dojoSelected = i;
        if (click.x >= 500 && click.x <= 680 && !offers[i].owned && offers[i].affordable) {
          if (buyUnlock(game.meta, offers[i].fighter)) {
            sfx.win();
            game.meta = loadMeta();
          }
        }
        return;
      }
    }
  }
}

function stepEnd() {
  const click = consumeClick();
  if (wasPressed('KeyR') || (click && click.y >= 520 && click.y < 600)) {
    if (game.mode === 'arcade' && !game.end.won && game.end.ladderComplete !== true) {
      startArcade();
    } else if (game.mode === 'versus') {
      beginFight();
    } else {
      game.screen = 'title';
    }
  } else if (wasPressed('KeyT') || wasPressed('Escape')) {
    game.screen = 'title';
  }
}

function stepFightScreen() {
  const fight = game.fight;
  let in1;
  let in2;
  if (game.mode === 'demo') {
    [in1, in2] = demoInputs(game.driver, fight);
    if (anyKeyPressed() || consumeClick()) {
      game.screen = 'title';
      stopMusic();
      return;
    }
  } else if (game.mode === 'arcade') {
    [in1] = playerInputs();
    in2 = aiInput(game.ai, fight.f2, fight.f1);
  } else {
    [in1, in2] = playerInputs();
  }
  const events = stepFight(fight, in1, in2);
  for (const ev of events) {
    if (ev.type === 'hit') sfx.jab();
    else if (ev.type === 'block') sfx.block();
    else if (ev.type === 'ko') sfx.ko();
    else if (ev.type === 'super' || ev.type === 'projectile') sfx.special();
    else if (ev.type === 'heavyhit') sfx.heavy();
  }
  if (fight.phase === 'intro' && fight.phaseT === 45) sfx.round();
  if (fight.phase === 'matchEnd' && fight.phaseT === 1) onMatchEnd();
  if (wasPressed('KeyM')) toggleMute();
}

function step() {
  game.frame += 1;
  const t = game.frame;
  fitCanvasForScreen();
  if (game.screen === 'title') stepTitle();
  else if (game.screen === 'select') stepSelect();
  else if (game.screen === 'fight') stepFightScreen();
  else if (game.screen === 'upgrade') stepUpgrade();
  else if (game.screen === 'dojo') stepDojo();
  else if (game.screen === 'end') stepEnd();

  // Draw.
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (game.screen === 'title') drawTitle(ctx, game.meta, t);
  else if (game.screen === 'select') drawSelect(ctx, game.select, game.meta, t);
  else if (game.screen === 'fight' && game.fight) {
    drawFight(ctx, game.fight, labelForFight(), t, {
      mode: game.mode, coins: game.meta.coins, upgrades: game.upgradesOwned.length,
    });
  }
  else if (game.screen === 'upgrade') drawUpgrade(ctx, game.upgrade, t);
  else if (game.screen === 'dojo') drawDojo(ctx, game.meta, dojoOffers(game.meta), game.dojoSelected, t);
  else if (game.screen === 'end' && game.end) drawMatchEnd(ctx, game.end, t);

  const label = {
    title: 'EMBERFIST — press 1 for Arcade, 2 for Versus, 3 for Dojo, 4 for Demo',
    select: 'Select your fighter',
    fight: game.fight ? `${game.fight.f1.def.name} vs ${game.fight.f2.def.name}` : '',
    upgrade: 'Stage clear — choose an upgrade',
    dojo: 'The Dojo — permanent unlocks',
    end: 'Match over',
  }[game.screen] || '';
  statusEl.textContent = label;
  endFrame();
}

attachInput(canvas);
window.addEventListener('pointerdown', unlockAudio, { once: true });
window.addEventListener('keydown', unlockAudio, { once: true });

if (SHOT) {
  // Deterministic screenshot scene: stage it, draw once, signal readiness.
  stageShot(SHOT, game, SEED);
  step();
  window.__shotReady = true;
} else {
  let last = performance.now();
  let acc = 0;
  function loop(now) {
    acc += now - last;
    last = now;
    let n = 0;
    while (acc >= 1000 / 60 && n < 4) {
      step();
      acc -= 1000 / 60;
      n += 1;
    }
    if (n === 4) acc = 0;
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
