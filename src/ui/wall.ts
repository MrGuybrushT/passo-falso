import past from '../assets/storia/passato.webp';
import { CLUES, type Clue } from '../game/clues';
import { rivalById } from '../game/story';
import { inline } from './screen';

const ink = (d: string, w = 3): string => `<path d="${d}" fill="none" stroke="#3b342a" stroke-width="${w}"/>`;
const sheet = (body: string): string => `<svg viewBox="0 0 200 110" aria-hidden="true">${body}</svg>`;

/** Il disegno di ciascun indizio, per boss che lo lascia. */
const ART: Readonly<Record<string, string>> = {
  postina: sheet(`<rect width="200" height="110" fill="#dfe8e6"/><path d="M0 78 50 30l34 32 40-46 76 62v32H0z" fill="#7d9a8c"/><path d="m124 16-13 15 13 4 14-7z" fill="#fff"/><g transform="rotate(-11 100 70)"><rect x="34" y="54" width="134" height="30" fill="#f3ecd9cc" stroke="#b3201a" stroke-width="4"/><text x="101" y="76" text-anchor="middle" font-size="20" font-weight="700" fill="#b3201a">TRASFERITO</text></g>`),
  frontaliere: sheet(`<rect x="45" width="110" height="110" fill="#fff"/><text x="100" y="22" text-anchor="middle" font-size="13" font-weight="700">DOGANA</text>${ink('M58 34H142M58 50H128M58 66H142', 4)}<text x="58" y="92" font-size="13">1 motore</text>${ink('M104 98q8-18 14-4t12-6 12 4', 2)}`),
  notaia: sheet(`<rect x="30" width="140" height="110" fill="#fbf7ea"/>${ink('M44 20H156M44 34H156M44 48H120', 4)}<circle cx="140" cy="80" r="19" fill="#b3201a"/><circle cx="140" cy="80" r="11" fill="none" stroke="#e98b80" stroke-width="3"/>`),
  spalaneve: sheet('<rect width="200" height="110" fill="#e9eef3"/><path d="M60 110Q90 60 78 0M104 110Q134 60 122 0" stroke="#8b97a5" stroke-width="13" stroke-dasharray="7 5" fill="none"/>'),
  cantoniere: `<img src="${past}" alt="">`,
  astronoma: sheet('<rect width="200" height="110" fill="#10182c"/><g fill="none" stroke="#cdd8f0" opacity=".7"><circle cx="100" cy="6" r="24"/><circle cx="100" cy="6" r="42"/><circle cx="100" cy="6" r="60"/></g><path d="M0 104q60-34 88-18t40-8 72-26" stroke="#ffd98a" stroke-width="4" fill="none"/>'),
  nonna: sheet('<rect x="66" y="14" width="68" height="14" fill="#8a5a2a"/><rect x="60" y="28" width="80" height="78" rx="10" fill="#f0c25a"/><rect x="68" y="50" width="64" height="34" fill="#fff"/><text x="100" y="73" text-anchor="middle" font-size="17" font-weight="700">Miele</text>'),
  zio: sheet('<path d="M34 34q66-22 132 0l-9 44q-57 16-114 0z" fill="#33363c"/><path d="M46 42q54-16 108 0l-6 28q-48 12-96 0z" fill="#a9bccb"/><path d="M58 66 92 40M72 68l30-24" stroke="#fff" stroke-width="4"/>'),
};

export const clueCard = (c: Clue): string => `<article class="clue">${ART[c.boss]}<b>${c.name}</b><span>${c.text}</span></article>`;

/** La bacheca: gli indizi trovati, chi tiene il prossimo, e i buchi. */
export function corkboard(found: readonly Clue[]): string {
  const next = CLUES.find((c) => !found.includes(c));
  return `<div class="wall">${CLUES.map((c) => (found.includes(c) ? clueCard(c)
    : `<article class="clue none"><b>${c === next ? `Lo tiene ${inline(rivalById(c.boss).name)}` : 'Ancora niente'}</b></article>`)).join('')}</div>`;
}
