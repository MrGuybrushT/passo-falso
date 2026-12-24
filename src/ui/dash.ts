import { COLD, type Condition } from '../game/faults';
import type { CarState } from '../sim/car';
import { clamp } from '../sim/math';
import { dialStyle } from './dials';
import { lampsMarkup } from './lamps';

/** Corsa delle lancette in gradi, simmetrica rispetto all'alto. Il contagiri lascia libero il basso per la velocità. */
const SMALL_SWEEP = 270;
const REV_SWEEP = 232;
const angleOf = (t: number, sweep: number): number => -sweep / 2 + sweep * clamp(t, 0, 1);

const at = (degrees: number, r: number): string => {
  const a = (degrees * Math.PI) / 180;
  return `${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`;
};

interface Dial {
  id: string;
  min: number;
  max: number;
  /** Passo delle tacche numerate, e quante tacche corte fra l'una e l'altra. */
  step: number;
  minor: number;
  label: (value: number) => string;
  unit: string;
  /** Inizio della zona rossa. */
  red?: number;
  /** Contenuto fisso al centro in basso. */
  inside?: string;
  figures: number;
}

/** Strumento piccolo, in unità proprie: raggio 100, centro nell'origine. */
function drawDial(d: Dial): string {
  const place = (value: number): number => angleOf((value - d.min) / (d.max - d.min), SMALL_SWEEP);
  const count = Math.round((d.max - d.min) / d.step);
  const ticks: string[] = [];
  for (let i = 0; i <= count * d.minor; i++) {
    const value = d.min + (i * d.step) / d.minor;
    const major = i % d.minor === 0;
    const hot = d.red !== undefined && value >= d.red;
    ticks.push(`<path class="tick${major ? ' major' : ''}${hot ? ' hot' : ''}" d="M${at(place(value), major ? 76 : 83)}L${at(place(value), 91)}"/>`);
    if (major) {
      const [x, y] = at(place(value), 60).split(' ');
      ticks.push(`<text class="${hot ? 'hot' : ''}" x="${x}" y="${y}" font-size="${d.figures}" dy=".36em">${d.label(value)}</text>`);
    }
  }
  const arc = d.red === undefined ? '' : `<path class="redline" d="M${at(place(d.red), 94)}A94 94 0 0 1 ${at(place(d.max), 94)}"/>`;
  return `<svg class="dial dial-${d.id}" viewBox="-104 -104 208 208" aria-hidden="true">
    <circle class="face" r="102"/>${arc}${ticks.join('')}
    <text class="unit" y="-24" font-size="${d.figures * 0.62}">${d.unit}</text>${d.inside ?? ''}
    <g class="needle" id="needle-${d.id}"><path d="M-3.4 18L-1.2 -84L1.2 -84L3.4 18Z"/></g><circle class="hub" r="9"/></svg>`;
}

/** Quadrante principale: contagiri intorno, spie al centro, velocità e marcia in basso. */
function drawMain(top: number, red: number): string {
  const place = (rpm: number): number => angleOf(rpm / top, REV_SWEEP);
  const ticks: string[] = [];
  for (let rpm = 0; rpm <= top; rpm += 100) {
    const major = rpm % 1000 === 0;
    const size = major ? ' major' : rpm % 500 === 0 ? ' half' : '';
    ticks.push(`<path class="tick${size}${rpm >= red ? ' hot' : ''}" d="M${at(place(rpm), major ? 85 : size ? 88 : 91)}L${at(place(rpm), 97)}"/>`);
    if (!major) continue;
    const [x, y] = at(place(rpm), 74).split(' ');
    ticks.push(`<text class="figure" x="${x}" y="${y}" dy=".36em">${rpm / 1000}</text>`);
  }
  return `<svg class="dial dial-main" viewBox="-110 -110 220 220" aria-hidden="true">
    <circle class="rim" r="107"/><circle class="face" r="102"/>
    <circle class="groove" r="83"/>${ticks.join('')}
    <circle class="centre" r="62"/>
    <g>${lampsMarkup()}</g>
    <text id="speed" class="digits" x="19" y="44">0</text><text class="kmh" x="-8" y="55">km/h</text>
    <text id="gear" class="gear" x="37" y="44"></text>
    <text class="unit rpm" y="99">giri × 1000</text><text class="caption" y="84"></text>
    <g class="needle" id="needle-rev"><path d="M-2.6 15L-2.2 0L-1.1 -92L1.1 -92L2.2 0L2.6 15Z"/></g><circle class="hub" r="8.5"/></svg>`;
}

/** Pressione massima in bar per stadio di turbina; a gas chiuso si va in depressione. */
const BOOST = [0, 0.6, 0.9, 1.25] as const;
const VACUUM = -0.6;

/**
 * Pressione a cui tende il manometro, da giri e gas. È solo per la lancetta:
 * la simulazione tiene già conto della turbina nella coppia.
 */
export function boostTarget(stage: number, rpm: number, throttle: number): number {
  const spool = clamp((rpm - 1800) / 2400, 0, 1);
  return VACUUM * (1 - throttle) + (BOOST[stage] ?? 0) * throttle * spool * spool * (3 - 2 * spool);
}

/** Gradi mostrati quando i freni cominciano a cedere. */
const HOT = 500;

/** Il quadrante principale c'è sempre; il manometro solo con una turbina, la temperatura dei freni solo in discesa. */
export class Dash {
  private stage = 0;
  private descent = false;
  private boost = 0;
  private topRpm = 8000;
  private gear = '';
  private digits = '';
  private readonly needles = new Map<string, SVGGElement>();

  constructor(private readonly root: HTMLElement) {}

  /** Il contagiri segue il motore: il rosso comincia dove l'auto smette di girare. */
  fit(car: string, redline: number, turboStage: number, descent: boolean): void {
    this.descent = descent;
    this.stage = turboStage;
    this.boost = 0;
    this.topRpm = (Math.ceil(redline / 1000) + 1) * 1000;
    this.gear = this.digits = '';
    const { slant, weight, ...colours } = dialStyle(car);
    for (const [name, value] of Object.entries(colours)) this.root.style.setProperty(`--dial-${name}`, value);
    this.root.style.setProperty('--dial-slant', slant ? 'italic' : 'normal');
    this.root.style.setProperty('--dial-weight', String(weight ?? 600));
    const boost = turboStage === 0 ? '' : drawDial({
      id: 'boost', min: -1, max: 1.5, step: 0.5, minor: 5, label: (v) => (Number.isInteger(v) ? String(v).replace('-', '−') : ''), unit: 'bar', red: 1.3, figures: 32,
      inside: '<text class="unit" y="80" font-size="24">turbo</text>',
    });
    const heat = !descent ? '' : drawDial({
      id: 'heat', min: 0, max: 800, step: 200, minor: 4, label: (v) => (v === 0 || v === 400 || v === 800 ? String(v) : ''), unit: '°C', red: HOT, figures: 26,
      inside: '<text class="unit" y="80" font-size="24">freni</text>',
    });
    this.root.innerHTML = heat + boost + drawMain(this.topRpm, Math.round((redline * 0.95) / 100) * 100);
    this.needles.clear();
    this.root.querySelectorAll<SVGGElement>('.needle').forEach((n) => this.needles.set(n.id, n));
  }

  update(car: CarState, throttle: number, heat: number, dt: number, condition: Condition = COLD, deadTurbo = false): void {
    if (this.descent) this.point('heat', (40 + heat * (HOT - 40)) / 800);
    const kmh = Math.abs(car.vx) * 3.6;
    this.point('rev', (car.rpm * (1 + 0.22 * condition.slip)) / this.topRpm, REV_SWEEP);
    if (this.stage > 0) {
      // Con la turbina morta resta un aspirato: depressione in rilascio, zero a gas aperto, mai sopra.
      const goal = boostTarget(deadTurbo ? 0 : this.stage, car.rpm, car.shiftTimer > 0 ? 0 : throttle);
      const target = goal > 0 ? goal * condition.spool : goal;
      // A ogni cambiata crolla in depressione e poi risale: è ciò che la rende viva.
      this.boost += (target - this.boost) * (1 - Math.exp(-dt / (target > this.boost ? 0.25 : 0.06)));
      this.point('boost', (this.boost + 1) / 2.5);
    }
    const gear = car.vx < -0.5 ? 'R' : String(car.gear + 1);
    if (gear !== this.gear) this.root.querySelector('#gear')!.textContent = this.gear = gear;
    const digits = String(Math.round(kmh));
    if (digits !== this.digits) this.root.querySelector('#speed')!.textContent = this.digits = digits;
  }

  private point(id: string, t: number, sweep = SMALL_SWEEP): void {
    this.needles.get(`needle-${id}`)?.setAttribute('transform', `rotate(${angleOf(t, sweep).toFixed(1)})`);
  }
}
