// EMBERFIST — render: everything the eye sees.
// One job: draw fighters, arenas, the HUD and every screen onto the
// canvas, from the plain view object main.js builds each frame.
import {
  FLOOR_Y,
  ROUND_TIME,
} from './config.js';
import {
  BOSSES,
  FIGHTERS,
} from './fighters.js';

// Shared layout, so main.js can hit-test clicks against the same boxes
// this file draws. All coordinates are for the 1280x720 canvas, except
// the portrait card row used by the phone Dojo shot.
export const SELECT_GRID = { x: 90, y: 148, w: 265, h: 216, gap: 18, cols: 4 };
export const UPGRADE_CARDS = { x: 190, y: 308, w: 280, h: 232, gap: 30 };
export const DOJO_CARDS = { x: 240, y: 252, w: 380, h: 268, gap: 40 };
export const DOJO_CARDS_TALL = { x: 80, y: 430, w: 560, h: 300, gap: 36 };
export const TITLE_MENU = { x: 440, y: 368, w: 400, h: 54, gap: 10 };

let lastPhase = '';
let phaseT = 0;

function cw(ctx) { return ctx.canvas.width; }
function ch(ctx) { return ctx.canvas.height; }
function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

function slab(ctx, x, y, w, h, r, fill, stroke, lw) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.stroke(); }
}

function disc(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function limb(ctx, x1, y1, x2, y2, w, color) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.stroke();
}

function ink(ctx, str, x, y, size, color, align, weight, font) {
  ctx.font = `${weight || 800} ${size}px ${font || "'Arial Black', 'DejaVu Sans', sans-serif"}`;
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function wrapLine(ctx, text, maxW) {
  const words = String(text).split(' ');
  const lines = [];
  let cur = '';
  for (const word of words) {
    const next = cur === '' ? word : `${cur} ${word}`;
    if (ctx.measureText(next).width > maxW && cur !== '') {
      lines.push(cur);
      cur = word;
    } else {
      cur = next;
    }
  }
  if (cur !== '') lines.push(cur);
  return lines;
}

function stageLabel(stage) {
  return stage.sub ? `${stage.name} — ${stage.sub}` : stage.name;
}

function embers(ctx, accent, t, w) {
  ctx.save();
  for (let i = 0; i < 26; i += 1) {
    const x = (i * 173 + t * 0.35) % (w + 40) - 20;
    const y = FLOOR_Y - ((i * 89 + t * 0.8) % 470) - 10;
    const a = 0.12 + 0.22 * Math.abs(Math.sin(i * 1.7 + t * 0.03));
    ctx.globalAlpha = a;
    disc(ctx, x, y, 1.5 + (i % 3), accent);
  }
  ctx.restore();
}

/** The arena behind the fighters: sky, silhouettes, floor and crowd. */
export function drawStageBackdrop(ctx, stage, t) {
  const w = cw(ctx);
  const h = ch(ctx);
  const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
  sky.addColorStop(0, stage.skyTop);
  sky.addColorStop(1, stage.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, FLOOR_Y + 2);
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = '#000000';
  if (stage.kind === 'dojo') {
    disc(ctx, w * 0.78, 150, 74, '#ff2e4e');
    ctx.fillRect(70, 140, w - 140, 18);
    ctx.fillRect(120, 172, w - 240, 14);
    ctx.fillRect(140, 186, 26, 284);
    ctx.fillRect(w - 166, 186, 26, 284);
    ctx.fillStyle = stage.accent;
    ctx.fillRect(w / 2 - 25, 192, 50, 36);
    for (let i = 0; i < 3; i += 1) {
      const lx = w * (0.3 + i * 0.2);
      ctx.fillStyle = '#000000';
      ctx.fillRect(lx - 1, 186, 2, 24);
      slab(ctx, lx - 17, 210, 34, 46, 10, '#ff5a3c');
    }
  } else if (stage.kind === 'foundry') {
    ctx.beginPath();
    ctx.moveTo(w * 0.5 - 130, 420);
    ctx.lineTo(w * 0.5 - 90, 250);
    ctx.lineTo(w * 0.5 + 90, 250);
    ctx.lineTo(w * 0.5 + 130, 420);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(140, 120, 44, 300);
    ctx.fillRect(w - 184, 120, 44, 300);
    ctx.fillRect(240, 210, 180, 26);
    ctx.fillRect(w - 420, 210, 180, 26);
  } else if (stage.kind === 'colossus') {
    disc(ctx, w * 0.5, 190, 66, '#0a1218');
    ctx.fillRect(w * 0.5 - 150, 240, 300, 180);
    ctx.fillRect(120, 140, 40, 280);
    ctx.fillRect(w - 160, 140, 40, 280);
    ctx.fillRect(220, 190, 34, 230);
    ctx.fillRect(w - 254, 190, 34, 230);
  } else if (stage.kind === 'temple') {
    disc(ctx, w * 0.2, 130, 58, '#f5f0ff');
    ctx.fillRect(0, 330, w, 12);
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(w * 0.62 - 130 + i * 8, 300 - i * 62);
      ctx.lineTo(w * 0.62 + 130 - i * 8, 300 - i * 62);
      ctx.lineTo(w * 0.62 + 96 - i * 8, 268 - i * 62);
      ctx.lineTo(w * 0.62 - 96 + i * 8, 268 - i * 62);
      ctx.closePath();
      ctx.fill();
    }
    for (let i = 0; i < 10; i += 1) {
      const px = (i * 211 + t * 0.6) % (w + 30) - 15;
      const py = 120 + ((i * 137 + t * 0.4) % 260);
      disc(ctx, px, py, 3.5, '#ffb7d9');
    }
  } else {
    ctx.beginPath();
    ctx.moveTo(w * 0.5 - 170, 430);
    ctx.lineTo(w * 0.5 - 120, 220);
    ctx.lineTo(w * 0.5 + 120, 220);
    ctx.lineTo(w * 0.5 + 170, 430);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(150, 170, 30, 250);
    ctx.fillRect(w - 180, 170, 30, 250);
    ctx.fillRect(250, 210, 26, 210);
    ctx.fillRect(w - 276, 210, 26, 210);
  }
  ctx.restore();

  if (stage.crowd > 0) {
    for (let i = 0; i < stage.crowd; i += 1) {
      const cx = 120 + i * ((w - 240) / Math.max(1, stage.crowd - 1));
      const bounce = Math.abs(Math.sin(t * 0.09 + i * 1.3)) * 7;
      disc(ctx, cx, 552 - bounce, 13, i % 2 === 0 ? '#ffd9a0' : '#9fd8ff');
      ctx.fillStyle = '#14100c';
      ctx.fillRect(cx - 14, 552 - bounce + 8, 28, 30);
    }
  }

  ctx.fillStyle = stage.floor;
  ctx.fillRect(0, FLOOR_Y, w, h - FLOOR_Y);
  ctx.save();
  ctx.shadowColor = stage.floorLine;
  ctx.shadowBlur = 18;
  ctx.fillStyle = stage.floorLine;
  ctx.fillRect(0, FLOOR_Y - 2, w, 4);
  ctx.restore();
  ctx.strokeStyle = stage.accent;
  ctx.globalAlpha = 0.25;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(70, FLOOR_Y + 46);
  ctx.lineTo(w - 70, FLOOR_Y + 46);
  ctx.stroke();
  ctx.globalAlpha = 1;
  embers(ctx, stage.accent, t, w);
}

// A stand-in fighter for menus and title art: a def posed on the spot.
export function poseFighter(def, x, y, facing, state, t) {
  return {
    def, x, y, facing,
    state: state || 'idle',
    walkPhase: t || 0,
    flashT: 0,
    meter: 0,
    attack: null,
    vx: 0,
    vy: 0,
  };
}

/** One fighter, drawn facing right then flipped by `facing`. */
export function drawFighter(ctx, f, t, scale) {
  const s = scale || 1;
  const def = f.def;
  const big = def.boss ? 1.22 : 1;
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = '#000000';
  ctx.beginPath();
  ctx.ellipse(f.x, FLOOR_Y + 10, 36 * s * big, 7 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(f.facing * s * big, s * big);
  if (f.meter >= 100 && f.state !== 'ko') {
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.25 * Math.sin(t * 0.12);
    ctx.strokeStyle = '#ffd23a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -62, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  if (f.attack && f.attack.super) {
    ctx.save();
    ctx.globalAlpha = 0.8;
    ctx.strokeStyle = '#ffe93a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -62, 66 + Math.sin(t * 0.3) * 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const bob = f.state === 'idle' ? Math.sin(t * 0.08 + f.x * 0.01) * 1.6 : 0;
  ctx.translate(0, bob);

  if (f.state === 'ko') {
    drawKnockedOut(ctx, def, t);
    ctx.restore();
    return;
  }

  const lean = f.state === 'hit' ? -7 : f.state === 'attack' ? 6 : 0;
  ctx.translate(lean, 0);
  drawLegs(ctx, f, def, t);
  drawTorso(ctx, f, def, t);
  drawHead(ctx, f, def, t);
  drawArms(ctx, f, def, t);
  if (f.attack && (f.attack.specKind === 'projectile' || f.attack.specKind === 'bolt')) {
    const glow = f.attack.specKind === 'bolt' ? '#ffe93a' : def.accent;
    ctx.save();
    ctx.shadowColor = glow;
    ctx.shadowBlur = 22;
    disc(ctx, 46, -84, 11, glow);
    ctx.restore();
  }
  if (f.attack && f.attack.specKind === 'spin') {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = def.accent;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, -62, 62, t * 0.25, t * 0.25 + Math.PI * 1.4);
    ctx.stroke();
    ctx.restore();
  }
  if (f.flashT > 0) {
    ctx.save();
    ctx.globalAlpha = (f.flashT / 6) * 0.75;
    ctx.fillStyle = '#ffffff';
    slab(ctx, -18, -126, 36, 128, 12, '#ffffff', null);
    ctx.restore();
  }
  ctx.restore();
}

function drawKnockedOut(ctx, def, t) {
  ctx.save();
  ctx.translate(0, -12);
  ctx.rotate(-0.1);
  slab(ctx, -48, -14, 96, 26, 12, def.color, def.dark, 2);
  disc(ctx, -56, -2, 13, def.dark);
  ctx.fillStyle = def.accent;
  ctx.fillRect(-64, -8, 16, 4);
  limb(ctx, 44, 0, 66, -8, 9, def.dark);
  limb(ctx, 44, 8, 64, 10, 9, def.dark);
  limb(ctx, -30, -12, -44, -26, 8, def.color);
  ctx.restore();
  for (let i = 0; i < 3; i += 1) {
    const a = t * 0.06 + (i * Math.PI * 2) / 3;
    disc(ctx, Math.cos(a) * 22, -52 + Math.sin(a) * 7, 3.5, '#ffe93a');
  }
}

function drawLegs(ctx, f, def, t) {
  const dark = def.dark;
  if (def.silhouette === 'robed') {
    ctx.beginPath();
    ctx.moveTo(-15, -96);
    ctx.lineTo(15, -96);
    ctx.lineTo(24, -4);
    ctx.lineTo(-24, -4);
    ctx.closePath();
    ctx.fillStyle = def.color;
    ctx.fill();
    ctx.strokeStyle = def.accent;
    ctx.lineWidth = 2;
    ctx.stroke();
    return;
  }
  const swing = f.state === 'walk' ? Math.sin(f.walkPhase * 0.35) * 13 : 0;
  const tuck = f.state === 'jump' ? 16 : 0;
  const spread = def.silhouette === 'tank' ? 14 : 10;
  const beast = def.silhouette === 'beast';
  limb(ctx, 0, -52, -spread + swing, -tuck, 10, dark);
  limb(ctx, 0, -52, spread - swing, -tuck, 10, dark);
  if (beast) {
    limb(ctx, -spread + swing, -tuck - 12, -spread + swing - 6, 0, 7, dark);
    limb(ctx, spread - swing, -tuck - 12, spread - swing + 6, 0, 7, dark);
    ctx.beginPath();
    ctx.moveTo(-8, -48);
    ctx.quadraticCurveTo(-34, -30, -30, -8);
    ctx.strokeStyle = dark;
    ctx.lineWidth = 7;
    ctx.stroke();
  }
}

function drawTorso(ctx, f, def, t) {
  const wide = def.silhouette === 'tank' ? 44 : def.silhouette === 'slim' ? 26 : 32;
  const half = wide / 2;
  slab(ctx, -half, -98, wide, 52, 11, def.color, def.dark, 2);
  ctx.fillStyle = def.accent;
  ctx.fillRect(-half, -58, wide, 5);
  disc(ctx, 0, -80, 6, def.accent);
  if (def.silhouette === 'armored' || def.silhouette === 'tank') {
    disc(ctx, -half + 2, -92, 9, def.dark);
    disc(ctx, half - 2, -92, 9, def.dark);
  }
  if (def.silhouette === 'armored') {
    ctx.fillStyle = def.accent;
    ctx.fillRect(-half + 4, -94, wide - 8, 4);
  }
}

function drawHead(ctx, f, def, t) {
  const r = def.silhouette === 'tank' ? 15 : 13;
  disc(ctx, 3, -112, r, def.dark);
  ctx.fillStyle = def.accent;
  ctx.fillRect(-9, -120, 24, 4);
  if (def.silhouette === 'slim') {
    limb(ctx, -8, -116, -26, -96, 4, def.dark);
  }
  if (def.silhouette === 'robed') {
    ctx.beginPath();
    ctx.arc(3, -112, r + 4, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fillStyle = def.color;
    ctx.fill();
  }
  if (def.silhouette === 'beast') {
    ctx.beginPath();
    ctx.moveTo(-6, -122);
    ctx.lineTo(-12, -138);
    ctx.lineTo(0, -126);
    ctx.closePath();
    ctx.fillStyle = def.dark;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(8, -122);
    ctx.lineTo(14, -138);
    ctx.lineTo(16, -124);
    ctx.closePath();
    ctx.fill();
  }
  if (def.silhouette === 'armored') {
    ctx.fillStyle = def.accent;
    ctx.fillRect(0, -130, 5, 12);
  }
  if (f.state === 'hit') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-2, -116, 4, 4);
    ctx.fillRect(8, -116, 4, 4);
  }
}

function drawArms(ctx, f, def, t) {
  const st = f.state;
  const atk = f.attack;
  const fist = def.silhouette === 'tank' ? 9 : 7;
  if (st === 'block') {
    limb(ctx, 2, -88, 22, -62, 9, def.color);
    limb(ctx, -4, -88, 16, -58, 9, def.dark);
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = def.accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(28, -72, 26, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
    ctx.restore();
    return;
  }
  if (st === 'hit') {
    limb(ctx, 0, -88, -26, -70, 8, def.color);
    limb(ctx, -2, -88, -20, -96, 8, def.dark);
    return;
  }
  if (st === 'jump') {
    limb(ctx, 0, -88, 18, -102, 8, def.color);
    limb(ctx, -2, -88, -18, -100, 8, def.dark);
    return;
  }
  if (atk) {
    if (atk.kind === 'jab') {
      limb(ctx, 0, -86, 36, -84, 9, def.color);
      disc(ctx, 40, -84, fist, def.dark);
      limb(ctx, -2, -88, -14, -70, 8, def.dark);
      return;
    }
    if (atk.kind === 'heavy') {
      limb(ctx, 0, -88, 40, -66, 10, def.color);
      disc(ctx, 44, -64, fist + 1, def.dark);
      limb(ctx, -2, -88, 30, -96, 8, def.dark);
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = def.accent;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(10, -70, 46, -0.7, 0.9);
      ctx.stroke();
      ctx.restore();
      return;
    }
    if (atk.specKind === 'uppercut') {
      limb(ctx, 0, -88, 16, -128, 9, def.color);
      disc(ctx, 17, -132, fist, def.dark);
      limb(ctx, -2, -88, -16, -66, 8, def.dark);
      return;
    }
    if (atk.specKind === 'dash') {
      limb(ctx, 0, -88, -22, -78, 8, def.color);
      limb(ctx, -2, -88, -18, -96, 8, def.dark);
      ctx.save();
      ctx.globalAlpha = 0.4;
      ctx.strokeStyle = def.accent;
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.moveTo(-30 - i * 14, -50 - i * 12);
        ctx.lineTo(-52 - i * 14, -50 - i * 12);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }
    if (atk.specKind === 'teleport') {
      ctx.save();
      ctx.globalAlpha = 0.45;
      limb(ctx, 0, -88, 20, -70, 8, def.accent);
      limb(ctx, -2, -88, -16, -70, 8, def.accent);
      ctx.restore();
      return;
    }
    limb(ctx, 0, -86, 34, -82, 9, def.color);
    disc(ctx, 38, -82, fist, def.dark);
    limb(ctx, -2, -88, -14, -70, 8, def.dark);
    return;
  }
  const sway = f.state === 'walk' ? Math.sin(f.walkPhase * 0.35) * 5 : 0;
  limb(ctx, 0, -88, 18, -72 + sway, 8, def.color);
  disc(ctx, 20, -70 + sway, fist - 1, def.dark);
  limb(ctx, -2, -88, -14, -66 - sway, 8, def.dark);
}

/** Sparks, rings and bursts where fists and fireballs connected. */
export function drawHitFx(ctx, fight) {
  for (const fx of fight.fx) {
    const p = fx.t / fx.life;
    const alpha = 1 - p;
    if (fx.kind === 'spark') {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = fx.size >= 3 ? '#ffe93a' : '#ffd23a';
      ctx.lineWidth = 3;
      const r = 12 + p * 26;
      for (let i = 0; i < 8; i += 1) {
        const a = (i * Math.PI) / 4 + fx.t * 0.1;
        ctx.beginPath();
        ctx.moveTo(fx.x + Math.cos(a) * r * 0.4, fx.y + Math.sin(a) * r * 0.4);
        ctx.lineTo(fx.x + Math.cos(a) * r, fx.y + Math.sin(a) * r);
        ctx.stroke();
      }
      disc(ctx, fx.x, fx.y, 7 * (1 - p) + 2, '#ffffff');
      ctx.restore();
    } else if (fx.kind === 'block') {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#7dd3ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, 10 + p * 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (fx.kind === 'ring' || fx.kind === 'super') {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#ffe93a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, 8 + p * 70, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (fx.kind === 'burst') {
      ctx.save();
      ctx.globalAlpha = alpha;
      for (let i = 0; i < 10; i += 1) {
        const a = (i * Math.PI * 2) / 10;
        disc(ctx, fx.x + Math.cos(a) * p * 60, fx.y + Math.sin(a) * p * 50, 5 * (1 - p) + 1, i % 2 ? '#ff5a2a' : '#ffd23a');
      }
      disc(ctx, fx.x, fx.y, 16 * (1 - p) + 4, '#ffffff');
      ctx.restore();
    } else if (fx.kind === 'phoenix') {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#ff7b1c';
      ctx.beginPath();
      ctx.moveTo(fx.x, fx.y - 34 - p * 30);
      ctx.lineTo(fx.x + 14, fx.y + 6);
      ctx.lineTo(fx.x - 14, fx.y + 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (fx.kind === 'counter') {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#c77dff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, 8 + p * 30, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
  for (const p of fight.projectiles) {
    ctx.save();
    ctx.shadowColor = p.kind === 'bolt' ? '#ffe93a' : '#ff5a2a';
    ctx.shadowBlur = 18;
    disc(ctx, p.x, p.y, p.kind === 'bolt' ? 9 : 12, p.kind === 'bolt' ? '#fff3b0' : '#ff7b1c');
    disc(ctx, p.x, p.y, 5, '#ffffff');
    ctx.restore();
    if (p.kind === 'bolt') {
      ctx.save();
      ctx.strokeStyle = '#ffe93a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 8);
      ctx.lineTo(p.x - 6, p.y + 2);
      ctx.lineTo(p.x + 2, p.y + 8);
      ctx.stroke();
      ctx.restore();
    }
  }
}

function bar(ctx, x, y, w, h, frac, fill, ghost) {
  slab(ctx, x, y, w, h, 5, '#160a12', '#3a2333', 2);
  if (ghost !== undefined && ghost > frac) {
    ctx.fillStyle = '#f5f0e6';
    ctx.fillRect(x + 2, y + 2, (w - 4) * clamp01(ghost), h - 4);
  }
  if (frac > 0) {
    const g = ctx.createLinearGradient(x, y, x + w, y);
    g.addColorStop(0, fill);
    g.addColorStop(1, '#ffe93a');
    ctx.fillStyle = g;
    ctx.fillRect(x + 2, y + 2, (w - 4) * clamp01(frac), h - 4);
  }
  if (frac < 0.3 && frac > 0) {
    ctx.save();
    ctx.globalAlpha = 0.5 + 0.5 * Math.sin(Date.now() * 0.012);
    ctx.fillStyle = '#ff2e4e';
    ctx.fillRect(x + 2, y + 2, (w - 4) * clamp01(frac), h - 4);
    ctx.restore();
  }
}

/** Health bars, super meters, timer, names, pips and combo counts. */
export function drawHUD(ctx, view) {
  const w = cw(ctx);
  const { fight } = view;
  const bw = 500;
  const y = 26;
  const left = { x: 40, f: fight.f1, name: fight.f1.def.name, flip: false };
  const right = { x: w - 40 - bw, f: fight.f2, name: fight.f2.def.name, flip: true };
  for (const side of [left, right]) {
    const f = side.f;
    const frac = f.hp / f.maxHp;
    const ghost = f.ghostHp / f.maxHp;
    bar(ctx, side.x, y, bw, 26, frac, f.def.color, ghost);
    ink(ctx, side.name, side.flip ? side.x + bw : side.x, y + 40, 20, '#ffffff', side.flip ? 'right' : 'left');
    for (let i = 0; i < 2; i += 1) {
      const px = side.flip ? side.x + 14 + i * 24 : side.x + bw - 14 - i * 24;
      disc(ctx, px, y + 40, 6, i < f.wins ? '#ffd23a' : '#3a2333');
    }
    const my = y + 56;
    bar(ctx, side.x, my, bw, 10, f.meter / 100, '#7b2ff7', undefined);
    if (f.meter >= 100) {
      ctx.save();
      ctx.globalAlpha = 0.6 + 0.4 * Math.sin(view.t * 0.15);
      ink(ctx, 'SUPER READY', side.flip ? side.x + bw : side.x, my + 22, 15, '#ffe93a', side.flip ? 'right' : 'left');
      ctx.restore();
    } else {
      ink(ctx, `SUPER ${Math.floor(f.meter)}%`, side.flip ? side.x + bw : side.x, my + 22, 12, '#b8a8c8', side.flip ? 'right' : 'left');
    }
    if (f.combo >= 2) {
      ctx.save();
      const pop = 1 + 0.12 * Math.sin(view.t * 0.3);
      ctx.translate(side.flip ? side.x + bw - 60 : side.x + 60, 132);
      ctx.scale(pop, pop);
      ink(ctx, `${f.combo} HITS!`, 0, 0, 26, '#ffd23a', 'center');
      ctx.restore();
    }
  }
  ink(ctx, 'E M B E R F I S T', w / 2, 14, 12, '#8a6f9e', 'center', 700, "'DejaVu Sans', sans-serif");
  disc(ctx, w / 2, 52, 30, '#160a12');
  ctx.save();
  ctx.strokeStyle = '#ffb03a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(w / 2, 52, 30, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  ink(ctx, String(Math.max(0, Math.ceil(fight.timeLeft))), w / 2, 53, 30, '#ffffff', 'center');
  ink(ctx, stageLabel(view.stage), w / 2, ch(ctx) - 18, 15, '#8a6f9e', 'center', 600, "'DejaVu Sans', sans-serif");
}

function bigBanner(ctx, main, sub, color, t) {
  const w = cw(ctx);
  const h = ch(ctx);
  ctx.save();
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = 'rgba(10, 4, 10, 0.45)';
  ctx.fillRect(0, h / 2 - 92, w, 150);
  ctx.restore();
  ink(ctx, main, w / 2, h / 2 - 34, 72, color, 'center');
  if (sub) ink(ctx, sub, w / 2, h / 2 + 34, 26, '#ffffff', 'center', 600, "'DejaVu Sans', sans-serif");
}

/** The fight itself: arena, fighters, effects, HUD and round banners. */
export function drawFightScreen(ctx, view) {
  const { fight } = view;
  if (fight.phase !== lastPhase) {
    lastPhase = fight.phase;
    phaseT = 0;
  }
  phaseT += 1;
  ctx.save();
  if (fight.shake > 0.4) {
    ctx.translate(Math.sin(view.t * 1.7) * fight.shake, Math.cos(view.t * 2.3) * fight.shake * 0.6);
  }
  drawStageBackdrop(ctx, view.stage, view.t);
  drawFighter(ctx, fight.f1, view.t, 1.18);
  drawFighter(ctx, fight.f2, view.t, 1.18);
  drawHitFx(ctx, fight);
  ctx.restore();
  drawHUD(ctx, view);
  if (fight.phase === 'intro') {
    bigBanner(ctx, `ROUND ${fight.round}`, stageLabel(view.stage), '#ffffff', view.t);
  } else if (fight.phase === 'fight' && fight.timeLeft > ROUND_TIME - 1) {
    ink(ctx, 'FIGHT!', cw(ctx) / 2, ch(ctx) / 2 - 40, 84, '#ffd23a', 'center');
  } else if (fight.phase === 'roundEnd') {
    const how = fight.roundEndHow;
    bigBanner(ctx, how === 'time' ? 'TIME UP' : 'K.O.!', `${fight.roundWinner === 0 ? fight.f1.def.name : fight.f2.def.name} takes the round`, '#ff5a2a', view.t);
  }
  if (view.paused) {
    ctx.save();
    ctx.fillStyle = 'rgba(8, 4, 8, 0.6)';
    ctx.fillRect(0, 0, cw(ctx), ch(ctx));
    ink(ctx, 'PAUSED', cw(ctx) / 2, ch(ctx) / 2 - 20, 56, '#ffffff', 'center');
    ink(ctx, 'P to resume', cw(ctx) / 2, ch(ctx) / 2 + 40, 22, '#b8a8c8', 'center', 600, "'DejaVu Sans', sans-serif");
    ctx.restore();
  }
}

function menuList(ctx, items, selected, x, y, w, h, gap) {
  items.forEach((item, i) => {
    const iy = y + i * (h + gap);
    const on = i === selected;
    slab(ctx, x, iy, w, h, 10, on ? 'rgba(255, 90, 42, 0.28)' : 'rgba(20, 10, 18, 0.75)', on ? '#ff5a2a' : '#3a2333', on ? 3 : 2);
    ink(ctx, `${on ? '▶ ' : ''}${item.label}`, x + w / 2, iy + h / 2, 26, on ? '#ffd23a' : '#e8dff0', 'center');
  });
}

export function drawTitleScreen(ctx, view) {
  const w = cw(ctx);
  const h = ch(ctx);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#1a0b2e');
  g.addColorStop(0.6, '#3d0f1e');
  g.addColorStop(1, '#14060a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  embers(ctx, '#ff7b1c', view.t, w);
  drawFighter(ctx, poseFighter(FIGHTERS[0], 150, FLOOR_Y, 1, 'idle', view.t), view.t);
  drawFighter(ctx, poseFighter(BOSSES[1], w - 150, FLOOR_Y, -1, 'idle', view.t), view.t);
  const grad = ctx.createLinearGradient(0, 110, 0, 240);
  grad.addColorStop(0, '#ffe93a');
  grad.addColorStop(0.55, '#ff5a2a');
  grad.addColorStop(1, '#ff2e4e');
  ctx.save();
  ctx.shadowColor = '#ff5a2a';
  ctx.shadowBlur = 34;
  ctx.font = "900 108px 'Arial Black', 'DejaVu Sans', sans-serif";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = grad;
  ctx.fillText('EMBERFIST', w / 2, 168);
  ctx.restore();
  ink(ctx, 'THE BEST TWO-PLAYER FIGHTING GAME', w / 2, 248, 22, '#ffb03a', 'center', 700, "'DejaVu Sans', sans-serif");
  ink(ctx, '8 fighters · 5 stages · 2 bosses · 12 upgrades · 1 keyboard, 2 players', w / 2, 286, 17, '#b8a8c8', 'center', 600, "'DejaVu Sans', sans-serif");
  menuList(ctx, view.menuItems, view.menuIndex, TITLE_MENU.x, TITLE_MENU.y, TITLE_MENU.w, TITLE_MENU.h, TITLE_MENU.gap);
  ink(ctx, `🪙 ${view.meta.coins} coins   ·   ladders won: ${view.meta.wins}`, w / 2, 648, 18, '#ffd23a', 'center', 700, "'DejaVu Sans', sans-serif");
  ink(ctx, 'W/S choose · ENTER confirm · P1: A/D/W/S + F/G/H · P2: arrows + K/L/;', w / 2, 684, 15, '#8a6f9e', 'center', 600, "'DejaVu Sans', sans-serif");
}

function statBar(ctx, x, y, w, label, frac, color) {
  ink(ctx, label, x, y, 12, '#8a6f9e', 'left', 700, "'DejaVu Sans', sans-serif");
  slab(ctx, x + 44, y - 6, w, 10, 4, '#160a12', '#3a2333', 1);
  ctx.fillStyle = color;
  ctx.fillRect(x + 46, y - 4, (w - 4) * clamp01(frac), 6);
}

export function drawSelectScreen(ctx, view) {
  const w = cw(ctx);
  ctx.fillStyle = '#14060a';
  ctx.fillRect(0, 0, w, ch(ctx));
  embers(ctx, '#ff2e88', view.t, w);
  ink(ctx, 'CHOOSE YOUR FIGHTER', w / 2, 52, 46, '#ffffff', 'center');
  const hint = view.mode === 'versus'
    ? (view.picking === 'p1' ? 'VERSUS — PLAYER 1 PICKS  (A/D move · F confirm)' : 'VERSUS — PLAYER 2 PICKS  (←/→ move · K confirm)')
    : 'ARCADE LADDER — PICK YOUR FIGHTER  (A/D move · F confirm)';
  ink(ctx, hint, w / 2, 100, 18, '#ffb03a', 'center', 700, "'DejaVu Sans', sans-serif");
  const g = SELECT_GRID;
  FIGHTERS.forEach((def, i) => {
    const col = i % g.cols;
    const row = Math.floor(i / g.cols);
    const x = g.x + col * (g.w + g.gap);
    const y = g.y + row * (g.h + g.gap);
    const locked = def.locked && !view.unlocked.has(def.id);
    const isP1 = view.cursor1 === i;
    const isP2 = view.mode === 'versus' && view.cursor2 === i && view.picking === 'p2';
    const picked = view.picked1 && view.picked1.id === def.id;
    slab(ctx, x, y, g.w, g.h, 12, locked ? 'rgba(16, 10, 16, 0.9)' : 'rgba(38, 18, 40, 0.92)', isP1 ? '#ff5a2a' : isP2 ? '#2ad4ff' : '#3a2333', isP1 || isP2 ? 4 : 2);
    if (!locked) {
      drawFighter(ctx, poseFighter(def, x + g.w / 2, y + 148, 1, 'idle', view.t), view.t, 0.62);
    } else {
      ink(ctx, '🔒', x + g.w / 2, y + 78, 54, '#5a4a62', 'center');
    }
    ink(ctx, def.name, x + g.w / 2, y + 168, 24, locked ? '#5a4a62' : '#ffffff', 'center');
    if (locked) {
      ink(ctx, `DOJO — ${def.cost} COINS`, x + g.w / 2, y + 196, 14, '#ffd23a', 'center', 700, "'DejaVu Sans', sans-serif");
    } else {
      ink(ctx, def.title, x + g.w / 2, y + 192, 13, def.accent, 'center', 600, "'DejaVu Sans', sans-serif");
    }
    if (isP1) ink(ctx, 'P1', x + 16, y + 18, 18, '#ff5a2a', 'left');
    if (isP2) ink(ctx, 'P2', x + g.w - 16, y + 18, 18, '#2ad4ff', 'right');
    if (picked) ink(ctx, '✓ PICKED', x + g.w / 2, y + 22, 16, '#3aff9e', 'center');
  });
  const sel = FIGHTERS[view.picking === 'p2' ? view.cursor2 : view.cursor1];
  ink(ctx, `${sel.name} — ${sel.desc}`, w / 2, 628, 18, '#e8dff0', 'center', 600, "'DejaVu Sans', sans-serif");
  ink(ctx, `SPECIAL: ${sel.special.name}  ·  🪙 ${view.meta.coins} coins  ·  ESC back to title`, w / 2, 662, 15, '#8a6f9e', 'center', 600, "'DejaVu Sans', sans-serif");
}

export function drawUpgradeScreen(ctx, view) {
  const w = cw(ctx);
  const h = ch(ctx);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#1a2e0b');
  g.addColorStop(1, '#14060a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  embers(ctx, '#ffd23a', view.t, w);
  ink(ctx, 'STAGE CLEAR!', w / 2, 92, 68, '#ffd23a', 'center');
  ink(ctx, `+${view.coinsEarned} coins  ·  ${view.meta.coins} in the bank`, w / 2, 158, 24, '#ffffff', 'center', 700, "'DejaVu Sans', sans-serif");
  ink(ctx, 'CHOOSE 1 UPGRADE', w / 2, 224, 30, '#ffb03a', 'center');
  const c = UPGRADE_CARDS;
  view.offers.forEach((up, i) => {
    const x = c.x + i * (c.w + c.gap);
    const y = c.y;
    const on = view.selected === i;
    slab(ctx, x, y, c.w, c.h, 14, on ? 'rgba(255, 210, 58, 0.16)' : 'rgba(24, 14, 24, 0.9)', on ? '#ffd23a' : '#3a2333', on ? 4 : 2);
    ink(ctx, up.icon, x + c.w / 2, y + 52, 52, '#ffffff', 'center');
    ink(ctx, up.name, x + c.w / 2, y + 112, 24, '#ffffff', 'center');
    ctx.font = "600 15px 'DejaVu Sans', sans-serif";
    const lines = wrapLine(ctx, up.desc, c.w - 48);
    lines.forEach((line, li) => {
      ink(ctx, line, x + c.w / 2, y + 152 + li * 24, 15, '#b8a8c8', 'center', 600, "'DejaVu Sans', sans-serif");
    });
    ink(ctx, `[ ${i + 1} ]`, x + c.w / 2, y + c.h - 28, 18, on ? '#ffd23a' : '#5a4a62', 'center', 700, "'DejaVu Sans', sans-serif");
  });
  const owned = view.owned.length > 0 ? view.owned.join(' · ') : 'none yet';
  ink(ctx, `YOUR UPGRADES: ${owned}`, w / 2, 592, 17, '#8a6f9e', 'center', 600, "'DejaVu Sans', sans-serif");
  ink(ctx, '1 / 2 / 3 or click a card — the ladder waits for no one', w / 2, 630, 16, '#b8a8c8', 'center', 600, "'DejaVu Sans', sans-serif");
}

export function drawWinScreen(ctx, view) {
  const w = cw(ctx);
  const h = ch(ctx);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#2e1a0b');
  g.addColorStop(1, '#14060a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  embers(ctx, '#ffd23a', view.t, w);
  const title = view.mode === 'arcade' ? 'LADDER COMPLETE!' : `${view.winnerName} WINS!`;
  const sub = view.mode === 'arcade'
    ? 'YOU ARE THE EMBER CHAMPION'
    : view.mode === 'versus'
      ? `Match score ${view.score}`
      : 'AI demo match — press ENTER for another';
  ink(ctx, title, w / 2, 190, 66, '#ffd23a', 'center');
  ink(ctx, sub, w / 2, 262, 26, '#ffffff', 'center', 700, "'DejaVu Sans', sans-serif");
  ink(ctx, `Coins earned this run: ${view.coinsEarned}   ·   Bank: ${view.meta.coins}`, w / 2, 340, 22, '#e8dff0', 'center', 600, "'DejaVu Sans', sans-serif");
  ink(ctx, `Ladders won: ${view.meta.wins}   ·   The Dojo keeps your coins — spend them on RONIN and VOLT`, w / 2, 386, 18, '#b8a8c8', 'center', 600, "'DejaVu Sans', sans-serif");
  drawFighter(ctx, poseFighter(FIGHTERS[0], w / 2 - 120, FLOOR_Y, 1, 'idle', view.t), view.t);
  drawFighter(ctx, poseFighter(FIGHTERS[5], w / 2 + 120, FLOOR_Y, -1, 'idle', view.t), view.t);
  ink(ctx, 'PRESS ENTER — BACK TO TITLE', w / 2, 648, 22, '#ffb03a', 'center', 700, "'DejaVu Sans', sans-serif");
}

export function drawGameOverScreen(ctx, view) {
  const w = cw(ctx);
  const h = ch(ctx);
  ctx.fillStyle = '#1e0608';
  ctx.fillRect(0, 0, w, h);
  embers(ctx, '#ff2e4e', view.t, w);
  ink(ctx, 'DEFEATED', w / 2, 220, 72, '#ff2e4e', 'center');
  ink(ctx, `${view.stageName} proved too much — this time.`, w / 2, 300, 24, '#e8dff0', 'center', 600, "'DejaVu Sans', sans-serif");
  ink(ctx, `You kept ${view.coinsEarned} coins from the stages you cleared.`, w / 2, 344, 20, '#b8a8c8', 'center', 600, "'DejaVu Sans', sans-serif");
  ink(ctx, 'ENTER — REMATCH THE STAGE    ·    ESC — TITLE', w / 2, 440, 22, '#ffb03a', 'center', 700, "'DejaVu Sans', sans-serif");
}

export function drawDojoScreen(ctx, view) {
  const w = cw(ctx);
  const h = ch(ctx);
  const tall = !!view.portrait;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#0b1a2e');
  g.addColorStop(1, '#14060a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  embers(ctx, '#2ad4ff', view.t, w);
  if (tall) {
    ctx.save();
    ctx.strokeStyle = '#2ad4ff';
    ctx.lineWidth = 3;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.restore();
    ink(ctx, 'THE DOJO', w / 2, 110, 56, '#ffffff', 'center');
    ink(ctx, 'Train. Earn. Unlock.', w / 2, 168, 22, '#2ad4ff', 'center', 700, "'DejaVu Sans', sans-serif");
    ink(ctx, `🪙 ${view.meta.coins}`, w / 2, 250, 64, '#ffd23a', 'center');
    ink(ctx, 'COINS IN THE BANK', w / 2, 306, 18, '#b8a8c8', 'center', 700, "'DejaVu Sans', sans-serif");
  } else {
    ink(ctx, 'THE DOJO', w / 2, 92, 56, '#ffffff', 'center');
    ink(ctx, `🪙 ${view.meta.coins} coins   ·   ladders won: ${view.meta.wins}`, w / 2, 158, 24, '#ffd23a', 'center', 700, "'DejaVu Sans', sans-serif");
    ink(ctx, 'Spend coins earned in any mode to permanently unlock fighters.', w / 2, 196, 18, '#b8a8c8', 'center', 600, "'DejaVu Sans', sans-serif");
  }
  const c = tall ? DOJO_CARDS_TALL : DOJO_CARDS;
  view.offers.forEach((offer, i) => {
    const x = tall ? c.x : c.x + i * (c.w + c.gap);
    const y = tall ? c.y + i * (c.h + c.gap) : c.y;
    const def = FIGHTERS.find((d) => d.id === offer.fighter);
    const state = offer.owned ? 'OWNED' : offer.affordable ? `PRESS ${i + 1} — UNLOCK` : `NEED ${offer.cost - view.meta.coins} MORE`;
    slab(ctx, x, y, c.w, c.h, 14, offer.owned ? 'rgba(58, 255, 158, 0.10)' : 'rgba(24, 14, 24, 0.9)', offer.owned ? '#3aff9e' : offer.affordable ? '#ffd23a' : '#3a2333', offer.affordable || offer.owned ? 4 : 2);
    if (def) drawFighter(ctx, poseFighter(def, x + c.w / 2, y + (tall ? 168 : 158), 1, 'idle', view.t), view.t, tall ? 0.72 : 0.62);
    ink(ctx, offer.name, x + c.w / 2, y + c.h - 72, tall ? 26 : 22, '#ffffff', 'center');
    ink(ctx, state, x + c.w / 2, y + c.h - 36, 17, offer.owned ? '#3aff9e' : offer.affordable ? '#ffd23a' : '#8a6f9e', 'center', 700, "'DejaVu Sans', sans-serif");
  });
  if (tall) {
    ink(ctx, 'RONIN vanishes mid-swing.', w / 2, 1120, 20, '#e8dff0', 'center', 600, "'DejaVu Sans', sans-serif");
    ink(ctx, 'VOLT is lightning in a jacket.', w / 2, 1156, 20, '#e8dff0', 'center', 600, "'DejaVu Sans', sans-serif");
    ink(ctx, 'EMBERFIST — play on desktop for the full fight', w / 2, 1224, 16, '#8a6f9e', 'center', 600, "'DejaVu Sans', sans-serif");
  } else {
    ink(ctx, '1 / 2 buy   ·   ESC back to title', w / 2, 580, 18, '#b8a8c8', 'center', 600, "'DejaVu Sans', sans-serif");
  }
}

/** The one call main.js makes each frame: pick a screen and draw it. */
export function render(ctx, view) {
  ctx.save();
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  if (view.screen === 'fight') drawFightScreen(ctx, view);
  else if (view.screen === 'select') drawSelectScreen(ctx, view);
  else if (view.screen === 'upgrade') drawUpgradeScreen(ctx, view);
  else if (view.screen === 'win') drawWinScreen(ctx, view);
  else if (view.screen === 'dojo') drawDojoScreen(ctx, view);
  else if (view.screen === 'gameover') drawGameOverScreen(ctx, view);
  else drawTitleScreen(ctx, view);
  ctx.restore();
}
