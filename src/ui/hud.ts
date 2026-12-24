import type { DriftScore } from '../game/drift';
import { COLD, type Condition } from '../game/faults';
import type { Wear } from '../game/wear';
import type { CarInput, CarState } from '../sim/car';
import type { RaceState } from '../sim/race';
import { Dash } from './dash';
import { Lamps } from './lamps';
import { isDescent } from '../sim/brakes';
import { difficulty, sampleTrack, type Corner, type Track } from '../sim/track';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

export function formatTime(t: number): string {
  const tenths = Math.max(0, Math.floor(t * 10));
  return `${Math.floor(tenths / 600)}:${String(Math.floor(tenths / 10) % 60).padStart(2, '0')}.${tenths % 10}`;
}

/** Tre forme: curva aperta, curva stretta, tornante. Disegnate a sinistra, a destra si specchiano. */
const SHAFT = {
  open: 'M62 92V58Q62 38 44 26L36 21', tight: 'M66 92V52Q66 34 48 34H34', hairpin: 'M70 92V40Q70 18 50 18Q30 18 30 40V54',
} as const;
const HEAD = { open: 'M20 10L47 12L31 36Z', tight: 'M14 34L38 17V51Z', hairpin: 'M30 76L13 51H47Z' } as const;

function arrow(track: Track, c: Corner): string {
  const shape = c.angleDeg >= 130 ? 'hairpin' : c.angleDeg >= 65 ? 'tight' : 'open';
  return `<svg class="turn turn-${difficulty(track, c)}" viewBox="0 0 100 100" aria-hidden="true"><g transform="${c.dir === 1 ? '' : 'matrix(-1 0 0 1 100 0)'}">
    <path class="edge" d="${SHAFT[shape]}"/><path class="edge" d="${HEAD[shape]}"/><path d="${SHAFT[shape]}"/><path class="head" d="${HEAD[shape]}"/></g></svg>`;
}

export class Hud {
  private readonly root = $('hud');
  private readonly dash = new Dash($('dials'));
  private readonly lamps = new Lamps();
  private readonly map = $<HTMLCanvasElement>('map');
  private readonly mapBase = document.createElement('canvas');
  private course!: Track;
  private lead: number | null = null;
  private shown = -2;
  private ahead = '';
  private project: (x: number, z: number) => [number, number] = () => [0, 0];

  constructor() {
    this.mapBase.width = this.map.width;
    this.mapBase.height = this.map.height;
  }

  private drawMap(route: Track): void {
    let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (let i = 0; i < route.count; i++) {
      x0 = Math.min(x0, route.x[i]!);
      x1 = Math.max(x1, route.x[i]!);
      z0 = Math.min(z0, route.z[i]!);
      z1 = Math.max(z1, route.z[i]!);
    }
    const { width, height } = this.map;
    const scale = Math.min((width - 24) / (x1 - x0), (height - 24) / (z1 - z0));
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    // In salita si parte dal basso; x specchiata per non invertire destra e sinistra.
    this.project = (x, z) => [width / 2 - (x - cx) * scale, height / 2 - (z - cz) * scale];
    const g = this.mapBase.getContext('2d')!;
    g.clearRect(0, 0, width, height);
    const trace = (to: number): void => {
      g.beginPath();
      for (let i = 0; i < to; i += 2) g.lineTo(...this.project(route.x[i]!, route.z[i]!));
    };
    g.lineJoin = 'round';
    trace(route.count);
    g.strokeStyle = 'rgba(0,0,0,.65)';
    g.lineWidth = 8;
    g.stroke();
    trace(Math.min(route.count, Math.round(route.finishS / route.ds)));
    g.strokeStyle = '#f1ede2';
    g.lineWidth = 3;
    g.stroke();
  }

  /** `energy` mostra le due barre, `lead` i metri che chiudono la gara, `day` scurisce lo sfondo dei numeri contro la nebbia. */
  show(style: { energy: boolean; lead: number | null; day: boolean; track: Track; car: string; redline: number; turbo: number } | null): void {
    this.root.hidden = !style;
    if (!style) return;
    this.root.classList.toggle('solo', !style.energy);
    this.root.classList.toggle('day', style.day);
    this.drawMap(style.track);
    this.dash.fit(style.car, style.redline, style.turbo, isDescent(style.track));
    this.lamps.mount($('dials'));
    this.course = style.track;
    this.lead = style.lead;
    this.shown = -2;
  }

  /** Senza avversario `rivalName` è null e sotto il cronometro compare `note`. */
  update(state: RaceState, rivalName: string | null, note: string, wear: Wear, input: CarInput, dt: number, condition: Condition = COLD, turbine = false): void {
    const { player, bot: rival } = state;
    this.energy('player', player);
    this.energy('bot', rival);
    $('bot-name').textContent = rivalName;
    $('clock').textContent = formatTime(state.result?.time ?? state.time);
    const gap = Math.round(player.s - rival.s);
    $('gap').textContent = rivalName === null ? note : gap === 0 ? 'Affiancati' : `${gap > 0 ? 'Davanti' : 'Dietro'} di ${Math.abs(gap)} m${this.lead === null ? '' : ` su ${this.lead}`}`;

    this.pointAhead(player.s);

    const count = state.time < 0 ? String(Math.ceil(-state.time)) : state.time > 0 && state.time < 0.8 ? 'Via!' : '';
    if ($('count').textContent !== count) $('count').textContent = count;

    this.lamps.update({ handbrake: input.handbrake, heat: state.heat[0], wear, condition, turbine }, dt);
    this.dash.update(player, input.throttle, state.heat[0], dt, condition, wear.turbo <= 0);

    const g = this.map.getContext('2d')!;
    g.clearRect(0, 0, this.map.width, this.map.height);
    g.drawImage(this.mapBase, 0, 0);
    for (const [car, color] of [[rivalName === null ? null : rival, '#f04a3e'], [player, '#ffb238']] as const) {
      if (!car) continue;
      const p = sampleTrack(this.course, car.s);
      const [x, y] = this.project(p.x, p.z);
      g.beginPath();
      g.arc(x, y, 8, 0, Math.PI * 2);
      g.fillStyle = color;
      g.fill();
      g.strokeStyle = '#000';
      g.lineWidth = 2;
      g.stroke();
    }
  }

  /** Annuncio di un guasto, sotto le frecce, o null. */
  notice(text: string | null): void {
    const el = $('notice');
    if (el.textContent !== (text ?? '')) el.textContent = text ?? '';
    el.hidden = !text;
  }

  /** Derapata in corso e ultimo incasso, al centro dello schermo. */
  drift(d: DriftScore | null, time: number): void {
    const el = $('slide');
    const fresh = d?.last && time - d.last.at < 1.4 ? d.last : null;
    const text = !d ? '' : d.running >= 1 ? String(Math.round(d.running)) : fresh ? (fresh.lost ? `Persi ${Math.round(fresh.points)}` : `+${Math.round(fresh.points)}`) : '';
    if (el.textContent !== text) el.textContent = text;
    el.className = d && d.running >= 1 ? '' : fresh?.lost ? 'lost' : 'banked';
  }

  /** Freccia della prossima curva, colorata per difficoltà, e in trasparenza quella dopo. */
  private pointAhead(s: number): void {
    const { corners } = this.course;
    // Passata la corda si guarda già alla curva dopo.
    const i = corners.findIndex((c) => s < c.apex + 4 && c.from < this.course.finishS);
    if (i !== this.shown) {
      this.shown = i;
      const [now, after] = i < 0 ? [] : [corners[i], corners[i + 1]];
      $('turn').innerHTML = now ? `${arrow(this.course, now)}<p><b>${now.name}</b><span id="ahead"></span></p>` : '';
      $('turn-after').innerHTML = after && after.from < this.course.finishS ? arrow(this.course, after) : '';
      this.ahead = '';
    }
    if (i < 0) return;
    const metres = Math.max(0, Math.round((corners[i]!.from - s) / 10) * 10);
    const text = metres === 0 ? 'adesso' : `${metres} m`;
    if (text !== this.ahead) $('ahead').textContent = this.ahead = text;
  }

  private energy(who: 'player' | 'bot', c: CarState): void {
    $(`sp-${who}`).style.transform = `scaleX(${c.energy / 100})`;
    $(`sp-${who}`).classList.toggle('low', c.energy < 30);
    $(`sp-${who}-n`).textContent = String(Math.ceil(c.energy));
  }
}
