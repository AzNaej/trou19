/** Petits outils de rédaction en français partagés par les jeux. */

export function plural(count, one, many = `${one}s`) {
  return `${count} ${Math.abs(count) >= 2 ? many : one}`;
}

export function listNames(names) {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} et ${names[names.length - 1]}`;
}

export function namesOf(game, indexes) {
  return listNames(indexes.map((i) => game.players[i].name));
}

export function signed(value) {
  if (value === 0) return '0';
  return value > 0 ? `+${value}` : `−${Math.abs(value)}`;
}

/** Numéro affiché du trou (les 9 du retour commencent au 10). */
export function holeNumber(game, h) {
  return game.holes[h].n;
}
