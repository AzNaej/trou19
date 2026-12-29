/**
 * Stockage local (localStorage). Chaque partie a sa propre clé : enregistrer un
 * score n'écrit que quelques kilo-octets, de façon synchrone. Rien n'est perdu si
 * le téléphone se met en veille ou si le système ferme l'application.
 */
import { GAMES } from './engine/index.js';

const PREFIX = 'trou19:';
const GAME = 'game:';

let onError = () => {};
export function onStorageError(handler) { onError = handler; }

function read(key, fallback) {
  try {
    const value = localStorage.getItem(PREFIX + key);
    return value === null ? fallback : JSON.parse(value);
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch (error) {
    onError(error);
    return false;
  }
}

function remove(key) {
  try { localStorage.removeItem(PREFIX + key); } catch { /* stockage indisponible */ }
}

export function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/* ---- Parties ---- */

export function getGame(id) {
  return read(GAME + id, null);
}

export function saveGame(game) {
  game.updatedAt = Date.now();
  return write(GAME + game.id, game);
}

/** Relit la partie, applique la modification, l'enregistre aussitôt. */
export function updateGame(id, change) {
  const game = getGame(id);
  if (!game) return null;
  change(game);
  saveGame(game);
  return game;
}

export function deleteGame(id) {
  remove(GAME + id);
}

export function listGames(status) {
  const games = [];
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key.startsWith(PREFIX + GAME)) continue;
      const game = read(key.slice(PREFIX.length), null);
      if (game && game.status === status) games.push(game);
    }
  } catch { /* stockage indisponible */ }
  return games.sort((a, b) => (b.finishedAt ?? b.updatedAt) - (a.finishedAt ?? a.updatedAt));
}

/* ---- Joueurs et parcours ---- */

const byName = (a, b) => a.name.localeCompare(b.name, 'fr');

export function listPlayers() { return read('players', []).sort(byName); }
export function listCourses() { return read('courses', []).sort(byName); }

function upsert(key, item) {
  const items = read(key, []);
  const same = (other) => other.id === item.id
    || other.name.toLowerCase() === item.name.toLowerCase();
  const position = items.findIndex(same);
  const saved = { ...item, id: position >= 0 ? items[position].id : item.id ?? newId() };
  if (position >= 0) items[position] = saved;
  else items.push(saved);
  write(key, items);
  return saved;
}

export function savePlayer(player) { return upsert('players', player); }
export function saveCourse(course) { return upsert('courses', course); }
export function deletePlayer(id) { write('players', read('players', []).filter((p) => p.id !== id)); }
export function deleteCourse(id) { write('courses', read('courses', []).filter((c) => c.id !== id)); }

/* ---- Préférences et brouillon de partie ---- */

export function getPrefs() { return read('prefs', {}); }
export function setPrefs(patch) { return write('prefs', { ...getPrefs(), ...patch }); }
export function getDraft() { return read('draft', null); }
export function setDraft(draft) { return write('draft', draft); }

/** Demande au navigateur de ne pas purger les données en cas de manque de place. */
export async function requestPersistence() {
  try { await navigator.storage?.persist?.(); } catch { /* non pris en charge */ }
}

/* ---- Sauvegarde ---- */

export function exportBackup() {
  return JSON.stringify({
    app: 'trou19',
    version: 1,
    exportedAt: new Date().toISOString(),
    players: listPlayers(),
    courses: listCourses(),
    games: [...listGames('active'), ...listGames('finished')],
  }, null, 2);
}

const isName = (value) => typeof value === 'string' && value.trim() !== '';
const isHole = (hole) => hole && [3, 4, 5].includes(hole.par) && Number.isInteger(hole.si);

function isGame(game) {
  return Boolean(game)
    && typeof game.id === 'string'
    && Boolean(GAMES[game.type])
    && ['active', 'finished'].includes(game.status)
    && Array.isArray(game.players)
    && GAMES[game.type].counts.includes(game.players.length)
    && game.players.every((p) => p && isName(p.name))
    && Array.isArray(game.holes)
    && [9, 18].includes(game.holes.length)
    && game.holes.every(isHole)
    && Array.isArray(game.scores)
    && game.scores.length === game.holes.length
    && game.scores.every((row) => Array.isArray(row) && row.length === game.players.length)
    && Array.isArray(game.wolf)
    && Boolean(game.options)
    && Boolean(game.stake);
}

/** Fusionne une sauvegarde avec les données présentes. Renvoie le nombre d'éléments importés. */
export function importBackup(text) {
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('Ce fichier n’est pas une sauvegarde lisible.'); }
  if (data?.app !== 'trou19' || !Array.isArray(data.games)) {
    throw new Error('Ce fichier ne vient pas de Trou 19.');
  }
  const players = (data.players ?? []).filter((p) => p && isName(p.name));
  const courses = (data.courses ?? []).filter((c) => c && isName(c.name)
    && Array.isArray(c.holes) && c.holes.length === 18 && c.holes.every(isHole));
  const games = data.games.filter(isGame);
  players.forEach(savePlayer);
  courses.forEach(saveCourse);
  games.forEach((game) => write(GAME + game.id, game));
  return { players: players.length, courses: courses.length, games: games.length };
}
