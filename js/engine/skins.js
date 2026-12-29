import { namesOf, plural } from './text.js';

export function compute(game, round) {
  const totals = game.players.map(() => 0);
  const holes = [];
  let carry = 0;

  for (let h = 0; h < round.n; h += 1) {
    const atStake = 1 + carry;
    const points = game.players.map(() => 0);
    let winners = null;
    let tied = [];

    if (round.status[h] === 'done') {
      const best = Math.min(...round.net[h]);
      const leaders = game.players.map((_, p) => p).filter((p) => round.net[h][p] === best);
      if (leaders.length === 1) {
        winners = leaders;
        points[leaders[0]] = atStake;
        totals[leaders[0]] += atStake;
        carry = 0;
      } else {
        winners = [];
        tied = leaders;
        if (game.options.carryover) carry += 1;
      }
    }

    holes.push({ status: round.status[h], points, winners, tied, atStake, carryOut: carry });
  }

  return { holes, totals, lowerIsBetter: false, leftover: carry };
}

export function metric(result, p) {
  return plural(result.totals[p], 'skin');
}

export function stakes(game, result, h) {
  return `${plural(result.holes[h].atStake, 'skin')} en jeu`;
}

export function describeHole(game, round, result, h) {
  const hole = result.holes[h];
  if (hole.status !== 'done') {
    return {
      title: `${plural(hole.atStake, 'skin')} en jeu`,
      detail: hole.atStake > 1
        ? `Dont ${plural(hole.atStake - 1, 'reporté', 'reportés')} des trous précédents.`
        : 'Le meilleur score, seul, remporte le trou.',
    };
  }
  if (hole.winners.length === 1) {
    return {
      title: `${namesOf(game, hole.winners)} remporte ${plural(hole.atStake, 'skin')}`,
      detail: hole.atStake > 1 ? `Dont ${plural(hole.atStake - 1, 'reporté', 'reportés')}.` : 'Meilleur score du trou.',
      tone: 'win',
    };
  }
  const last = h === round.n - 1;
  let detail = 'Le skin est perdu.';
  if (game.options.carryover) {
    detail = last
      ? `${plural(hole.carryOut, 'skin non attribué', 'skins non attribués')}.`
      : `${plural(hole.carryOut + 1, 'skin')} en jeu au prochain trou.`;
  }
  return { title: `Égalité entre ${namesOf(game, hole.tied)}`, detail, tone: 'tie' };
}
