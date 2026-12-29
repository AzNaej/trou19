/** Mises : tous les montants sont en centièmes d'unité entiers (pas d'arrondi flottant). */

export function toCents(value) {
  return Math.round((Number(value) || 0) * 100);
}

/**
 * Chaque joueur règle l'écart de points avec chacun des autres.
 * La somme des soldes vaut toujours zéro.
 */
export function pairwiseBalances(totals, cents, lowerIsBetter = false) {
  const sum = totals.reduce((a, b) => a + b, 0);
  const n = totals.length;
  const sign = lowerIsBetter ? -1 : 1;
  return totals.map((t) => {
    const amount = sign * (n * t - sum) * cents;
    return amount === 0 ? 0 : amount;
  });
}

/** Réduit les soldes à un minimum de paiements : le plus gros débiteur paie le plus gros créancier. */
export function settle(balances) {
  const left = balances.slice();
  const transfers = [];
  for (let guard = 0; guard < balances.length * 2; guard += 1) {
    let from = 0;
    let to = 0;
    left.forEach((amount, i) => {
      if (amount < left[from]) from = i;
      if (amount > left[to]) to = i;
    });
    const amount = Math.min(-left[from], left[to]);
    if (amount <= 0) break;
    left[from] += amount;
    left[to] -= amount;
    transfers.push({ from, to, amount });
  }
  return transfers;
}
