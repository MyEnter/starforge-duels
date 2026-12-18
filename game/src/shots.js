// Deterministic screenshot states (?shot=cover|battle|victory|defeat):
// real game states, arranged at their most readable moment.
import { startDuel, log } from './state.js';

let uid = 9000;
function card(id) { return { uid: uid++, id, born: 0 }; }
function pile(n) { return Array.from({ length: n }, () => card('ember_slash')); }

export function applyShot(g, shot) {
  if (shot === 'cover' || shot === 'start') {
    g.screen = 'title';
    return;
  }
  if (shot === 'battle' || shot === 'play') {
    g.wardenIndex = 1;
    g.wins = 1;
    startDuel(g);
    g.round = 3;
    g.score = 1840;
    g.gold = 85;
    g.player.hp = 23; g.player.maxHp = 36; g.player.block = 6; g.player.thorns = 3;
    g.enemy.hp = 18; g.enemy.block = 4; g.enemy.poison = 3; g.enemy.burn = 2;
    g.enemy.intent = { kind: 'attack', value: 12 };
    g.enemyHand = 4;
    g.energy = 2; g.maxEnergy = 3;
    g.suitCounts = { ember: 1 };
    g.hand = ['ember_slash', 'pyre_burst', 'tide_aegis', 'thorn_volley', 'starfall'].map(card);
    g.drawPile = pile(6);
    g.discard = pile(4);
    g.log = [];
    log(g, 'Kindled Spark: +1 Energy, draw 1.', 'plain');
    log(g, 'Resonance is lit for Ember (+3).', 'resonance');
    log(g, 'Venom and burn tick for 5.', 'good');
    log(g, 'Sister Mirelle will STRIKE 12.', 'enemy');
    log(g, 'Your Block 6 + Thorns 3 stand ready.', 'good');
    g.fx = [];
    return;
  }
  if (shot === 'victory') {
    g.wardenIndex = 1;
    startDuel(g);
    g.enemy.hp = 0;
    g.wins = 2;
    g.score = 3260;
    g.gold = 140;
    g.cardsPlayed = 21;
    g.bestResonance = 3;
    g.stats.damage = 96;
    g.player.hp = 24; g.player.maxHp = 36;
    g.draft = ['starfall', 'bramble_wall', 'mirror_sigil'];
    g.screen = 'victory';
    g.fx = [];
    return;
  }
  if (shot === 'defeat' || shot === 'end') {
    g.wardenIndex = 2;
    startDuel(g);
    g.player.hp = 0;
    g.wins = 2;
    g.score = 2410;
    g.gold = 115;
    g.cardsPlayed = 27;
    g.bestResonance = 2;
    g.stats.damage = 121;
    g.screen = 'defeat';
    g.fx = [];
  }
}
