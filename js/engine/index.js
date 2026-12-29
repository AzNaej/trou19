import { buildRound } from './round.js';
import { pairwiseBalances, settle, toCents } from './settle.js';
import * as wolf from './wolf.js';
import * as skins from './skins.js';
import * as nassau from './nassau.js';
import * as stableford from './stableford.js';

/** Registre des jeux. Ajouter un jeu = ajouter un module et une entrée ici. */
export const GAMES = {
  wolf: {
    name: 'Wolf',
    tagline: 'Le Loup choisit son allié, ou joue seul contre tous.',
    counts: [4],
    countLabel: '4 joueurs',
    unit: 'point',
    hcpMode: 'diff',
    defaults: { carryover: false, lastPlaceWolf: true },
    engine: wolf,
  },
  skins: {
    name: 'Skins',
    tagline: 'Un skin par trou, pour le meilleur score sans égalité.',
    counts: [2, 3, 4, 5, 6],
    countLabel: '2 à 6 joueurs',
    unit: 'skin',
    hcpMode: 'diff',
    defaults: { carryover: true },
    engine: skins,
  },
  nassau: {
    name: 'Nassau',
    tagline: 'Trois matchs en un : aller, retour et total.',
    counts: [2, 4],
    countLabel: '2 ou 4 joueurs',
    unit: 'match',
    hcpMode: 'diff',
    defaults: { autoPress: true, pressTotal: false, pairing: 0 },
    engine: nassau,
  },
  stableford: {
    name: 'Stableford',
    tagline: 'Des points selon le par, ou le total des coups.',
    counts: [2, 3, 4, 5, 6],
    countLabel: '2 à 6 joueurs',
    unit: 'point',
    hcpMode: 'full',
    defaults: { format: 'stableford' },
    engine: stableford,
  },
};

export const GAME_TYPES = Object.keys(GAMES);

export function gameName(game) {
  if (game.type === 'stableford' && game.options.format === 'stroke') return 'Stroke play';
  return GAMES[game.type].name;
}

/** Classement avec ex æquo : 1, 2, 2, 4. */
export function rank(totals, lowerIsBetter) {
  const order = totals
    .map((total, player) => ({ player, total }))
    .sort((a, b) => (lowerIsBetter ? a.total - b.total : b.total - a.total) || a.player - b.player);
  order.forEach((entry, i) => {
    entry.rank = i > 0 && order[i - 1].total === entry.total ? order[i - 1].rank : i + 1;
  });
  order.forEach((entry) => {
    entry.tied = order.filter((other) => other.rank === entry.rank).length > 1;
  });
  return order;
}

/** Calcul complet d'une partie : résultats par trou, classement, soldes et paiements. */
export function compute(game) {
  const { engine } = GAMES[game.type];
  const round = buildRound(game);
  const result = engine.compute(game, round);
  const cents = game.stake.kind === 'none' ? 0 : toCents(game.stake.value);
  const balances = engine.balances
    ? engine.balances(game, result, cents)
    : pairwiseBalances(result.totals, cents, result.lowerIsBetter);

  return {
    ...result,
    round,
    balances,
    transfers: settle(balances),
    ranking: rank(result.totals, result.lowerIsBetter),
    metric: (p) => engine.metric(result, p),
    stakes: (h) => engine.stakes(game, result, h),
    describe: (h) => engine.describeHole(game, round, result, h),
    doneCount: result.holes.filter((hole) => hole.status === 'done').length,
    incomplete: result.holes
      .map((hole, h) => (hole.status === 'done' ? null : h))
      .filter((h) => h !== null),
  };
}
