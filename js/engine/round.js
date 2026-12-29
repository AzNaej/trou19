/**
 * Mise à plat d'une partie : coups rendus, scores nets, trous complets.
 * Tous les jeux travaillent ensuite sur cet objet « round ».
 */

/** Balle relevée : le joueur ne peut plus gagner le trou. */
export const PICKUP = 'X';

/** Handicap de jeu brut d'un joueur pour le nombre de trous joués. */
export function roundHandicap(index, holesCount) {
  if (index === null || index === undefined || Number.isNaN(index)) return 0;
  return Math.round(holesCount === 9 ? index / 2 : index);
}

/**
 * Coups rendus à chaque joueur sur la partie.
 * - « diff » : chacun reçoit l'écart avec le meilleur joueur (match play, skins, wolf)
 * - « full » : chacun reçoit son handicap entier (stableford, stroke play)
 */
export function playingHandicaps(game) {
  const n = game.holes.length;
  if (!game.useNet) return game.players.map(() => 0);
  const all = game.players.map((p) => roundHandicap(p.index, n));
  if (game.hcpMode !== 'diff') return all;
  const best = Math.min(...all);
  return all.map((h) => h - best);
}

/**
 * Rang de difficulté (1 = le plus dur) parmi les trous réellement joués.
 * Permet de répartir correctement les coups sur 9 trous, même quand les
 * stroke index vont de 1 à 18.
 */
export function difficultyRanks(holes) {
  const sorted = holes
    .map((hole, i) => ({ i, si: hole.si }))
    .sort((a, b) => a.si - b.si || a.i - b.i);
  const ranks = new Array(holes.length);
  sorted.forEach((entry, position) => { ranks[entry.i] = position + 1; });
  return ranks;
}

/** Coups reçus sur un trou. Négatif pour un handicap « plus » (coups rendus au parcours). */
export function strokesOnHole(handicap, rank, holesCount) {
  const total = Math.abs(handicap);
  const base = Math.floor(total / holesCount);
  const extra = total % holesCount;
  if (handicap >= 0) return base + (rank <= extra ? 1 : 0);
  const given = base + (rank > holesCount - extra ? 1 : 0);
  return given === 0 ? 0 : -given;
}

export function buildRound(game) {
  const n = game.holes.length;
  const count = game.players.length;
  const handicaps = playingHandicaps(game);
  const ranks = difficultyRanks(game.holes);

  const strokes = game.holes.map((_, h) =>
    handicaps.map((hcp) => strokesOnHole(hcp, ranks[h], n)));

  const gross = game.holes.map((_, h) =>
    game.players.map((_, p) => game.scores[h]?.[p] ?? null));

  /* Score de comparaison : une balle relevée ne bat personne. */
  const net = gross.map((row, h) => row.map((score, p) => {
    if (score === null) return null;
    if (score === PICKUP) return Infinity;
    return score - strokes[h][p];
  }));

  /* Score compté en stroke play : une balle relevée vaut un double bogey net. */
  const counted = gross.map((row, h) => row.map((score, p) => {
    if (score === PICKUP) return game.holes[h].par + 2 + strokes[h][p];
    return score;
  }));

  const complete = gross.map((row) => row.every((score) => score !== null));
  const started = gross.map((row) => row.some((score) => score !== null));

  return {
    n,
    count,
    holes: game.holes,
    handicaps,
    strokes,
    gross,
    net,
    counted,
    complete,
    started,
    status: complete.map((done, h) => (done ? 'done' : started[h] ? 'partial' : 'empty')),
  };
}

/** Totaux de coups d'un joueur sur les trous saisis. */
export function strokeTotals(round, p) {
  let gross = 0;
  let net = 0;
  let par = 0;
  let holes = 0;
  let pickups = 0;
  for (let h = 0; h < round.n; h += 1) {
    const score = round.counted[h][p];
    if (score === null) continue;
    gross += score;
    net += score - round.strokes[h][p];
    par += round.holes[h].par;
    holes += 1;
    if (round.gross[h][p] === PICKUP) pickups += 1;
  }
  return { gross, net, par, holes, pickups, grossToPar: gross - par, netToPar: net - par };
}
