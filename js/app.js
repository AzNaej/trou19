/** Point d'entrée : routes, démarrage et reprise de partie. */
import { getGame, getPrefs, onStorageError, setPrefs } from './store.js';
import { isInstalled, onPwaChange, startServiceWorker } from './pwa.js';
import { closeSheet, listen, render, setScreen, toast } from './ui/core.js';
import { homeScreen } from './ui/home.js';
import { setupScreen } from './ui/setup.js';
import { centerStrip, playScreen } from './ui/play.js';
import { boardScreen } from './ui/board.js';
import { historyScreen } from './ui/history.js';
import { settingsScreen } from './ui/settings.js';
import './ui/rules.js';

const RESUME_WINDOW = 6 * 60 * 60 * 1000;

function route() {
  const [name, id, view] = window.location.hash.replace(/^#\//, '').split('/');
  if (name === 'nouvelle') return { screen: setupScreen };
  if (name === 'historique') return { screen: historyScreen };
  if (name === 'reglages') return { screen: settingsScreen };
  if (name === 'partie') {
    const game = getGame(id);
    if (game) {
      /* Une partie terminée n'a plus d'écran de saisie. */
      const playing = view !== 'classement' && game.status === 'active';
      return { screen: () => (getGame(id) ? (playing ? playScreen(id) : boardScreen(id)) : homeScreen()), playing: playing ? id : null };
    }
  }
  return { screen: homeScreen };
}

function show() {
  const { screen, playing = null } = route();
  setPrefs({ playing });
  closeSheet();
  setScreen(screen);
  document.getElementById('app').replaceChildren();
  render();
  window.scrollTo(0, 0);
  centerStrip();
  document.querySelector('#app h1')?.focus({ preventScroll: true });
}

/** Le téléphone a fermé l'app en plein parcours : on rouvre directement le trou en cours. */
function resumeRecentGame() {
  if (window.location.hash.length > 2 || !isInstalled()) return;
  const { playing } = getPrefs();
  const game = playing ? getGame(playing) : null;
  if (game?.status === 'active' && Date.now() - game.updatedAt < RESUME_WINDOW) {
    window.history.replaceState(null, '', '#/');
    window.history.pushState(null, '', `#/partie/${game.id}`);
  }
}

onStorageError(() => toast('Enregistrement impossible : espace de stockage plein ou bloqué'));
listen();
resumeRecentGame();
show();
window.addEventListener('hashchange', show);
window.addEventListener('storage', render);
onPwaChange(render);
startServiceWorker();

/* Sur iOS, :active ne réagit au doigt que si la page écoute le toucher. */
document.addEventListener('touchstart', () => {}, { passive: true });

