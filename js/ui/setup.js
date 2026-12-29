import { GAMES, GAME_TYPES } from '../engine/index.js';
import { PAIRINGS } from '../engine/nassau.js';
import { amount, STAKES } from '../format.js';
import {
  createGame, draftProblem, DRINK_STEPS, EURO_STEPS, fitPlayers, formatIndex, newDraft, parseIndex, playedHoles,
} from '../model.js';
import {
  getDraft, listCourses, listPlayers, requestPersistence, saveCourse, saveGame, savePlayer, setDraft,
} from '../store.js';
import { html, icon } from './dom.js';
import { navigate, onAction, onInput, render, toast } from './core.js';
import { openHoles } from './holes.js';
import { segmented, toggle, topbar } from './parts.js';

const STAKE_HINT = {
  point: 'par point d’écart, entre chaque paire de joueurs',
  coup: 'par coup d’écart, entre chaque paire de joueurs',
  skin: 'par skin, payé par chaque adversaire',
  match: 'par match : aller, retour, total et relances',
};

export function loadDraft() {
  const base = newDraft();
  const saved = getDraft() ?? {};
  const options = { ...base.options };
  Object.keys(options).forEach((type) => { options[type] = { ...options[type], ...saved.options?.[type] }; });
  return { ...base, ...saved, options };
}

function change(mutate) {
  const draft = loadDraft();
  mutate(draft);
  setDraft(draft);
  render();
}

const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const label = (player, i) => player.name.trim() || `Joueur ${i + 1}`;

/** Un nom de parcours déjà connu recharge ses pars et stroke index. */
function resolveCourse(draft) {
  const known = listCourses().find((course) => sameName(course.name, draft.courseName));
  if (!known) {
    draft.courseId = null;
  } else if (known.id !== draft.courseId) {
    draft.courseId = known.id;
    draft.courseName = known.name;
    draft.holes = known.holes.map((hole) => ({ ...hole }));
  }
}

function playersSection(draft) {
  const game = GAMES[draft.type];
  const min = game.counts[0];
  const max = game.counts[game.counts.length - 1];
  const count = draft.players.length;
  const known = listPlayers().filter((p) => !draft.players.some((other) => sameName(other.name, p.name)));
  const canAdd = count < max || draft.players.some((p) => !p.name.trim());

  return html`<section class="block" data-key="players">
    <h2>Joueurs${draft.type === 'wolf' ? ', dans l’ordre du Loup' : ''}</h2>
    <div class="player-inputs">
      ${draft.players.map((player, i) => html`<div class="player-input">
        <span class="badge c${i}" aria-hidden="true">${i + 1}</span>
        <input type="text" class="field" data-input="player-name" data-i="${i}" value="${player.name}" placeholder="Joueur ${i + 1}" aria-label="Nom du joueur ${i + 1}" maxlength="18" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="done">
        ${draft.useNet ? html`<input type="text" class="field field-index" data-input="player-index" data-leave="player-index-leave" data-i="${i}" value="${formatIndex(player.index)}" placeholder="Index" aria-label="Index du joueur ${i + 1}" inputmode="decimal" maxlength="5" autocomplete="off" enterkeyhint="done">` : ''}
        <button type="button" class="icon-btn" data-action="player-up" data-i="${i}" aria-label="Monter ${label(player, i)}" ${i === 0 ? html`disabled` : ''}>${icon('up')}</button>
        <button type="button" class="icon-btn" data-action="player-remove" data-i="${i}" aria-label="Retirer ${label(player, i)}" ${count <= min ? html`disabled` : ''}>${icon('close')}</button>
      </div>`)}
    </div>
    ${known.length && canAdd ? html`<div class="chips" aria-label="Joueurs enregistrés">
      ${known.slice(0, 12).map((p) => html`<button type="button" class="chip" data-action="player-known" data-id="${p.id}">${icon('plus')} ${p.name}</button>`)}
    </div>` : ''}
    <div class="row-actions">
      ${count < max ? html`<button type="button" class="btn" data-action="player-add">${icon('plus')} Ajouter un joueur</button>` : ''}
      ${draft.type === 'wolf' ? html`<button type="button" class="btn" data-action="player-shuffle">${icon('shuffle')} Tirer l'ordre au sort</button>` : ''}
    </div>
    ${draft.type === 'nassau' && count === 4 ? html`<h3>Équipes</h3>
      <div class="pairings" role="group" aria-label="Équipes">
        ${PAIRINGS.map((sides, k) => html`<button type="button" class="pairing" data-action="pairing" data-value="${k}" aria-pressed="${draft.options.nassau.pairing === k ? 'true' : 'false'}">
          ${sides.map((side, s) => html`${s ? html`<em>contre</em>` : ''}<span>${side.map((p) => label(draft.players[p], p)).join(' + ')}</span>`)}
        </button>`)}
      </div>` : ''}
    ${toggle({ action: 'net', key: 'useNet', on: draft.useNet, label: 'Coups rendus (net)', hint: 'Tient compte de l’index de chacun' })}
    ${draft.useNet ? html`${segmented({
      action: 'hcp-mode',
      label: 'Calcul des coups rendus',
      value: draft.hcpModes[draft.type] ?? game.hcpMode,
      options: [{ value: 'diff', label: 'Écart avec le meilleur' }, { value: 'full', label: 'Handicap entier' }],
    })}
    ${draft.players.some((p) => p.index === null) ? html`<p class="hint">Un joueur sans index joue à 0.</p>` : ''}` : ''}
  </section>`;
}

function courseSection(draft) {
  const par = playedHoles(draft).reduce((sum, hole) => sum + hole.par, 0);
  const courses = listCourses().filter((c) => c.id !== draft.courseId);
  const span = draft.holesCount === 18 ? '18' : draft.nine;
  return html`<section class="block" data-key="course">
    <h2>Parcours</h2>
    ${segmented({
      action: 'span', label: 'Trous joués', value: span,
      options: [{ value: '18', label: '18 trous' }, { value: 'front', label: '9 aller' }, { value: 'back', label: '9 retour' }],
    })}
    <input type="text" class="field" data-input="course-name" data-leave="course-leave" value="${draft.courseName}" placeholder="Nom du golf (facultatif)" aria-label="Nom du golf" maxlength="40" autocomplete="off" enterkeyhint="done">
    ${courses.length ? html`<div class="chips" aria-label="Parcours enregistrés">
      ${courses.slice(0, 12).map((c) => html`<button type="button" class="chip" data-action="course-known" data-id="${c.id}">${icon('flag')} ${c.name}</button>`)}
    </div>` : ''}
    <button type="button" class="btn btn-wide" data-action="course-holes">${icon('pencil')} Par ${par} · Modifier pars et index</button>
  </section>`;
}

function stakeSection(draft) {
  const { kind, value } = draft.stake;
  const stroke = draft.type === 'stableford' && draft.options.stableford.format === 'stroke';
  return html`<section class="block" data-key="stake">
    <h2>Mise</h2>
    ${segmented({
      action: 'stake-kind', label: 'Type de mise', value: kind,
      options: Object.entries(STAKES).map(([key, s]) => ({ value: key, label: s.label })),
    })}
    ${kind === 'none' ? html`<p class="hint">On joue pour l'honneur : aucun montant affiché.</p>` : html`<div class="stepper">
      <button type="button" class="step" data-action="stake-step" data-by="-1" aria-label="Diminuer la mise">${icon('minus')}</button>
      <output><strong>${amount(value * 100, kind)}</strong><small>${STAKE_HINT[stroke ? 'coup' : GAMES[draft.type].unit]}</small></output>
      <button type="button" class="step" data-action="stake-step" data-by="1" aria-label="Augmenter la mise">${icon('plus')}</button>
    </div>`}
  </section>`;
}

function optionsSection(draft) {
  const o = draft.options[draft.type];
  const last = draft.holesCount === 18 ? 'aux trous 17 et 18' : 'au dernier trou';
  const content = {
    wolf: () => html`
      ${toggle({ action: 'option', key: 'carryover', on: o.carryover, label: 'Report des points', hint: 'Après une égalité, le trou suivant compte ×2, ×3…' })}
      ${toggle({ action: 'option', key: 'lastPlaceWolf', on: o.lastPlaceWolf, label: 'Le dernier devient Loup', hint: `Au joueur en dernière place ${last}` })}`,
    skins: () => html`
      ${toggle({ action: 'option', key: 'carryover', on: o.carryover, label: 'Report du skin', hint: 'Après une égalité, le skin s’ajoute au trou suivant' })}`,
    nassau: () => html`
      ${toggle({ action: 'option', key: 'autoPress', on: o.autoPress, label: 'Relance automatique', hint: 'Nouveau match dès qu’un camp est mené de 2 trous' })}
      ${o.autoPress && draft.holesCount === 18 ? toggle({ action: 'option', key: 'pressTotal', on: o.pressTotal, label: 'Relancer aussi le total', hint: 'Sinon, seulement l’aller et le retour' }) : ''}
      ${draft.holesCount === 9 ? html`<p class="hint">Sur 9 trous, un seul match se joue.</p>` : ''}`,
    stableford: () => segmented({
      action: 'format', label: 'Formule', value: o.format,
      options: [{ value: 'stableford', label: 'Points Stableford' }, { value: 'stroke', label: 'Stroke play' }],
    }),
  };
  return html`<section class="block" data-key="options-${draft.type}">
    <h2>${draft.type === 'stableford' ? 'Formule' : 'Options'}</h2>
    ${content[draft.type]()}
  </section>`;
}

export function setupScreen() {
  const draft = loadDraft();
  const problem = draftProblem(draft);
  return html`
    ${topbar({ title: 'Nouvelle partie', rules: draft.type })}
    <main class="page has-dock">
      <section class="block" data-key="type">
        <h2>Jeu</h2>
        <div class="type-grid" role="group" aria-label="Jeu">
          ${GAME_TYPES.map((type) => html`<button type="button" data-action="type" data-value="${type}" aria-pressed="${draft.type === type ? 'true' : 'false'}">
            <strong>${GAMES[type].name}</strong><small>${GAMES[type].countLabel}</small>
          </button>`)}
        </div>
        <p class="hint">${GAMES[draft.type].tagline}</p>
      </section>
      ${playersSection(draft)}
      ${optionsSection(draft)}
      ${courseSection(draft)}
      ${stakeSection(draft)}
    </main>
    <footer class="dock dock-single">
      ${problem ? html`<p class="dock-problem">${problem}</p>` : ''}
      <button type="button" class="btn btn-go" data-action="start" ${problem ? html`disabled` : ''}>${icon('flag')} Démarrer la partie</button>
    </footer>`;
}

onAction({
  type: ({ value }) => change((d) => { d.type = value; fitPlayers(d); }),
  option: ({ name }) => change((d) => { d.options[d.type][name] = !d.options[d.type][name]; }),
  format: ({ value }) => change((d) => { d.options.stableford.format = value; }),
  pairing: ({ value }) => change((d) => { d.options.nassau.pairing = Number(value); }),
  net: () => change((d) => { d.useNet = !d.useNet; }),
  'hcp-mode': ({ value }) => change((d) => { d.hcpModes[d.type] = value; }),

  'player-add': () => change((d) => { d.players.push({ name: '', index: null }); }),
  'player-remove': ({ i }) => change((d) => { d.players.splice(Number(i), 1); }),
  'player-up': ({ i }) => change((d) => {
    const k = Number(i);
    [d.players[k - 1], d.players[k]] = [d.players[k], d.players[k - 1]];
  }),
  'player-shuffle': () => {
    change((d) => {
      for (let i = d.players.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [d.players[i], d.players[j]] = [d.players[j], d.players[i]];
      }
    });
    toast('Ordre tiré au sort');
  },
  'player-known': ({ id }) => change((d) => {
    const known = listPlayers().find((p) => p.id === id);
    if (!known) return;
    const player = { name: known.name, index: known.index };
    const free = d.players.findIndex((p) => !p.name.trim());
    if (free >= 0) d.players[free] = player;
    else d.players.push(player);
  }),
  'player-index-leave': (_, field) => {
    if (field.value.trim() && parseIndex(field.value) === null) toast('Index attendu entre 0 et 54, par exemple 18,4');
  },

  span: ({ value }) => change((d) => {
    d.holesCount = value === '18' ? 18 : 9;
    if (value !== '18') d.nine = value;
  }),
  'course-known': ({ id }) => change((d) => {
    const known = listCourses().find((c) => c.id === id);
    if (!known) return;
    d.courseName = known.name;
    d.courseId = null;
    resolveCourse(d);
  }),
  'course-leave': () => change(resolveCourse),
  'course-holes': () => {
    const draft = loadDraft();
    let range = [0, 17];
    if (draft.holesCount === 9) range = draft.nine === 'back' ? [9, 17] : [0, 8];
    openHoles({
      title: draft.courseName.trim() || 'Parcours',
      range,
      read: () => loadDraft().holes,
      write: (holes) => change((d) => { d.holes = holes; }),
    });
  },

  'stake-kind': ({ value }) => change((d) => {
    const drink = (kind) => kind === 'beer' || kind === 'coffee';
    if (value !== 'none' && drink(value) !== drink(d.stake.kind)) d.stake.value = 1;
    d.stake.kind = value;
  }),
  'stake-step': ({ by }) => change((d) => {
    const steps = d.stake.kind === 'eur' ? EURO_STEPS : DRINK_STEPS;
    const position = Math.max(0, steps.indexOf(d.stake.value)) + Number(by);
    d.stake.value = steps[Math.min(steps.length - 1, Math.max(0, position))];
  }),

  start: () => {
    const draft = loadDraft();
    if (draftProblem(draft)) return;
    if (draft.courseName.trim()) {
      resolveCourse(draft);
      const course = saveCourse({ id: draft.courseId ?? undefined, name: draft.courseName.trim(), holes: draft.holes });
      draft.courseId = course.id;
    }
    const known = listPlayers();
    draft.players.forEach((player) => {
      if (!player.name.trim()) return;
      const existing = known.find((p) => sameName(p.name, player.name));
      savePlayer({ ...existing, name: player.name.trim(), index: player.index ?? existing?.index ?? null });
    });
    setDraft(draft);
    const game = createGame(draft);
    if (!saveGame(game)) return;
    requestPersistence();
    navigate(`#/partie/${game.id}`, { replace: true });
  },
});

onInput({
  'player-name': (value, { i }) => change((d) => { d.players[Number(i)].name = value; }),
  'player-index': (value, { i }) => change((d) => { d.players[Number(i)].index = parseIndex(value); }),
  'course-name': (value) => change((d) => { d.courseName = value; }),
});
