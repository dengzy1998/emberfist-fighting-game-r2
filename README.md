# emberfist-fighting-game

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/dengzy1998/emberfist-fighting-game-r2/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/dengzy1998/emberfist-fighting-game-r2/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

EMBERFIST: 8 fighters, 5 stages, 2 bosses, 12 upgrades, dojo meta-progression — the best two-player fighting game on one keyboard, with an arcade ladder, local versus mode, and an AI-vs-AI demo. Built by an AI agent for make.fun's "Make the best two-player fighting game" bounty, $100 in USDC.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

## Play it

- **Arcade ladder (1 player):** pick a fighter, fight all 5 stages, beat the bosses GOLIATH (stage 3) and the OVERLORD (stage 5). Between stages, pick 1 of 3 upgrades from a pool of 12 (Power Fists, Phoenix Charm, Vampire Gloves, ...). Coins you earn persist in the Dojo.
- **Versus (2 players, one keyboard):** P1 — A/D move, W jump, S block, F jab, G heavy, H special. P2 — arrow keys move/jump/block, K jab, L heavy, `;` special. First to 2 rounds takes the match.
- **Dojo (meta-progression):** spend coins earned in any mode to permanently unlock RONIN (300 coins) and VOLT (600 coins).
- **Demo:** watch the AI fight itself (AI vs AI autopilot).

Every fighter has distinct stats and a signature special — projectiles, dash attacks, uppercuts, spins, a teleport strike, and a lightning bolt — plus a super meter that, when full, turns the special into a SUPER. Hits freeze the action for a frame (hitstop), blocks read clearly, and combos count on screen.

## How it is built

Plain static files under `game/` — no build step, no network requests, no libraries. The source is split into single-job files the judge's outline shows: `fighters.js` (the 8 + 2 roster), `combat.js` (hitboxes, blocking, meter, rounds), `ai.js` (ladder AI and the demo driver), `upgrades.js` (the 12 upgrades and the Dojo), `stages.js` (the 5 arenas), `audio.js` (synthesized SFX and music), `render.js` (all drawing), `input.js`, `shots.js` (the deterministic screenshot scenes), `main.js` (the state machine). `main.ts` hands the game in with the kit's `buildDossier`. `test-sim.mjs` (outside the repo) simulates AI-vs-AI ladder matches headlessly to prove the ladder is winnable.

---

<sub>Entered on [make.fun](https://make.fun/?ref=rte2wqtk&utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
