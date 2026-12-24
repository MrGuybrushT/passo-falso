import { carById, driveLabel, engineLabel } from '../game/catalog';
import { classOf } from '../game/rating';
import { horsepower } from '../game/tuning';
import type { Appearance } from '../render/carModel';
import type { Parked } from '../render/lot';
import type { Framing } from '../render/showroom';
import type { Hour } from '../render/view';
import { RATES } from '../game/home';
import type { Part } from '../game/tuning';
import type { Save } from '../game/save';
import type { RaceEvent } from '../game/events';
import type { CarSpec } from '../sim/car';
import { formatTime } from './hud';

/** Cosa si vede dietro ai menu: il garage in una delle sue inquadrature, il parcheggio, o la strada appena corsa. */
export type Backdrop = Framing | 'lot' | 'road';

export interface MenuHost {
  getSave(): Save;
  setSave(s: Save): void;
  preview(car: Appearance): void;
  frame(backdrop: Backdrop): void;
  /** Dispone il parcheggio. `selected` è il posto di chi si sta guardando. */
  park(hour: Hour, pass: string, parked: readonly Parked[], selected: number | null): void;
  /** Fotografia di un'auto, come indirizzo da mettere in un'immagine. */
  photo(car: Appearance): string;
  focus(part: Part | null): void;
  pin(labels: { part: Part; element: HTMLElement }[]): void;
  /** Tempo di salita, o null se il calcolo è ancora in corso: `refreshLive` avvisa quando arriva. */
  rate(spec: CarSpec): number | null;
  race(event: RaceEvent): void;
  /** Rivede la gara appena finita, poi torna al risultato. */
  replay(): void;
}

export type Actions = Record<string, (value: string) => void>;

export const root = document.getElementById('menu')!;
export const credits = (n: number): string => `${n.toLocaleString('it-CH')} ${n === 1 ? 'credito' : 'crediti'}`;

/** Giorno e momento: sta in testa a ogni schermata. */
export const when = ({ calendar: c }: Save): string => `<span class="when"><b>Giorno ${c.day}, ${c.night ? 'notte' : 'mattina'}</b></span>`;

/** Testata delle schermate a tutto campo: dove si è, quando, quanto manca al riscatto del garage e quanto c'è in cassa. */
export const topBar = (s: Save, title: string): string => `<header class="top"><h2>${title}</h2>${when(s)}
  <div class="debt" role="img" aria-label="Rate del garage pagate: ${s.rates} su ${RATES.length}">Garage${RATES.map((_, i) => `<i class="${i < s.rates ? 'paid' : ''}"></i>`).join('')}</div>
  <b class="money">${credits(s.money)}</b></header>`;

/** Pezzi di testo che dipendono dai tempi calcolati in sottofondo. */
let live: (() => string)[] = [];

export function liveText(text: () => string): string {
  live.push(text);
  return `<span data-live="${live.length - 1}">${text()}</span>`;
}

export function refreshLive(): void {
  root.querySelectorAll<HTMLElement>('[data-live]').forEach((el) => {
    const text = live[Number(el.dataset['live'])]?.();
    if (text !== undefined && el.innerHTML !== text) el.innerHTML = text;
  });
}

/** Da chiamare prima di comporre una schermata nuova. */
export const beginScreen = (): void => {
  live = [];
};

/** Disegna una schermata. I pulsanti dichiarano `data-act` e, se serve, `data-value`. */
export function render(screen: string, html: string, actions: Actions, focus = 'button.primary', shell = 'panel'): void {
  const areas = '.panel, .bench-side, .pc-page, .foot';
  const old = root.firstElementChild as HTMLElement | null;
  const scroll = old?.dataset['screen'] === screen ? [...root.querySelectorAll(areas)].map((e) => e.scrollTop) : [];
  root.innerHTML = `<div class="${shell}">${html}</div>`;
  const panel = root.firstElementChild as HTMLElement;
  panel.dataset['screen'] = screen;
  root.querySelectorAll(areas).forEach((e, i) => { e.scrollTop = scroll[i] ?? 0; });
  panel.querySelectorAll<HTMLButtonElement>('button[data-act]').forEach((b) => {
    b.addEventListener('click', () => actions[b.dataset['act']!]?.(b.dataset['value'] ?? ''));
  });
  (panel.querySelector<HTMLElement>(focus) ?? panel.querySelector<HTMLElement>('button:enabled'))?.focus({ preventScroll: scroll.length > 0 });
}

export const button = (act: string, label: string, opts: { value?: string; kind?: string; disabled?: boolean; pressed?: boolean } = {}): string =>
  `<button data-act="${act}" data-value="${opts.value ?? ''}" class="${opts.kind ?? ''}" ${opts.disabled ? 'disabled' : ''} ${opts.pressed === undefined ? '' : `aria-pressed="${opts.pressed}"`}>${label}</button>`;

/** Il tasto che manda avanti la giornata: uno solo per schermata, N da tastiera o Y dal pad. */
export const forward = (label: string, opts: { act?: string; quiet?: boolean } = {}): string =>
  `<button data-act="${opts.act ?? 'next'}" class="go ${opts.quiet ? '' : 'primary'}">${label}<kbd class="on-keys">N</kbd><kbd class="on-pad">Y</kbd></button>`;

/** «Il Turista» in mezzo a una frase. */
export const inline = (name: string): string => `${name[0]!.toLowerCase()}${name.slice(1)}`;

export const stats = (spec: CarSpec): string => `
  <dl class="stats">
    <div><dt>Potenza</dt><dd>${horsepower(spec)} CV</dd></div>
    <div><dt>Peso</dt><dd>${Math.round(spec.mass)} kg</dd></div>
    <div><dt>Motore</dt><dd>${engineLabel(carById(spec.id))}</dd></div>
    <div><dt>Trazione</dt><dd>${driveLabel(spec)}</dd></div>
  </dl>`;

/** «Classe C, 3:55.2 sulla Tremola», aggiornato appena il tempo è pronto. */
export const classLine = (host: MenuHost, spec: CarSpec): string => liveText(() => {
  const time = host.rate(spec);
  return time === null ? 'Classe in calcolo…' : `<b class="cls cls-${classOf(time)}">${classOf(time)}</b> ${formatTime(time)} sulla Tremola`;
});

export const classTag = (host: MenuHost, spec: CarSpec): string => liveText(() => {
  const time = host.rate(spec);
  return time === null ? '<b class="cls">·</b>' : `<b class="cls cls-${classOf(time)}">${classOf(time)}</b>`;
});

export const closeMenu = (): void => root.replaceChildren();
