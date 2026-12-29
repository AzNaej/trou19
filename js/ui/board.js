import { compute, gameName } from '../engine/index.js';
import { matchLabel, matchLeader, matchScore } from '../engine/nassau.js';
import { PICKUP, strokeTotals } from '../engine/round.js';
import { amount, date, signedAmount, toPar, typo } from '../format.js';
import { copyText, shareText, summaryText } from '../share.js';
import { deleteGame, getGame, updateGame } from '../store.js';
import { html, icon } from './dom.js';
import { confirm, navigate, onAction, render, toast } from './core.js';
import { badge, segmented, topbar } from './parts.js';

const session = { id: null, card: 'gross' };

function ranking(game, result) {
  const money = game.stake.kind !== 'none';
  return html`<section class="board" aria-label="Classement">
    <div class="board-head"><strong>Classement</strong><span>${result.doneCount} / ${game.holes.length} trous</span></div>
    ${result.ranking.map(({ player: p, rank, tied }) => {
      const total = strokeTotals(result.round, p);
      const detail = [];
      if (total.holes) detail.push(`${total.gross} brut (${toPar(total.grossToPar)})`);
      if (total.holes && game.useNet) detail.push(`${total.net} net`);
      if (game.type === 'stableford' && !result.stroke && game.useNet) detail.push(`${result.grossPoints[p]} pts bruts`);
      return html`<div class="slat slat-tall">
        <span class="slat-rank">${result.doneCount ? `${tied ? '=' : ''}${rank}` : '–'}</span>
        ${badge(p, game.players[p].name)}
        <span class="slat-name">${game.players[p].name}</span>
        <span class="slat-value">${result.metric(p)}</span>
        ${money ? html`<span class="slat-money ${result.balances[p] < 0 ? 'neg' : ''}">${signedAmount(result.balances[p], game.stake.kind)}</span>` : html`<span></span>`}
        <small class="slat-detail">${detail.join(' · ')}</small>
      </div>`;
    })}
  </section>`;
}

function matches(game, result) {
  return html`<section class="block" data-key="matches">
    <h2>Matchs</h2>
    <ul class="matches">
      ${result.matches.map((match) => html`<li class="${match.press ? 'press' : ''}">
        <span>${matchLabel(game, match)}</span>
        <strong>${matchLeader(game, result, match) ?? ''} <em>${matchScore(match)}</em></strong>
      </li>`)}
    </ul>
  </section>`;
}

function debts(game, result, finished) {
  const { kind } = game.stake;
  return html`<section class="block" data-key="debts">
    <h2>Qui doit quoi</h2>
    ${finished ? '' : html`<p class="hint">Si la partie s'arrêtait maintenant.</p>`}
    ${result.transfers.length === 0 ? html`<p class="none">Personne ne doit rien.</p>` : html`<ul class="debts">
      ${result.transfers.map((t) => html`<li>
        ${badge(t.from, game.players[t.from].name)}
        <span><strong>${game.players[t.from].name}</strong> doit à <strong>${game.players[t.to].name}</strong></span>
        <b>${amount(t.amount, kind)}</b>
      </li>`)}
    </ul>`}
    ${result.leftover > 0 && finished && game.type === 'skins' ? html`<p class="hint">${typo(`${result.leftover} skin${result.leftover > 1 ? 's' : ''} non attribué${result.leftover > 1 ? 's' : ''}.`)}</p>` : ''}
  </section>`;
}

/* ---- Carte de score ---- */

function sum(values) {
  const known = values.filter((v) => typeof v === 'number');
  return known.length ? known.reduce((a, b) => a + b, 0) : null;
}

/** Colonnes : trous, avec sous-totaux aller et retour sur 18 trous. */
function columns(n) {
  const holes = (from, to) => Array.from({ length: to - from }, (_, i) => from + i);
  if (n === 9) return [...holes(0, 9), { label: 'Tot.', over: holes(0, 9) }];
  return [
    ...holes(0, 9), { label: 'Aller', over: holes(0, 9) },
    ...holes(9, 18), { label: 'Ret.', over: holes(9, 18) },
    { label: 'Tot.', over: holes(0, 18) },
  ];
}

function scoreCell(diff, text, dots = 0) {
  let shape = '';
  if (diff !== null && diff <= -2) shape = 'eagle';
  else if (diff === -1) shape = 'birdie';
  else if (diff === 1) shape = 'bogey';
  else if (diff !== null && diff >= 2) shape = 'double';
  return html`<td><span class="mark ${shape}">${text}</span>${dots > 0 ? html`<i class="dots" aria-label="${dots} coup${dots > 1 ? 's' : ''} reçu${dots > 1 ? 's' : ''}">${'•'.repeat(dots)}</i>` : ''}</td>`;
}

function playerCells(game, result, p, cols) {
  const { round } = result;
  const mode = session.card;
  return cols.map((c) => {
    if (typeof c === 'object') {
      const values = c.over.map((h) => {
        if (mode === 'points') return result.holes[h].status === 'done' ? result.holes[h].points[p] : null;
        const score = round.counted[h][p];
        if (score === null) return null;
        return mode === 'net' ? score - round.strokes[h][p] : score;
      });
      return html`<td class="total">${sum(values) ?? '–'}</td>`;
    }
    const score = round.gross[c][p];
    if (mode === 'points') {
      const hole = result.holes[c];
      const points = hole.points[p];
      return html`<td class="${points ? 'scored' : ''}">${hole.status === 'done' ? points || '·' : ''}</td>`;
    }
    if (score === null) return html`<td></td>`;
    if (score === PICKUP) return html`<td><span class="mark">X</span></td>`;
    const strokes = round.strokes[c][p];
    const value = mode === 'net' ? score - strokes : score;
    return scoreCell(value - round.holes[c].par, value, mode === 'gross' ? strokes : 0);
  });
}

function scorecard(game, result) {
  const cols = columns(game.holes.length);
  const pointsLabel = { wolf: 'Points', skins: 'Skins', nassau: 'Trous gagnés', stableford: 'Points' }[game.type];
  const options = [{ value: 'gross', label: 'Brut' }];
  if (game.useNet) options.push({ value: 'net', label: 'Net' });
  if (!result.stroke) options.push({ value: 'points', label: pointsLabel });
  if (!options.some((o) => o.value === session.card)) session.card = 'gross';

  const line = (name, pick) => html`<tr class="line-info"><th scope="row">${name}</th>${cols.map((c) => (typeof c === 'object'
    ? html`<td class="total">${pick === 'si' ? '' : sum(c.over.map((h) => game.holes[h].par))}</td>`
    : html`<td>${game.holes[c][pick]}</td>`))}</tr>`;

  return html`<section class="block" data-key="card">
    <h2>Carte de score</h2>
    ${options.length > 1 ? segmented({ action: 'card-mode', label: 'Affichage de la carte', value: session.card, options }) : ''}
    <div class="card-scroll" tabindex="0" role="region" aria-label="Carte de score, défilement horizontal">
      <table class="card">
        <thead><tr><th scope="col">Trou</th>${cols.map((c) => (typeof c === 'object' ? html`<th scope="col" class="total">${c.label}</th>` : html`<th scope="col">${game.holes[c].n}</th>`))}</tr></thead>
        <tbody>
          ${line('Par', 'par')}
          ${line('SI', 'si')}
          ${game.type === 'wolf' ? html`<tr class="line-info"><th scope="row">Loup</th>${cols.map((c) => {
            if (typeof c === 'object') return html`<td class="total"></td>`;
            const hole = result.holes[c];
            const mark = { lone: ' S', blind: ' A' }[hole.choice] ?? '';
            return html`<td>${hole.choice ? `${game.players[hole.wolf].name[0].toUpperCase()}${mark}` : ''}</td>`;
          })}</tr>` : ''}
          ${game.players.map((player, p) => html`<tr><th scope="row">${player.name}</th>${playerCells(game, result, p, cols)}</tr>`)}
        </tbody>
      </table>
    </div>
    <p class="hint">${session.card === 'points'
      ? typo('· : aucun point sur le trou.')
      : typo(`Rond : sous le par. Carré : au-dessus.${game.useNet && session.card === 'gross' ? ' Point : coup reçu.' : ''}`)}${game.type === 'wolf' ? ' S : solitaire, A : aveugle.' : ''}</p>
  </section>`;
}

/* ---- Écran ---- */

export function boardScreen(id) {
  if (session.id !== id) Object.assign(session, { id, card: 'gross' });
  const game = getGame(id);
  const result = compute(game);
  const finished = game.status === 'finished';
  const hole = game.holes[game.currentHole];

  return html`
    ${topbar({
      title: gameName(game),
      subtitle: [game.courseName, date(game.createdAt)].filter(Boolean).join(' · '),
      back: finished ? '#/historique' : `#/partie/${id}`,
      backLabel: finished ? 'Historique' : 'Retour au trou',
      rules: game.type,
    })}
    <main class="page has-dock" data-key="board">
      ${ranking(game, result)}
      ${game.type === 'nassau' ? matches(game, result) : ''}
      ${game.stake.kind === 'none' ? '' : debts(game, result, finished)}
      ${scorecard(game, result)}
      <section class="block" data-key="share">
        <h2>Partager</h2>
        <div class="row-actions">
          <button type="button" class="btn btn-primary" data-action="share">${icon('share')} Partager</button>
          <button type="button" class="btn" data-action="copy">${icon('copy')} Copier le texte</button>
        </div>
      </section>
      <section class="row-actions" data-key="manage">
        ${finished ? html`<button type="button" class="btn" data-action="reopen">${icon('pencil')} Rouvrir pour corriger</button>` : ''}
        <button type="button" class="btn btn-quiet-danger" data-action="game-delete">${icon('trash')} Supprimer la partie</button>
      </section>
    </main>
    <footer class="dock dock-single">
      ${finished
        ? html`<button type="button" class="btn btn-go" data-action="go" data-to="#/">Accueil</button>`
        : html`<button type="button" class="btn btn-go" data-action="go" data-to="#/partie/${id}">${icon('back')} Retour au trou ${hole.n}</button>`}
    </footer>`;
}

async function copySummary() {
  const copied = await copyText(summaryText(getGame(session.id)));
  toast(copied ? 'Résumé copié : collez-le dans WhatsApp' : 'Copie refusée par le navigateur');
}

onAction({
  'card-mode': ({ value }) => { session.card = value; render(); },
  copy: copySummary,
  share: async () => {
    if (await shareText(summaryText(getGame(session.id))) === 'unavailable') await copySummary();
  },
  reopen: () => {
    updateGame(session.id, (game) => { game.status = 'active'; game.finishedAt = null; });
    navigate(`#/partie/${session.id}`);
  },
  'game-delete': async () => {
    const { id } = session;
    const game = getGame(id);
    const ok = await confirm({
      title: 'Supprimer cette partie ?',
      text: 'Les scores et les comptes seront effacés de ce téléphone. Impossible d’annuler.',
      yes: 'Supprimer',
      danger: true,
    });
    if (!ok) return;
    navigate(game.status === 'finished' ? '#/historique' : '#/', { replace: true });
    deleteGame(id);
    toast('Partie supprimée');
  },
});
