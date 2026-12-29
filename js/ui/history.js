import { compute, gameName } from '../engine/index.js';
import { listNames, plural } from '../engine/text.js';
import { date, signedAmount } from '../format.js';
import { listGames } from '../store.js';
import { html, icon } from './dom.js';
import { topbar } from './parts.js';

function entry(game) {
  const result = compute(game);
  const winners = result.doneCount ? result.ranking.filter((r) => r.rank === 1).map((r) => r.player) : [];
  const everyone = winners.length === game.players.length;
  const top = winners[0];
  return html`<button type="button" class="history-row" data-key="${game.id}" data-action="go" data-to="#/partie/${game.id}/classement">
    <span class="history-main">
      <strong>${gameName(game)}${game.courseName ? ` · ${game.courseName}` : ''}</strong>
      <span>${date(game.finishedAt ?? game.updatedAt)} · ${plural(result.doneCount, 'trou')} · ${plural(game.players.length, 'joueur')}</span>
      <span class="history-winner">${winners.length === 0 ? 'Aucun trou complet' : everyone ? 'Égalité générale' : html`${listNames(winners.map((p) => game.players[p].name))} : ${result.metric(top)}${game.stake.kind === 'none' ? '' : ` (${signedAmount(result.balances[top], game.stake.kind)})`}`}</span>
    </span>
    ${icon('next')}
  </button>`;
}

export function historyScreen() {
  const games = listGames('finished');
  return html`
    ${topbar({ title: 'Historique' })}
    <main class="page">
      ${games.length === 0
        ? html`<div class="empty-state"><p><strong>Aucune partie terminée.</strong></p><p>Une partie arrive ici quand vous touchez « Terminer » au dernier trou.</p><button type="button" class="btn btn-primary" data-action="go" data-to="#/nouvelle">Nouvelle partie</button></div>`
        : html`<div class="stack">${games.map(entry)}</div>`}
    </main>`;
}
