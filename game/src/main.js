// Starforge Duels — wiring: game state, renderer, input, effects and sound.
import { SUITS } from './config.js';
import { newRun, startDuel, playCard, endTurn, claimDraft, restartRun } from './state.js';
import { createRenderer } from './render.js';
import { attachInput } from './input.js';
import { applyShot } from './shots.js';
import { sfx, startMusic, toggleMute, isMuted } from './audio.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 20261218);
const shot = params.get('shot');

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);
const g = newRun(seed);

const view = {
  time: performance.now(), mouse: { x: -99, y: -99 },
  hoverUid: null, hoverAction: null, hoverDraft: null,
  floaters: [], particles: [], shake: 0, banner: null, ghost: null,
  enemyHurt: 0, playerHurt: 0, deniedUid: null, deniedAt: 0,
  enemyHpShown: 1, playerHpShown: g.player.hp, muted: false,
};
let pendingGhostPos = { x: 640, y: 600 };
let audioStarted = false;

function ensureAudio() {
  if (!audioStarted) { audioStarted = true; startMusic(); }
}

function floater(text, x, y, color, size) {
  view.floaters.push({ text, x, y, color, size: size || 30, life: 1, vy: -0.055 });
}

function burst(x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.4 + Math.random()) * (speed || 2.6);
    view.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.2,
      r: 2 + Math.random() * 3.5, color, life: 1,
    });
  }
}

// Translate engine events into sound, floating text and particles.
function processFx() {
  for (const fx of g.fx.splice(0)) {
    if (fx.kind === 'banner') {
      view.banner = { text: fx.text, at: view.time };
    } else if (fx.kind === 'played') {
      view.ghost = { id: fx.id, at: view.time, x: pendingGhostPos.x, y: pendingGhostPos.y };
      sfx.play();
    } else if (fx.kind === 'hit' && fx.target === 'enemy') {
      view.enemyHurt = 1;
      view.shake = Math.max(view.shake, fx.amount > 9 ? 9 : 5);
      floater(fx.amount > 0 ? `-${fx.amount}` : 'WARDED', 560, 205,
        fx.amount > 0 ? '#fda4af' : '#7dd3fc', fx.amount > 9 ? 44 : 34);
      if (fx.blocked > 0) floater(`blocked ${fx.blocked}`, 560, 248, '#7dd3fc', 20);
      burst(560, 260, '#ffb37a', 16);
      sfx.hit();
    } else if (fx.kind === 'hit' && fx.target === 'player') {
      view.playerHurt = 1;
      view.shake = Math.max(view.shake, fx.amount > 0 ? 8 : 3);
      floater(fx.amount > 0 ? `-${fx.amount}` : 'BLOCKED!', 138, 372,
        fx.amount > 0 ? '#fb7185' : '#7dd3fc', 36);
      burst(138, 440, fx.amount > 0 ? '#fb7185' : '#7dd3fc', 14);
      if (fx.amount > 0) sfx.hurt(); else sfx.block();
    } else if (fx.kind === 'block') {
      floater(`+${fx.amount} BLOCK`, 138, 372, '#7dd3fc', 28);
      burst(138, 440, '#7dd3fc', 12, 1.8);
      sfx.block();
    } else if (fx.kind === 'heal') {
      floater(`+${fx.amount} HP`, 138, 372, '#86efac', 32);
      burst(138, 440, '#86efac', 16, 1.6);
      sfx.heal();
    } else if (fx.kind === 'resonance') {
      floater(`RESONANCE +${fx.bonus}`, 640, 470, SUITS[fx.suit].color, 36);
      burst(640, 500, SUITS[fx.suit].color, 22, 3.2);
      sfx.resonance();
    } else if (fx.kind === 'dot') {
      floater(`-${fx.amount} burn/venom`, 560, 205, '#a3e635', 30);
      burst(560, 270, '#a3e635', 14, 2);
      sfx.poison();
    } else if (fx.kind === 'enemyBlock') {
      floater(`+${fx.amount} WARD`, 560, 205, '#7dd3fc', 28);
      sfx.block();
    } else if (fx.kind === 'enemyHeal') {
      floater(`+${fx.amount} HP`, 560, 205, '#86efac', 30);
      sfx.heal();
    } else if (fx.kind === 'charge') {
      floater(`CHARGING +${fx.amount}`, 560, 205, '#f0abfc', 30);
      burst(560, 260, '#f0abfc', 18, 2.4);
      sfx.resonance();
    } else if (fx.kind === 'curse') {
      floater('HEXED: -1 ENERGY', 138, 372, '#c084fc', 26);
      sfx.poison();
    } else if (fx.kind === 'denied') {
      view.deniedUid = fx.uid;
      view.deniedAt = view.time;
      sfx.click();
    } else if (fx.kind === 'enemyTurn') {
      view.banner = { text: "WARDEN'S MOVE", at: view.time };
    } else if (fx.kind === 'yourTurn') {
      sfx.turn();
      sfx.draw();
    } else if (fx.kind === 'win') {
      burst(640, 300, '#ffc94d', 70, 4.5);
      burst(440, 380, '#ff6a3d', 40, 3.6);
      burst(840, 380, '#35b6ff', 40, 3.6);
      sfx.win();
    } else if (fx.kind === 'lose') {
      view.shake = 12;
      sfx.lose();
    }
  }
}

function hitAt(pos) {
  for (let i = renderer.hits.length - 1; i >= 0; i--) {
    const h = renderer.hits[i];
    if (pos.x >= h.x && pos.x <= h.x + h.w && pos.y >= h.y && pos.y <= h.y + h.h) return h;
  }
  return null;
}

function doAction(hit) {
  if (!hit) return;
  ensureAudio();
  if (hit.action === 'start') { sfx.click(); startDuel(g); }
  else if (hit.action === 'card') {
    pendingGhostPos = { x: hit.x + hit.w / 2, y: hit.y + hit.h / 2 };
    playCard(g, hit.data);
  } else if (hit.action === 'endTurn') { sfx.click(); endTurn(g); }
  else if (hit.action === 'draft') { sfx.resonance(); claimDraft(g, hit.data); }
  else if (hit.action === 'draftSkip') { sfx.click(); claimDraft(g, -1); }
  else if (hit.action === 'restart') { sfx.click(); restartRun(g); }
  else if (hit.action === 'title') { sfx.click(); g.screen = 'title'; }
  else if (hit.action === 'mute') { view.muted = toggleMute(); }
}

attachInput(canvas, {
  move(pos) {
    view.mouse = pos;
    const hit = hitAt(pos);
    view.hoverUid = hit && hit.action === 'card' ? hit.uid : null;
    view.hoverDraft = hit && hit.action === 'draft' ? hit.data : null;
    view.hoverAction = hit ? hit.action : null;
    canvas.style.cursor = hit ? 'pointer' : 'default';
  },
  click(pos) { doAction(hitAt(pos)); },
  key(k) {
    ensureAudio();
    if (k === 'm' || k === 'M') { view.muted = toggleMute(); return; }
    if (g.screen === 'title' && (k === 'Enter' || k === ' ')) { startDuel(g); return; }
    if (g.screen === 'defeat' && (k === 'Enter' || k === 'r' || k === 'R')) { restartRun(g); return; }
    if (g.screen === 'victory' && ['1', '2', '3'].includes(k)) { claimDraft(g, Number(k) - 1); return; }
    if (g.screen !== 'battle') return;
    if (k === ' ' || k === 'Enter') { endTurn(g); return; }
    const n = Number(k);
    if (n >= 1 && n <= g.hand.length) {
      pendingGhostPos = { x: 640, y: 600 };
      playCard(g, n - 1);
    }
  },
});

if (shot) applyShot(g, shot);
view.enemyHpShown = g.enemy ? g.enemy.hp : 1;
view.playerHpShown = g.player.hp;
window.__starforge = g;

let last = performance.now();
function frame(now) {
  const dt = Math.min(50, now - last);
  last = now;
  view.time = now;
  processFx();

  // Smooth HP bars toward the truth
  if (g.enemy) view.enemyHpShown += (g.enemy.hp - view.enemyHpShown) * Math.min(1, dt / 160);
  view.playerHpShown += (g.player.hp - view.playerHpShown) * Math.min(1, dt / 160);
  view.enemyHurt = Math.max(0, view.enemyHurt - dt / 420);
  view.playerHurt = Math.max(0, view.playerHurt - dt / 420);
  view.shake = Math.max(0, view.shake - dt / 28);
  if (view.banner && now - view.banner.at > 1150) view.banner = null;
  if (view.ghost && now - view.ghost.at > 540) view.ghost = null;

  for (const f of view.floaters) { f.y += f.vy * dt; f.life -= dt / 1250; }
  view.floaters = view.floaters.filter((f) => f.life > 0);
  for (const p of view.particles) {
    p.x += p.vx * dt / 16; p.y += p.vy * dt / 16;
    p.vy += 0.045 * dt / 16; p.life -= dt / 900;
  }
  view.particles = view.particles.filter((p) => p.life > 0);
  // Drifting forge embers
  if (!shot && Math.random() < 0.25) {
    view.particles.push({
      x: 200 + Math.random() * 880, y: 700, vx: (Math.random() - 0.5) * 0.5,
      vy: -0.7 - Math.random(), r: 1.6 + Math.random() * 2,
      color: Math.random() < 0.6 ? '#ffb37a' : '#ffc94d', life: 1.6,
    });
  }

  renderer.draw(g, view);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
