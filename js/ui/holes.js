/** Feuille de saisie des pars et des stroke index, trou par trou. */
import { swapStrokeIndex } from '../model.js';
import { html } from './dom.js';
import { onAction, onInput, openSheet, render, sheetHeader } from './core.js';

let editor = null;

/**
 * @param options.title    titre de la feuille
 * @param options.read     renvoie les 18 trous { par, si }
 * @param options.write    enregistre les 18 trous modifiés
 * @param options.range    [premier, dernier] trous affichés (indices inclus)
 */
export function openHoles(options) {
  editor = options;
  openSheet(view, options.title);
}

function view() {
  const holes = editor.read();
  const [first, last] = editor.range;
  const shown = holes.slice(first, last + 1);
  const total = shown.reduce((sum, hole) => sum + hole.par, 0);
  return html`${sheetHeader(editor.title, `Par ${total}`)}
    <p class="sheet-note">SI = stroke index, imprimé sur la carte de score (1 = trou le plus difficile). Choisir un index déjà pris échange les deux trous.</p>
    <div class="holes">
      ${shown.map((hole, k) => {
        const h = first + k;
        return html`<div class="hole-line">
          <span class="hole-line-n">${h + 1}</span>
          <div class="segmented" role="group" aria-label="Par du trou ${h + 1}">
            ${[3, 4, 5].map((par) => html`<button type="button" data-action="hole-line-par" data-h="${h}" data-par="${par}" aria-pressed="${hole.par === par ? 'true' : 'false'}"><span class="sr">Par </span>${par}</button>`)}
          </div>
          <label class="si-field"><span>SI</span>${siSelect(hole.si, 'hole-line-si', h)}</label>
        </div>`;
      })}
    </div>
    <div class="sheet-dock"><button type="button" class="btn btn-primary" data-action="close-sheet">Terminé</button></div>`;
}

export function siSelect(value, input, h) {
  return html`<select data-input="${input}" data-h="${h}" aria-label="Stroke index du trou">
    ${Array.from({ length: 18 }, (_, i) => i + 1).map((si) => html`<option value="${si}" ${si === value ? html`selected` : ''}>${si}</option>`)}
  </select>`;
}

function change(mutate) {
  const holes = editor.read();
  mutate(holes);
  editor.write(holes);
  render();
}

onAction({
  'hole-line-par': ({ h, par }) => change((holes) => { holes[Number(h)].par = Number(par); }),
});
onInput({
  'hole-line-si': (value, { h }) => change((holes) => swapStrokeIndex(holes, Number(h), Number(value))),
});

