// The duel engine: decks, hands, energy, Resonance combos, telegraphed
// warden intents, drafting between wardens, and score. Pure logic — the
// renderer reads this state and the fx queue the engine emits.
import { CARDS, STARTER_DECK, DRAFT_POOL, WARDENS } from './config.js';
import { makeRng, shuffle, clamp } from './random.js';

let uid = 1;
function instance(id) { return { uid: uid++, id, born: performance.now() }; }

export function newRun(seed) {
  const rng = makeRng(seed);
  const g = {
    screen: 'title', seed, rng,
    deck: STARTER_DECK.slice(), wardenIndex: 0, ascension: 0,
    player: { hp: 32, maxHp: 32, block: 0, thorns: 0 },
    enemy: null, hand: [], drawPile: [], discard: [], exhaust: [],
    energy: 3, maxEnergy: 3, round: 1, suitCounts: {}, discount: false,
    score: 0, gold: 0, cardsPlayed: 0, bestResonance: 0, wins: 0,
    log: [], fx: [], draft: [], busyUntil: 0, enemyHand: 5,
    stats: { damage: 0, blocked: 0, healed: 0 },
  };
  return g;
}

export function log(g, text, tone) {
  g.log.push({ text, tone: tone || 'plain' });
  if (g.log.length > 7) g.log.shift();
}

export function startDuel(g) {
  const base = WARDENS[g.wardenIndex % WARDENS.length];
  const scale = 1 + g.ascension * 0.35;
  g.enemy = {
    name: base.name, title: base.title, suit: base.suit,
    hp: Math.round(base.hp * scale), maxHp: Math.round(base.hp * scale),
    block: 0, burn: 0, poison: 0, charge: 0, pattern: base.pattern, step: 0,
    intent: null,
  };
  g.drawPile = shuffle(g.rng, g.deck.map(instance));
  g.discard = []; g.exhaust = []; g.hand = [];
  g.round = 1; g.maxEnergy = 3; g.enemyHand = 5;
  g.player.block = 0; g.player.thorns = 0;
  nextIntent(g);
  beginPlayerTurn(g, true);
  g.screen = 'battle';
  log(g, `${base.name} bars the forge door.`, 'enemy');
  log(g, 'Read its Intent, then strike.', 'plain');
}

function nextIntent(g) {
  const e = g.enemy;
  e.intent = e.pattern[e.step % e.pattern.length];
  e.step++;
}

export function drawCards(g, n) {
  for (let i = 0; i < n; i++) {
    if (g.hand.length >= 8) return;
    if (g.drawPile.length === 0) {
      if (g.discard.length === 0) return;
      g.drawPile = shuffle(g.rng, g.discard);
      g.discard = [];
      log(g, 'Discard shuffled back into the deck.', 'plain');
    }
    const card = g.drawPile.pop();
    card.born = performance.now() + i * 90;
    g.hand.push(card);
  }
}

function beginPlayerTurn(g, first) {
  g.energy = g.maxEnergy;
  g.suitCounts = {};
  g.discount = false;
  g.player.block = first ? g.player.block : 0;
  drawCards(g, 5);
  g.fx.push({ kind: 'banner', text: first ? 'DUEL!' : `ROUND ${g.round}`, at: performance.now() });
}

export function cardCost(g, card) {
  if (g.discount) return 0;
  return CARDS[card.id].cost;
}

export function resonanceBonus(g, suit) {
  const played = g.suitCounts[suit] || 0;
  return played === 0 ? 0 : Math.min(6, played * 3);
}

function damageEnemy(g, amount, source) {
  const e = g.enemy;
  const blocked = Math.min(e.block, amount);
  e.block -= blocked;
  const dealt = amount - blocked;
  e.hp -= dealt;
  g.stats.damage += dealt;
  g.score += dealt * 10;
  g.fx.push({ kind: 'hit', target: 'enemy', amount: dealt, blocked, source });
  if (dealt > 0) log(g, `${source} hits for ${dealt}.`, 'good');
  else log(g, `${source} is warded off.`, 'plain');
}

function damagePlayer(g, amount, source) {
  const p = g.player;
  const blocked = Math.min(p.block, amount);
  p.block -= blocked;
  const dealt = amount - blocked;
  p.hp -= dealt;
  g.stats.blocked += blocked;
  g.fx.push({ kind: 'hit', target: 'player', amount: dealt, blocked, source });
  log(g, dealt > 0 ? `${source} wounds you for ${dealt}.` : `${source} breaks on your ward.`,
    dealt > 0 ? 'bad' : 'good');
  if (p.thorns > 0 && dealt + blocked > 0 && g.enemy.hp > 0) {
    g.enemy.hp -= p.thorns;
    g.fx.push({ kind: 'hit', target: 'enemy', amount: p.thorns, blocked: 0, source: 'Thorns' });
    log(g, `Thorns bite back for ${p.thorns}.`, 'good');
  }
}

// Returns true when the card was played.
export function playCard(g, handIndex) {
  if (g.screen !== 'battle' || performance.now() < g.busyUntil) return false;
  const card = g.hand[handIndex];
  if (!card) return false;
  const def = CARDS[card.id];
  const cost = cardCost(g, card);
  if (cost > g.energy) {
    g.fx.push({ kind: 'denied', uid: card.uid });
    log(g, 'Not enough Energy for that card.', 'bad');
    return false;
  }
  g.energy -= cost;
  g.discount = false;
  g.hand.splice(handIndex, 1);
  g.cardsPlayed++;

  const bonus = resonanceBonus(g, def.suit);
  g.suitCounts[def.suit] = (g.suitCounts[def.suit] || 0) + 1;
  if (bonus > 0) {
    g.bestResonance = Math.max(g.bestResonance, g.suitCounts[def.suit]);
    g.score += bonus * 25;
    g.fx.push({ kind: 'resonance', suit: def.suit, bonus });
    log(g, `Resonance! ${def.name} burns +${bonus} brighter.`, 'resonance');
  }
  g.fx.push({ kind: 'played', id: card.id, uid: card.uid });

  const fx = def.fx;
  const hits = fx.hits || 1;
  for (let h = 0; h < hits; h++) {
    if (fx.dmg) damageEnemy(g, fx.dmg + bonus, def.name);
  }
  if (fx.block) {
    g.player.block += fx.block + bonus;
    g.fx.push({ kind: 'block', amount: fx.block + bonus });
    log(g, `You gain ${fx.block + bonus} Block.`, 'good');
  }
  if (fx.heal) {
    const healed = Math.min(g.player.maxHp - g.player.hp, fx.heal + bonus);
    g.player.hp += healed;
    g.stats.healed += healed;
    g.fx.push({ kind: 'heal', amount: healed });
    log(g, `Moonlight mends ${healed} HP.`, 'good');
  }
  if (fx.burn) { g.enemy.burn += fx.burn + Math.floor(bonus / 2); log(g, `Burn ${g.enemy.burn} clings to the warden.`, 'good'); }
  if (fx.poison) { g.enemy.poison += fx.poison + Math.floor(bonus / 2); log(g, `Poison ${g.enemy.poison} seeps in.`, 'good'); }
  if (fx.thorns) { g.player.thorns += fx.thorns; log(g, `Thorns ${g.player.thorns} guard you.`, 'good'); }
  if (fx.energy) g.energy += fx.energy;
  if (fx.discount) { g.discount = true; log(g, 'Your next card costs 0.', 'resonance'); }
  if (fx.draw) drawCards(g, fx.draw);

  if (fx.exhaust) g.exhaust.push(card); else g.discard.push(card);
  checkDuelEnd(g);
  return true;
}

export function endTurn(g) {
  if (g.screen !== 'battle' || performance.now() < g.busyUntil) return;
  g.discard.push(...g.hand);
  g.hand = [];
  g.busyUntil = performance.now() + 1150;
  g.fx.push({ kind: 'enemyTurn' });

  const e = g.enemy;
  // Damage over time ticks before the warden acts.
  const dot = e.burn + e.poison;
  if (dot > 0) {
    e.hp -= dot;
    g.score += dot * 10;
    g.fx.push({ kind: 'dot', amount: dot, burn: e.burn, poison: e.poison });
    log(g, `Burn and venom deal ${dot}.`, 'good');
    e.burn = Math.max(0, e.burn - 1);
    e.poison = Math.max(0, e.poison - 1);
    if (checkDuelEnd(g)) return;
  }

  e.block = 0;
  const intent = e.intent;
  const scale = 1 + g.ascension * 0.2;
  if (intent.kind === 'attack') {
    damagePlayer(g, Math.round(intent.value * scale) + e.charge, e.name);
    e.charge = 0;
  } else if (intent.kind === 'defend') {
    e.block += intent.value;
    g.fx.push({ kind: 'enemyBlock', amount: intent.value });
    log(g, `${e.name} raises a ward of ${intent.value}.`, 'enemy');
  } else if (intent.kind === 'charge') {
    e.charge += intent.value;
    g.fx.push({ kind: 'charge', amount: intent.value });
    log(g, `${e.name} gathers power (+${intent.value}).`, 'enemy');
  } else if (intent.kind === 'curse') {
    g.maxEnergy = Math.max(2, g.maxEnergy - 0); // hex bites this turn only, below
    g.hexed = true;
    g.fx.push({ kind: 'curse' });
    log(g, 'A hex dims your forge: -1 Energy next round.', 'bad');
  } else if (intent.kind === 'mend') {
    const healed = Math.min(e.maxHp - e.hp, intent.value);
    e.hp += healed;
    g.fx.push({ kind: 'enemyHeal', amount: healed });
    log(g, `${e.name} mends ${healed} HP.`, 'enemy');
  }
  g.enemyHand = 3 + Math.floor(g.rng() * 4);
  if (checkDuelEnd(g)) return;

  nextIntent(g);
  g.round++;
  beginPlayerTurn(g, false);
  if (g.hexed) { g.energy = Math.max(0, g.energy - 1); g.hexed = false; }
  g.fx.push({ kind: 'yourTurn' });
}

export function checkDuelEnd(g) {
  if (g.screen !== 'battle') return false;
  if (g.enemy.hp <= 0) {
    g.wins++;
    const bonus = 300 + g.player.hp * 15 + Math.max(0, 8 - g.round) * 50;
    g.score += bonus;
    g.gold += 40 + g.wardenIndex * 15;
    g.draft = shuffle(g.rng, DRAFT_POOL).slice(0, 3);
    g.screen = 'victory';
    g.fx.push({ kind: 'win', bonus });
    log(g, `${g.enemy.name} falls. +${bonus} score.`, 'resonance');
    return true;
  }
  if (g.player.hp <= 0) {
    g.player.hp = 0;
    g.screen = 'defeat';
    g.fx.push({ kind: 'lose' });
    return true;
  }
  return false;
}

// After a victory: take one drafted card (or skip for gold), mend, ascend.
export function claimDraft(g, choice) {
  if (g.screen !== 'victory') return;
  if (choice >= 0 && g.draft[choice]) {
    g.deck.push(g.draft[choice]);
    log(g, `${CARDS[g.draft[choice]].name} joins your deck.`, 'resonance');
  } else {
    g.gold += 25;
    log(g, 'You take 25 gold instead.', 'plain');
  }
  g.player.maxHp += 4;
  const mend = Math.round(g.player.maxHp * 0.4);
  g.player.hp = clamp(g.player.hp + mend, 1, g.player.maxHp);
  g.wardenIndex++;
  if (g.wardenIndex % WARDENS.length === 0) g.ascension++;
  startDuel(g);
}

export function restartRun(g) {
  const fresh = newRun((g.seed * 1103515245 + 12345) >>> 0);
  Object.assign(g, fresh);
  startDuel(g);
}
