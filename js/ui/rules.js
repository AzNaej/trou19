/** Fiches « Règles rapides », accessibles depuis tous les écrans. */
import { GAMES, GAME_TYPES } from '../engine/index.js';
import { html } from './dom.js';
import { onAction, openSheet, render, sheetHeader } from './core.js';

const SHEETS = {
  wolf: html`
    <p class="lead">Quatre joueurs. À chaque trou, un Loup choisit son équipe. La meilleure balle de chaque camp compte.</p>
    <h3>Le choix du Loup</h3>
    <ul>
      <li><strong>Avec un partenaire.</strong> Le Loup se décide juste après le départ d'un joueur, avant que le suivant ne tape.</li>
      <li><strong>Loup solitaire.</strong> Il a vu tous les départs et joue seul contre les trois autres.</li>
      <li><strong>Loup aveugle.</strong> Il annonce qu'il joue seul avant le premier départ.</li>
    </ul>
    <h3>Les points</h3>
    <table class="rule-table">
      <thead><tr><th>Choix</th><th>Le camp du Loup gagne</th><th>Il perd</th></tr></thead>
      <tbody>
        <tr><th>Partenaire</th><td>1 pt chacun</td><td>1 pt à chaque adversaire</td></tr>
        <tr><th>Solitaire</th><td>4 pts</td><td>1 pt à chaque adversaire</td></tr>
        <tr><th>Aveugle</th><td>8 pts</td><td>2 pts à chaque adversaire</td></tr>
      </tbody>
    </table>
    <h3>La rotation</h3>
    <p>Le Loup change à chaque trou, dans l'ordre des joueurs. Sur 18 trous, les trous 17 et 18 reviennent au dernier du classement si l'option est active (sur 9 trous : le dernier trou). En cas d'égalité, l'ordre de rotation départage.</p>
    <h3>Égalité sur un trou</h3>
    <p>Personne ne marque. Avec le report, le trou suivant compte ×2, puis ×3, jusqu'à ce qu'un camp gagne.</p>
    <h3>La mise</h3>
    <p>Chaque joueur règle avec chacun des autres l'écart de points entre eux.</p>`,
  skins: html`
    <p class="lead">Chaque trou vaut un skin. Le meilleur score le remporte, à condition d'être seul.</p>
    <h3>Égalité</h3>
    <ul>
      <li><strong>Avec report</strong> (par défaut) : le skin s'ajoute au trou suivant. Après deux trous partagés, le troisième vaut 3 skins.</li>
      <li><strong>Sans report</strong> : le skin est perdu.</li>
    </ul>
    <h3>Fin de partie</h3>
    <p>Les skins encore en jeu après le dernier trou ne sont attribués à personne.</p>
    <h3>La mise</h3>
    <p>Chaque skin gagné est payé par chacun des adversaires. À 1 € et à quatre joueurs, un skin rapporte 3 €.</p>`,
  nassau: html`
    <p class="lead">Trois matchs en un, joués trou par trou : l'aller (1 à 9), le retour (10 à 18) et le total (1 à 18).</p>
    <h3>Gagner un trou</h3>
    <p>À deux, le meilleur score gagne le trou. À quatre, deux équipes s'affrontent et la meilleure balle de chaque équipe compte.</p>
    <h3>Lire le score</h3>
    <ul>
      <li><strong>2 up</strong> : deux trous d'avance.</li>
      <li><strong>3&2</strong> : match gagné avec trois trous d'avance, alors qu'il en restait deux.</li>
    </ul>
    <h3>La relance (press)</h3>
    <p>Quand un camp est mené de deux trous, un nouveau match démarre au trou suivant et court jusqu'à la fin des mêmes neuf trous. Une relance menée de deux trous en déclenche une autre. Le match total n'est relancé que si vous l'activez.</p>
    <h3>La mise</h3>
    <p>Chaque match et chaque relance valent une mise. À quatre, chaque perdant paie une mise à un gagnant.</p>
    <h3>Sur 9 trous</h3>
    <p>Un seul match se joue, avec ses relances.</p>`,
  stableford: html`
    <p class="lead">Chaque trou rapporte des points selon le par. Le plus haut total gagne.</p>
    <table class="rule-table">
      <thead><tr><th>Score sur le trou</th><th>Points</th></tr></thead>
      <tbody>
        <tr><th>Albatros ou mieux</th><td>5 et plus</td></tr>
        <tr><th>Eagle</th><td>4</td></tr>
        <tr><th>Birdie</th><td>3</td></tr>
        <tr><th>Par</th><td>2</td></tr>
        <tr><th>Bogey</th><td>1</td></tr>
        <tr><th>Double bogey et plus</th><td>0</td></tr>
      </tbody>
    </table>
    <h3>Net et brut</h3>
    <p>Avec les coups rendus, le classement se fait en net : chaque coup reçu est déduit avant de compter les points. Le brut reste affiché.</p>
    <h3>Stroke play</h3>
    <p>Le total des coups décide, et le plus petit gagne. Une balle relevée compte comme un double bogey net.</p>
    <h3>La mise</h3>
    <p>Chaque joueur règle avec chacun des autres l'écart de points (ou de coups) entre eux.</p>`,
};

const COMMON = html`
  <h3>Coups rendus</h3>
  <p>Les coups reçus tombent d'abord sur les trous au stroke index le plus bas. « Écart avec le meilleur » : le meilleur joueur joue à zéro et les autres reçoivent la différence. « Handicap entier » : chacun reçoit tous ses coups. Sur 9 trous, l'index est divisé par deux.</p>`;

let shown = 'wolf';

function view() {
  return html`${sheetHeader('Règles rapides')}
    <div class="segmented rules-tabs" role="group" aria-label="Choix du jeu">
      ${GAME_TYPES.map((type) => html`<button type="button" data-action="rules-tab" data-type="${type}" aria-pressed="${type === shown ? 'true' : 'false'}">${GAMES[type].name}</button>`)}
    </div>
    <article class="rules" data-key="${shown}"><p class="rules-count">${GAMES[shown].countLabel}</p>${SHEETS[shown]}${COMMON}</article>`;
}

onAction({
  rules: ({ type }) => {
    shown = SHEETS[type] ? type : 'wolf';
    openSheet(view, 'Règles rapides');
  },
  'rules-tab': ({ type }) => {
    shown = type;
    render();
  },
});
