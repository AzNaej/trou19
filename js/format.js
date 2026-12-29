import { signed } from './engine/text.js';

const number = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
const money = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const day = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

export const STAKES = {
  none: { label: 'Honneur', one: '', many: '' },
  eur: { label: '€', one: '€', many: '€' },
  beer: { label: 'Bière', one: 'bière', many: 'bières' },
  coffee: { label: 'Café', one: 'café', many: 'cafés' },
};

/** Montant en centièmes → « 12,50 € », « 3 bières ». */
export function amount(cents, kind) {
  const value = Math.abs(cents) / 100;
  if (kind === 'eur') {
    const text = Number.isInteger(value) ? number.format(value) : money.format(value);
    return `${text}\u00a0€`;
  }
  const { one, many } = STAKES[kind];
  return `${number.format(value)}\u00a0${value >= 2 ? many : one}`;
}

export function signedAmount(cents, kind) {
  if (cents === 0) return amount(0, kind);
  return `${cents > 0 ? '+' : '−'}${amount(cents, kind)}`;
}

export function date(timestamp) {
  return day.format(new Date(timestamp));
}

export function toPar(value) {
  return value === 0 ? 'par' : signed(value);
}

export function scoreName(score, par) {
  if (score === 1) return 'Trou en un';
  const diff = score - par;
  if (diff <= -3) return 'Albatros';
  return { '-2': 'Eagle', '-1': 'Birdie', 0: 'Par', 1: 'Bogey', 2: 'Double' }[diff] ?? `+${diff}`;
}

/** Espaces insécables avant la ponctuation double et le symbole euro. */
export function typo(text) {
  return String(text).replace(/ ([:;?!»€×])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
}
