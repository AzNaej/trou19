import { compute, GAMES, GAME_TYPES, gameName } from '../engine/index.js';
import { signedAmount } from '../format.js';
import { getDraft, listGames, setDraft } from '../store.js';
import { fitPlayers, newDraft } from '../model.js';
import { offlineReady, updateReady, applyUpdate } from '../pwa.js';
import { html, icon } from './dom.js';
import { navigate, onAction } from './core.js';
import { installStrip } from './install.js';
import { badge } from './parts.js';

function resumeCard(game) {
  const result = compute(game);
  const hole = game.holes[game.currentHole];
  const money = game.stake.kind !== 'none';
  return html`<button type="button" class="board resume" data-key="${game.id}" data-action="go" data-to="#/partie/${game.id}">
    <span class="board-head"><strong>${gameName(game)}</strong><span>${game.courseName || 'Parcours libre'}</span></span>
    ${result.ranking.map(({ player, rank }) => html`<span class="slat">
      <span class="slat-rank">${result.doneCount ? rank : '–'}</span>
      ${badge(player, game.players[player].name)}
      <span class="slat-name">${game.players[player].name}</span>
      <span class="slat-value">${result.metric(player)}</span>
      ${money ? html`<span class="slat-money ${result.balances[player] < 0 ? 'neg' : ''}">${signedAmount(result.balances[player], game.stake.kind)}</span>` : ''}
    </span>`)}
    <span class="resume-go">Reprendre au trou ${hole.n} ${icon('next')}</span>
  </button>`;
}

export function homeScreen() {
  const active = listGames('active');
  const finished = listGames('finished').length;
  return html`
    <header class="masthead">
      <h1 tabindex="-1">Trou <span>19</span></h1>
      <p>Jeux et scores de golf</p>
    </header>
    <main class="page">
      ${updateReady() ? html`<aside class="strip-note" data-key="update">
        ${icon('flag')}<p><strong>Une nouvelle version est prête.</strong> Vos parties sont conservées.</p>
        <div class="strip-actions"><button type="button" class="btn btn-small btn-primary" data-action="update-app">Mettre à jour</button></div>
      </aside>` : ''}
      ${active.length ? html`<section data-key="active">
        <h2 class="section-title">${active.length > 1 ? 'Parties en cours' : 'Partie en cours'}</h2>
        <div class="stack">${active.map(resumeCard)}</div>
      </section>` : ''}
      <section data-key="new">
        <h2 class="section-title">Nouvelle partie</h2>
        <div class="game-list">
          ${GAME_TYPES.map((type) => html`<button type="button" class="game-row" data-action="new-game" data-type="${type}">
            <span class="game-row-text"><strong>${GAMES[type].name}</strong><span>${GAMES[type].tagline}</span></span>
            <span class="game-row-count">${GAMES[type].countLabel}</span>
            ${icon('next')}
          </button>`)}
        </div>
      </section>
      <nav class="home-links" aria-label="Autres écrans" data-key="links">
        <button type="button" class="btn" data-action="go" data-to="#/historique">${icon('history')} Historique${finished ? ` (${finished})` : ''}</button>
        <button type="button" class="btn" data-action="rules" data-type="wolf">${icon('book')} Règles</button>
        <button type="button" class="btn" data-action="go" data-to="#/reglages">${icon('gear')} Réglages</button>
      </nav>
      ${installStrip()}
      ${offlineReady() ? html`<p class="offline-ok" data-key="offline">${icon('check')} Prête à fonctionner sans réseau</p>` : ''}
    </main>`;
}

onAction({
  'new-game': ({ type }) => {
    const draft = { ...newDraft(), ...getDraft(), type };
    setDraft(fitPlayers(draft));
    navigate('#/nouvelle');
  },
  'update-app': applyUpdate,
});
