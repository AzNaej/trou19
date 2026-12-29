import { namesOf, signed } from './text.js';

/** Les trois façons de former deux équipes de deux avec quatre joueurs. */
export const PAIRINGS = [
  [[0, 1], [2, 3]],
  [[0, 2], [1, 3]],
  [[0, 3], [1, 2]],
];

export function sidesOf(game) {
  return game.players.length === 2 ? [[0], [1]] : PAIRINGS[game.options.pairing ?? 0];
}

/**
 * Déroule un match entre deux trous inclus.
 * lead > 0 : le camp 0 mène ; lead < 0 : le camp 1 mène.
 * Le score se fige dès que l'avance dépasse le nombre de trous restants.
 */
export function playMatch(results, start, end) {
  let lead = 0;
  let played = 0;
  let missing = 0;
  let pressAt = null;
  let closed = null;

  for (let h = start; h <= end; h += 1) {
    if (results[h] === null) {
      missing += 1;
      continue;
    }
    if (!closed) {
      lead += results[h];
      played += 1;
      const remaining = missing + (end - h);
      if (Math.abs(lead) > remaining) closed = { margin: Math.abs(lead), remaining, hole: h };
      if (pressAt === null && Math.abs(lead) === 2 && h < end) pressAt = h + 1;
    }
  }

  return { start, end, lead, played, remaining: end - start + 1 - played, closed, pressAt };
}

/** Match principal suivi de ses relances successives (une relance par match mené de 2). */
function withPresses(results, base, autoPress) {
  const matches = [{ ...base, press: 0, ...playMatch(results, base.start, base.end) }];
  if (!autoPress) return matches;
  let last = matches[0];
  while (last.pressAt !== null) {
    last = {
      id: `${base.id}-p${matches.length}`,
      label: base.label,
      press: matches.length,
      ...playMatch(results, last.pressAt, base.end),
    };
    matches.push(last);
  }
  return matches;
}

/** Tous les matchs de la partie, dans l'état où ils étaient après le trou « upTo ». */
export function buildMatches(game, results, upTo = results.length - 1) {
  const seen = results.map((r, h) => (h <= upTo ? r : null));
  const { autoPress, pressTotal } = game.options;
  if (seen.length === 9) {
    return withPresses(seen, { id: 'single', label: 'Match', start: 0, end: 8 }, autoPress);
  }
  return [
    ...withPresses(seen, { id: 'front', label: 'Aller', start: 0, end: 8 }, autoPress),
    ...withPresses(seen, { id: 'back', label: 'Retour', start: 9, end: 17 }, autoPress),
    ...withPresses(seen, { id: 'total', label: 'Total', start: 0, end: 17 }, autoPress && pressTotal),
  ];
}

export function compute(game, round) {
  const sides = sidesOf(game);
  const results = round.status.map((status, h) => {
    if (status !== 'done') return null;
    const [a, b] = sides.map((side) => Math.min(...side.map((p) => round.net[h][p])));
    if (a === b) return 0;
    return a < b ? 1 : -1;
  });

  const matches = buildMatches(game, results);
  const units = matches.reduce((sum, match) => sum + Math.sign(match.lead), 0);
  const totals = game.players.map((_, p) => {
    const value = sides[0].includes(p) ? units : -units;
    return value === 0 ? 0 : value;
  });

  const holes = results.map((r, h) => {
    let winners = null;
    if (r !== null) winners = r === 0 ? [] : sides[r > 0 ? 0 : 1];
    return {
      status: round.status[h],
      winners,
      points: game.players.map((_, p) => (winners?.includes(p) ? 1 : 0)),
    };
  });

  return { holes, totals, matches, results, sides, lowerIsBetter: false, leftover: 0 };
}

/** Au Nassau, chaque match vaut une mise versée par le perdant à son adversaire. */
export function balances(game, result, cents) {
  return result.totals.map((units) => units * cents);
}

export function metric(result, p) {
  const value = result.totals[p];
  return `${signed(value)} ${Math.abs(value) >= 2 ? 'matchs' : 'match'}`;
}

export function matchLabel(game, match) {
  if (match.press === 0) return match.label;
  return `Relance dès le ${game.holes[match.start].n}`;
}

export function matchScore(match) {
  if (match.played === 0) return 'À venir';
  if (match.lead === 0) return match.remaining === 0 ? 'Partagé' : 'Égalité';
  if (match.closed && match.closed.remaining > 0) {
    return `${match.closed.margin}&${match.closed.remaining}`;
  }
  return `${Math.abs(match.lead)} up`;
}

export function matchLeader(game, result, match) {
  if (match.lead === 0) return null;
  return namesOf(game, result.sides[match.lead > 0 ? 0 : 1]);
}

export function matchLine(game, result, match) {
  const leader = matchLeader(game, result, match);
  const score = matchScore(match);
  return leader ? `${leader} ${score}` : score;
}

export function stakes(game, result, h) {
  const active = buildMatches(game, result.results, h - 1)
    .filter((m) => h >= m.start && h <= m.end && !m.closed);
  return `${active.length} ${active.length >= 2 ? 'matchs' : 'match'} en cours`;
}

export function describeHole(game, round, result, h) {
  const hole = result.holes[h];
  const after = hole.status === 'done' ? h : h - 1;
  const matches = buildMatches(game, result.results, after);
  const current = matches.filter((m) => h >= m.start && h <= m.end && m.played > 0);
  const lines = current.map((m) => ({
    label: matchLabel(game, m),
    value: matchLine(game, result, m),
    press: m.press > 0,
  }));

  if (hole.status !== 'done') {
    return {
      title: `${namesOf(game, result.sides[0])} contre ${namesOf(game, result.sides[1])}`,
      detail: lines.length > 0 ? '' : 'Le meilleur score de chaque camp compte.',
      lines,
    };
  }
  const pressed = matches.filter((m) => m.press > 0 && m.start === h + 1);
  const detail = pressed.length > 0
    ? `Relance au prochain trou : ${pressed.map((m) => m.label.toLowerCase()).join(' et ')}.`
    : '';
  if (hole.winners.length === 0) {
    return { title: 'Trou partagé', detail, lines, tone: 'tie' };
  }
  return {
    title: `${namesOf(game, hole.winners)} ${hole.winners.length > 1 ? 'gagnent' : 'gagne'} le trou`,
    detail,
    lines,
    tone: 'win',
  };
}
