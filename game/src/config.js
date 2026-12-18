// Starforge Duels — suits, cards and wardens.
// Four suits, each with its own colour, shape and temper. Playing two or
// more cards of one suit in a turn builds Resonance, which strengthens
// every later card of that suit.

export const SUITS = {
  ember: { name: 'Ember', color: '#ff6a3d', deep: '#8f2410', pale: '#ffd9c4', shape: 'flame' },
  tide:  { name: 'Tide',  color: '#35b6ff', deep: '#0d4d7a', pale: '#d2efff', shape: 'drop' },
  thorn: { name: 'Thorn', color: '#4ade80', deep: '#14532d', pale: '#dcfce7', shape: 'leaf' },
  star:  { name: 'Star',  color: '#ffc94d', deep: '#8a5a00', pale: '#fff3cf', shape: 'star' },
};

// fx keys understood by the engine: dmg, hits, block, heal, draw, energy,
// burn, poison, thorns, discount, exhaust.
export const CARDS = {
  ember_slash: { name: 'Ember Slash', suit: 'ember', cost: 1, kind: 'Attack', rarity: 'common',
    text: 'Deal 7 damage.', fx: { dmg: 7 } },
  pyre_burst: { name: 'Pyre Burst', suit: 'ember', cost: 2, kind: 'Attack', rarity: 'rare',
    text: 'Deal 12 damage. Apply 2 Burn.', fx: { dmg: 12, burn: 2 } },
  kindled_spark: { name: 'Kindled Spark', suit: 'ember', cost: 0, kind: 'Skill', rarity: 'common',
    text: 'Gain 1 Energy. Draw 1 card.', fx: { energy: 1, draw: 1 } },
  tide_aegis: { name: 'Tide Aegis', suit: 'tide', cost: 1, kind: 'Skill', rarity: 'common',
    text: 'Gain 9 Block.', fx: { block: 9 } },
  riptide: { name: 'Riptide', suit: 'tide', cost: 1, kind: 'Attack', rarity: 'common',
    text: 'Deal 5 damage. Draw 1 card.', fx: { dmg: 5, draw: 1 } },
  moonwell: { name: 'Moonwell', suit: 'tide', cost: 2, kind: 'Skill', rarity: 'rare',
    text: 'Heal 8. Draw 1 card.', fx: { heal: 8, draw: 1 } },
  thorn_volley: { name: 'Thorn Volley', suit: 'thorn', cost: 1, kind: 'Attack', rarity: 'common',
    text: 'Deal 4 damage twice.', fx: { dmg: 4, hits: 2 } },
  venom_bloom: { name: 'Venom Bloom', suit: 'thorn', cost: 1, kind: 'Skill', rarity: 'common',
    text: 'Apply 4 Poison.', fx: { poison: 4 } },
  bramble_wall: { name: 'Bramble Wall', suit: 'thorn', cost: 2, kind: 'Skill', rarity: 'rare',
    text: 'Gain 14 Block and 3 Thorns.', fx: { block: 14, thorns: 3 } },
  starfall: { name: 'Starfall', suit: 'star', cost: 3, kind: 'Attack', rarity: 'epic',
    text: 'Deal 18 damage.', fx: { dmg: 18 } },
  fates_draw: { name: "Fate's Draw", suit: 'star', cost: 0, kind: 'Skill', rarity: 'rare',
    text: 'Draw 2 cards. Exhaust.', fx: { draw: 2, exhaust: true } },
  mirror_sigil: { name: 'Mirror Sigil', suit: 'star', cost: 2, kind: 'Skill', rarity: 'epic',
    text: 'Gain 8 Block. Your next card costs 0.', fx: { block: 8, discount: true } },
};

export const STARTER_DECK = [
  'ember_slash', 'ember_slash', 'pyre_burst', 'kindled_spark',
  'tide_aegis', 'tide_aegis', 'riptide', 'moonwell',
  'thorn_volley', 'thorn_volley', 'venom_bloom', 'fates_draw',
];

export const DRAFT_POOL = Object.keys(CARDS);

// Each warden telegraphs its next move (its Intent) so every turn is a
// readable decision: race it, block it, or set up a Resonance combo.
// intent kinds: attack, defend, charge, curse, mend.
export const WARDENS = [
  { name: 'Bram, the Cinder Imp', title: 'Keeper of the First Forge', suit: 'ember', hp: 34,
    pattern: [
      { kind: 'attack', value: 7 }, { kind: 'attack', value: 9 },
      { kind: 'defend', value: 8 }, { kind: 'attack', value: 11 },
    ] },
  { name: 'Sister Mirelle', title: 'Oracle of the Drowned Bell', suit: 'tide', hp: 46,
    pattern: [
      { kind: 'attack', value: 8 }, { kind: 'curse', value: 1 },
      { kind: 'attack', value: 12 }, { kind: 'mend', value: 7 },
      { kind: 'attack', value: 10 },
    ] },
  { name: 'The Thorn King', title: 'Sovereign of the Bramble Court', suit: 'thorn', hp: 58,
    pattern: [
      { kind: 'defend', value: 12 }, { kind: 'attack', value: 11 },
      { kind: 'charge', value: 5 }, { kind: 'attack', value: 14 },
      { kind: 'attack', value: 9 },
    ] },
  { name: 'Vesper, the Star Eater', title: 'Last Light of the Old Sky', suit: 'star', hp: 74,
    pattern: [
      { kind: 'attack', value: 12 }, { kind: 'charge', value: 6 },
      { kind: 'attack', value: 16 }, { kind: 'curse', value: 1 },
      { kind: 'defend', value: 14 }, { kind: 'attack', value: 14 },
    ] },
];

export const INTENT_LABEL = {
  attack: 'STRIKE', defend: 'WARD', charge: 'CHARGE', curse: 'HEX', mend: 'MEND',
};

export const RARITY_COLOR = { common: '#cbd5e1', rare: '#38bdf8', epic: '#c084fc' };
