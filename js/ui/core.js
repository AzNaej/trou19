/** Noyau de l'interface : actions, navigation, feuilles, confirmations, messages. */
import { html, icon, paint } from './dom.js';

const actions = {};
const inputs = {};
let screen = () => html``;
let sheet = null;
let answer = null;
let toastTimer = 0;

const $ = (id) => document.getElementById(id);

/** Déclare des gestionnaires pour les éléments data-action="nom". */
export function onAction(map) { Object.assign(actions, map); }
/** Déclare des gestionnaires pour les champs data-input="nom". */
export function onInput(map) { Object.assign(inputs, map); }

export function setScreen(renderer) { screen = renderer; }

export function render() {
  paint($('app'), screen());
  if (sheet) paint($('sheet'), sheet.view());
}

export function navigate(hash, { replace = false } = {}) {
  if (replace) window.location.replace(hash);
  else window.location.hash = hash;
}

/* ---- Feuille du bas ---- */

export function openSheet(view, label) {
  sheet = { view };
  const dialog = $('sheet');
  dialog.setAttribute('aria-label', label);
  paint(dialog, view());
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}

export function closeSheet() {
  if ($('sheet').open) $('sheet').close();
}

export function sheetHeader(title, subtitle = '') {
  return html`<header class="sheet-head">
    <div><h2>${title}</h2>${subtitle ? html`<p>${subtitle}</p>` : ''}</div>
    <button type="button" class="icon-btn" data-action="close-sheet" aria-label="Fermer">${icon('close')}</button>
  </header>`;
}

/* ---- Confirmation ---- */

export function confirm({ title, text, yes, danger = false }) {
  const dialog = $('confirm');
  paint(dialog, html`<div class="confirm">
    <h2>${title}</h2>
    <p>${text}</p>
    <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-action="confirm-yes">${yes}</button>
    <button type="button" class="btn" data-action="confirm-no">Annuler</button>
  </div>`);
  dialog.showModal();
  return new Promise((resolve) => { answer = resolve; });
}

function reply(value) {
  const resolve = answer;
  answer = null;
  if ($('confirm').open) $('confirm').close();
  resolve?.(value);
}

/* ---- Message bref ---- */

export function toast(text) {
  const box = $('toast');
  box.textContent = text;
  box.classList.add('on');
  /* Un dialogue modal masque le reste de la page : le message doit vivre dedans. */
  const host = [$('confirm'), $('sheet')].find((dialog) => dialog.open);
  box.popover = 'manual';
  if (box.showPopover) {
    if (box.matches(':popover-open')) box.hidePopover();
    box.showPopover();
  } else if (host) {
    host.append(box);
  }
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    box.classList.remove('on');
    if (box.hidePopover && box.matches(':popover-open')) box.hidePopover();
    if (box.parentElement !== document.body) document.body.append(box);
  }, 2800);
}

/* ---- Écoute globale ---- */

export function listen() {
  document.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (!target || target.disabled) return;
    actions[target.dataset.action]?.(target.dataset, target);
  });

  document.addEventListener('input', (event) => {
    const { target } = event;
    if (target.dataset?.input) inputs[target.dataset.input]?.(target.value, target.dataset, target);
  });

  /* En quittant un champ, on réaffiche la valeur réellement retenue. */
  document.addEventListener('focusout', (event) => {
    if (event.target.matches?.('input[data-input]')) {
      actions[event.target.dataset.leave]?.(event.target.dataset, event.target);
      setTimeout(render, 0);
    }
  });

  document.addEventListener('submit', (event) => event.preventDefault());

  for (const id of ['sheet', 'confirm']) {
    $(id).addEventListener('click', (event) => {
      if (event.target === event.currentTarget) event.currentTarget.close();
    });
  }
  $('sheet').addEventListener('close', () => {
    sheet = null;
    $('sheet').replaceChildren();
    render();
  });
  $('confirm').addEventListener('close', () => reply(false));

  onAction({
    'close-sheet': closeSheet,
    'confirm-yes': () => reply(true),
    'confirm-no': () => reply(false),
    go: ({ to }) => navigate(to),
  });
}
