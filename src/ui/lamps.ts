import { SHAKING, type Condition } from '../game/faults';
import { WARN, isBroken, type Wear } from '../game/wear';

/** Simboli da cruscotto in un riquadro 48 × 48, a tratto unico come quelli veri. */
const AROUND = '<path d="M9.5 10.5A20 20 0 0 0 9.5 37.5M38.5 10.5A20 20 0 0 1 38.5 37.5"/>';
const ICONS = {
  handbrake: `<circle cx="24" cy="24" r="13"/>${AROUND}<path d="M20.5 31.5V16.5H25A4.6 4.6 0 0 1 25 25.7H20.5"/>`,
  heat: `<circle cx="24" cy="24" r="13"/>${AROUND}<path d="M24 16V26"/><circle class="solid" cx="24" cy="31" r="1.9"/>`,
  pads: '<circle cx="24" cy="24" r="13"/><circle cx="24" cy="24" r="4"/><path stroke-dasharray="6 4.4" d="M9.5 10.5A20 20 0 0 0 9.5 37.5M38.5 10.5A20 20 0 0 1 38.5 37.5"/>',
  oil: '<path d="M3 19L11.5 22V34.5H30.5L42 21.5L34 23.5L29.5 20.5H11.5M20.5 20.5V15.5M16 15.5H25"/><path class="solid" d="M43.5 27C46.3 31 45.9 34 43.5 34S40.7 31 43.5 27Z"/>',
  temp: '<path d="M24 6V27M24 10H31M24 16H31M24 22H31"/><circle class="solid" cx="24" cy="30.5" r="4.6"/><path d="M5 31Q9 27.5 13 31T19 31M29 31Q33 27.5 37 31T43 31M7 40Q11.3 36.5 15.5 40T24 40T32.5 40T41 40"/>',
  engine: '<path d="M12 19H17.500L20.5 15.500H31L34 19H36.500V24H40V20.500H44V36H40V32.500H36.500V36.500H22.500L18.5 32H12ZM20 10.500H31.500M25.7 10.500V15.500M5 20V31M5 25.500H12"/>',
  turbo: '<path d="M43 9.500V19H35.500A13.5 13.5 0 1 1 24 12.300L43 9.5"/><circle cx="23.5" cy="25.5" r="3"/><path d="M23.5 22.500Q21 19.5 23.5 17M26 27Q29.8 26 31 29M21 27Q20.5 31 17 31"/>',
  tyres: '<path d="M13 8C5 19 5.5 30 13 38.500H35C42.5 30 43 19 35 8M15 38.500V42.500M21 38.500V42.500M27 38.500V42.500M33 38.500V42.500M24 14.500V26"/><circle class="solid" cx="24" cy="31.5" r="1.9"/>',
  clutch: '<circle cx="24" cy="24" r="18"/><circle cx="24" cy="24" r="6"/><path d="M24 11.500V18M24 30V36.500M13.2 17.800L18.8 21M29.2 27L34.8 30.200M34.8 17.800L29.2 21M18.8 27L13.2 30.2"/>',
} as const;
type LampId = keyof typeof ICONS;
type Light = 'off' | 'on' | 'broken';

/** Posto fisso di ognuna nel disco centrale, in unità del quadrante. In basso c'è la velocità. */
const LAMPS: readonly { id: LampId; label: string; broken?: string; x: number; y: number }[] = [
  { id: 'handbrake', label: 'Freno a mano', x: -14, y: -46 },
  { id: 'heat', label: 'Freni caldi', x: 14, y: -46 },
  { id: 'pads', label: 'Pastiglie', broken: 'Pastiglie finite', x: -41, y: -29 },
  { id: 'tyres', label: 'Gomme', broken: 'Gomma a terra', x: -14, y: -20 },
  { id: 'clutch', label: 'Frizione', broken: 'Frizione finita', x: 14, y: -20 },
  { id: 'temp', label: 'Temperatura', broken: 'Alza il piede', x: 41, y: -29 },
  { id: 'oil', label: 'Olio', x: -47, y: -1 },
  { id: 'turbo', label: 'Turbina', broken: 'Turbina morta', x: -22, y: 4 },
  { id: 'engine', label: 'Motore', broken: 'Motore rotto', x: 47, y: -1 },
];
const SIZE = 26;

export const lampsMarkup = (): string => LAMPS.map((l) =>
  `<g class="lamp lamp-${l.id}" data-lamp="${l.id}"><svg x="${l.x - SIZE / 2}" y="${l.y - SIZE / 2}" width="${SIZE}" height="${SIZE}" viewBox="0 0 48 48">${ICONS[l.id]}</svg></g>`).join('');

export interface LampState {
  handbrake: boolean;
  /** Temperatura dei freni: da 1 in su cedono. */
  heat: number;
  wear: Wear;
  condition: Condition;
  turbine: boolean;
}

/** Da questa temperatura la spia si accende, prima che il motore tagli. */
const WARM = 0.86;

/** Quali spie sono accese. Quelle dei guasti già avvenuti lampeggiano. */
export function litLamps({ handbrake, heat, wear, condition, turbine }: LampState): Record<LampId, Light> {
  const from = (value: number, warn: number): Light => (value <= 0 ? 'broken' : value < warn ? 'on' : 'off');
  return {
    handbrake: handbrake ? 'on' : 'off',
    heat: heat > 1 ? 'on' : 'off',
    pads: from(wear.brakes, WARN.brakes),
    oil: wear.oil < WARN.oil ? 'on' : 'off',
    temp: isBroken(wear) ? 'off' : condition.cut ? 'broken' : condition.temp > WARM ? 'on' : 'off',
    engine: from(wear.engine, WARN.engine),
    turbo: turbine ? from(wear.turbo, WARN.turbo) : 'off',
    tyres: from(wear.tyres, WARN.tyres),
    clutch: from(wear.clutch, WARN.clutch),
  };
}

/** Quanto trema lo sterzo prima della foratura, 0..1. */
export const tremble = (wear: Wear, speed: number): number =>
  (wear.tyres <= 0 ? Math.min(1, speed / 8) : wear.tyres < SHAKING && speed > 6 ? 0.3 + 0.5 * (1 - wear.tyres / SHAKING) : 0);

/** Per quanti secondi resta scritto il nome di una spia appena accesa. */
const CAPTION = 5;

/** Spie dentro il quadrante. Il nome dell'ultima accesa compare in basso, al posto dell'unità di misura. */
export class Lamps {
  private readonly items = new Map<LampId, { root: Element; state: Light }>();
  private caption: Element | null = null;
  private latest: LampId | null = null;
  private left = 0;

  /** Da richiamare ogni volta che il quadrante viene ridisegnato. */
  mount(dial: Element): void {
    this.items.clear();
    this.latest = null;
    this.left = 0;
    this.caption = dial.querySelector('.caption');
    for (const { id } of LAMPS) this.items.set(id, { root: dial.querySelector(`[data-lamp="${id}"]`)!, state: 'off' });
  }

  update(state: LampState, dt: number): void {
    const lit = litLamps(state);
    this.left -= dt;
    for (const [id, item] of this.items) {
      if (item.state === lit[id]) continue;
      item.state = lit[id];
      item.root.classList.toggle('on', lit[id] !== 'off');
      item.root.classList.toggle('broken', lit[id] === 'broken');
      if (lit[id] === 'off') continue;
      this.latest = id;
      this.left = CAPTION;
    }
    // Un guasto resta scritto; il resto lo si legge una volta e poi basta il simbolo.
    const shown = this.latest && this.left > 0 && lit[this.latest] !== 'off' ? this.latest : LAMPS.find((l) => lit[l.id] === 'broken')?.id;
    const lamp = LAMPS.find((l) => l.id === shown);
    const text = !lamp ? '' : lit[lamp.id] === 'broken' ? lamp.broken ?? lamp.label : lamp.label;
    if (this.caption && this.caption.textContent !== text) this.caption.textContent = text;
  }
}
