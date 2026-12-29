/** Rendu : gabarits échappés automatiquement et mise à jour minimale du DOM. */
import { typo } from '../format.js';

class Markup {
  constructor(text) { this.text = text; }
}

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escape = (value) => String(value).replace(/[&<>"']/g, (c) => ENTITIES[c]);

function part(value) {
  if (value === null || value === undefined || value === false || value === true) return '';
  if (value instanceof Markup) return value.text;
  if (Array.isArray(value)) return value.map(part).join('');
  return escape(value);
}

/** html`...` : toute valeur insérée est échappée, sauf un autre html`...`. */
export function html(strings, ...values) {
  let text = typo(strings[0]);
  values.forEach((value, i) => { text += part(value) + typo(strings[i + 1]); });
  return new Markup(text);
}

const ICONS = {
  back: '<path d="M15 5l-7 7 7 7"/>',
  next: '<path d="M9 5l7 7-7 7"/>',
  home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  up: '<path d="M6 14l6-6 6 6"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M5 13l4.5 4.5L19 7"/>',
  flag: '<path d="M7 21V4l10 4-10 4"/>',
  book: '<path d="M12 6c-2-1.6-5-2-8-1.6V18c3-.4 6 0 8 1.6 2-1.6 5-2 8-1.6V4.400c-3-.4-6 0-8 1.600zM12 6v13.6"/>',
  board: '<path d="M4 5h16v14H4zM4 10h16M10 10v9"/>',
  gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  history: '<circle cx="12" cy="12" r="8"/><path d="M12 7.500V12l3 2"/>',
  share: '<path d="M12 15V4M8 7.500L12 3.500l4 4M6 11H5v9h14v-9h-1"/>',
  copy: '<path d="M9 9h10v11H9zM15 9V4H5v11h4"/>',
  trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
  pencil: '<path d="M5 19l1-4L16 5l3 3L9 18z"/>',
  shuffle: '<path d="M4 7h3l9 10h4M4 17h3l3-3.300M13.5 9.800L16 7h4M18 4.500L20.5 7 18 9.500M18 14.500l2.5 2.5-2.5 2.5"/>',
  phone: '<path d="M7 3h10v18H7zM11 18h2"/>',
};

export function icon(name) {
  return new Markup(`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[name]}</svg>`);
}

const keyOf = (node) => (node.nodeType === 1 ? node.getAttribute('data-key') : null);
const compatible = (a, b) => a.nodeType === b.nodeType && a.nodeName === b.nodeName && keyOf(a) === keyOf(b);

function patch(current, next) {
  if (current.nodeType !== 1) {
    if (current.nodeValue !== next.nodeValue) current.nodeValue = next.nodeValue;
    return;
  }
  const typing = current === document.activeElement && current.matches('input');
  if (!typing) {
    for (const { name } of Array.from(current.attributes)) {
      if (!next.hasAttribute(name)) current.removeAttribute(name);
    }
    for (const { name, value } of Array.from(next.attributes)) {
      if (current.getAttribute(name) !== value) current.setAttribute(name, value);
    }
    if (current.nodeName === 'INPUT') {
      const value = next.getAttribute('value') ?? '';
      if (current.type !== 'file' && current.value !== value) current.value = value;
    }
  }
  morph(current, next);
  if (current.nodeName === 'SELECT') {
    const selected = current.querySelector('option[selected]');
    if (selected) current.value = selected.value;
  }
}

/** Aligne les enfants de « target » sur ceux de « source » en gardant focus et défilement. */
export function morph(target, source) {
  let current = target.firstChild;
  for (const next of Array.from(source.childNodes)) {
    if (!current) {
      target.append(next);
    } else if (compatible(current, next)) {
      patch(current, next);
      current = current.nextSibling;
    } else {
      const after = current.nextSibling;
      target.replaceChild(next, current);
      current = after;
    }
  }
  while (current) {
    const after = current.nextSibling;
    current.remove();
    current = after;
  }
}

export function paint(target, markup) {
  const template = document.createElement('template');
  template.innerHTML = markup.text;
  morph(target, template.content);
}
