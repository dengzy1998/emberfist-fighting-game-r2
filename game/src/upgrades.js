// EMBERFIST — upgrades and the Dojo: between-round choices and meta-progression.
// One job: what the player earns, picks, and keeps between runs.
import { DOJO_UNLOCKS, UPGRADES } from './config.js';
import { pickDistinct } from './random.js';

const COINS_KEY = 'emberfist-coins-v1';
const UNLOCKS_KEY = 'emberfist-unlocks-v1';
const WINS_KEY = 'emberfist-wins-v1';

export function loadMeta() {
  try {
    const coins = Number(localStorage.getItem(COINS_KEY) || 0) || 0;
    const unlocked = new Set(JSON.parse(localStorage.getItem(UNLOCKS_KEY) || '[]'));
    const wins = Number(localStorage.getItem(WINS_KEY) || 0) || 0;
    return { coins, unlocked, wins };
  } catch {
    return { coins: 0, unlocked: new Set(), wins: 0 };
  }
}

export function saveMeta(meta) {
  try {
    localStorage.setItem(COINS_KEY, String(meta.coins));
    localStorage.setItem(UNLOCKS_KEY, JSON.stringify([...meta.unlocked]));
    localStorage.setItem(WINS_KEY, String(meta.wins));
  } catch { /* private mode: progress just does not persist */ }
}

/** Coins for clearing a stage: base + stage bonus + remaining-health bonus. */
export function stageCoins(stageIndex, fighter) {
  const hpBonus = Math.round((fighter.hp / fighter.maxHp) * 30);
  return 50 + stageIndex * 25 + hpBonus;
}

/** Roll 3 distinct upgrade offers for the between-stage choice. */
export function rollUpgrades(rand, ownedIds) {
  const pool = UPGRADES.filter((u) => !ownedIds.includes(u.id));
  return pickDistinct(pool.length >= 3 ? pool : UPGRADES, 3, rand);
}

export function upgradeById(id) {
  return UPGRADES.find((u) => u.id === id);
}

/** Dojo unlock offers, annotated with whether the player can afford each. */
export function dojoOffers(meta) {
  return DOJO_UNLOCKS.map((o) => ({
    ...o,
    owned: meta.unlocked.has(o.fighter),
    affordable: meta.coins >= o.cost,
  }));
}

/** Buy a Dojo unlock; returns true when the purchase went through. */
export function buyUnlock(meta, fighterId) {
  const offer = DOJO_UNLOCKS.find((o) => o.fighter === fighterId);
  if (!offer || meta.unlocked.has(fighterId) || meta.coins < offer.cost) return false;
  meta.coins -= offer.cost;
  meta.unlocked.add(fighterId);
  saveMeta(meta);
  return true;
}
