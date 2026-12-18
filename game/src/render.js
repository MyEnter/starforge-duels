// All drawing: the forge-lit table, procedural card faces, warden
// portraits, intents, and the title / victory / defeat screens.
// Everything is canvas shapes and text — no image files.
import { SUITS, CARDS, WARDENS, INTENT_LABEL, RARITY_COLOR } from './config.js';
import { cardCost, resonanceBonus } from './state.js';
import { clamp, lerp } from './random.js';

export const W = 1280, H = 720;
const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = '"Trebuchet MS", Verdana, sans-serif';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function suitIcon(ctx, suit, x, y, s, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  const shape = SUITS[suit].shape;
  ctx.beginPath();
  if (shape === 'flame') {
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * 0.7, -s * 0.3, s * 0.55, s * 0.45, 0, s * 0.8);
    ctx.bezierCurveTo(-s * 0.55, s * 0.45, -s * 0.7, -s * 0.3, 0, -s);
  } else if (shape === 'drop') {
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * 0.65, -s * 0.05, s * 0.6, s * 0.55, 0, s * 0.8);
    ctx.bezierCurveTo(-s * 0.6, s * 0.55, -s * 0.65, -s * 0.05, 0, -s);
  } else if (shape === 'leaf') {
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * 0.85, -s * 0.4, s * 0.7, s * 0.6, -s * 0.15, s * 0.85);
    ctx.bezierCurveTo(-s * 0.7, s * 0.3, -s * 0.6, -s * 0.55, 0, -s);
  } else {
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? s : s * 0.45;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
  ctx.fill();
  ctx.restore();
}

function wrapText(ctx, text, x, y, maxW, lineH, maxLines) {
  const words = text.split(' ');
  let line = '', lines = 0;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y + lines * lineH);
      line = word; lines++;
      if (lines >= maxLines) return;
    } else line = test;
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineH);
}

function powerLabel(def) {
  const fx = def.fx;
  if (fx.dmg) return { icon: 'DMG', value: fx.hits ? `${fx.dmg}×${fx.hits}` : `${fx.dmg}` };
  if (fx.block) return { icon: 'BLK', value: `${fx.block}` };
  if (fx.heal) return { icon: 'HEAL', value: `${fx.heal}` };
  if (fx.poison) return { icon: 'PSN', value: `${fx.poison}` };
  if (fx.draw) return { icon: 'DRAW', value: `${fx.draw}` };
  return { icon: 'SPARK', value: '+1' };
}

// One card face, centred on (x, y). opts: hover, playable, dim, glowSuit.
export function drawCard(ctx, id, x, y, w, rot, opts = {}) {
  const def = CARDS[id];
  const suit = SUITS[def.suit];
  const h = w * 1.4;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot || 0);
  if (opts.hover) ctx.scale(1.14, 1.14);
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = opts.hover ? 26 : 12;
  ctx.shadowOffsetY = opts.hover ? 14 : 6;

  const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  grad.addColorStop(0, '#fffaf0');
  grad.addColorStop(0.55, suit.pale);
  grad.addColorStop(1, '#e8dcc4');
  rr(ctx, -w / 2, -h / 2, w, h, w * 0.09);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.lineWidth = opts.hover ? 4 : 2.5;
  ctx.strokeStyle = opts.glow ? suit.color : '#3a2c18';
  ctx.stroke();
  rr(ctx, -w / 2 + 5, -h / 2 + 5, w - 10, h - 10, w * 0.07);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = suit.deep;
  ctx.globalAlpha = 0.55; ctx.stroke(); ctx.globalAlpha = 1;

  // Suit banner
  ctx.save();
  rr(ctx, -w / 2 + 5, -h / 2 + 5, w - 10, h * 0.17, w * 0.07);
  ctx.clip();
  const banner = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  banner.addColorStop(0, suit.deep);
  banner.addColorStop(0.5, suit.color);
  banner.addColorStop(1, suit.deep);
  ctx.fillStyle = banner;
  ctx.fillRect(-w / 2, -h / 2, w, h * 0.2);
  ctx.restore();

  // Cost gem
  const gemR = w * 0.145;
  ctx.beginPath();
  ctx.arc(-w / 2 + gemR + 4, -h / 2 + gemR + 4, gemR, 0, Math.PI * 2);
  const gem = ctx.createRadialGradient(-w / 2 + gemR, -h / 2 + gemR * 0.7, 2,
    -w / 2 + gemR + 4, -h / 2 + gemR + 4, gemR);
  gem.addColorStop(0, '#bfe9ff'); gem.addColorStop(0.55, '#2f9be8'); gem.addColorStop(1, '#0d4d7a');
  ctx.fillStyle = gem; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#08324f'; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${w * 0.19}px ${SANS}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(opts.cost !== undefined ? opts.cost : def.cost),
    -w / 2 + gemR + 4, -h / 2 + gemR + 6);

  // Name + suit (shrink long names so the cost gem never eats a letter)
  ctx.fillStyle = '#ffffff';
  let nameSize = Math.max(13, w * 0.115);
  ctx.font = `bold ${nameSize}px ${SERIF}`;
  while (ctx.measureText(def.name).width > w * 0.6 && nameSize > 10) {
    nameSize -= 1;
    ctx.font = `bold ${nameSize}px ${SERIF}`;
  }
  ctx.textAlign = 'center';
  ctx.fillText(def.name, w * 0.08, -h / 2 + h * 0.085);
  suitIcon(ctx, def.suit, w / 2 - w * 0.11, -h / 2 + h * 0.085, w * 0.075, '#ffffff');

  // Art window: radiant suit emblem over a little scene
  const ax = -w / 2 + 10, ay = -h / 2 + h * 0.2, aw = w - 20, ah = h * 0.34;
  ctx.save();
  rr(ctx, ax, ay, aw, ah, 8); ctx.clip();
  const sky = ctx.createLinearGradient(0, ay, 0, ay + ah);
  sky.addColorStop(0, suit.deep); sky.addColorStop(1, '#14102b');
  ctx.fillStyle = sky; ctx.fillRect(ax, ay, aw, ah);
  ctx.globalAlpha = 0.35; ctx.fillStyle = suit.color;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, ay + ah / 2);
    ctx.lineTo(Math.cos(a) * aw, ay + ah / 2 + Math.sin(a) * aw);
    ctx.lineTo(Math.cos(a + 0.16) * aw, ay + ah / 2 + Math.sin(a + 0.16) * aw);
    ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 14; i++) {
    const sx = ax + ((i * 47) % aw), sy = ay + ((i * 29) % ah);
    ctx.fillRect(sx, sy, 2, 2);
  }
  suitIcon(ctx, def.suit, 0, ay + ah / 2, ah * 0.36, suit.color);
  suitIcon(ctx, def.suit, 0, ay + ah / 2, ah * 0.22, '#ffffff');
  ctx.restore();
  rr(ctx, ax, ay, aw, ah, 8);
  ctx.lineWidth = 1.5; ctx.strokeStyle = suit.deep; ctx.stroke();

  // Kind + rarity
  ctx.fillStyle = suit.deep;
  ctx.font = `bold ${Math.max(10, w * 0.082)}px ${SANS}`;
  ctx.fillText(`${def.kind} · ${suit.name}`.toUpperCase(), 0, ay + ah + h * 0.055);
  ctx.beginPath();
  ctx.arc(w / 2 - 14, ay + ah + h * 0.05, 5, 0, Math.PI * 2);
  ctx.fillStyle = RARITY_COLOR[def.rarity]; ctx.fill();
  ctx.strokeStyle = '#3a2c18'; ctx.lineWidth = 1; ctx.stroke();

  // Rules text
  ctx.fillStyle = '#2b2113';
  ctx.font = `${Math.max(11, w * 0.096)}px ${SANS}`;
  wrapText(ctx, def.text, 0, ay + ah + h * 0.125, w - 24, w * 0.115, 3);

  // Power plate
  const power = powerLabel(def);
  const pw = w * 0.52, ph = h * 0.105;
  rr(ctx, -pw / 2, h / 2 - ph - 8, pw, ph, ph / 2);
  ctx.fillStyle = suit.deep; ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.max(12, w * 0.115)}px ${SANS}`;
  ctx.fillText(`${power.icon} ${power.value}`, 0, h / 2 - ph / 2 - 7);

  if (opts.dim) {
    rr(ctx, -w / 2, -h / 2, w, h, w * 0.09);
    ctx.fillStyle = 'rgba(10,8,24,0.45)';
    ctx.fill();
  }
  ctx.restore();
}

function drawCardBack(ctx, x, y, w, rot, suitKey) {
  const suit = SUITS[suitKey || 'star'];
  const h = w * 1.4;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot || 0);
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 4;
  rr(ctx, -w / 2, -h / 2, w, h, w * 0.09);
  const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  grad.addColorStop(0, suit.deep); grad.addColorStop(1, '#14102b');
  ctx.fillStyle = grad; ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.lineWidth = 2; ctx.strokeStyle = suit.color; ctx.stroke();
  rr(ctx, -w / 2 + 6, -h / 2 + 6, w - 12, h - 12, w * 0.07);
  ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.stroke();
  suitIcon(ctx, suitKey || 'star', 0, 0, w * 0.26, suit.color);
  ctx.restore();
}

function background(ctx, time, mood) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  if (mood === 'defeat') { sky.addColorStop(0, '#1a0710'); sky.addColorStop(1, '#07060f'); }
  else { sky.addColorStop(0, '#171036'); sky.addColorStop(0.55, '#241448'); sky.addColorStop(1, '#0b0a1e'); }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Stars
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 110; i++) {
    const x = (i * 173) % W, y = (i * 97) % 430;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(time / 900 + i));
    ctx.globalAlpha = tw * 0.8;
    ctx.fillRect(x, y, i % 7 === 0 ? 3 : 2, i % 7 === 0 ? 3 : 2);
  }
  ctx.globalAlpha = 1;

  // The great forge ring behind the table
  const cx = 560, cy = 250;
  const glow = ctx.createRadialGradient(cx, cy, 40, cx, cy, 330);
  glow.addColorStop(0, mood === 'defeat' ? 'rgba(255,60,60,0.20)' : 'rgba(255,170,60,0.26)');
  glow.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - 340, cy - 340, 680, 680);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(time / 60000);
  ctx.strokeStyle = 'rgba(255,201,77,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, 205, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(0, 0, 188, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = i % 6 === 0 ? '#ffc94d' : 'rgba(255,201,77,0.55)';
    ctx.fillRect(192, -2, i % 6 === 0 ? 18 : 9, 4);
    ctx.restore();
  }
  ctx.restore();

  // Moon
  ctx.beginPath(); ctx.arc(1120, 104, 44, 0, Math.PI * 2);
  ctx.fillStyle = '#f5ecd2'; ctx.fill();
  ctx.beginPath(); ctx.arc(1102, 92, 38, 0, Math.PI * 2);
  ctx.fillStyle = mood === 'defeat' ? '#1a0710' : '#1d1140'; ctx.fill();

  // Distant forge spires
  ctx.fillStyle = 'rgba(10,7,26,0.85)';
  const spires = [[0, 300, 90], [70, 360, 60], [1180, 320, 100], [1100, 380, 56], [190, 400, 44]];
  for (const [x, top, w] of spires) {
    ctx.beginPath();
    ctx.moveTo(x, H); ctx.lineTo(x, top + 60); ctx.lineTo(x + w / 2, top);
    ctx.lineTo(x + w, top + 60); ctx.lineTo(x + w, H); ctx.closePath(); ctx.fill();
  }

  // The duelling table
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(600, 600, 620, 210, 0, 0, Math.PI * 2);
  const felt = ctx.createRadialGradient(600, 520, 80, 600, 600, 620);
  felt.addColorStop(0, mood === 'defeat' ? '#3a1626' : '#14524a');
  felt.addColorStop(0.75, mood === 'defeat' ? '#24101e' : '#0d3a38');
  felt.addColorStop(1, '#081f22');
  ctx.fillStyle = felt; ctx.fill();
  ctx.lineWidth = 10; ctx.strokeStyle = '#5a3a1a'; ctx.stroke();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,201,77,0.65)';
  ctx.beginPath(); ctx.ellipse(600, 600, 596, 192, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function hpBar(ctx, x, y, w, hp, maxHp, displayHp, label) {
  const frac = clamp(displayHp / maxHp, 0, 1);
  rr(ctx, x, y, w, 26, 13);
  ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,201,77,0.8)'; ctx.stroke();
  if (frac > 0) {
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, frac < 0.3 ? '#dc2626' : '#e11d48');
    grad.addColorStop(1, frac < 0.3 ? '#f97316' : '#fb7185');
    rr(ctx, x + 3, y + 3, Math.max(20, (w - 6) * frac), 20, 10);
    ctx.fillStyle = grad; ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 16px ${SANS}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 4;
  ctx.fillText(`${label}  ${Math.max(0, Math.ceil(hp))} / ${maxHp}`, x + w / 2, y + 14);
  ctx.shadowBlur = 0;
}

function chip(ctx, x, y, text, color) {
  ctx.font = `bold 14px ${SANS}`;
  const w = ctx.measureText(text).width + 22;
  rr(ctx, x, y, w, 26, 13);
  ctx.fillStyle = 'rgba(8,6,20,0.78)'; ctx.fill();
  ctx.lineWidth = 1.5; ctx.strokeStyle = color; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + 14);
  return w;
}

function button(ctx, hits, x, y, w, h, label, action, opts = {}) {
  const hover = opts.hover;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = hover ? 18 : 8; ctx.shadowOffsetY = 4;
  rr(ctx, x, y, w, h, h / 2);
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  if (opts.primary) { grad.addColorStop(0, '#ffd97a'); grad.addColorStop(1, '#e08a00'); }
  else { grad.addColorStop(0, '#3b2a63'); grad.addColorStop(1, '#221544'); }
  ctx.fillStyle = grad; ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.lineWidth = 2;
  ctx.strokeStyle = opts.primary ? '#7a4a00' : 'rgba(255,201,77,0.7)';
  ctx.stroke();
  ctx.fillStyle = opts.primary ? '#3a2400' : '#ffe9b0';
  ctx.font = `bold ${opts.font || 20}px ${SANS}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.restore();
  hits.push({ x, y, w, h, action, data: opts.data });
}

// Procedural warden: hooded cloak, glowing eyes, suit emblem, regalia
// that changes with the warden (horns, bell, crown, halo of shards).
function drawWarden(ctx, enemy, x, y, r, time, hurtT) {
  const suit = SUITS[enemy.suit];
  const bob = Math.sin(time / 620) * 5;
  const shake = hurtT > 0 ? Math.sin(time / 18) * 6 * hurtT : 0;
  ctx.save();
  ctx.translate(x + shake, y + bob);

  // Aura
  const aura = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 1.7);
  aura.addColorStop(0, suit.color + '55');
  aura.addColorStop(1, suit.color + '00');
  ctx.fillStyle = aura;
  ctx.fillRect(-r * 1.8, -r * 1.8, r * 3.6, r * 3.6);

  // Cloak
  ctx.beginPath();
  ctx.moveTo(-r * 0.95, r * 1.25);
  ctx.bezierCurveTo(-r * 0.9, r * 0.2, -r * 0.62, -r * 0.55, 0, -r * 0.78);
  ctx.bezierCurveTo(r * 0.62, -r * 0.55, r * 0.9, r * 0.2, r * 0.95, r * 1.25);
  ctx.bezierCurveTo(r * 0.5, r * 1.05, -r * 0.5, r * 1.05, -r * 0.95, r * 1.25);
  ctx.closePath();
  const cloak = ctx.createLinearGradient(0, -r, 0, r * 1.3);
  cloak.addColorStop(0, suit.deep);
  cloak.addColorStop(0.6, '#1c1436');
  cloak.addColorStop(1, '#0d0a20');
  ctx.fillStyle = cloak; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = suit.color; ctx.stroke();

  // Shoulders / pauldrons
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(side * r * 0.72, r * 0.28, r * 0.3, 0, Math.PI * 2);
    ctx.fillStyle = suit.deep; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = suit.color; ctx.stroke();
    suitIcon(ctx, enemy.suit, side * r * 0.72, r * 0.28, r * 0.16, '#ffffff');
  }

  // Hood and shadowed face
  ctx.beginPath(); ctx.arc(0, -r * 0.42, r * 0.52, 0, Math.PI * 2);
  ctx.fillStyle = suit.deep; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = suit.color; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -r * 0.36, r * 0.4, 0, Math.PI * 2);
  ctx.fillStyle = '#070512'; ctx.fill();

  // Regalia by suit
  ctx.fillStyle = '#ffc94d';
  ctx.strokeStyle = '#ffc94d';
  if (enemy.suit === 'ember') { // imp horns
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * r * 0.34, -r * 0.82);
      ctx.quadraticCurveTo(side * r * 0.72, -r * 1.05, side * r * 0.62, -r * 1.34);
      ctx.quadraticCurveTo(side * r * 0.42, -r * 1.05, side * r * 0.16, -r * 0.9);
      ctx.closePath(); ctx.fill();
    }
  } else if (enemy.suit === 'tide') { // drowned bell
    ctx.beginPath();
    ctx.arc(0, -r * 1.02, r * 0.2, Math.PI, 0);
    ctx.lineTo(r * 0.26, -r * 0.78); ctx.lineTo(-r * 0.26, -r * 0.78);
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -r * 0.72, r * 0.07, 0, Math.PI * 2); ctx.fill();
  } else if (enemy.suit === 'thorn') { // bramble crown
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * r * 0.2 - r * 0.08, -r * 0.84);
      ctx.lineTo(i * r * 0.22, -r * (1.14 + (2 - Math.abs(i)) * 0.09));
      ctx.lineTo(i * r * 0.2 + r * 0.08, -r * 0.84);
      ctx.closePath(); ctx.fill();
    }
  } else { // halo of star shards
    ctx.save();
    ctx.rotate(time / 4000);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      suitIcon(ctx, 'star', Math.cos(a) * r * 0.78, -r * 0.42 + Math.sin(a) * r * 0.3,
        r * 0.11, '#ffc94d');
    }
    ctx.restore();
  }

  // Glowing eyes
  const blink = (time % 3400) > 3250 ? 0.15 : 1;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * r * 0.17, -r * 0.4);
    ctx.scale(1, blink);
    ctx.shadowColor = suit.color; ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.075, r * 0.11, 0, 0, Math.PI * 2);
    ctx.fillStyle = suit.color; ctx.fill();
    ctx.restore();
  }
  // Grin
  ctx.beginPath();
  ctx.arc(0, -r * 0.22, r * 0.16, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.lineWidth = 3; ctx.strokeStyle = suit.color; ctx.stroke();

  // Chest emblem + clasped claws
  suitIcon(ctx, enemy.suit, 0, r * 0.42, r * 0.3, suit.color);
  suitIcon(ctx, enemy.suit, 0, r * 0.42, r * 0.18, '#ffffff');
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(side * r * 0.34, r * 0.86, r * 0.13, 0, Math.PI * 2);
    ctx.fillStyle = '#e8dcc4'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = suit.deep; ctx.stroke();
  }
  ctx.restore();
}

function drawPlayerAvatar(ctx, x, y, r, time, hurtT) {
  const shake = hurtT > 0 ? Math.sin(time / 16) * 5 * hurtT : 0;
  ctx.save();
  ctx.translate(x + shake, y);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
  const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.2, 0, 0, r);
  grad.addColorStop(0, '#1d6a5e'); grad.addColorStop(1, '#0a2e33');
  ctx.fillStyle = grad; ctx.fill();
  ctx.lineWidth = 3.5; ctx.strokeStyle = '#ffc94d'; ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, r - 3, 0, Math.PI * 2); ctx.clip();
  // Hooded smith
  ctx.beginPath();
  ctx.moveTo(-r * 0.8, r);
  ctx.bezierCurveTo(-r * 0.75, r * 0.1, -r * 0.5, -r * 0.6, 0, -r * 0.72);
  ctx.bezierCurveTo(r * 0.5, -r * 0.6, r * 0.75, r * 0.1, r * 0.8, r);
  ctx.closePath();
  ctx.fillStyle = '#123f3a'; ctx.fill();
  ctx.beginPath(); ctx.arc(0, -r * 0.28, r * 0.42, 0, Math.PI * 2);
  ctx.fillStyle = '#f2c99a'; ctx.fill();
  ctx.beginPath(); ctx.arc(0, -r * 0.52, r * 0.44, Math.PI * 1.05, Math.PI * 1.95);
  ctx.lineWidth = r * 0.22; ctx.strokeStyle = '#0d3a38'; ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.arc(side * r * 0.16, -r * 0.3, r * 0.055, 0, Math.PI * 2);
    ctx.fillStyle = '#241448'; ctx.fill();
  }
  ctx.beginPath(); ctx.arc(0, -r * 0.12, r * 0.16, 0.2 * Math.PI, 0.8 * Math.PI);
  ctx.lineWidth = 3; ctx.strokeStyle = '#8a5a33'; ctx.stroke();
  suitIcon(ctx, 'star', 0, r * 0.48, r * 0.24, '#ffc94d');
  ctx.restore();
  ctx.restore();
}

function topBar(ctx, g, hits, view) {
  ctx.fillStyle = 'rgba(8,6,20,0.72)';
  ctx.fillRect(0, 0, W, 54);
  ctx.fillStyle = 'rgba(255,201,77,0.75)';
  ctx.fillRect(0, 54, W, 2);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  suitIcon(ctx, 'star', 34, 27, 15, '#ffc94d');
  ctx.fillStyle = '#ffe9b0';
  ctx.font = `bold 21px ${SERIF}`;
  ctx.fillText('STARFORGE DUELS', 58, 28);

  ctx.font = `bold 17px ${SANS}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(`SCORE ${g.score}`, 470, 28);
  ctx.fillStyle = '#ffd97a';
  ctx.fillText(`GOLD ${g.gold}`, 610, 28);
  ctx.fillStyle = '#bfe9ff';
  ctx.fillText(g.screen === 'battle' ? `ROUND ${g.round}` : `WARDENS FELLED ${g.wins}`, 760, 28);

  // Warden progress pips
  for (let i = 0; i < WARDENS.length; i++) {
    const x = 920 + i * 34;
    const done = i < (g.wardenIndex % WARDENS.length) || g.ascension > 0;
    const current = i === (g.wardenIndex % WARDENS.length);
    ctx.beginPath(); ctx.arc(x, 27, current ? 13 : 10, 0, Math.PI * 2);
    ctx.fillStyle = done ? '#ffc94d' : 'rgba(255,255,255,0.14)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = SUITS[WARDENS[i].suit].color;
    ctx.stroke();
    suitIcon(ctx, WARDENS[i].suit, x, 27, 7, done ? '#3a2400' : SUITS[WARDENS[i].suit].color);
  }
  if (g.ascension > 0) {
    ctx.fillStyle = '#c084fc';
    ctx.font = `bold 15px ${SANS}`;
    ctx.fillText(`ASCENSION ${g.ascension}`, 1085, 28);
  }
  button(ctx, hits, 1188, 10, 80, 34, view.muted ? 'SOUND OFF' : 'SOUND ON', 'mute',
    { font: 12, hover: view.hoverAction === 'mute' });
}

function logPanel(ctx, g) {
  const x = 1012, y = 76, w = 248, h = 252;
  rr(ctx, x, y, w, h, 14);
  ctx.fillStyle = 'rgba(8,6,20,0.68)'; ctx.fill();
  ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,201,77,0.55)'; ctx.stroke();
  ctx.fillStyle = '#ffd97a';
  ctx.font = `bold 15px ${SANS}`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('DUEL LOG', x + 16, y + 24);
  ctx.fillStyle = 'rgba(255,201,77,0.4)';
  ctx.fillRect(x + 16, y + 38, w - 32, 1.5);
  const tones = { plain: '#d8d2e8', good: '#86efac', bad: '#fda4af', enemy: '#fcd34d', resonance: '#f0abfc' };
  ctx.font = `14px ${SANS}`;
  g.log.slice(-6).forEach((entry, i) => {
    ctx.fillStyle = tones[entry.tone] || tones.plain;
    wrapText(ctx, entry.text, x + 16, y + 58 + i * 32, w - 30, 16, 2);
  });
}

function intentBubble(ctx, g, time) {
  const e = g.enemy;
  const intent = e.intent;
  const x = 742, y = 118, w = 210, h = 104;
  const pulse = 1 + Math.sin(time / 300) * 0.02;
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.scale(pulse, pulse);
  ctx.translate(-w / 2, -h / 2);
  rr(ctx, 0, 0, w, h, 16);
  ctx.fillStyle = 'rgba(30,8,16,0.88)'; ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#fb7185'; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-16, h / 2);
  ctx.lineTo(2, h / 2 - 13); ctx.lineTo(2, h / 2 + 13);
  ctx.closePath();
  ctx.fillStyle = 'rgba(30,8,16,0.88)'; ctx.fill();
  ctx.fillStyle = '#fda4af';
  ctx.font = `bold 14px ${SANS}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('WARDEN INTENT', w / 2, 22);
  const icons = { attack: '⚔', defend: '⛨', charge: '✦', curse: '☾', mend: '✚' };
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 34px ${SANS}`;
  const value = intent.kind === 'attack' ? intent.value + e.charge : intent.value;
  ctx.fillText(`${icons[intent.kind]} ${INTENT_LABEL[intent.kind]} ${intent.kind === 'curse' ? '' : value}`, w / 2, 58);
  ctx.font = `13px ${SANS}`;
  ctx.fillStyle = '#fecdd3';
  const hints = {
    attack: 'Block it, or kill first.', defend: 'It will ward itself.',
    charge: 'Its next strike grows.', curse: '-1 Energy next round.', mend: 'It will heal itself.',
  };
  ctx.fillText(hints[intent.kind], w / 2, 86);
  ctx.restore();
}

function drawBattle(ctx, g, hits, view) {
  const e = g.enemy;
  const time = view.time;

  // Enemy hand, face down
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = `bold 13px ${SANS}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('WARDEN HAND', 560, 74);
  for (let i = 0; i < g.enemyHand; i++) {
    const t = g.enemyHand === 1 ? 0 : i / (g.enemyHand - 1) - 0.5;
    drawCardBack(ctx, 560 + t * 230, 128 + Math.abs(t) * 22, 56, t * 0.5, e.suit);
  }

  drawWarden(ctx, e, 560, 250, 94, time, view.enemyHurt);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 25px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.85)'; ctx.shadowBlur = 6;
  ctx.fillText(e.name, 560, 378);
  ctx.font = `italic 15px ${SERIF}`;
  ctx.fillStyle = SUITS[e.suit].pale;
  ctx.fillText(e.title, 560, 400);
  ctx.shadowBlur = 0;
  hpBar(ctx, 390, 412, 340, e.hp, e.maxHp, view.enemyHpShown, 'HP');

  let chipX = 390;
  const chips = [];
  if (e.block > 0) chips.push([`BLOCK ${e.block}`, '#7dd3fc']);
  if (e.burn > 0) chips.push([`BURN ${e.burn}`, '#fb923c']);
  if (e.poison > 0) chips.push([`POISON ${e.poison}`, '#4ade80']);
  if (e.charge > 0) chips.push([`CHARGED +${e.charge}`, '#f0abfc']);
  if (chips.length === 0) chips.push(['NO WARD — STRIKE NOW', '#fda4af']);
  for (const [text, color] of chips) chipX += chip(ctx, chipX, 446, text, color) + 8;

  intentBubble(ctx, g, time);
  logPanel(ctx, g);

  // Resonance meter under the intent bubble: suit counts this turn
  panel(ctx, 742, 238, 210, 112);
  ctx.fillStyle = '#ffd97a';
  ctx.font = `bold 13px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText('RESONANCE THIS TURN', 847, 258);
  Object.keys(SUITS).forEach((key, i) => {
    const x = 782 + i * 44;
    const count = g.suitCounts[key] || 0;
    const bonus = resonanceBonus(g, key);
    ctx.beginPath(); ctx.arc(x, 290, 18, 0, Math.PI * 2);
    ctx.fillStyle = count > 0 ? SUITS[key].deep : 'rgba(8,6,20,0.65)';
    ctx.fill();
    ctx.lineWidth = count > 0 ? 3 : 1.5;
    ctx.strokeStyle = SUITS[key].color; ctx.stroke();
    suitIcon(ctx, key, x, 290, 10, SUITS[key].color);
    ctx.fillStyle = bonus > 0 ? '#f0abfc' : '#ffffff';
    ctx.font = `bold 14px ${SANS}`;
    ctx.fillText(count > 0 ? `×${count}${bonus ? `+${bonus}` : ''}` : '—', x, 326);
  });

  // Player panel
  drawPlayerAvatar(ctx, 138, 452, 56, time, view.playerHurt);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 19px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.85)'; ctx.shadowBlur = 5;
  ctx.fillText('You, the Starforge Smith', 138, 528);
  ctx.shadowBlur = 0;
  hpBar(ctx, 28, 542, 220, g.player.hp, g.player.maxHp, view.playerHpShown, 'HP');
  let px = 28;
  if (g.player.block > 0) px += chip(ctx, px, 576, `BLOCK ${g.player.block}`, '#7dd3fc') + 8;
  if (g.player.thorns > 0) px += chip(ctx, px, 576, `THORNS ${g.player.thorns}`, '#4ade80') + 8;
  if (g.discount) chip(ctx, px, 576, 'NEXT CARD FREE', '#f0abfc');

  // Energy orbs
  ctx.fillStyle = '#bfe9ff';
  ctx.font = `bold 13px ${SANS}`;
  ctx.textAlign = 'left';
  ctx.fillText('ENERGY', 28, 622);
  for (let i = 0; i < Math.max(g.maxEnergy, g.energy); i++) {
    const x = 104 + i * 34;
    ctx.beginPath(); ctx.arc(x, 622, 14, 0, Math.PI * 2);
    const on = i < g.energy;
    const grad = ctx.createRadialGradient(x - 4, 617, 2, x, 622, 14);
    grad.addColorStop(0, on ? '#d8f4ff' : '#334155');
    grad.addColorStop(1, on ? '#0284c7' : '#111827');
    ctx.fillStyle = grad; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = on ? '#7dd3fc' : '#475569'; ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 17px ${SANS}`;
  ctx.fillText(`${g.energy} / ${g.maxEnergy}`, 104 + Math.max(g.maxEnergy, g.energy) * 34 + 4, 623);

  // Piles
  drawCardBack(ctx, 66, 664, 44, -0.08, 'star');
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 14px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText(`DECK ${g.drawPile.length}`, 66, 704);
  drawCardBack(ctx, 1214, 664, 44, 0.08, 'tide');
  ctx.fillText(`DISCARD ${g.discard.length}`, 1214, 704);

  // Hand of cards
  const n = g.hand.length;
  const spacing = n <= 5 ? 140 : 112;
  const startX = 640 - ((n - 1) * spacing) / 2;
  g.hand.forEach((card, i) => {
    const def = CARDS[card.id];
    const cost = cardCost(g, card);
    const playable = cost <= g.energy;
    const hover = view.hoverUid === card.uid;
    const dealT = clamp((time - card.born) / 380, 0, 1);
    const ease = 1 - Math.pow(1 - dealT, 3);
    const denyShake = view.deniedUid === card.uid
      ? Math.sin(time / 22) * 6 * Math.max(0, 1 - (time - view.deniedAt) / 420) : 0;
    const x = lerp(66, startX + i * spacing, ease) + denyShake;
    const baseY = 604 + Math.abs(i - (n - 1) / 2) * 6;
    const y = lerp(664, hover ? baseY - 52 : baseY, ease);
    const rot = (i - (n - 1) / 2) * 0.045 * (hover ? 0.25 : 1);
    drawCard(ctx, card.id, x, y, 148, rot, {
      hover, cost, dim: !playable,
      glow: playable && (resonanceBonus(g, def.suit) > 0 || hover),
    });
    // Hotkey badge
    ctx.beginPath(); ctx.arc(x - 62, y + 88, 13, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(8,6,20,0.85)'; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = '#ffc94d'; ctx.stroke();
    ctx.fillStyle = '#ffe9b0';
    ctx.font = `bold 14px ${SANS}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(i + 1), x - 62, y + 89);
    hits.push({ x: x - 74, y: y - 104, w: 148, h: 208, action: 'card', data: i, uid: card.uid });
  });

  const busy = time < g.busyUntil;
  button(ctx, hits, 1006, 548, 220, 62, busy ? 'WARDEN ACTS…' : 'END TURN ▸', 'endTurn',
    { primary: !busy, font: 21, hover: view.hoverAction === 'endTurn' });
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = `13px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText('Click a card or press 1–8 · Space ends turn', 1116, 632);
  ctx.fillText('Same suit twice = Resonance bonus', 1116, 652);
}

function panel(ctx, x, y, w, h) {
  rr(ctx, x, y, w, h, 16);
  ctx.fillStyle = 'rgba(8,6,20,0.88)'; ctx.fill();
  ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,201,77,0.55)'; ctx.stroke();
}

function drawTitle(ctx, g, hits, view) {
  const time = view.time;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  suitIcon(ctx, 'star', 640, 108, 30, '#ffc94d');
  ctx.shadowColor = 'rgba(255,170,60,0.65)'; ctx.shadowBlur = 26;
  ctx.fillStyle = '#fff3cf';
  ctx.font = `bold 76px ${SERIF}`;
  ctx.fillText('STARFORGE DUELS', 640, 176);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fcd9a8';
  ctx.font = `italic 22px ${SERIF}`;
  ctx.fillText('A card battler of resonance, readable intents, and nerve', 640, 222);

  // Hero fan of real cards
  const heroes = ['bramble_wall', 'pyre_burst', 'starfall', 'moonwell', 'mirror_sigil'];
  heroes.forEach((id, i) => {
    const t = i - 2;
    const bob = Math.sin(time / 700 + i * 1.3) * 6;
    drawCard(ctx, id, 640 + t * 128, 404 + Math.abs(t) * 18 + bob, 150, t * 0.1, { glow: i === 2 });
  });

  // How to duel
  panel(ctx, 36, 286, 252, 252);
  ctx.fillStyle = '#ffd97a';
  ctx.font = `bold 17px ${SANS}`;
  ctx.textAlign = 'left';
  ctx.fillText('HOW TO DUEL', 56, 316);
  ctx.font = `15px ${SANS}`;
  ctx.fillStyle = '#e8e2f5';
  const lines = [
    '1. Read the warden Intent:',
    '    strike, ward, hex, mend.',
    '2. Spend Energy on cards.',
    '    Same suit twice builds',
    '    Resonance: +3, then +6.',
    '3. Fell the warden, draft a',
    '    new card, climb higher.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 56, 348 + i * 25));

  // Wardens await
  panel(ctx, 992, 286, 252, 252);
  ctx.fillStyle = '#ffd97a';
  ctx.font = `bold 17px ${SANS}`;
  ctx.fillText('WARDENS AWAIT', 1012, 316);
  WARDENS.forEach((w, i) => {
    const y = 352 + i * 46;
    suitIcon(ctx, w.suit, 1030, y, 13, SUITS[w.suit].color);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 15px ${SANS}`;
    ctx.fillText(w.name, 1052, y - 8);
    ctx.fillStyle = '#b8b0d0';
    ctx.font = `13px ${SANS}`;
    ctx.fillText(`${SUITS[w.suit].name} warden · ${w.hp} HP`, 1052, y + 12);
  });

  button(ctx, hits, 490, 592, 300, 68, '⚔  BEGIN THE DUEL', 'start',
    { primary: true, font: 24, hover: view.hoverAction === 'start' });
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = `14px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText('Mouse or keys 1–8 to play cards · Space ends turn · M mutes', 640, 692);
}

function statRow(ctx, g, y) {
  const stats = [
    ['SCORE', g.score], ['WARDENS FELLED', g.wins], ['CARDS PLAYED', g.cardsPlayed],
    ['DAMAGE DEALT', g.stats.damage], ['BEST RESONANCE', `×${Math.max(1, g.bestResonance)}`],
    ['GOLD', g.gold],
  ];
  stats.forEach(([label, value], i) => {
    const x = 250 + i * 156;
    panel(ctx, x - 70, y, 140, 74);
    ctx.fillStyle = '#ffd97a';
    ctx.font = `bold 12px ${SANS}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y + 20);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 28px ${SANS}`;
    ctx.fillText(String(value), x, y + 50);
  });
}

function drawVictory(ctx, g, hits, view) {
  const time = view.time;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(255,201,77,0.8)'; ctx.shadowBlur = 30;
  ctx.fillStyle = '#fff3cf';
  ctx.font = `bold 72px ${SERIF}`;
  ctx.fillText('VICTORY!', 640, 128);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fcd9a8';
  ctx.font = `italic 21px ${SERIF}`;
  ctx.fillText(`${g.enemy.name} falls — the forge door swings open`, 640, 176);
  statRow(ctx, g, 206);

  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 22px ${SANS}`;
  ctx.fillText('DRAFT ONE CARD FOR THE NEXT WARDEN', 640, 322);
  g.draft.forEach((id, i) => {
    const x = 400 + i * 240;
    const hover = view.hoverDraft === i;
    const bob = Math.sin(time / 650 + i * 1.7) * 5;
    drawCard(ctx, id, x, 478 + bob - (hover ? 14 : 0), 186, 0, { hover, glow: true });
    hits.push({ x: x - 93, y: 478 - 130, w: 186, h: 260, action: 'draft', data: i });
  });
  button(ctx, hits, 1030, 620, 210, 52, 'SKIP · +25 GOLD', 'draftSkip',
    { font: 16, hover: view.hoverAction === 'draftSkip' });
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = `14px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText('You mend 40% HP and gain +4 max HP', 640, 692);
}

function drawDefeat(ctx, g, hits, view) {
  const time = view.time;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  // Cracked star
  ctx.save();
  ctx.translate(640, 190);
  ctx.rotate(Math.sin(time / 1400) * 0.04);
  suitIcon(ctx, 'star', 0, 0, 74, '#7f1d2d');
  suitIcon(ctx, 'star', 0, 0, 58, '#3a0d18');
  ctx.strokeStyle = '#fda4af';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-8, -70); ctx.lineTo(10, -28); ctx.lineTo(-14, 6); ctx.lineTo(8, 44); ctx.lineTo(-4, 72);
  ctx.stroke();
  ctx.restore();

  ctx.shadowColor = 'rgba(255,60,60,0.6)'; ctx.shadowBlur = 24;
  ctx.fillStyle = '#ffe4e6';
  ctx.font = `bold 72px ${SERIF}`;
  ctx.fillText('THE FORGE GOES DARK', 640, 318);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fda4af';
  ctx.font = `italic 21px ${SERIF}`;
  ctx.fillText(`${g.enemy.name} keeps the door — this time`, 640, 364);
  statRow(ctx, g, 402);
  button(ctx, hits, 430, 540, 280, 64, '↻  DUEL AGAIN', 'restart',
    { primary: true, font: 23, hover: view.hoverAction === 'restart' });
  button(ctx, hits, 740, 540, 200, 64, 'TITLE', 'title',
    { font: 20, hover: view.hoverAction === 'title' });
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = `14px ${SANS}`;
  ctx.fillText('Tip: a second card of the same suit strikes with Resonance +3', 640, 650);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  return {
    hits: [],
    draw(g, view) {
      this.hits = [];
      ctx.save();
      if (view.shake > 0) {
        ctx.translate((Math.random() - 0.5) * view.shake, (Math.random() - 0.5) * view.shake);
      }
      background(ctx, view.time, g.screen === 'defeat' ? 'defeat' : 'normal');
      if (g.screen === 'title') drawTitle(ctx, g, this.hits, view);
      else if (g.screen === 'battle') drawBattle(ctx, g, this.hits, view);
      else if (g.screen === 'victory') drawVictory(ctx, g, this.hits, view);
      else if (g.screen === 'defeat') drawDefeat(ctx, g, this.hits, view);
      topBar(ctx, g, this.hits, view);

      // Played-card ghost flying to the warden
      if (view.ghost) {
        const t = clamp((view.time - view.ghost.at) / 520, 0, 1);
        const x = lerp(view.ghost.x, 560, t);
        const y = lerp(view.ghost.y, 270, t) - Math.sin(t * Math.PI) * 90;
        ctx.globalAlpha = 1 - t * 0.55;
        drawCard(ctx, view.ghost.id, x, y, lerp(148, 92, t), t * 0.5, { glow: true });
        ctx.globalAlpha = 1;
      }

      // Particles
      for (const p of view.particles) {
        ctx.globalAlpha = clamp(p.life, 0, 1);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Floating combat text
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const f of view.floaters) {
        ctx.globalAlpha = clamp(f.life, 0, 1);
        ctx.font = `bold ${f.size}px ${SANS}`;
        ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 6;
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
      }
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;

      // Round banner
      if (view.banner) {
        const age = view.time - view.banner.at;
        const alpha = age < 160 ? age / 160 : clamp(1 - (age - 750) / 350, 0, 1);
        ctx.globalAlpha = alpha;
        ctx.font = `bold 64px ${SERIF}`;
        ctx.fillStyle = '#fff3cf';
        ctx.shadowColor = 'rgba(255,170,60,0.9)'; ctx.shadowBlur = 28;
        ctx.fillText(view.banner.text, 640, 330);
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
      }
      ctx.restore();
    },
  };
}
