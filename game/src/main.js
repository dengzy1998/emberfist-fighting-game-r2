// EMBERFIST — main: the game loop and the screens.
// One job: own the state machine — title, select, fight, upgrade, win,
// dojo, demo — and wire input, combat, render and audio together.
import {
  LADDER,
} from './config.js';
import {
  FIGHTERS,
  fighterById,
} from './fighters.js';
import {
  anyKeyPressed,
  attachInput,
  consumeClick,
  endFrame,
  playerInputs,
  wasPressed,
} from './input.js';
import {
  createFight,
  stepFight,
} from './combat.js';
import {
  aiInput,
  createAI,
  createDemoDriver,
  demoInputs,
} from './ai.js';
import {
  stageByIndex,
  versusStage,
} from './stages.js';
import {
  buyUnlock,
  dojoOffers,
  loadMeta,
  rollUpgrades,
  saveMeta,
  stageCoins,
} from './upgrades.js';
import {
  mulberry32,
} from './random.js';
import {
  DOJO_CARDS,
  DOJO_CARDS_TALL,
  SELECT_GRID,
  TITLE_MENU,
  UPGRADE_CARDS,
  render,
} from './render.js';
import {
  ensureAudio,
  isMuted,
  setMuted,
  sfx,
  startMusic,
} from './audio.js';
import {
  shotScene,
} from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(window.location.search);

let meta = loadMeta();
let screen = 'title';
let mode = 'arcade';
let t = 0;
let menuIndex = 0;
let cursor1 = 0;
let cursor2 = 1;
let picking = 'p1';
let picked1 = null;
let picked2 = null;
let fight = null;
let fightAI = null;
let demoDriver = null;
let stageIndex = 0;
let versusStageIdx = 0;
let versusMatches = 0;
let ownedUpgrades = [];
let upgradeOffers = [];
let upgradeSelected = 0;
let coinsEarned = 0;
let paused = false;
let audioStarted = false;

const MENU_ITEMS = [
  { id: 'arcade', label: 'ARCADE LADDER' },
  { id: 'versus', label: 'VERSUS — 2 PLAYERS' },
  { id: 'dojo', label: 'THE DOJO' },
  { id: 'demo', label: 'DEMO — AI VS AI' },
];

const IDLE_INPUT = {
  left: false, right: false, jump: false, block: false,
  jabPressed: false, heavyPressed: false, specialPressed: false, jumpPressed: false,
};

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

function wakeAudio() {
  if (audioStarted) return;
  audioStarted = true;
  ensureAudio();
  startMusic();
}
window.addEventListener('keydown', wakeAudio);
window.addEventListener('mousedown', wakeAudio);

function currentStage() {
  if (mode === 'arcade') return stageByIndex(stageIndex);
  return versusStage(versusStageIdx);
}

function inBox(click, box, index, vertical) {
  if (!click) return false;
  if (vertical) {
    const y = box.y + index * (box.h + box.gap);
    return click.x >= box.x && click.x <= box.x + box.w && click.y >= y && click.y <= y + box.h;
  }
  const x = box.x + index * (box.w + box.gap);
  return click.x >= x && click.x <= x + box.w && click.y >= box.y && click.y <= box.y + box.h;
}

function gridHit(click, grid) {
  if (!click) return -1;
  const col = Math.floor((click.x - grid.x) / (grid.w + grid.gap));
  const row = Math.floor((click.y - grid.y) / (grid.h + grid.gap));
  if (col < 0 || col >= grid.cols || row < 0 || row >= 2) return -1;
  const cellX = grid.x + col * (grid.w + grid.gap);
  const cellY = grid.y + row * (grid.h + grid.gap);
  if (click.x > cellX + grid.w || click.y > cellY + grid.h) return -1;
  return row * grid.cols + col;
}

function startStage() {
  const seed = (Date.now() % 2147483647) || 7;
  fight = createFight(fighterById(picked1.id), fighterById(LADDER[stageIndex].opponent), {
    p1Upgrades: ownedUpgrades, seed,
  });
  fightAI = createAI(seed, stageIndex);
  paused = false;
  screen = 'fight';
  setStatus(`Stage ${stageIndex + 1}: ${picked1.name} versus ${LADDER[stageIndex].opponent}. Round 1.`);
}

function startVersus() {
  const seed = (Date.now() % 2147483647) || 7;
  versusStageIdx = versusMatches % 5;
  versusMatches += 1;
  fight = createFight(picked1, picked2, { seed });
  paused = false;
  screen = 'fight';
  setStatus(`Versus: ${picked1.name} versus ${picked2.name}. First to 2 rounds.`);
}

function startDemo() {
  const seed = (Date.now() % 2147483647) || 7;
  const rand = mulberry32(seed);
  const pool = FIGHTERS.filter((d) => !d.locked);
  const a = pool[Math.floor(rand() * pool.length)];
  let b = pool[Math.floor(rand() * pool.length)];
  if (b.id === a.id) b = pool[(pool.indexOf(a) + 3) % pool.length];
  demoDriver = createDemoDriver(seed);
  fight = createFight(a, b, { seed });
  versusStageIdx = versusMatches % 5;
  versusMatches += 1;
  mode = 'demo';
  paused = false;
  screen = 'fight';
  setStatus(`Demo: ${a.name} versus ${b.name}. Any key returns to the title.`);
}

function confirmFighter(def) {
  if (def.locked && !meta.unlocked.has(def.id)) {
    sfx('deny');
    setStatus(`${def.name} is locked. Earn ${def.cost} coins and unlock them in the Dojo.`);
    return false;
  }
  sfx('select');
  return true;
}

function moveCursor(cursor, up, down, left, right) {
  if (wasPressed(up)) cursor = Math.max(0, cursor - 4);
  if (wasPressed(down)) cursor = Math.min(7, cursor + 4);
  if (wasPressed(left)) cursor = Math.max(0, cursor - 1);
  if (wasPressed(right)) cursor = Math.min(7, cursor + 1);
  return cursor;
}

function updateTitle(click) {
  if (wasPressed('KeyW') || wasPressed('ArrowUp')) menuIndex = (menuIndex + MENU_ITEMS.length - 1) % MENU_ITEMS.length;
  if (wasPressed('KeyS') || wasPressed('ArrowDown')) menuIndex = (menuIndex + 1) % MENU_ITEMS.length;
  let chosen = null;
  if (wasPressed('Enter') || wasPressed('Space')) chosen = menuIndex;
  if (click) {
    for (let i = 0; i < MENU_ITEMS.length; i += 1) {
      if (inBox(click, TITLE_MENU, i, true)) chosen = i;
    }
  }
  if (chosen === null) return;
  const id = MENU_ITEMS[chosen].id;
  sfx('select');
  if (id === 'arcade') {
    mode = 'arcade';
    stageIndex = 0;
    ownedUpgrades = [];
    coinsEarned = 0;
    cursor1 = 0;
    picking = 'p1';
    picked1 = null;
    screen = 'select';
    setStatus('Arcade ladder. Choose your fighter.');
  } else if (id === 'versus') {
    mode = 'versus';
    coinsEarned = 0;
    cursor1 = 0;
    cursor2 = 1;
    picking = 'p1';
    picked1 = null;
    picked2 = null;
    screen = 'select';
    setStatus('Versus. Player 1 picks first.');
  } else if (id === 'dojo') {
    screen = 'dojo';
    setStatus('The Dojo. Spend coins to unlock fighters.');
  } else if (id === 'demo') {
    startDemo();
  }
}

function updateSelect(click) {
  if (wasPressed('Escape')) {
    screen = 'title';
    return;
  }
  if (picking === 'p1') {
    cursor1 = moveCursor(cursor1, 'KeyW', 'KeyS', 'KeyA', 'KeyD');
    const hit = gridHit(click, SELECT_GRID);
    if (hit >= 0) {
      if (hit === cursor1) {
        if (confirmFighter(FIGHTERS[hit])) pickFirst(FIGHTERS[hit]);
      } else {
        cursor1 = hit;
      }
    }
    if (wasPressed('KeyF') || wasPressed('Enter')) {
      if (confirmFighter(FIGHTERS[cursor1])) pickFirst(FIGHTERS[cursor1]);
    }
  } else {
    cursor2 = moveCursor(cursor2, 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight');
    const hit = gridHit(click, SELECT_GRID);
    if (hit >= 0) {
      if (hit === cursor2) {
        if (confirmFighter(FIGHTERS[hit])) pickSecond(FIGHTERS[hit]);
      } else {
        cursor2 = hit;
      }
    }
    if (wasPressed('KeyK') || wasPressed('Enter')) {
      if (confirmFighter(FIGHTERS[cursor2])) pickSecond(FIGHTERS[cursor2]);
    }
  }
}

function pickFirst(def) {
  picked1 = def;
  if (mode === 'versus') {
    picking = 'p2';
    cursor2 = (cursor1 + 1) % 8;
    setStatus('Player 2 picks. Arrow keys move, K confirms.');
  } else {
    startStage();
  }
}

function pickSecond(def) {
  picked2 = def;
  startVersus();
}

function handleFightEvents(events) {
  for (const e of events) {
    if (e.type === 'hit') sfx(e.super ? 'special' : 'hit');
    else if (e.type === 'block') sfx('block');
    else if (e.type === 'ko') sfx('ko');
    else if (e.type === 'special') sfx('special');
    else if (e.type === 'phoenix') sfx('phoenix');
    else if (e.type === 'roundStart') sfx('fight');
    if (e.type === 'ko' || e.type === 'timeUp') {
      const name = e.winner === 0 ? fight.f1.def.name : fight.f2.def.name;
      setStatus(e.winner === -1 ? 'Draw — the round is fought again.' : `${name} takes round ${fight.round}.`);
    }
  }
}

function updateFight() {
  if (wasPressed('KeyP')) {
    paused = !paused;
    return;
  }
  if (paused) return;
  let in1 = IDLE_INPUT;
  let in2 = IDLE_INPUT;
  if (mode === 'arcade') {
    const pair = playerInputs();
    in1 = pair[0];
    in2 = aiInput(fightAI, fight.f2, fight.f1);
  } else if (mode === 'versus') {
    const pair = playerInputs();
    in1 = pair[0];
    in2 = pair[1];
  } else {
    const pair = demoInputs(demoDriver, fight);
    in1 = pair[0];
    in2 = pair[1];
    if (anyKeyPressed()) {
      screen = 'title';
      setStatus('EMBERFIST. Choose a mode.');
      return;
    }
  }
  const events = stepFight(fight, in1, in2);
  handleFightEvents(events);
  if (fight.phase === 'matchEnd') onMatchEnd();
}

function onMatchEnd() {
  const winner = fight.matchWinner;
  if (mode === 'demo') {
    screen = 'win';
    setStatus(`${winner === 0 ? fight.f1.def.name : fight.f2.def.name} wins the demo.`);
    return;
  }
  if (mode === 'versus') {
    screen = 'win';
    sfx('win');
    setStatus(`${winner === 0 ? picked1.name : picked2.name} wins the match.`);
    return;
  }
  if (winner !== 0) {
    screen = 'gameover';
    setStatus(`Defeated on stage ${stageIndex + 1}.`);
    return;
  }
  const earned = stageCoins(stageIndex, fight.f1);
  meta.coins += earned;
  coinsEarned += earned;
  saveMeta(meta);
  sfx('coin');
  if (stageIndex >= LADDER.length - 1) {
    meta.wins += 1;
    saveMeta(meta);
    sfx('win');
    screen = 'win';
    setStatus('Ladder complete. You are the Ember Champion.');
    return;
  }
  upgradeOffers = rollUpgrades(mulberry32((Date.now() % 2147483647) || 7), ownedUpgrades);
  upgradeSelected = 0;
  screen = 'upgrade';
  setStatus(`Stage clear. ${earned} coins. Choose 1 upgrade.`);
}

function updateUpgrade(click) {
  if (wasPressed('KeyA') || wasPressed('ArrowLeft')) upgradeSelected = (upgradeSelected + 2) % 3;
  if (wasPressed('KeyD') || wasPressed('ArrowRight')) upgradeSelected = (upgradeSelected + 1) % 3;
  let pick = -1;
  if (wasPressed('Digit1')) pick = 0;
  if (wasPressed('Digit2')) pick = 1;
  if (wasPressed('Digit3')) pick = 2;
  if (wasPressed('Enter')) pick = upgradeSelected;
  if (click) {
    for (let i = 0; i < 3; i += 1) {
      if (inBox(click, UPGRADE_CARDS, i, false)) pick = i;
    }
  }
  if (pick < 0 || !upgradeOffers[pick]) return;
  ownedUpgrades.push(upgradeOffers[pick].id);
  sfx('select');
  stageIndex += 1;
  startStage();
}

function updateDojo(click) {
  if (wasPressed('Escape') || wasPressed('Enter')) {
    screen = 'title';
    return;
  }
  const offers = dojoOffers(meta);
  let buy = -1;
  if (wasPressed('Digit1')) buy = 0;
  if (wasPressed('Digit2')) buy = 1;
  if (click) {
    for (let i = 0; i < offers.length; i += 1) {
      if (inBox(click, DOJO_CARDS, i, false)) buy = i;
    }
  }
  if (buy < 0) return;
  const ok = buyUnlock(meta, offers[buy].fighter);
  if (ok) {
    sfx('coin');
    setStatus(`${offers[buy].name} unlocked.`);
  } else {
    sfx('deny');
    setStatus(`Not enough coins for ${offers[buy].name}.`);
  }
}

function updateWin() {
  if (wasPressed('Enter') || wasPressed('Space')) {
    if (mode === 'demo') startDemo();
    else screen = 'title';
  }
}

function updateGameOver() {
  if (wasPressed('Enter')) startStage();
  if (wasPressed('Escape')) screen = 'title';
}

function update() {
  if (wasPressed('KeyM')) setMuted(!isMuted());
  const click = consumeClick();
  if (screen === 'title') updateTitle(click);
  else if (screen === 'select') updateSelect(click);
  else if (screen === 'fight') updateFight();
  else if (screen === 'upgrade') updateUpgrade(click);
  else if (screen === 'win') updateWin();
  else if (screen === 'dojo') updateDojo(click);
  else if (screen === 'gameover') updateGameOver();
}

function buildView() {
  const base = { screen, t, meta, paused };
  if (screen === 'fight') {
    const stage = mode === 'arcade'
      ? { ...currentStage(), sub: LADDER[stageIndex].sub }
      : currentStage();
    return { ...base, fight, stage, stageIndex, mode };
  }
  if (screen === 'select') {
    return { ...base, mode, cursor1, cursor2, picking, picked1, unlocked: meta.unlocked };
  }
  if (screen === 'upgrade') {
    return { ...base, stageIndex, coinsEarned, offers: upgradeOffers, selected: upgradeSelected, owned: ownedUpgrades };
  }
  if (screen === 'win') {
    const winnerName = fight ? (fight.matchWinner === 0 ? fight.f1.def.name : fight.f2.def.name) : '';
    const score = fight ? `${fight.f1.wins}-${fight.f2.wins}` : '';
    return { ...base, mode, winnerName, score, coinsEarned };
  }
  if (screen === 'dojo') {
    return { ...base, offers: dojoOffers(meta), portrait: false };
  }
  if (screen === 'gameover') {
    return { ...base, stageName: LADDER[stageIndex].name, coinsEarned };
  }
  return { ...base, menuItems: MENU_ITEMS, menuIndex };
}

// Screenshot scenes (?shot=) render one staged frame and announce
// readiness; the live game below runs only without the query.
let shotView = null;
if (params.has('shot')) {
  shotView = shotScene(params.get('shot'), params.get('seed') || '1');
  if (params.get('shot') === 'dojo-phone') {
    canvas.width = 720;
    canvas.height = 1280;
  }
}

attachInput(canvas);
setStatus('EMBERFIST. Choose a mode.');

function frame() {
  requestAnimationFrame(frame);
  t += 1;
  if (shotView) {
    shotView.t = t;
    render(ctx, shotView);
    if (!window.__shotReady) window.__shotReady = true;
    endFrame();
    return;
  }
  update();
  render(ctx, buildView());
  endFrame();
}
requestAnimationFrame(frame);
