import { namesOf, plural, signed } from './text.js';

/** Albatros 5, eagle 4, birdie 3, par 2, bogey 1, double bogey et plus 0. */
export function stablefordPoints(score, par) {
  if (score === null || score === Infinity) return 0;
  return Math.max(0, 2 + par - score);
}

export function compute(game, round) {
  const stroke = game.options.format === 'stroke';
  const empty = () => game.players.map(() => 0);
  const netPoints = empty();
  const grossPoints = empty();
  const netStrokes = empty();
  const grossStrokes = empty();
  const parPlayed = { value: 0 };
  const holes = [];

  for (let h = 0; h < round.n; h += 1) {
    const { par } = round.holes[h];
    const entered = game.players.map((_, p) => round.gross[h][p] !== null);
    const gross = round.gross[h].map((s) => (typeof s === 'number' ? stablefordPoints(s, par) : 0));
    const net = round.net[h].map((s) => stablefordPoints(s, par));
    const counted = round.counted[h].map((s, p) => (s === null ? null : s - round.strokes[h][p]));
    const done = round.status[h] === 'done';

    if (done) {
      parPlayed.value += par;
      game.players.forEach((_, p) => {
        netPoints[p] += net[p];
        grossPoints[p] += gross[p];
        netStrokes[p] += counted[p];
        grossStrokes[p] += round.counted[h][p];
      });
    }

    let winners = null;
    if (done) {
      const values = stroke ? counted : net;
      const best = stroke ? Math.min(...values) : Math.max(...values);
      winners = game.players.map((_, p) => p).filter((p) => values[p] === best);
    }
    holes.push({ status: round.status[h], points: net, gross, counted, entered, winners });
  }

  return {
    holes,
    totals: stroke ? netStrokes : netPoints,
    lowerIsBetter: stroke,
    leftover: 0,
    stroke,
    par: parPlayed.value,
    netPoints,
    grossPoints,
    netStrokes,
    grossStrokes,
  };
}

export function metric(result, p) {
  if (!result.stroke) return plural(result.netPoints[p], 'pt');
  const toPar = result.netStrokes[p] - result.par;
  return `${result.netStrokes[p]} (${toPar === 0 ? 'par' : signed(toPar)})`;
}

export function stakes() {
  return null;
}

export function describeHole(game, round, result, h) {
  const hole = result.holes[h];
  if (hole.status !== 'done') {
    return {
      title: result.stroke ? 'Chaque coup compte' : 'Par net = 2 points',
      detail: hole.status === 'partial' ? 'Complétez les scores pour valider le trou.' : 'Saisissez les scores du trou.',
    };
  }
  const best = hole.winners[0];
  const score = result.stroke
    ? `${hole.counted[best]} ${game.useNet ? 'net' : 'coups'}`
    : plural(hole.points[best], 'pt');
  if (hole.winners.length === game.players.length) {
    return { title: 'Tout le monde à égalité', detail: `${score} chacun`, tone: 'tie' };
  }
  return {
    title: `Meilleur score : ${namesOf(game, hole.winners)}`,
    detail: `${score}${hole.winners.length > 1 ? ' chacun' : ''}`,
    tone: 'win',
  };
}
