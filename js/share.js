/** Résumé texte d'une partie, mis en forme pour WhatsApp (*gras*). */
import { compute, gameName } from './engine/index.js';
import { matchLabel, matchLine } from './engine/nassau.js';
import { strokeTotals } from './engine/round.js';
import { amount, date, signedAmount, toPar } from './format.js';

export function summaryText(game) {
  const result = compute(game);
  const { players, stake } = game;
  const money = stake.kind !== 'none';
  const finished = game.status === 'finished';
  const lines = [];

  lines.push(`⛳ *${gameName(game)}*${game.courseName ? ` · ${game.courseName}` : ''}`);
  const progress = result.doneCount === game.holes.length
    ? `${game.holes.length} trous`
    : `${result.doneCount} trou${result.doneCount >= 2 ? 's' : ''} sur ${game.holes.length}`;
  lines.push(`${date(game.createdAt)} · ${progress} · ${game.useNet ? 'net' : 'brut'}`);

  lines.push('', finished ? '🏆 *Classement*' : '🏆 *Classement provisoire*');
  result.ranking.forEach(({ player, rank }) => {
    const cash = money ? ` · ${signedAmount(result.balances[player], stake.kind)}` : '';
    lines.push(`${rank}. ${players[player].name} : ${result.metric(player)}${cash}`);
  });

  if (game.type === 'nassau') {
    lines.push('', '⚔️ *Matchs*');
    result.matches.forEach((match) => {
      lines.push(`${match.press ? '↳ ' : ''}${matchLabel(game, match)} : ${matchLine(game, result, match)}`);
    });
  }

  if (money) {
    lines.push('', '💰 *Qui doit quoi*');
    if (result.transfers.length === 0) lines.push('Personne ne doit rien.');
    result.transfers.forEach(({ from, to, amount: cents }) => {
      lines.push(`${players[from].name} → ${players[to].name} : ${amount(cents, stake.kind)}`);
    });
  }

  lines.push('', '🏌️ *Cartes*');
  players.forEach((player, p) => {
    const total = strokeTotals(result.round, p);
    if (total.holes === 0) return;
    const net = game.useNet ? `, net ${total.net}` : '';
    const pickups = total.pickups ? `, ${total.pickups} balle${total.pickups > 1 ? 's' : ''} relevée${total.pickups > 1 ? 's' : ''}` : '';
    lines.push(`${player.name} : ${total.gross} (${toPar(total.grossToPar)})${net}${pickups}`);
  });

  return lines.join('\n');
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.className = 'offscreen';
    document.body.append(area);
    area.select();
    let copied = false;
    try { copied = document.execCommand('copy'); } catch { copied = false; }
    area.remove();
    return copied;
  }
}

/** Ouvre la feuille de partage du téléphone. Renvoie « shared », « cancelled » ou « unavailable ». */
export async function shareText(text) {
  if (!navigator.share) return 'unavailable';
  try {
    await navigator.share({ text });
    return 'shared';
  } catch (error) {
    return error.name === 'AbortError' ? 'cancelled' : 'unavailable';
  }
}

/** Enregistre un fichier : feuille de partage sur mobile, téléchargement ailleurs. */
export async function saveFile(name, text) {
  const file = new File([text], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}
