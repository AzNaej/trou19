import { namesOf, plural } from './text.js';

const PLAYERS = 4;

/** Points selon le choix du Loup : gain par joueur côté Loup, gain par joueur côté adverse. */
export const WOLF_POINTS = {
  partner: { win: 1, lose: 1 },
  lone: { win: 4, lose: 1 },
  blind: { win: 8, lose: 2 },
};

/** Trous restants après des rotations complètes : 17 et 18 sur 18 trous, le 9e sur 9 trous. */
export function isLastPlaceHole(game, h) {
  const n = game.holes.length;
  return Boolean(game.options.lastPlaceWolf) && h >= n - (n % PLAYERS);
}

/** Loup désigné par la règle. À égalité en dernière place, l'ordre de rotation départage. */
export function designatedWolf(game, h, totals) {
  const turn = h % PLAYERS;
  if (!isLastPlaceHole(game, h)) return turn;
  const lowest = Math.min(...totals);
  for (let k = 0; k < PLAYERS; k += 1) {
    const p = (turn + k) % PLAYERS;
    if (totals[p] === lowest) return p;
  }
  return turn;
}

export function compute(game, round) {
  const totals = [0, 0, 0, 0];
  const holes = [];
  let carry = 0;

  for (let h = 0; h < round.n; h += 1) {
    const record = game.wolf[h] ?? null;
    const designated = designatedWolf(game, h, totals);
    const wolf = record ? record.wolf : designated;
    const choice = record ? record.choice : null;
    const partner = choice === 'partner' ? record.partner : null;
    const side = choice ? [wolf, ...(partner === null ? [] : [partner])] : [];
    const others = [0, 1, 2, 3].filter((p) => p !== wolf && p !== partner);
    const multiplier = 1 + carry;
    const points = [0, 0, 0, 0];
    let status = round.status[h];
    let winners = null;

    if (status === 'done' && !choice) status = 'waiting';

    if (status === 'done') {
      const best = (players) => Math.min(...players.map((p) => round.net[h][p]));
      const wolfBest = best(side);
      const otherBest = best(others);
      const value = WOLF_POINTS[choice];
      if (wolfBest < otherBest) {
        winners = side;
        side.forEach((p) => { points[p] = value.win * multiplier; });
      } else if (otherBest < wolfBest) {
        winners = others;
        others.forEach((p) => { points[p] = value.lose * multiplier; });
      } else {
        winners = [];
      }
      points.forEach((value2, p) => { totals[p] += value2; });
      if (winners.length > 0) carry = 0;
      else if (game.options.carryover) carry += 1;
    }

    holes.push({
      status,
      points,
      winners,
      wolf,
      designated,
      lastPlace: isLastPlaceHole(game, h),
      choice,
      partner,
      side,
      others,
      multiplier,
      carryOut: carry,
    });
  }

  return { holes, totals, lowerIsBetter: false, leftover: carry };
}

export function metric(result, p) {
  return plural(result.totals[p], 'pt');
}

export function stakes(game, result, h) {
  const { multiplier } = result.holes[h];
  return multiplier > 1 ? `Points ×${multiplier}` : null;
}

export function describeHole(game, round, result, h) {
  const hole = result.holes[h];
  const wolfName = game.players[hole.wolf].name;
  const value = hole.choice ? WOLF_POINTS[hole.choice] : null;

  if (hole.status === 'waiting') {
    return {
      title: 'Choix du Loup manquant',
      detail: `Indiquez ce que ${wolfName} a choisi pour compter les points.`,
      tone: 'warn',
    };
  }
  if (hole.status !== 'done') {
    if (!hole.choice) {
      return {
        title: `${wolfName} est le Loup`,
        detail: hole.multiplier > 1
          ? `${plural(hole.multiplier - 1, 'trou reporté', 'trous reportés')} : points ×${hole.multiplier}.`
          : 'Indiquez son choix, puis les scores.',
      };
    }
    const win = value.win * hole.multiplier;
    const lose = value.lose * hole.multiplier;
    return {
      title: `${namesOf(game, hole.side)} contre ${namesOf(game, hole.others)}`,
      detail: hole.choice === 'partner'
        ? `En jeu : ${plural(win, 'pt')} par joueur gagnant.`
        : `En jeu : ${plural(win, 'pt')} pour ${wolfName}, sinon ${plural(lose, 'pt')} à chaque adversaire.`,
    };
  }
  if (hole.winners.length === 0) {
    const last = h === round.n - 1;
    return {
      title: 'Égalité',
      detail: game.options.carryover && !last
        ? `Personne ne marque. Le prochain trou compte ×${hole.carryOut + 1}.`
        : 'Personne ne marque.',
      tone: 'tie',
    };
  }
  const gain = hole.points[hole.winners[0]];
  const alone = hole.winners.length === 1;
  return {
    title: `${namesOf(game, hole.winners)} ${alone ? 'gagne' : 'gagnent'} le trou`,
    detail: `+${plural(gain, 'pt')}${alone ? '' : ' chacun'}`,
    tone: 'win',
  };
}
