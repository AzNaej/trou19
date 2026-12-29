/** Aide à l'installation : bouton natif sur Android, mode d'emploi sur iPhone. */
import { html, icon } from './dom.js';
import { onAction, openSheet, render, sheetHeader, toast } from './core.js';
import { canPrompt, isInstalled, isIos, promptInstall } from '../pwa.js';
import { getPrefs, setPrefs } from '../store.js';

export function installStrip() {
  if (isInstalled() || getPrefs().installDismissed) return '';
  return html`<aside class="strip-note" data-key="install">
    ${icon('phone')}
    <p><strong>Installez l'app</strong> pour l'ouvrir sans réseau, en plein écran.</p>
    <div class="strip-actions">
      <button type="button" class="btn btn-small btn-primary" data-action="install">Installer</button>
      <button type="button" class="btn btn-small" data-action="install-later">Plus tard</button>
    </div>
  </aside>`;
}

function view() {
  return html`${sheetHeader('Installer Trou 19')}
    <div class="rules">
      ${isIos() ? html`
        <ol class="steps">
          <li>Touchez <strong>Partager</strong> ${icon('share')} dans Safari. S'il n'est pas visible, il est dans le menu <strong>•••</strong>.</li>
          <li>Faites défiler, puis touchez <strong>Sur l'écran d'accueil</strong>.</li>
          <li>Touchez <strong>Ajouter</strong>.</li>
          <li>Ouvrez l'app une première fois avec du réseau. Elle fonctionne ensuite hors ligne.</li>
        </ol>
        <p class="note">Installez avant de commencer une partie : sur iPhone, l'app installée ne reprend pas les données saisies dans Safari.</p>`
      : html`
        <ol class="steps">
          <li>Ouvrez le menu <strong>⋮</strong> de Chrome.</li>
          <li>Touchez <strong>Installer l'application</strong> ou <strong>Ajouter à l'écran d'accueil</strong>.</li>
          <li>Confirmez. L'app fonctionne ensuite hors ligne.</li>
        </ol>`}
    </div>`;
}

onAction({
  install: async () => {
    if (canPrompt()) {
      if (await promptInstall()) toast('Installation lancée');
      return;
    }
    openSheet(view, 'Installer Trou 19');
  },
  'install-later': () => {
    setPrefs({ installDismissed: true });
    render();
  },
});
