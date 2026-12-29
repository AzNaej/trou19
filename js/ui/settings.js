import { plural } from '../engine/text.js';
import { formatIndex, parseIndex } from '../model.js';
import { appVersion, isInstalled, offlineReady } from '../pwa.js';
import { saveFile } from '../share.js';
import {
  deleteCourse, deletePlayer, exportBackup, importBackup, listCourses, listPlayers, saveCourse, savePlayer,
} from '../store.js';
import { html, icon } from './dom.js';
import { closeSheet, confirm, onAction, onInput, openSheet, render, sheetHeader, toast } from './core.js';
import { openHoles } from './holes.js';
import { toggle, topbar } from './parts.js';

const session = { player: null, course: null };

export function settingsScreen() {
  const players = listPlayers();
  const courses = listCourses();
  return html`
    ${topbar({ title: 'Réglages' })}
    <main class="page">
      <section class="block" data-key="players">
        <h2>Joueurs enregistrés</h2>
        ${players.length === 0 ? html`<p class="hint">Les joueurs s'enregistrent au lancement d'une partie.</p>` : html`<ul class="entries">
          ${players.map((p) => html`<li><button type="button" data-action="player-edit" data-id="${p.id}"><strong>${p.name}</strong><span>${p.index === null ? 'Sans index' : `Index ${formatIndex(p.index)}`}</span>${icon('pencil')}</button></li>`)}
        </ul>`}
      </section>
      <section class="block" data-key="courses">
        <h2>Parcours enregistrés</h2>
        ${courses.length === 0 ? html`<p class="hint">Nommez un golf en créant une partie pour l'enregistrer.</p>` : html`<ul class="entries">
          ${courses.map((c) => html`<li><button type="button" data-action="course-edit" data-id="${c.id}"><strong>${c.name}</strong><span>Par ${c.holes.reduce((s, h) => s + h.par, 0)}</span>${icon('pencil')}</button></li>`)}
        </ul>`}
      </section>
      <section class="block" data-key="backup">
        <h2>Sauvegarde</h2>
        <p class="hint">Tout reste sur ce téléphone. Exportez un fichier pour changer d'appareil ou garder une copie.</p>
        <div class="row-actions">
          <button type="button" class="btn" data-action="backup-export">Exporter</button>
          <label class="btn file-btn">Importer<input type="file" accept=".json,application/json" data-input="backup-import"></label>
        </div>
      </section>
      <section class="block" data-key="about">
        <h2>Application</h2>
        ${isInstalled() ? '' : html`<button type="button" class="btn btn-wide" data-action="install">${icon('phone')} Installer sur l'écran d'accueil</button>`}
        <p class="hint">${appVersion() ? `Version ${appVersion()}. ` : ''}${offlineReady() ? 'Prête à fonctionner sans réseau.' : 'Mode hors ligne en préparation : gardez le réseau quelques secondes.'}</p>
      </section>
    </main>`;
}

/* ---- Joueur ---- */

function playerView() {
  const player = session.player;
  return html`${sheetHeader('Joueur')}
    <div class="form">
      <label>Nom<input type="text" class="field" data-input="edit-player-name" value="${player.name}" maxlength="18" autocomplete="off" enterkeyhint="done"></label>
      <label>Index<input type="text" class="field" data-input="edit-player-index" value="${player.text}" placeholder="18,4" inputmode="decimal" maxlength="4" autocomplete="off" enterkeyhint="done"></label>
      ${toggle({ action: 'edit-player-plus', key: 'plus', on: player.plus, label: 'Handicap « plus »', hint: 'Joueur meilleur que scratch, par exemple +2' })}
      <button type="button" class="btn btn-primary" data-action="player-save">Enregistrer</button>
      <button type="button" class="btn btn-quiet-danger" data-action="player-delete">${icon('trash')} Supprimer</button>
    </div>`;
}

/* ---- Parcours ---- */

function courseView() {
  return html`${sheetHeader('Parcours')}
    <div class="form">
      <label>Nom<input type="text" class="field" data-input="edit-course-name" value="${session.course.name}" maxlength="40" autocomplete="off" enterkeyhint="done"></label>
      <button type="button" class="btn" data-action="course-edit-holes">${icon('pencil')} Modifier pars et index</button>
      <button type="button" class="btn btn-primary" data-action="course-save">Enregistrer</button>
      <button type="button" class="btn btn-quiet-danger" data-action="course-delete">${icon('trash')} Supprimer</button>
    </div>`;
}

const taken = (items, { id, name }) => items.some((other) => other.id !== id
  && other.name.toLowerCase() === name.trim().toLowerCase());

onAction({
  'player-edit': ({ id }) => {
    const player = listPlayers().find((p) => p.id === id);
    session.player = {
      id,
      name: player.name,
      text: player.index === null ? '' : formatIndex(Math.abs(player.index)),
      plus: player.index !== null && player.index < 0,
    };
    openSheet(playerView, 'Joueur');
  },
  'edit-player-plus': () => { session.player.plus = !session.player.plus; render(); },
  'player-save': () => {
    const { id, name, text, plus } = session.player;
    if (!name.trim()) { toast('Indiquez un nom'); return; }
    if (taken(listPlayers(), session.player)) { toast('Ce nom existe déjà'); return; }
    const index = text.trim() ? parseIndex(`${plus ? '+' : ''}${text.trim()}`) : null;
    if (text.trim() && index === null) { toast(plus ? 'Index attendu entre +0,1 et +10' : 'Index attendu entre 0 et 54'); return; }
    savePlayer({ id, name: name.trim(), index });
    closeSheet();
    toast('Joueur enregistré');
  },
  'player-delete': async () => {
    const { id, name } = session.player;
    if (!await confirm({ title: `Supprimer ${name} ?`, text: 'Les parties déjà jouées ne changent pas.', yes: 'Supprimer', danger: true })) return;
    deletePlayer(id);
    closeSheet();
  },

  'course-edit': ({ id }) => {
    session.course = listCourses().find((c) => c.id === id);
    openSheet(courseView, 'Parcours');
  },
  'course-edit-holes': () => openHoles({
    title: session.course.name,
    range: [0, 17],
    read: () => listCourses().find((c) => c.id === session.course.id).holes,
    write: (holes) => {
      const course = listCourses().find((c) => c.id === session.course.id);
      saveCourse({ ...course, holes });
    },
  }),
  'course-save': () => {
    const { id, name } = session.course;
    if (!name.trim()) { toast('Indiquez un nom'); return; }
    if (taken(listCourses(), session.course)) { toast('Ce nom existe déjà'); return; }
    const course = listCourses().find((c) => c.id === id);
    saveCourse({ ...course, name: name.trim() });
    closeSheet();
    toast('Parcours enregistré');
  },
  'course-delete': async () => {
    const { id, name } = session.course;
    if (!await confirm({ title: `Supprimer ${name} ?`, text: 'Les parties déjà jouées ne changent pas.', yes: 'Supprimer', danger: true })) return;
    deleteCourse(id);
    closeSheet();
  },

  'backup-export': () => saveFile(`trou19-${new Date().toISOString().slice(0, 10)}.json`, exportBackup()),
});

onInput({
  'edit-player-name': (value) => { session.player.name = value; },
  'edit-player-index': (value) => { session.player.text = value; },
  'edit-course-name': (value) => { session.course.name = value; },
  'backup-import': async (_, __, field) => {
    const [file] = field.files;
    field.value = '';
    if (!file) return;
    try {
      const { games, players, courses } = importBackup(await file.text());
      render();
      toast(`Importé : ${plural(games, 'partie')}, ${plural(players, 'joueur')}, ${courses} parcours`);
    } catch (error) {
      toast(error.message);
    }
  },
});
