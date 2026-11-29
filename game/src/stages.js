// EMBERFIST — stages: the five arenas of the ladder.
// One job: each stage's look — sky, floor, and background kind the renderer draws.
export const STAGES = [
  {
    name: 'Neon Dojo', kind: 'dojo',
    skyTop: '#1a0b2e', skyBottom: '#3d1a5e', floor: '#2a1a3a', floorLine: '#ff2e88',
    accent: '#ff2e88', glow: '#b967ff', crowd: 0,
  },
  {
    name: 'Iron Foundry', kind: 'foundry',
    skyTop: '#1c0f08', skyBottom: '#4a2410', floor: '#33241a', floorLine: '#ff7b1c',
    accent: '#ff7b1c', glow: '#ffb03a', crowd: 0,
  },
  {
    name: 'Brass Colossus', kind: 'colossus',
    skyTop: '#0e1a24', skyBottom: '#274b5e', floor: '#1d2f3a', floorLine: '#c98a3a',
    accent: '#c98a3a', glow: '#ffe1a0', crowd: 8,
  },
  {
    name: 'Moon Temple', kind: 'temple',
    skyTop: '#0b1030', skyBottom: '#2c3a6e', floor: '#232a4a', floorLine: '#c77dff',
    accent: '#c77dff', glow: '#f0e6ff', crowd: 0,
  },
  {
    name: 'Ember Throne', kind: 'throne',
    skyTop: '#200505', skyBottom: '#5e0a0c', floor: '#331014', floorLine: '#e5383b',
    accent: '#e5383b', glow: '#ff9d00', crowd: 14,
  },
];

export function stageByIndex(i) {
  return STAGES[Math.max(0, Math.min(STAGES.length - 1, i))];
}

/** Versus mode reuses the arenas in rotation. */
export function versusStage(roundNumber) {
  return STAGES[roundNumber % STAGES.length];
}
