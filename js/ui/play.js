import { compute, gameName } from '../engine/index.js';
import { PICKUP } from '../engine/round.js';
import { WOLF_POINTS } from '../engine/wolf.js';
import { listNames, plural } from '../engine/text.js';
import { scoreName, typo } from '../format.js';
import { MAX_SCORE, swapStrokeIndex } from '../model.js';
import { getGame, listCourses, saveCourse, updateGame } from '../store.js';
import { html, icon } from './dom.js';
import { closeSheet, confirm, navigate, onAction, onInput, openSheet, render, sheetHeader } from './core.js';
import { siSelect } from './holes.js';
import { badge, topbar } from './parts.js';

const session = { id: null, pad: null, wolfOpen: false };

const current = () => getGame(session.id);
const vibrate = () => navigator.vibrate?.(8);

function update(mutate) {
  updateGame(session.id, mutate);
  render();
}

/* ---- Bandeau du trou ---- */

function holeBanner(game, result, h) {
  const hole = game.holes[h];
  const stake = result.stakes(h);
  return html`<section class="hole-banner">
    <div class="hole-number"><small>Trou</small><strong>${hole.n}</strong></div>
    <button type="button" class="hole-facts" data-action="hole-edit" aria-label="Par ${hole.par}, stroke index ${hole.si}. Modifier">
      <span><small>Par</small><strong>${hole.par}</strong></span>
      <span><small>SI</small><strong>${hole.si}</strong></span>
      ${icon('pencil')}
    </button>
    ${stake ? html`<p class="hole-stake">${typo(stake)}</p>` : ''}
  </section>`;
}

function holeStrip(game, result, h) {
  return html`<nav class="hole-strip" aria-label="Aller à un trou">
    ${game.holes.map((hole, i) => html`<button type="button" class="${result.holes[i].status}" data-action="hole-go" data-h="${i}" ${i === h ? html`aria-current="true"` : ''} aria-label="Trou ${hole.n}${result.holes[i].status === 'done' ? ', complet' : ''}">${hole.n}</button>`)}
  </nav>`;
}

/* ---- Loup ---- */

function wolfPanel(game, result, h) {
  const hole = result.holes[h];
  const name = (p) => game.players[p].name;
  const order = [1, 2, 3, 0].map((k) => name((hole.wolf + k) % 4));
  const mismatch = hole.choice && hole.wolf !== hole.designated;

  if (hole.choice && !session.wolfOpen) {
    const label = { partner: 'Loup et partenaire', lone: 'Loup solitaire', blind: 'Loup aveugle' }[hole.choice];
    return html`<section class="wolf wolf-closed" data-key="wolf-closed-${h}">
      <div><small>${label}</small><strong>${listNames(hole.side.map(name))}</strong><span>contre ${listNames(hole.others.map(name))}</span></div>
      <button type="button" class="btn btn-small" data-action="wolf-edit">Modifier</button>
      ${mismatch ? html`<p class="wolf-warn">Le classement a changé : le Loup serait maintenant ${name(hole.designated)}. <button type="button" class="link" data-action="wolf-reset">Refaire le choix</button></p>` : ''}
    </section>`;
  }
  const choice = (kind, partner, title, detail) => {
    const on = hole.choice === kind && hole.partner === partner;
    return html`<button type="button" data-action="wolf-choose" data-choice="${kind}" data-partner="${partner ?? ''}" aria-pressed="${on ? 'true' : 'false'}"><strong>${title}</strong><small>${detail}</small></button>`;
  };
  const pts = (kind) => plural(WOLF_POINTS[kind].win * hole.multiplier, 'pt');
  return html`<section class="wolf" data-key="wolf-open-${h}">
    <div class="wolf-head"><small>${hole.lastPlace ? 'Loup, car dernier' : 'Le Loup'}</small><strong>${name(hole.wolf)}</strong></div>
    <p class="wolf-order">Départs : ${order.join(', ')}</p>
    <div class="wolf-choices three">${[1, 2, 3].map((k) => (hole.wolf + k) % 4).map((p) => choice('partner', p, `Avec ${name(p)}`, `${pts('partner')} chacun`))}</div>
    <div class="wolf-choices two">
      ${choice('lone', null, `Seul · ${pts('lone')}`, 'après les départs')}
      ${choice('blind', null, `Aveugle · ${pts('blind')}`, 'avant de taper')}
    </div>
  </section>`;
}

/* ---- Lignes de score ---- */

function playerTag(game, hole, p) {
  if (game.type === 'wolf' && hole.wolf === p) return html`<span class="tag tag-wolf">Loup</span>`;
  if (game.type === 'wolf' && hole.partner === p) return html`<span class="tag">Allié</span>`;
  return '';
}

function scoreClass(score, par) {
  if (typeof score !== 'number') return '';
  if (score < par) return 'under';
  return score > par ? 'over' : 'even';
}

function scoreRow(game, result, h, p) {
  const player = game.players[p];
  const hole = result.holes[h];
  const { par } = game.holes[h];
  const score = result.round.gross[h][p];
  const strokes = result.round.strokes[h][p];
  const points = hole.points[p];
  const showPoints = hole.status === 'done' && points > 0 && game.type !== 'nassau' && !result.stroke;

  const notes = [];
  if (typeof score === 'number') notes.push(scoreName(score, par));
  if (score === PICKUP) notes.push('Relevée');
  if (strokes !== 0) {
    notes.push(typeof score === 'number'
      ? `net ${score - strokes}`
      : strokes > 0 ? `reçoit ${plural(strokes, 'coup')}` : `rend ${plural(-strokes, 'coup')}`);
  }

  return html`<div class="score-row ${hole.winners?.includes(p) ? 'won' : ''}">
    ${badge(p, player.name)}
    <div class="score-who">
      <strong>${player.name}</strong>
      <span>${playerTag(game, hole, p)}${showPoints ? html`<span class="tag tag-points">+${points}</span>` : ''}${notes.join(' · ')}</span>
    </div>
    <button type="button" class="step" data-action="score-step" data-p="${p}" data-by="-1" aria-label="Un coup de moins pour ${player.name}">${icon('minus')}</button>
    <button type="button" class="score ${scoreClass(score, par)}" data-action="pad-open" data-p="${p}" aria-label="Score de ${player.name} : ${score === null ? 'non saisi' : score === PICKUP ? 'balle relevée' : score}. Ouvrir le pavé">${score === null ? '–' : score}</button>
    <button type="button" class="step" data-action="score-step" data-p="${p}" data-by="1" aria-label="Un coup de plus pour ${player.name}">${icon('plus')}</button>
  </div>`;
}

function summary(result, h) {
  const { title, detail, lines = [], tone = '' } = result.describe(h);
  return html`<section class="summary ${tone}" aria-live="polite">
    <strong>${typo(title)}</strong>
    ${detail ? html`<p>${typo(detail)}</p>` : ''}
    ${lines.length ? html`<ul>${lines.map((line) => html`<li class="${line.press ? 'press' : ''}"><span>${line.label}</span><b>${line.value}</b></li>`)}</ul>` : ''}
  </section>`;
}

/* ---- Écran ---- */

export function playScreen(id) {
  if (session.id !== id) Object.assign(session, { id, pad: null, wolfOpen: false });
  const game = getGame(id);
  const result = compute(game);
  const h = game.currentHole;
  const last = h === game.holes.length - 1;
  const blank = result.round.status[h] === 'empty';

  return html`
    ${topbar({ title: gameName(game), subtitle: game.courseName, rules: game.type })}
    <main class="page play has-dock" data-key="hole-${h}">
      ${holeBanner(game, result, h)}
      ${holeStrip(game, result, h)}
      ${game.type === 'wolf' ? wolfPanel(game, result, h) : ''}
      <section class="scores" aria-label="Scores du trou">
        ${game.players.map((_, p) => scoreRow(game, result, h, p))}
      </section>
      ${blank ? html`<p class="hint">Premier appui sur + ou − : le par. Appui sur la case : le pavé numérique.</p>` : ''}
      ${summary(result, h)}
    </main>
    <footer class="dock">
      <button type="button" class="btn" data-action="hole-go" data-h="${h - 1}" ${h === 0 ? html`disabled` : ''} aria-label="Trou précédent">${icon('back')}<span>Préc.</span></button>
      <button type="button" class="btn" data-action="go" data-to="#/partie/${id}/classement">${icon('board')}<span>Scores</span></button>
      ${last
        ? html`<button type="button" class="btn btn-go" data-action="finish">Terminer ${icon('flag')}</button>`
        : html`<button type="button" class="btn btn-go" data-action="hole-go" data-h="${h + 1}">Trou ${game.holes[h + 1].n} ${icon('next')}</button>`}
    </footer>`;
}

/** Garde le trou courant visible dans la barre des trous. */
export function centerStrip() {
  const strip = document.querySelector('.hole-strip');
  const active = strip?.querySelector('[aria-current]');
  if (active) strip.scrollLeft = active.offsetLeft - (strip.clientWidth - active.clientWidth) / 2;
}

/* ---- Pavé numérique ---- */

function padView() {
  const game = current();
  const h = game.currentHole;
  const hole = game.holes[h];
  const { par } = hole;
  const p = session.pad;
  const row = game.scores[h];
  return html`${sheetHeader(game.players[p].name, `Trou ${hole.n} · Par ${par}`)}
    <div class="pad-players" role="group" aria-label="Joueur">
      ${game.players.map((player, i) => html`<button type="button" data-action="pad-player" data-p="${i}" aria-pressed="${i === p ? 'true' : 'false'}">${badge(i, player.name)}<strong>${row[i] ?? '–'}</strong><span class="sr">${player.name}</span></button>`)}
    </div>
    <div class="pad">
      ${Array.from({ length: 12 }, (_, i) => i + 1).map((score) => html`<button type="button" class="${scoreClass(score, par)}" data-action="pad-set" data-value="${score}" aria-pressed="${row[p] === score ? 'true' : 'false'}"><strong>${score}</strong><small>${score === 1 ? 'En un' : scoreName(score, par)}</small></button>`)}
    </div>
    <div class="pad-extra">
      <button type="button" class="btn" data-action="pad-set" data-value="${PICKUP}" aria-pressed="${row[p] === PICKUP ? 'true' : 'false'}">Balle relevée</button>
      <button type="button" class="btn" data-action="pad-clear">Effacer</button>
    </div>`;
}

/* ---- Par et stroke index en cours de partie ---- */

function holeView() {
  const game = current();
  const h = game.currentHole;
  const hole = game.holes[h];
  return html`${sheetHeader(`Trou ${hole.n}`)}
    <div class="hole-edit">
      <h3>Par</h3>
      <div class="segmented segmented-big" role="group" aria-label="Par">
        ${[3, 4, 5].map((par) => html`<button type="button" data-action="hole-par" data-par="${par}" aria-pressed="${hole.par === par ? 'true' : 'false'}">${par}</button>`)}
      </div>
      <h3>Stroke index</h3>
      <label class="si-field si-big"><span>SI</span>${siSelect(hole.si, 'hole-si', h)}</label>
      <p class="hint">Choisir un index déjà pris échange les deux trous.${game.courseId ? ' Le parcours enregistré est mis à jour aussi.' : ''}</p>
      <button type="button" class="btn btn-primary" data-action="close-sheet">Terminé</button>
    </div>`;
}

/** Applique une correction à la partie et, si possible, au parcours enregistré. */
function editHole(mutate) {
  updateGame(session.id, (game) => {
    const course = listCourses().find((c) => c.id === game.courseId) ?? null;
    mutate(game, course);
    if (course) saveCourse(course);
  });
  render();
}

/* ---- Actions ---- */

onAction({
  'hole-go': ({ h }) => {
    session.wolfOpen = false;
    update((game) => { game.currentHole = Math.min(game.holes.length - 1, Math.max(0, Number(h))); });
    window.scrollTo(0, 0);
    centerStrip();
  },

  'score-step': ({ p, by }) => {
    vibrate();
    update((game) => {
      const row = game.scores[game.currentHole];
      const score = row[Number(p)];
      const { par } = game.holes[game.currentHole];
      row[Number(p)] = typeof score === 'number'
        ? Math.min(MAX_SCORE, Math.max(1, score + Number(by)))
        : par;
    });
  },

  'pad-open': ({ p }) => {
    session.pad = Number(p);
    openSheet(padView, 'Pavé numérique');
  },
  'pad-player': ({ p }) => {
    session.pad = Number(p);
    render();
  },
  'pad-set': ({ value }) => {
    vibrate();
    const game = current();
    const row = game.scores[game.currentHole];
    row[session.pad] = value === PICKUP ? PICKUP : Number(value);
    const count = row.length;
    const next = Array.from({ length: count - 1 }, (_, k) => (session.pad + 1 + k) % count).find((p) => row[p] === null);
    updateGame(session.id, (g) => { g.scores[g.currentHole] = row; });
    if (next === undefined) {
      closeSheet();
    } else {
      session.pad = next;
      render();
    }
  },
  'pad-clear': () => update((game) => { game.scores[game.currentHole][session.pad] = null; }),

  'wolf-choose': ({ choice, partner }) => {
    vibrate();
    const h = current().currentHole;
    const { wolf } = compute(current()).holes[h];
    session.wolfOpen = false;
    update((game) => { game.wolf[h] = { wolf, choice, partner: partner === '' ? null : Number(partner) }; });
  },
  'wolf-edit': () => { session.wolfOpen = true; render(); },
  'wolf-reset': () => {
    session.wolfOpen = false;
    update((game) => { game.wolf[game.currentHole] = null; });
  },

  'hole-edit': () => openSheet(holeView, 'Modifier le trou'),
  'hole-par': ({ par }) => editHole((game, course) => {
    const hole = game.holes[game.currentHole];
    hole.par = Number(par);
    if (course) course.holes[hole.n - 1].par = hole.par;
  }),

  finish: async () => {
    const id = session.id;
    const game = getGame(id);
    const { incomplete } = compute(game);
    if (incomplete.length > 0) {
      const numbers = listNames(incomplete.map((h) => String(game.holes[h].n)));
      const one = incomplete.length === 1;
      const ok = await confirm({
        title: 'Terminer la partie ?',
        text: `${one ? `Le trou ${numbers} est incomplet et ne comptera pas` : `Les trous ${numbers} sont incomplets et ne compteront pas`}. Vous pourrez rouvrir la partie plus tard.`,
        yes: 'Terminer quand même',
      });
      if (!ok) return;
    }
    updateGame(id, (g) => { g.status = 'finished'; g.finishedAt = Date.now(); });
    navigate(`#/partie/${id}/classement`, { replace: true });
  },
});

onInput({
  'hole-si': (value) => editHole((game, course) => {
    /* Tant que la partie suit le parcours enregistré, l'échange porte sur ses 18 trous. */
    const linked = course && game.holes.every((hole) => course.holes[hole.n - 1].si === hole.si);
    if (linked) {
      swapStrokeIndex(course.holes, game.holes[game.currentHole].n - 1, Number(value));
      game.holes.forEach((hole) => { hole.si = course.holes[hole.n - 1].si; });
    } else {
      swapStrokeIndex(game.holes, game.currentHole, Number(value));
    }
  }),
});
