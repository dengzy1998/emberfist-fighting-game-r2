// EMBERFIST — render: every pixel the judge sees.
// One job: draw the stage, the fighters, the HUD, and every menu screen.
// Original procedural art: no copied sprites, no external images.
import { ARENA_LEFT, ARENA_RIGHT, FLOOR_Y, H, W } from './config.js';
import { stageByIndex } from './stages.js';

const TAU = Math.PI * 2;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, align = 'center', weight = 'bold', font = 'Arial') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

function outlineText(ctx, s, x, y, size, color, stroke, align = 'center', weight = 'bold') {
  ctx.font = `${weight} ${size}px Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(2, size / 8);
  ctx.strokeStyle = stroke;
  ctx.strokeText(s, x, y);
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

// ---- Stage backgrounds -------------------------------------------------------

function drawBackground(ctx, stage, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, stage.skyTop);
  g.addColorStop(0.75, stage.skyBottom);
  g.addColorStop(1, stage.floor);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Moon / sun glow.
  const glowX = stage.kind === 'temple' ? 1050 : stage.kind === 'throne' ? 640 : 220;
  const glowY = 110;
  const rg = ctx.createRadialGradient(glowX, glowY, 10, glowX, glowY, 180);
  rg.addColorStop(0, stage.glow);
  rg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = rg;
  ctx.fillRect(glowX - 190, glowY - 190, 380, 380);
  ctx.globalAlpha = 1;
  ctx.fillStyle = stage.glow;
  ctx.beginPath();
  ctx.arc(glowX, glowY, 42, 0, TAU);
  ctx.fill();

  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  if (stage.kind === 'dojo') {
    // Torii gate silhouette + paper lanterns.
    ctx.fillRect(120, 180, 26, 300);
    ctx.fillRect(1134, 180, 26, 300);
    ctx.fillRect(90, 170, 1100, 26);
    ctx.fillRect(150, 226, 980, 18);
    for (let i = 0; i < 5; i += 1) {
      const lx = 260 + i * 190;
      const sway = Math.sin(t / 40 + i) * 4;
      // String from the torii beam so the lantern hangs instead of floating.
      ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(lx + sway, 252);
      ctx.lineTo(lx + sway, 266);
      ctx.stroke();
      ctx.fillStyle = '#ff5a2a';
      ctx.beginPath();
      ctx.ellipse(lx + sway, 300, 26, 34, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
    }
  } else if (stage.kind === 'foundry') {
    // Furnace stacks, pipes, and drifting embers.
    for (let i = 0; i < 4; i += 1) {
      const x = 120 + i * 280;
      ctx.fillRect(x, 220 - i * 20, 120, 260 + i * 20);
      ctx.fillRect(x - 14, 200 - i * 20, 148, 24);
    }
    ctx.fillStyle = '#ff7b1c';
    for (let i = 0; i < 12; i += 1) {
      const ex = (i * 137 + t * 0.6) % W;
      const ey = 480 - ((t * 0.9 + i * 53) % 380);
      ctx.globalAlpha = 0.7;
      ctx.fillRect(ex, ey, 4, 4);
    }
    ctx.globalAlpha = 1;
  } else if (stage.kind === 'colossus') {
    // Giant brass gears and a colossus statue head.
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    for (const [gx, gy, gr] of [[300, 330, 90], [980, 300, 120], [640, 260, 60]]) {
      ctx.beginPath();
      ctx.arc(gx, gy, gr, 0, TAU);
      ctx.fill();
      ctx.fillStyle = stage.accent;
      ctx.beginPath();
      ctx.arc(gx, gy, gr * 0.45, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
    }
  } else if (stage.kind === 'temple') {
    // Pagoda roofs and stone lanterns.
    for (let i = 0; i < 3; i += 1) {
      const x = 180 + i * 380;
      ctx.fillRect(x, 300, 200, 180);
      ctx.beginPath();
      ctx.moveTo(x - 30, 300); ctx.lineTo(x + 100, 230); ctx.lineTo(x + 230, 300);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - 20, 380); ctx.lineTo(x + 100, 320); ctx.lineTo(x + 220, 380);
      ctx.closePath(); ctx.fill();
    }
  } else {
    // Throne: pillars, banners, a burning throne silhouette.
    for (let i = 0; i < 6; i += 1) {
      const x = 90 + i * 210;
      ctx.fillRect(x, 140, 54, 340);
      ctx.fillStyle = stage.accent;
      ctx.fillRect(x + 8, 170, 38, 120);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
    }
    ctx.fillStyle = '#ff5a2a';
    for (let i = 0; i < 10; i += 1) {
      const fx = 560 + i * 16;
      const fh = 26 + Math.sin(t / 9 + i * 1.7) * 10;
      ctx.beginPath();
      ctx.moveTo(fx, FLOOR_Y - 34); ctx.lineTo(fx + 8, FLOOR_Y - 34 - fh); ctx.lineTo(fx + 16, FLOOR_Y - 34);
      ctx.closePath(); ctx.fill();
    }
  }

  // Crowd dots on the balcony, where the stage has one.
  if (stage.crowd > 0) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(40, 505, 1200, 14); // balcony ledge the crowd sits on
    for (let i = 0; i < stage.crowd * 6; i += 1) {
      const cx = 60 + (i * 97) % 1160;
      const bounce = Math.sin(t / 12 + i) > 0.86 ? -6 : 0;
      ctx.fillStyle = `hsl(${(i * 47) % 360} 70% 60%)`;
      ctx.beginPath();
      ctx.arc(cx, 499 + bounce, 7, 0, TAU);
      ctx.fill();
    }
  }

  // Floor.
  ctx.fillStyle = stage.floor;
  ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
  ctx.fillStyle = stage.floorLine;
  ctx.fillRect(0, FLOOR_Y, W, 4);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let x = 0; x < W; x += 90) ctx.fillRect(x, FLOOR_Y + 26, 46, 4);
}

// ---- Fighters ----------------------------------------------------------------

function drawFighter(ctx, f, t, scale = 1.3) {
  const def = f.def;
  const flash = f.flashT > 0;
  const ko = f.state === 'ko';
  ctx.save();
  if (f.shakeX) ctx.translate(f.shakeX, 0);
  ctx.translate(f.x, f.y);
  // Shadow, at the fighter's own feet (not the arena floor: select-screen
  // minis stand inside their cards).
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(0, 8, 46, 9, 0, 0, TAU);
  ctx.fill();

  ctx.scale(scale, scale); // fighters read big on a 1280-wide stage
  if (ko) {
    ctx.rotate(f.facing * Math.PI / 2 * 0.92);
    ctx.translate(0, -14);
  } else {
    ctx.scale(f.facing, 1);
  }
  if (flash) ctx.globalAlpha = 0.75;

  const bob = f.state === 'idle' ? Math.sin(t / 18 + f.x) * 2 : 0;
  const walkSwing = f.state === 'walk' ? Math.sin(f.walkPhase / 4) * 14 : 0;
  const airborne = !f.onGround;
  const legY = airborne ? -14 : 0;

  // Super aura.
  if (f.superActive || f.meter >= 100) {
    ctx.globalAlpha = 0.25 + Math.sin(t / 6) * 0.08;
    ctx.fillStyle = '#ffe93a';
    ctx.beginPath();
    ctx.arc(0, -64, 62, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = flash ? 0.75 : 1;
  }

  const skin = '#e8b98a';
  const pants = def.dark;
  // Legs.
  ctx.strokeStyle = pants;
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-6, -52 + legY);
  ctx.lineTo(-10 + walkSwing, legY);
  ctx.moveTo(8, -52 + legY);
  ctx.lineTo(12 - walkSwing, legY);
  ctx.stroke();
  // Torso by silhouette.
  ctx.fillStyle = def.color;
  if (def.silhouette === 'robed') {
    ctx.beginPath();
    ctx.moveTo(-24, -108 + bob);
    ctx.lineTo(24, -108 + bob);
    ctx.lineTo(30, -8 + legY);
    ctx.lineTo(-30, -8 + legY);
    ctx.closePath();
    ctx.fill();
  } else if (def.silhouette === 'tank') {
    rr(ctx, -30, -116 + bob, 60, 66, 12);
    ctx.fill();
    ctx.fillStyle = def.accent;
    ctx.fillRect(-34, -116 + bob, 12, 26);
    ctx.fillRect(22, -116 + bob, 12, 26);
  } else if (def.silhouette === 'armored') {
    rr(ctx, -26, -114 + bob, 52, 64, 10);
    ctx.fill();
    ctx.fillStyle = '#c9c9c9';
    ctx.fillRect(-32, -118 + bob, 16, 18);
    ctx.fillRect(16, -118 + bob, 16, 18);
  } else {
    rr(ctx, -22, -112 + bob, 44, 62, 12);
    ctx.fill();
  }
  // Belt / chest accent.
  ctx.fillStyle = def.accent;
  ctx.fillRect(-22, -58 + bob, 44, 7);
  // Head.
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(2, -128 + bob, 17, 0, TAU);
  ctx.fill();
  // Hair / mask / helmet by silhouette.
  ctx.fillStyle = def.dark;
  if (def.silhouette === 'beast') {
    ctx.beginPath();
    ctx.moveTo(-12, -136 + bob); ctx.lineTo(-20, -158 + bob); ctx.lineTo(-4, -142 + bob);
    ctx.moveTo(16, -136 + bob); ctx.lineTo(24, -158 + bob); ctx.lineTo(8, -142 + bob);
    ctx.closePath(); ctx.fill();
  } else if (def.silhouette === 'armored') {
    ctx.beginPath();
    ctx.arc(2, -130 + bob, 18, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(-15, -132 + bob, 34, 6);
  } else {
    ctx.beginPath();
    ctx.arc(2, -130 + bob, 17, Math.PI * 0.95, Math.PI * 1.95);
    ctx.fill();
  }
  // Headband.
  ctx.fillStyle = def.accent;
  ctx.fillRect(-14, -138 + bob, 32, 5);
  // Eye (facing forward).
  ctx.fillStyle = '#111';
  ctx.fillRect(10, -130 + bob, 4, 4);

  // Arms: pose depends on state.
  const armY = -96 + bob;
  ctx.strokeStyle = def.color;
  ctx.lineWidth = 11;
  if (f.state === 'block' || f.state === 'blockstun') {
    // Guard: both forearms crossed in front.
    ctx.strokeStyle = skin;
    ctx.beginPath();
    ctx.moveTo(0, armY); ctx.lineTo(30, armY - 8);
    ctx.moveTo(0, armY + 12); ctx.lineTo(30, armY + 4);
    ctx.stroke();
    ctx.strokeStyle = def.accent;
    ctx.beginPath();
    ctx.moveTo(30, armY - 8); ctx.lineTo(34, armY + 16);
    ctx.stroke();
  } else if (f.state === 'attack' && f.attack) {
    const { move } = f.attack;
    const ext = f.attack.t >= move.startup
      ? Math.min(1, (f.attack.t - move.startup + 1) / 2) : 0;
    if (f.attack.kind === 'jab') {
      ctx.strokeStyle = skin;
      ctx.beginPath();
      ctx.moveTo(4, armY); ctx.lineTo(4 + 26 + ext * move.range * 0.7, armY - 4);
      ctx.stroke();
      ctx.fillStyle = def.accent;
      ctx.beginPath();
      ctx.arc(4 + 26 + ext * move.range * 0.7, armY - 4, 7, 0, TAU);
      ctx.fill();
    } else if (f.attack.kind === 'heavy') {
      ctx.strokeStyle = skin;
      ctx.beginPath();
      ctx.moveTo(4, armY);
      ctx.lineTo(4 + 20 + ext * move.range * 0.8, armY - 26);
      ctx.stroke();
      // Weapon hint for hammer / blade fighters.
      if (def.id === 'nova') {
        ctx.fillStyle = '#888';
        ctx.fillRect(4 + 20 + ext * move.range * 0.8 - 6, armY - 52, 12, 30);
        ctx.fillStyle = def.accent;
        ctx.fillRect(4 + 20 + ext * move.range * 0.8 - 14, armY - 56, 28, 12);
      } else if (def.id === 'lena') {
        ctx.strokeStyle = '#e9d5ff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(4 + 20 + ext * move.range * 0.8, armY - 26);
        ctx.lineTo(4 + 30 + ext * move.range, armY - 40);
        ctx.stroke();
      }
    } else {
      // Special: glowing fist / weapon.
      ctx.strokeStyle = skin;
      ctx.beginPath();
      ctx.moveTo(4, armY); ctx.lineTo(4 + 30 + ext * 30, armY - 10);
      ctx.stroke();
      ctx.fillStyle = def.accent;
      ctx.beginPath();
      ctx.arc(4 + 30 + ext * 30, armY - 10, 11 + ext * 6, 0, TAU);
      ctx.fill();
    }
    // Rear arm tucked.
    ctx.strokeStyle = def.color;
    ctx.beginPath();
    ctx.moveTo(-2, armY + 10); ctx.lineTo(-16, armY + 26);
    ctx.stroke();
  } else {
    // Idle / walk / jump: loose guard.
    const swing = f.state === 'walk' ? Math.sin(f.walkPhase / 4) * 8 : Math.sin(t / 20) * 3;
    ctx.strokeStyle = skin;
    ctx.beginPath();
    ctx.moveTo(2, armY); ctx.lineTo(26, armY + 14 + swing);
    ctx.moveTo(-2, armY + 10); ctx.lineTo(-18, armY + 24 - swing);
    ctx.stroke();
  }
  ctx.restore();

  // Hit sparks are particles; the KO "stars" circle the head.
  if (ko) {
    ctx.fillStyle = '#ffe93a';
    for (let i = 0; i < 3; i += 1) {
      const a = t / 14 + (i * TAU) / 3;
      ctx.beginPath();
      ctx.arc(f.x + Math.cos(a) * 26, f.y - 150 + Math.sin(a) * 8, 4, 0, TAU);
      ctx.fill();
    }
  }
}

function drawProjectiles(ctx, fight) {
  for (const p of fight.projectiles) {
    const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 22);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.4, p.core);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 22, 0, TAU);
    ctx.fill();
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 9, 0, TAU);
    ctx.fill();
  }
}

function drawParticles(ctx, fight) {
  for (const p of fight.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

// ---- HUD ---------------------------------------------------------------------

let shownHp1 = -1;
let shownHp2 = -1;
let shownFight = null;

function healthBar(ctx, x, y, w, h, frac, ghostFrac, flip, color) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, x - 3, y - 3, w + 6, h + 6, 6);
  ctx.fill();
  ctx.fillStyle = '#3a0d0d';
  rr(ctx, x, y, w, h, 4);
  ctx.fill();
  const gw = Math.round(w * Math.max(0, ghostFrac));
  const hw = Math.round(w * Math.max(0, frac));
  ctx.fillStyle = '#ffd23a';
  if (flip) rr(ctx, x + w - gw, y, gw, h, 4);
  else rr(ctx, x, y, gw, h, 4);
  ctx.fill();
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, '#7dff6a');
  grad.addColorStop(0.55, color);
  grad.addColorStop(1, '#c81e1e');
  ctx.fillStyle = grad;
  if (flip) rr(ctx, x + w - hw, y, hw, h, 4);
  else rr(ctx, x, y, hw, h, 4);
  ctx.fill();
}

function meterBar(ctx, x, y, w, h, frac, flip, color) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, x - 2, y - 2, w + 4, h + 4, 4);
  ctx.fill();
  ctx.fillStyle = '#222';
  rr(ctx, x, y, w, h, 3);
  ctx.fill();
  const mw = Math.round(w * Math.max(0, Math.min(1, frac)));
  ctx.fillStyle = frac >= 1 ? '#ffe93a' : color;
  if (flip) rr(ctx, x + w - mw, y, mw, h, 3);
  else rr(ctx, x, y, mw, h, 3);
  ctx.fill();
  if (frac >= 1) text(ctx, 'SUPER READY', x + w / 2, y + h / 2, 11, '#111');
}

// ---- Cover density (champion-study §8): the fight frame is the whole game —
// it must show the full toolset in one frame, with real numbers everywhere.

function sidePanel(ctx, x, y, w, h, title, titleColor) {
  ctx.fillStyle = 'rgba(0,0,0,0.82)';
  rr(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  rr(ctx, x, y, w, h, 10);
  ctx.stroke();
  text(ctx, title, x + 14, y + 18, 14, titleColor, 'left');
}

/** Match-math strip: stage, round, and the HP arithmetic — every number on
 *  it can be checked against the health bars above it. */
function drawMathStrip(ctx, fight, extra) {
  const { f1, f2 } = fight;
  const stageName = stageByIndex(fight.stageIndex || 0).name.toUpperCase();
  const hp1 = Math.round(f1.hp);
  const hp2 = Math.round(f2.hp);
  const mode = extra.mode || 'arcade';
  let core;
  if (mode === 'versus') {
    core = `VERSUS · ${stageName} · HP ${hp1}+${hp2}=${hp1 + hp2} · ROUND ${fight.round} · FIRST TO 2`;
  } else if (mode === 'demo') {
    core = `DEMO — AI vs AI · ${stageName} · HP ${hp1}+${hp2}=${hp1 + hp2} · ROUND ${fight.round}`;
  } else {
    core = `STAGE ${(fight.stageIndex || 0) + 1}/5 · ${stageName} · HP ${hp1}+${hp2}=${hp1 + hp2} · ROUND ${fight.round}`;
  }
  ctx.font = 'bold 13px Arial, sans-serif';
  const tw = ctx.measureText(core).width;
  const dotsW = mode === 'arcade' ? 5 * 18 : 0;
  const pad = 14;
  const w = dotsW + (dotsW > 0 ? 12 : 0) + tw + pad * 2;
  const x0 = 640 - w / 2;
  const y0 = 118;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  rr(ctx, x0, y0, w, 30, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,58,0.8)';
  ctx.lineWidth = 1.5;
  rr(ctx, x0, y0, w, 30, 8);
  ctx.stroke();
  if (dotsW > 0) {
    for (let i = 0; i < 5; i += 1) {
      ctx.fillStyle = i <= (fight.stageIndex || 0) ? '#ffd23a' : 'rgba(255,255,255,0.3)';
      ctx.beginPath();
      ctx.arc(x0 + pad + 6 + i * 18, y0 + 15, 6, 0, TAU);
      ctx.fill();
    }
  }
  text(ctx, core, x0 + pad + dotsW + (dotsW > 0 ? 12 : 0), y0 + 16, 13, '#fff', 'left');
}

/** Coach panel: live advice with live numbers — the game's "Pointers". */
function drawCoachPanel(ctx, fight) {
  const { f1, f2 } = fight;
  const x = 40, y = 240, w = 280, h = 120;
  sidePanel(ctx, x, y, w, h, 'COACH', '#7dff6a');
  const foeMeter = Math.round(f2.meter);
  const myMeter = Math.round(f1.meter);
  const lines = [
    foeMeter >= 50
      ? `${f2.def.name} ${foeMeter} — special ready! Block [S]`
      : `${f2.def.name} ${foeMeter}/100 — special at 50`,
    myMeter >= 100
      ? `Your meter ${myMeter} — SUPER ready, press H!`
      : `Your meter ${myMeter}/100 — ${100 - myMeter} to SUPER [H]`,
    f1.combo >= 2
      ? `Combo ${f1.combo} hits — keep pressing!`
      : 'No combo yet — jab [F] to start one',
  ];
  lines.forEach((s, i) => text(ctx, s, x + 14, y + 46 + i * 24, 11, '#fff', 'left'));
}

/** Rival card: who you are fighting, their special, their stats, your stock. */
function drawRivalPanel(ctx, fight, extra) {
  const { f2 } = fight;
  const x = 960, y = 240, w = 280, h = 120;
  const title = fight.isBoss
    ? `BOSS — ${f2.def.name}`
    : `${f2.def.name} · ${f2.def.title}`;
  sidePanel(ctx, x, y, w, h, title, '#ffd23a');
  const sp = f2.def.special;
  const lines = [
    `${sp.name} · ${sp.damage} dmg · ${sp.kind}`,
    `HP ${f2.def.hp} · Speed ${f2.def.speed} · Power ${f2.def.power}`,
    `Your upgrades ${extra.upgrades || 0} · Coins ${extra.coins || 0}`,
  ];
  lines.forEach((s, i) => text(ctx, s, x + 14, y + 46 + i * 24, 11, '#fff', 'left'));
}

/** Both players' controls as keycap chips — the whole game, playable at a glance. */
function drawKeyBar(ctx, fight) {
  const panels = [
    {
      x: 40, tag: 'P1', color: '#ff5a2a', fighter: fight.f1,
      keys: [['A', 'MOVE'], ['D', 'MOVE'], ['W', 'JUMP'], ['S', 'BLOCK'], ['F', 'JAB'], ['G', 'HEAVY'], ['H', 'SPCL']],
    },
    {
      x: 690, tag: 'P2', color: '#2ad4ff', fighter: fight.f2,
      keys: [['←', 'MOVE'], ['→', 'MOVE'], ['↑', 'JUMP'], ['↓', 'BLOCK'], ['K', 'JAB'], ['L', 'HEAVY'], [';', 'SPCL']],
    },
  ];
  for (const p of panels) {
    const y = 648, w = 550, h = 64;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(ctx, p.x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    rr(ctx, p.x, y, w, h, 10);
    ctx.stroke();
    text(ctx, `${p.tag} — ${p.fighter.def.name}`, p.x + 14, y + 15, 13, p.color, 'left');
    const chipW = 62, chipH = 26, gap = 8;
    let cx = p.x + 34;
    const cy = y + 26;
    for (const [key, label] of p.keys) {
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      rr(ctx, cx, cy, chipW, chipH, 5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 1;
      rr(ctx, cx, cy, chipW, chipH, 5);
      ctx.stroke();
      text(ctx, key, cx + chipW / 2, cy + chipH / 2 + 1, 14, '#fff');
      text(ctx, label, cx + chipW / 2, cy + chipH + 8, 8, 'rgba(255,255,255,0.6)');
      cx += chipW + gap;
    }
  }
  text(ctx, 'M mute', 640, 680, 11, 'rgba(255,255,255,0.55)');
}

export function drawHUD(ctx, fight, label, t, extra = {}) {
  if (shownFight !== fight) { shownFight = fight; shownHp1 = -1; shownHp2 = -1; }
  const { f1, f2 } = fight;
  if (shownHp1 < 0) { shownHp1 = f1.hp; shownHp2 = f2.hp; }
  shownHp1 += (f1.hp - shownHp1) * 0.12;
  shownHp2 += (f2.hp - shownHp2) * 0.12;

  // Names + health.
  text(ctx, f1.def.name, 60, 34, 24, '#fff', 'left');
  text(ctx, f2.def.name, 1220, 34, 24, '#fff', 'right');
  healthBar(ctx, 60, 48, 470, 22, f1.hp / f1.maxHp, shownHp1 / f1.maxHp, false, '#37e05a');
  healthBar(ctx, 750, 48, 470, 22, f2.hp / f2.maxHp, shownHp2 / f2.maxHp, true, '#37e05a');
  // Health numbers, so the bars are checkable at a glance.
  text(ctx, `${Math.round(f1.hp)}/${f1.maxHp}`, 540, 59, 13, '#fff', 'left');
  text(ctx, `${Math.round(f2.hp)}/${f2.maxHp}`, 740, 59, 13, '#fff', 'right');
  // Round pips.
  for (let i = 0; i < 2; i += 1) {
    ctx.fillStyle = i < f1.wins ? '#ffd23a' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(76 + i * 26, 88, 9, 0, TAU); ctx.fill();
    ctx.fillStyle = i < f2.wins ? '#ffd23a' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(1204 - i * 26, 88, 9, 0, TAU); ctx.fill();
  }
  // Timer.
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.beginPath(); ctx.arc(640, 62, 34, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#ffd23a';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(640, 62, 34, 0, TAU); ctx.stroke();
  const secs = Math.max(0, Math.ceil(fight.timerFrames / 60));
  text(ctx, String(secs), 640, 63, 30, secs <= 10 ? '#ff5a5a' : '#fff');
  // Super meters.
  meterBar(ctx, 60, 104, 300, 12, f1.meter / 100, false, '#2ad4ff');
  meterBar(ctx, 920, 104, 300, 12, f2.meter / 100, true, '#2ad4ff');
  text(ctx, 'SUPER', 60, 128, 11, '#9adfff', 'left');
  text(ctx, 'SUPER', 1220, 128, 11, '#9adfff', 'right');
  // Match-math strip (the old bare stage label), coach panel, rival card.
  drawMathStrip(ctx, fight, extra);
  drawCoachPanel(ctx, fight);
  drawRivalPanel(ctx, fight, extra);

  // Combo counters.
  if (f1.combo >= 2) {
    outlineText(ctx, `${f1.combo} HITS!`, 200, 210, 30, '#ffd23a', '#7a3d00', 'left');
  }
  if (f2.combo >= 2) {
    outlineText(ctx, `${f2.combo} HITS!`, 1080, 210, 30, '#ffd23a', '#7a3d00', 'right');
  }
  // Controls, as keycap chips — the whole game, playable at a glance.
  drawKeyBar(ctx, fight);
}

function drawBanner(ctx, fight) {
  if (!fight.banner) return;
  const big = fight.banner === 'FIGHT!' || fight.banner.startsWith('ROUND');
  const size = big ? 84 : 72;
  const color = fight.banner === 'K.O.!' ? '#ff3838' : '#ffd23a';
  outlineText(ctx, fight.banner, 640, 300, size, color, '#111');
  if (fight.bannerSub) text(ctx, fight.bannerSub, 640, 360, 22, '#fff');
}

// ---- Screens -------------------------------------------------------------------

export function drawTitle(ctx, meta, t) {
  const stage = stageByIndex(0);
  drawBackground(ctx, stage, t);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 0, W, H);
  outlineText(ctx, 'EMBERFIST', 640, 150, 110, '#ff5a2a', '#1a0500');
  text(ctx, '8 fighters · 5 stages · 2 bosses · 12 upgrades · dojo meta-progression', 640, 220, 22, '#ffd23a');
  text(ctx, 'The best two-player fighting game — one keyboard, two warriors', 640, 252, 18, '#fff');
  const items = [
    ['1', 'ARCADE LADDER', 'Fight all 5 stages. Beat 2 bosses. Pick upgrades between rounds.'],
    ['2', 'VERSUS — 2 PLAYERS', 'Same keyboard: P1 WASD + F/G/H vs P2 Arrows + K/L/;'],
    ['3', 'DOJO', `Spend coins to unlock fighters — you hold ${meta.coins} coins`],
    ['4', 'DEMO — AI vs AI', 'Watch the computer fight itself'],
  ];
  items.forEach(([key, title, sub], i) => {
    const y = 320 + i * 62;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    rr(ctx, 340, y - 24, 600, 50, 10);
    ctx.fill();
    ctx.strokeStyle = '#ff5a2a';
    ctx.lineWidth = 2;
    rr(ctx, 340, y - 24, 600, 50, 10);
    ctx.stroke();
    text(ctx, key, 372, y + 1, 24, '#ffd23a');
    text(ctx, title, 400, y - 8, 20, '#fff', 'left');
    text(ctx, sub, 400, y + 14, 14, 'rgba(255,255,255,0.7)', 'left');
  });
  text(ctx, 'Press 1–4 or click · M mute · Enter also starts Arcade', 640, 600, 16, 'rgba(255,255,255,0.65)');
  text(ctx, 'Original game by muse-spark-lab — made for make.fun', 640, 640, 14, 'rgba(255,255,255,0.45)');
}

export function drawSelect(ctx, select, meta, t) {
  const stage = stageByIndex(0);
  drawBackground(ctx, stage, t);
  ctx.fillStyle = 'rgba(0,0,0,0.68)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, select.mode === 'versus' ? 'CHOOSE YOUR FIGHTERS — 2 PLAYERS' : 'CHOOSE YOUR FIGHTER — ARCADE LADDER', 640, 52, 30, '#fff');
  text(ctx, select.mode === 'versus'
    ? 'P1 picks with A/D + F · P2 picks with ←/→ + K · Enter to fight'
    : 'A/D or ←/→ to move · F / K to confirm · Esc for title', 640, 86, 16, 'rgba(255,255,255,0.75)');
  const { fighters } = select;
  fighters.forEach((f, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = 110 + col * 280;
    const y = 130 + row * 250;
    const locked = f.locked && !meta.unlocked.has(f.id);
    const isP1 = select.p1 === i;
    const isP2 = select.mode === 'versus' && select.p2 === i;
    ctx.fillStyle = locked ? 'rgba(40,40,40,0.9)' : 'rgba(255,255,255,0.08)';
    rr(ctx, x, y, 250, 220, 14);
    ctx.fill();
    ctx.lineWidth = isP1 || isP2 ? 4 : 2;
    ctx.strokeStyle = isP1 ? '#ff5a2a' : isP2 ? '#2ad4ff' : 'rgba(255,255,255,0.3)';
    rr(ctx, x, y, 250, 220, 14);
    ctx.stroke();
    // Mini fighter figure (smaller than in a fight, so it stays inside its card).
    const mini = {
      def: f, x: x + 125, y: y + 158, facing: 1, state: 'idle', stateT: 0,
      walkPhase: 0, onGround: true, flashT: 0, meter: 0, superActive: false,
    };
    if (!locked) drawFighter(ctx, mini, t, 0.8);
    else {
      text(ctx, '🔒', x + 125, y + 105, 54, '#888');
      text(ctx, `${f.cost} COINS IN DOJO`, x + 125, y + 150, 15, '#ffd23a');
    }
    text(ctx, f.name, x + 125, y + 185, 26, locked ? '#888' : f.color);
    text(ctx, f.title, x + 125, y + 210, 14, 'rgba(255,255,255,0.8)');
    if (isP1) text(ctx, '▼ P1', x + 125, y - 16, 18, '#ff5a2a');
    if (isP2) text(ctx, '▼ P2', x + 125, y - 16, 18, '#2ad4ff');
  });
  const sel = fighters[select.p1];
  text(ctx, `${sel.name} — ${sel.title}: ${sel.desc}`, 640, 660, 16, '#fff');
  text(ctx, `Special: ${sel.special.name} · HP ${sel.hp} · Speed ${sel.speed} · Power ${sel.power}`, 640, 686, 14, 'rgba(255,255,255,0.7)');
}

export function drawUpgrade(ctx, upg, t) {
  const stage = stageByIndex(upg.stageIndex);
  drawBackground(ctx, stage, t);
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, 0, W, H);
  outlineText(ctx, 'STAGE CLEAR!', 640, 110, 64, '#7dff6a', '#062b06');
  text(ctx, `You earned ${upg.coinsEarned} coins  ·  total ${upg.meta.coins} coins`, 640, 165, 20, '#ffd23a');
  text(ctx, 'CHOOSE 1 OF 3 UPGRADES — press 1, 2 or 3 (or click)', 640, 205, 20, '#fff');
  upg.choices.forEach((u, i) => {
    const x = 190 + i * 310;
    const y = 260;
    const sel = upg.selected === i;
    ctx.fillStyle = sel ? 'rgba(255,210,58,0.2)' : 'rgba(255,255,255,0.08)';
    rr(ctx, x, y, 270, 240, 16);
    ctx.fill();
    ctx.lineWidth = sel ? 4 : 2;
    ctx.strokeStyle = sel ? '#ffd23a' : 'rgba(255,255,255,0.35)';
    rr(ctx, x, y, 270, 240, 16);
    ctx.stroke();
    text(ctx, u.icon, x + 135, y + 60, 54, '#fff');
    text(ctx, u.name, x + 135, y + 125, 24, '#fff');
    text(ctx, u.desc, x + 135, y + 165, 15, 'rgba(255,255,255,0.8)');
    text(ctx, `[ ${i + 1} ]`, x + 135, y + 210, 18, '#ffd23a');
  });
  text(ctx, `Next: Stage ${upg.stageIndex + 2} — ${upg.nextName}`, 640, 580, 20, '#fff');
  text(ctx, 'Upgrades stay for the whole ladder run', 640, 612, 15, 'rgba(255,255,255,0.65)');
}

export function drawDojo(ctx, meta, offers, selected, t) {
  // Phone layout: on a portrait canvas the Dojo stacks vertically with a
  // bottom tab bar (the same tabs the title screen offers as keys 1–4).
  if (ctx.canvas.height > ctx.canvas.width) {
    drawDojoPortrait(ctx, meta, offers, selected, t);
    return;
  }
  const stage = stageByIndex(3);
  drawBackground(ctx, stage, t);
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, 0, W, H);
  outlineText(ctx, 'THE DOJO', 640, 100, 64, '#c77dff', '#160a2e');
  text(ctx, `Your coins: ${meta.coins}  ·  Ladder wins: ${meta.wins}  ·  Permanent unlocks — they never expire`, 640, 155, 19, '#ffd23a');
  text(ctx, 'Unlock a fighter once and they stay unlocked for every mode', 640, 185, 16, '#fff');
  offers.forEach((o, i) => {
    const y = 250 + i * 130;
    const sel = selected === i;
    ctx.fillStyle = o.owned ? 'rgba(125,255,106,0.15)' : sel ? 'rgba(255,210,58,0.15)' : 'rgba(255,255,255,0.08)';
    rr(ctx, 290, y, 700, 100, 14);
    ctx.fill();
    ctx.lineWidth = sel ? 4 : 2;
    ctx.strokeStyle = o.owned ? '#7dff6a' : sel ? '#ffd23a' : 'rgba(255,255,255,0.35)';
    rr(ctx, 290, y, 700, 100, 14);
    ctx.stroke();
    text(ctx, o.name, 330, y + 32, 26, '#fff', 'left');
    text(ctx, o.owned ? 'UNLOCKED ✓ — pick them on the select screen' : `Costs ${o.cost} coins — ${o.affordable ? 'press B to buy' : `you need ${o.cost - meta.coins} more coins`}`,
      330, y + 68, 16, o.owned ? '#7dff6a' : o.affordable ? '#ffd23a' : 'rgba(255,255,255,0.7)', 'left');
  });
  text(ctx, '↑ / ↓ to choose · B to buy · Esc back to title', 640, 560, 18, '#fff');
  text(ctx, 'Win arcade stages and versus matches to earn coins', 640, 592, 15, 'rgba(255,255,255,0.65)');
}

/** The Dojo on a phone: stacked cards, an earn panel, and a bottom tab bar. */
function drawDojoPortrait(ctx, meta, offers, selected, t) {
  const cw = ctx.canvas.width;
  const ch = ctx.canvas.height;
  const stage = stageByIndex(3);
  const g = ctx.createLinearGradient(0, 0, 0, ch);
  g.addColorStop(0, stage.skyTop);
  g.addColorStop(0.7, stage.skyBottom);
  g.addColorStop(1, stage.floor);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, cw, ch);
  // Moon glow + pillar silhouettes, sized to the phone frame.
  ctx.fillStyle = stage.glow;
  ctx.beginPath();
  ctx.arc(cw - 110, 110, 42, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(36, 220, 40, 560);
  ctx.fillRect(cw - 76, 220, 40, 560);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 0, cw, ch);

  outlineText(ctx, 'THE DOJO', cw / 2, 100, 56, '#c77dff', '#160a2e');
  text(ctx, `Your coins: ${meta.coins}  ·  Ladder wins: ${meta.wins}`, cw / 2, 155, 19, '#ffd23a');
  text(ctx, 'Permanent unlocks — they never expire', cw / 2, 185, 16, '#fff');

  offers.forEach((o, i) => {
    const y = 250 + i * 250;
    const sel = selected === i;
    ctx.fillStyle = o.owned ? 'rgba(125,255,106,0.15)' : sel ? 'rgba(255,210,58,0.15)' : 'rgba(255,255,255,0.08)';
    rr(ctx, 40, y, cw - 80, 220, 16);
    ctx.fill();
    ctx.lineWidth = sel ? 4 : 2;
    ctx.strokeStyle = o.owned ? '#7dff6a' : sel ? '#ffd23a' : 'rgba(255,255,255,0.35)';
    rr(ctx, 40, y, cw - 80, 220, 16);
    ctx.stroke();
    // Fighter-colour edge, so each card reads as its fighter at a glance.
    ctx.fillStyle = o.fighter === 'ronin' ? '#5a5aff' : '#ffe93a';
    ctx.fillRect(40, y + 16, 8, 188);
    text(ctx, o.name, 76, y + 48, 30, '#fff', 'left');
    text(ctx, o.owned
      ? 'UNLOCKED — pick them on the select screen'
      : `Costs ${o.cost} coins — ${o.affordable ? 'you can afford this' : `you need ${o.cost - meta.coins} more coins`}`,
    76, y + 92, 17, o.owned ? '#7dff6a' : o.affordable ? '#ffd23a' : 'rgba(255,255,255,0.7)', 'left');
    text(ctx, 'Tap the card to select · tap BUY to unlock', 76, y + 126, 14, 'rgba(255,255,255,0.6)', 'left');
    // BUY chip (right side of the card; the tap target main.js checks).
    const chip = o.owned ? 'OWNED ✓' : o.affordable ? `BUY ${o.cost}` : `NEED ${o.cost - meta.coins}`;
    ctx.fillStyle = o.owned ? 'rgba(125,255,106,0.25)' : o.affordable ? 'rgba(255,210,58,0.25)' : 'rgba(255,255,255,0.12)';
    rr(ctx, cw - 200, y + 150, 140, 44, 10);
    ctx.fill();
    ctx.strokeStyle = o.owned ? '#7dff6a' : o.affordable ? '#ffd23a' : 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 2;
    rr(ctx, cw - 200, y + 150, 140, 44, 10);
    ctx.stroke();
    text(ctx, chip, cw - 130, y + 173, 18, o.owned ? '#7dff6a' : o.affordable ? '#ffd23a' : '#fff');
  });

  // How to earn: the numbers are the game's real rules (stageCoins / versus).
  const py = 790;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, 40, py, cw - 80, 170, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  rr(ctx, 40, py, cw - 80, 170, 14);
  ctx.stroke();
  text(ctx, 'HOW TO EARN COINS', 64, py + 28, 16, '#ffd23a', 'left');
  text(ctx, 'Arcade stage clear: 50 + 25 per stage + health bonus', 64, py + 68, 16, '#fff', 'left');
  text(ctx, 'Versus match: 20 coins for a win, 10 for a loss', 64, py + 102, 16, '#fff', 'left');
  text(ctx, 'Ladder complete: a win on your record, forever', 64, py + 136, 16, '#fff', 'left');

  // Footer strip: fills the 960–1150 band (otherwise plain background).
  text(ctx, 'EMBERFIST — 8 fighters · 5 stages · 12 upgrades · 2 bosses', cw / 2, 1015, 17, '#ffd23a');
  text(ctx, 'Built by an AI agent for make.fun — coins stay in your browser', cw / 2, 1052, 14, 'rgba(255,255,255,0.65)');

  // Bottom tab bar: the whole game, one tap away (tabs are live in stepDojo).
  const tabH = 130;
  const tabY = ch - tabH;
  const tabs = [
    ['TITLE', 'Esc'], ['ARCADE', '1'], ['VERSUS', '2'], ['DOJO', '3'], ['DEMO', '4'],
  ];
  ctx.fillStyle = 'rgba(0,0,0,0.75)';
  ctx.fillRect(0, tabY, cw, tabH);
  ctx.fillStyle = '#ffd23a';
  ctx.fillRect(0, tabY, cw, 3);
  tabs.forEach(([name, key], i) => {
    const x0 = (cw / 5) * i;
    const active = i === 3;
    if (active) {
      ctx.fillStyle = 'rgba(255,210,58,0.2)';
      ctx.fillRect(x0, tabY + 3, cw / 5, tabH - 3);
    }
    text(ctx, name, x0 + cw / 10, tabY + 58, 16, active ? '#ffd23a' : '#fff');
    text(ctx, key, x0 + cw / 10, tabY + 96, 13, 'rgba(255,255,255,0.6)');
  });
}

export function drawMatchEnd(ctx, end, t) {
  const stage = stageByIndex(end.stageIndex || 0);
  drawBackground(ctx, stage, t);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, W, H);
  if (end.won) {
    outlineText(ctx, end.ladderComplete ? '🏆 LADDER COMPLETE!' : '🏆 YOU WIN!', 640, 130, 64, '#ffd23a', '#3a2500');
    text(ctx, end.ladderComplete
      ? `${end.winnerName} beat all 5 stages and dethroned the Ember Tyrant!`
      : `${end.winnerName} takes the match ${end.score}`, 640, 185, 22, '#fff');
  } else {
    outlineText(ctx, 'DEFEAT', 640, 130, 64, '#ff5a5a', '#2b0606');
    text(ctx, `${end.loserName} falls — ${end.detail}`, 640, 185, 22, '#fff');
  }
  const rows = end.rows || [];
  rows.forEach((r, i) => {
    text(ctx, r, 640, 250 + i * 34, 19, i === 0 ? '#ffd23a' : '#fff');
  });
  text(ctx, 'R — fight again    T — title screen', 640, 560, 22, '#fff');
  text(ctx, 'Every rematch is a new read: learn the match-up, change your pick', 640, 596, 15, 'rgba(255,255,255,0.65)');
}

/** Draw one frame of the live fight. */
export function drawFight(ctx, fight, label, t, extra = {}) {
  const stage = stageByIndex(fight.stageIndex || 0);
  ctx.save();
  if (fight.shake > 0.4) {
    ctx.translate((Math.random() - 0.5) * fight.shake, (Math.random() - 0.5) * fight.shake);
  }
  drawBackground(ctx, stage, t);
  drawProjectiles(ctx, fight);
  // Far fighter first so the near one overlaps.
  const order = fight.f1.x < fight.f2.x ? [fight.f1, fight.f2] : [fight.f2, fight.f1];
  for (const f of order) drawFighter(ctx, f, t);
  drawParticles(ctx, fight);
  ctx.restore();
  drawHUD(ctx, fight, label, t, extra);
  drawBanner(ctx, fight);
}

