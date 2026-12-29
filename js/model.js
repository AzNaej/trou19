/** Création d'une partie : brouillon de configuration, puis partie jouable. */
import { GAMES } from './engine/index.js';
import { newId } from './store.js';

const DEFAULT_PARS = [4, 5, 4, 3, 4, 4, 3, 5, 4, 4, 4, 3, 5, 4, 4, 3, 4, 5];
const DEFAULT_SI = [7, 3, 11, 17, 1, 9, 15, 5, 13, 8, 4, 16, 6, 12, 2, 18, 10, 14];

export const MAX_SCORE = 20;
export const EURO_STEPS = [0.1, 0.2, 0.5, 1, 2, 3, 5, 10, 20, 50];
export const DRINK_STEPS = [1, 2, 3, 4, 5];

export function defaultHoles() {
  return DEFAULT_PARS.map((par, i) => ({ par, si: DEFAULT_SI[i] }));
}

export function newDraft() {
  return {
    type: 'skins',
    players: [{ name: '', index: null }, { name: '', index: null }],
    courseId: null,
    courseName: '',
    holes: defaultHoles(),
    holesCount: 18,
    nine: 'front',
    useNet: false,
    hcpModes: {},
    stake: { kind: 'eur', value: 1 },
    options: Object.fromEntries(Object.entries(GAMES).map(([type, g]) => [type, { ...g.defaults }])),
  };
}

/** Ajuste le nombre de lignes de joueurs au jeu choisi, sans jamais effacer un nom saisi. */
export function fitPlayers(draft) {
  const { counts } = GAMES[draft.type];
  const min = counts[0];
  const max = counts[counts.length - 1];
  while (draft.players.length < min) draft.players.push({ name: '', index: null });
  if (draft.type === 'nassau' && draft.players.length === 3) draft.players.push({ name: '', index: null });
  for (let i = draft.players.length - 1; i >= 0 && draft.players.length > max; i -= 1) {
    if (!draft.players[i].name.trim()) draft.players.splice(i, 1);
  }
  return draft;
}

/** Trous joués, dans l'ordre, avec leur numéro sur le parcours. */
export function playedHoles(draft) {
  const all = draft.holes.map((hole, i) => ({ n: i + 1, par: hole.par, si: hole.si }));
  if (draft.holesCount === 18) return all;
  return draft.nine === 'back' ? all.slice(9) : all.slice(0, 9);
}

/** Donne un stroke index à un trou en l'échangeant avec celui qui l'avait : jamais de doublon. */
export function swapStrokeIndex(holes, position, si) {
  const other = holes.findIndex((hole) => hole.si === si);
  if (other >= 0 && other !== position) holes[other].si = holes[position].si;
  holes[position].si = si;
}

/** Raison pour laquelle la partie ne peut pas démarrer, ou null. */
export function draftProblem(draft) {
  const game = GAMES[draft.type];
  const count = draft.players.length;
  if (game.counts.includes(count)) return null;
  const max = game.counts[game.counts.length - 1];
  if (count > max) return `${game.name} se joue à ${max} au maximum : retirez ${count - max} joueur${count - max > 1 ? 's' : ''}.`;
  return `${game.name} : ${game.countLabel}.`;
}

export function createGame(draft) {
  const holes = playedHoles(draft);
  const players = draft.players.map((p, i) => ({
    name: p.name.trim() || `Joueur ${i + 1}`,
    index: p.index ?? null,
  }));
  const now = Date.now();
  return {
    id: newId(),
    type: draft.type,
    status: 'active',
    createdAt: now,
    updatedAt: now,
    finishedAt: null,
    courseId: draft.courseId,
    courseName: draft.courseName.trim(),
    players,
    holes,
    options: { ...draft.options[draft.type] },
    useNet: draft.useNet,
    hcpMode: draft.hcpModes[draft.type] ?? GAMES[draft.type].hcpMode,
    stake: { ...draft.stake },
    scores: holes.map(() => players.map(() => null)),
    wolf: holes.map(() => null),
    currentHole: 0,
  };
}

/** « 18,4 » → 18.4 ; « +2 » → -2 (mieux que scratch) ; vide ou invalide → null. */
export function parseIndex(text) {
  const clean = String(text).trim().replace(',', '.').replace('−', '-');
  if (!/^[+-]?\d{1,2}(\.\d?)?$/.test(clean)) return null;
  const value = clean.startsWith('+') ? -Number(clean.slice(1)) : Number(clean);
  if (value < -10 || value > 54) return null;
  return value === 0 ? 0 : value;
}

export function formatIndex(index) {
  if (index === null || index === undefined) return '';
  const text = String(Math.abs(index)).replace('.', ',');
  return index < 0 ? `+${text}` : text;
}
