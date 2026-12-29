/** Éléments d'interface réutilisés par plusieurs écrans. */
import { html, icon } from './dom.js';

export function topbar({ title, subtitle = '', back = '#/', backLabel = 'Accueil', rules = '' }) {
  return html`<header class="topbar">
    <button type="button" class="icon-btn on-green" data-action="go" data-to="${back}" aria-label="${backLabel}">${icon(back === '#/' ? 'home' : 'back')}</button>
    <div class="topbar-title"><h1 tabindex="-1">${title}</h1>${subtitle ? html`<p>${subtitle}</p>` : ''}</div>
    ${rules
      ? html`<button type="button" class="icon-btn on-green" data-action="rules" data-type="${rules}" aria-label="Règles du jeu">${icon('book')}</button>`
      : html`<span class="icon-gap"></span>`}
  </header>`;
}

export function badge(p, name) {
  return html`<span class="badge c${p}" aria-hidden="true">${(name.trim()[0] ?? String(p + 1)).toUpperCase()}</span>`;
}

export function toggle({ action, label, hint = '', on, key }) {
  return html`<button type="button" class="switch" role="switch" aria-checked="${on ? 'true' : 'false'}" data-action="${action}" data-name="${key}">
    <span class="switch-text"><strong>${label}</strong>${hint ? html`<small>${hint}</small>` : ''}</span>
    <span class="switch-track" aria-hidden="true"></span>
  </button>`;
}

export function segmented({ action, options, value, label }) {
  return html`<div class="segmented" role="group" aria-label="${label}">
    ${options.map((o) => html`<button type="button" data-action="${action}" data-value="${o.value}" aria-pressed="${o.value === value ? 'true' : 'false'}">${o.label}</button>`)}
  </div>`;
}
