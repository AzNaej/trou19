import { compute } from '../js/engine/index.js';
import { buildRound, difficultyRanks, strokesOnHole, strokeTotals, PICKUP } from '../js/engine/round.js';
import { settle } from '../js/engine/settle.js';
import { matchScore, matchLabel } from '../js/engine/nassau.js';

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

function equal(actual, expected, message = '') {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  if (a !== b) throw new Error(`${message} attendu ${b}, obtenu ${a}`);
}

const NAMES = ['Ana', 'Bob', 'Cleo', 'Dan', 'Eve', 'Flo'];

function makeGame({ type, players = 4, holes = 18, options = {}, scores = [], wolf = {}, stake = 1, indexes = [], useNet = false, hcpMode = 'diff', par = 4 }) {
  return {
    id: 't',
    type,
    players: NAMES.slice(0, players).map((name, i) => ({ name, index: indexes[i] ?? null })),
    holes: Array.from({ length: holes }, (_, i) => ({ n: i + 1, par, si: i + 1 })),
    options,
    useNet,
    hcpMode,
    stake: { kind: 'eur', value: stake },
    scores,
    wolf: Array.from({ length: holes }, (_, h) => wolf[h] ?? null),
  };
}

/* ---- Coups rendus ---- */

test('Coups rendus : 20 de handicap = 2 coups sur les 2 trous les plus durs', () => {
  equal([strokesOnHole(20, 1, 18), strokesOnHole(20, 2, 18), strokesOnHole(20, 3, 18)], [2, 2, 1]);
});

test('Coups rendus : un handicap « plus » rend ses coups sur les trous faciles', () => {
  equal([strokesOnHole(-2, 16, 18), strokesOnHole(-2, 17, 18), strokesOnHole(-2, 18, 18)], [0, -1, -1]);
});

test('Coups rendus : 9 trous avec des stroke index impairs de 1 à 17', () => {
  equal(difficultyRanks([7, 3, 11, 17, 1, 9, 15, 5, 13].map((si) => ({ si }))), [4, 2, 6, 9, 1, 5, 8, 3, 7]);
});

test('Coups rendus : la somme distribuée égale toujours le handicap', () => {
  for (let hcp = -6; hcp <= 54; hcp += 1) {
    for (const n of [9, 18]) {
      let sum = 0;
      for (let r = 1; r <= n; r += 1) sum += strokesOnHole(hcp, r, n);
      equal(sum, hcp, `hcp ${hcp} sur ${n} trous`);
    }
  }
});

test('Coups rendus : la différence se calcule avec le meilleur joueur', () => {
  const g = makeGame({ type: 'skins', players: 3, indexes: [10.4, 18.5, 5], useNet: true });
  equal(buildRound(g).handicaps, [5, 14, 0]);
  equal(buildRound({ ...g, hcpMode: 'full' }).handicaps, [10, 19, 5]);
});

test('Balle relevée : double bogey net dans le total de coups', () => {
  const g = makeGame({ type: 'stableford', players: 2, holes: 9, indexes: [18, 0], useNet: true, hcpMode: 'full', scores: [[PICKUP, 4]] });
  equal(strokeTotals(buildRound(g), 0), { gross: 7, net: 6, par: 4, holes: 1, pickups: 1, grossToPar: 3, netToPar: 2 });
});

/* ---- Wolf ---- */

const PARTNER = (wolf, partner) => ({ wolf, choice: 'partner', partner });
const LONE = (wolf) => ({ wolf, choice: 'lone', partner: null });
const BLIND = (wolf) => ({ wolf, choice: 'blind', partner: null });

test('Wolf : rotation 1-2-3-4 puis dernier au classement aux 17 et 18', () => {
  const g = makeGame({ type: 'wolf', options: { lastPlaceWolf: true }, wolf: { 0: LONE(0), 1: PARTNER(1, 2) }, scores: [[3, 4, 4, 4], [4, 3, 4, 4]] });
  const r = compute(g);
  equal(r.holes.slice(0, 6).map((x) => x.wolf), [0, 1, 2, 3, 0, 1]);
  equal(r.totals, [4, 1, 1, 0]);
  equal([r.holes[16].wolf, r.holes[17].wolf], [3, 3]);
  equal(compute({ ...g, options: {} }).holes.slice(16).map((x) => x.wolf), [0, 1]);
});

test('Wolf : barème équipe, solitaire et aveugle', () => {
  const one = (choice, scores) => compute(makeGame({ type: 'wolf', wolf: { 0: choice }, scores: [scores] })).totals;
  equal(one(PARTNER(0, 2), [5, 4, 3, 4]), [1, 0, 1, 0], 'équipe gagne');
  equal(one(PARTNER(0, 2), [5, 3, 4, 4]), [0, 1, 0, 1], 'équipe perd');
  equal(one(LONE(0), [3, 4, 4, 4]), [4, 0, 0, 0], 'solitaire gagne');
  equal(one(LONE(0), [4, 4, 3, 4]), [0, 1, 1, 1], 'solitaire perd');
  equal(one(BLIND(0), [3, 4, 4, 4]), [8, 0, 0, 0], 'aveugle gagne');
  equal(one(BLIND(0), [4, 4, 3, 4]), [0, 2, 2, 2], 'aveugle perd');
  equal(one(LONE(0), [3, 3, 4, 4]), [0, 0, 0, 0], 'égalité');
});

test('Wolf : le report multiplie la valeur puis se remet à zéro', () => {
  const wolf = { 0: PARTNER(0, 1), 1: PARTNER(1, 2), 2: LONE(2), 3: PARTNER(3, 0) };
  const scores = [[4, 4, 4, 4], [4, 4, 4, 4], [4, 4, 3, 4], [3, 4, 4, 4]];
  const r = compute(makeGame({ type: 'wolf', options: { carryover: true }, wolf, scores }));
  equal(r.holes.slice(0, 4).map((h) => h.multiplier), [1, 2, 3, 1]);
  equal(r.totals, [1, 0, 12, 1]);
});

test('Wolf : sans choix du Loup, le trou attend et ne rapporte rien', () => {
  const r = compute(makeGame({ type: 'wolf', scores: [[3, 4, 4, 4]] }));
  equal(r.holes[0].status, 'waiting');
  equal(r.totals, [0, 0, 0, 0]);
});

test('Wolf : le Loup enregistré reste celui qui a joué, même si le classement change', () => {
  const g = makeGame({ type: 'wolf', options: { lastPlaceWolf: true }, wolf: { 0: LONE(0), 16: LONE(3) }, scores: [[3, 4, 4, 4]] });
  const r = compute(g);
  equal([r.holes[16].wolf, r.holes[16].designated], [3, 1]);
});

/* ---- Skins ---- */

test('Skins : report cumulé puis remporté', () => {
  const r = compute(makeGame({ type: 'skins', players: 3, options: { carryover: true }, scores: [[4, 4, 5], [4, 4, 4], [3, 4, 4], [4, 3, 4]] }));
  equal(r.totals, [3, 1, 0]);
  equal(r.holes.slice(0, 5).map((h) => h.atStake), [1, 2, 3, 1, 1]);
  equal(r.balances, [500, -100, -400]);
});

test('Skins : sans report, le skin partagé est perdu', () => {
  const r = compute(makeGame({ type: 'skins', players: 2, options: { carryover: false }, scores: [[4, 4], [3, 4]] }));
  equal(r.totals, [1, 0]);
});

test('Skins : le coup rendu départage', () => {
  const r = compute(makeGame({ type: 'skins', players: 2, indexes: [0, 1], useNet: true, options: { carryover: true }, scores: [[4, 4], [4, 4]] }));
  equal(r.holes[0].winners, [1]);
  equal(r.holes[1].winners, []);
});

test('Skins : une balle relevée ne gagne jamais, un trou incomplet ne compte pas', () => {
  const r = compute(makeGame({ type: 'skins', players: 2, options: { carryover: true }, scores: [[PICKUP, 9], [3, null], [PICKUP, PICKUP]] }));
  equal(r.totals, [0, 1]);
  equal(r.leftover, 1);
  equal(r.doneCount, 2);
});

/* ---- Nassau ---- */

const A = [3, 4];
const B = [4, 3];
const H = [4, 4];

test('Nassau : trois matchs distincts, scores en match play', () => {
  const scores = [A, A, A, A, A, H, H, H, H, B, H, H, H, H, H, H, H, H];
  const r = compute(makeGame({ type: 'nassau', players: 2, options: {}, scores }));
  equal(r.matches.map((m) => m.id), ['front', 'back', 'total']);
  equal(r.matches.map(matchScore), ['5&4', '1 up', '4&3']);
  equal(r.matches.map((m) => Math.sign(m.lead)), [1, -1, 1]);
  equal(r.balances, [100, -100]);
});

test('Nassau : match non fermé en cours de partie', () => {
  const r = compute(makeGame({ type: 'nassau', players: 2, options: {}, scores: [A, H] }));
  equal(r.matches.map(matchScore), ['1 up', 'À venir', '1 up']);
});

test('Nassau : relance automatique à 2 down, puis relance de la relance', () => {
  const scores = [A, A, A, A, H, H, H, H, H];
  const g = makeGame({ type: 'nassau', players: 2, options: { autoPress: true }, scores });
  const front = compute(g).matches.filter((m) => m.id.startsWith('front'));
  equal(front.map((m) => m.start), [0, 2, 4]);
  equal(front.map((m) => m.lead), [4, 2, 0]);
  equal(matchLabel(g, front[1]), 'Relance dès le 3');
});

test('Nassau : pas de relance sur le dernier trou, le total reste sans relance par défaut', () => {
  const scores = [H, H, H, H, H, H, H, A, A];
  const r = compute(makeGame({ type: 'nassau', players: 2, options: { autoPress: true }, scores }));
  equal(r.matches.length, 3);
  const early = makeGame({ type: 'nassau', players: 2, options: { autoPress: true, pressTotal: true }, scores: [A, A] });
  equal(compute(early).matches.map((m) => m.id), ['front', 'front-p1', 'back', 'total', 'total-p1']);
});

test('Nassau : à quatre, la meilleure balle de chaque équipe compte', () => {
  const g = makeGame({ type: 'nassau', options: { pairing: 1 }, scores: [[5, 4, 3, 4]] });
  const r = compute(g);
  equal(r.sides, [[0, 2], [1, 3]]);
  equal(r.holes[0].winners, [0, 2]);
  equal(r.balances, [200, -200, 200, -200]);
});

test('Nassau : sur 9 trous, un seul match', () => {
  const r = compute(makeGame({ type: 'nassau', players: 2, holes: 9, options: {}, scores: [A] }));
  equal(r.matches.map((m) => m.id), ['single']);
});

/* ---- Stableford et stroke play ---- */

test('Stableford : barème brut', () => {
  const r = compute(makeGame({ type: 'stableford', players: 6, options: {}, scores: [[1, 2, 3, 4, 5, 6]] }));
  equal(r.netPoints, [5, 4, 3, 2, 1, 0]);
});

test('Stableford : barème net avec coup reçu', () => {
  const r = compute(makeGame({ type: 'stableford', players: 2, options: {}, indexes: [18, 0], useNet: true, hcpMode: 'full', scores: [[5, 5]] }));
  equal(r.netPoints, [2, 1]);
  equal(r.grossPoints, [1, 1]);
});

test('Stroke play : le plus petit total gagne et encaisse', () => {
  const r = compute(makeGame({ type: 'stableford', players: 3, options: { format: 'stroke' }, scores: [[4, 5, 6]] }));
  equal(r.ranking.map((x) => x.player), [0, 1, 2]);
  equal(r.balances, [300, 0, -300]);
  equal(r.metric(1), '5 (+1)');
});

/* ---- Mises ---- */

test('Paiements : 2000 parties au hasard, soldes nuls et dettes soldées', () => {
  let seed = 42;
  const random = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); };
  for (let k = 0; k < 2000; k += 1) {
    const type = ['wolf', 'skins', 'nassau', 'stableford'][k % 4];
    const players = { wolf: 4, skins: 2 + random(5), nassau: random(2) ? 2 : 4, stableford: 2 + random(5) }[type];
    const holes = random(2) ? 9 : 18;
    const wolf = {};
    for (let h = 0; h < holes; h += 1) {
      const w = random(4);
      wolf[h] = [PARTNER(w, (w + 1 + random(3)) % 4), LONE(w), BLIND(w), null][random(4)];
    }
    const g = makeGame({
      type, players, holes, wolf, stake: 0.5, useNet: Boolean(random(2)),
      indexes: NAMES.map(() => random(40)),
      options: { carryover: Boolean(random(2)), autoPress: Boolean(random(2)), pressTotal: Boolean(random(2)), pairing: random(3), format: random(2) ? 'stroke' : 'stableford', lastPlaceWolf: Boolean(random(2)) },
      scores: Array.from({ length: holes }, () => NAMES.slice(0, players).map(() => (random(12) === 0 ? null : random(15) === 0 ? PICKUP : 2 + random(6)))),
    });
    const r = compute(g);
    equal(r.balances.reduce((a, b) => a + b, 0), 0, type);
    const left = r.balances.slice();
    r.transfers.forEach((t) => { left[t.from] += t.amount; left[t.to] -= t.amount; });
    if (left.some((x) => x !== 0)) throw new Error(`Dettes non soldées : ${left}`);
    for (let h = 0; h < holes; h += 1) { r.describe(h); r.stakes(h); }
  }
});

test('Paiements : nombre minimal de virements dans un cas simple', () => {
  equal(settle([500, -100, -400]), [{ from: 2, to: 0, amount: 400 }, { from: 1, to: 0, amount: 100 }]);
});

export function runEngineTests() {
  return tests.map(({ name, fn }) => {
    try {
      fn();
      return { name, ok: true };
    } catch (error) {
      return { name, ok: false, error: error.message };
    }
  });
}
