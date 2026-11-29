// EMBERFIST — the fighters: 8 playable + 2 bosses.
// One job: who each fighter is — looks, stats, and signature special.
// Original characters, names, and art: nothing copied from any commercial game.
export const FIGHTERS = [
  {
    id: 'kai', name: 'KAI', title: 'Ember Fist', color: '#ff5a2a', dark: '#8f1d00',
    accent: '#ffb03a', hp: 100, speed: 3.4, power: 1.0, range: 1.0, jump: 11.5,
    silhouette: 'balanced', locked: false, cost: 0,
    desc: 'Balanced brawler. Ember Bolt flies straight and true.',
    special: { name: 'Ember Bolt', kind: 'projectile', damage: 16, speed: 9 },
  },
  {
    id: 'mira', name: 'MIRA', title: 'Gale Kick', color: '#2ad4ff', dark: '#0a5d7a',
    accent: '#b8f4ff', hp: 92, speed: 4.2, power: 0.92, range: 1.15, jump: 12.5,
    silhouette: 'slim', locked: false, cost: 0,
    desc: 'Fastest feet in the arena. Long legs, longer reach.',
    special: { name: 'Cyclone Kick', kind: 'spin', damage: 18, speed: 0 },
  },
  {
    id: 'bruno', name: 'BRUNO', title: 'Iron Mountain', color: '#9aa7b8', dark: '#3d4756',
    accent: '#ffd23a', hp: 135, speed: 2.5, power: 1.15, range: 0.95, jump: 9.5,
    silhouette: 'tank', locked: false, cost: 0,
    desc: 'A walking wall. Slow, but every hit feels like a truck.',
    special: { name: 'Seismic Slam', kind: 'uppercut', damage: 22, speed: 0 },
  },
  {
    id: 'lena', name: 'LENA', title: 'Moon Blade', color: '#c77dff', dark: '#4a1d7a',
    accent: '#e9d5ff', hp: 88, speed: 4.0, power: 0.95, range: 1.25, jump: 12.0,
    silhouette: 'robed', locked: false, cost: 0,
    desc: 'Blade dancer. Her moon slash cuts from a full step away.',
    special: { name: 'Moon Slash', kind: 'projectile', damage: 15, speed: 11 },
  },
  {
    id: 'zeph', name: 'ZEPH', title: 'Storm Dancer', color: '#3aff9e', dark: '#0a6b3a',
    accent: '#d2ffe6', hp: 96, speed: 3.8, power: 0.98, range: 1.05, jump: 13.0,
    silhouette: 'slim', locked: false, cost: 0,
    desc: 'Floats like a storm cloud, strikes like lightning.',
    special: { name: 'Storm Dash', kind: 'dash', damage: 17, speed: 14 },
  },
  {
    id: 'nova', name: 'NOVA', title: 'Star Hammer', color: '#ff9f1c', dark: '#7a3d00',
    accent: '#fff3b0', hp: 118, speed: 2.9, power: 1.25, range: 1.0, jump: 10.0,
    silhouette: 'armored', locked: false, cost: 0,
    desc: 'Swings a hammer forged from a fallen star. Huge damage.',
    special: { name: 'Meteor Drop', kind: 'uppercut', damage: 24, speed: 0 },
  },
  {
    id: 'ronin', name: 'RONIN', title: 'Shadow Edge', color: '#5a5aff', dark: '#14145e',
    accent: '#c5c5ff', hp: 96, speed: 4.4, power: 1.0, range: 1.1, jump: 12.5,
    silhouette: 'robed', locked: true, cost: 300,
    desc: 'Vanishes mid-swing. Unlock in the Dojo for 300 coins.',
    special: { name: 'Shadow Step', kind: 'teleport', damage: 17, speed: 0 },
  },
  {
    id: 'volt', name: 'VOLT', title: 'Thunder Fang', color: '#ffe93a', dark: '#6b5a00',
    accent: '#ffffff', hp: 90, speed: 4.6, power: 1.02, range: 1.0, jump: 13.5,
    silhouette: 'beast', locked: true, cost: 600,
    desc: 'Lightning in a jacket. Unlock in the Dojo for 600 coins.',
    special: { name: 'Thunder Fang', kind: 'bolt', damage: 19, speed: 12 },
  },
];

// The two bosses of the arcade ladder. Not selectable — they must be beaten.
export const BOSSES = [
  {
    id: 'goliath', name: 'GOLIATH', title: 'The Brass Colossus', color: '#c98a3a',
    dark: '#5e3a08', accent: '#ffe1a0', hp: 130, speed: 2.3, power: 1.1, range: 1.1,
    jump: 8.5, silhouette: 'tank', locked: false, cost: 0, boss: true,
    desc: 'Stage 3 boss. Brass skin, no mercy, no hurry.',
    special: { name: 'Colossus Stomp', kind: 'uppercut', damage: 26, speed: 0 },
  },
  {
    id: 'overlord', name: 'OVERLORD', title: 'The Ember Tyrant', color: '#7b2ff7',
    dark: '#2a0a5e', accent: '#ff9d00', hp: 140, speed: 3.6, power: 1.1, range: 1.1,
    jump: 11.0, silhouette: 'armored', locked: false, cost: 0, boss: true,
    desc: 'Final boss. Every ember in the arena answers to him.',
    special: { name: 'Tyrant Flame', kind: 'projectile', damage: 20, speed: 10 },
  },
];

export function fighterById(id) {
  return FIGHTERS.find((f) => f.id === id)
    || BOSSES.find((f) => f.id === id)
    || FIGHTERS[0];
}

export function playableFighters(unlockedIds) {
  return FIGHTERS.filter((f) => !f.locked || unlockedIds.has(f.id));
}
