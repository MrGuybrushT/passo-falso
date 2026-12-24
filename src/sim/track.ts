import { clamp, lerp } from './math';

/**
 * Convenzioni: y verso l'alto, avanti = (sin h, cos h) sul piano xz,
 * sinistra = (cos h, -sin h). Curvatura, sterzo e scarto laterale positivi a sinistra.
 */
export type Surface = 'asphalt' | 'cobble';

export const SURFACE_GRIP: Record<Surface, number> = { asphalt: 1, cobble: 0.86 };

export interface CornerDef {
  name: string;
  radius: number;
  angleDeg: number;
  /** Lunghezza del tratto che precede il tornante, in metri. */
  approach: number;
  /** Ampiezza in gradi della piega a S nel tratto che precede. */
  kinkDeg: number;
}

export interface TrackDef {
  name: string;
  halfWidth: number;
  startHeadingDeg: number;
  grade: number;
  corners: CornerDef[];
  /** Lunghezza dopo l'ultimo tornante, spazio di frenata compreso. */
  exit: number;
  runout: number;
}

/** Una strada rilevata: curvatura e pendenza ogni `TRACK_STEP` metri, generate da `tools/passi`. */
export interface SurveyDef {
  name: string;
  halfWidth: number;
  /** Direzione di partenza in radianti. */
  startHeading: number;
  curvature: readonly number[];
  grade: readonly number[];
  /** Curve come indici dei campioni, da `from` a `to` escluso. */
  corners: readonly { name: string; from: number; to: number; dir: 1 | -1; radius: number; angleDeg: number }[];
  runout: number;
  /** Quanto in fretta un avversario cambia direzione nel veloce, in m/s³ e a parità di gomme: una strada vera non ha rettilinei perfetti. */
  agility: number;
  /** Tratto in pavé, in metri. */
  cobble?: [number, number];
}

export interface Corner {
  name: string;
  from: number;
  apex: number;
  to: number;
  /** 1 sinistra, -1 destra. */
  dir: 1 | -1;
  radius: number;
  angleDeg: number;
}

export interface Track {
  name: string;
  halfWidth: number;
  ds: number;
  count: number;
  length: number;
  startS: number;
  finishS: number;
  x: Float64Array;
  y: Float64Array;
  z: Float64Array;
  heading: Float64Array;
  curvature: Float64Array;
  grade: Float64Array;
  surface: Surface[];
  corners: Corner[];
  /** Limite ai cambi di direzione degli avversari, vedi `SurveyDef`. Senza, conta solo l'aderenza. */
  agility?: number;
}

export const TRACK_STEP = 2;
const START_S = 24;

export function buildTrack(def: TrackDef | SurveyDef): Track {
  return 'curvature' in def ? surveyed(def) : drawn(def);
}

/** Planimetria, quote e direzione si ricavano da curvatura e pendenza, sempre con lo stesso passo. */
function integrate(curvature: Float64Array, grade: Float64Array, startHeading: number): Pick<Track, 'x' | 'y' | 'z' | 'heading'> {
  const ds = TRACK_STEP;
  const count = curvature.length;
  const x = new Float64Array(count);
  const y = new Float64Array(count);
  const z = new Float64Array(count);
  const heading = new Float64Array(count);
  heading[0] = startHeading;
  for (let i = 1; i < count; i++) {
    const kMid = 0.5 * (curvature[i - 1]! + curvature[i]!);
    heading[i] = heading[i - 1]! + kMid * ds;
    const h = 0.5 * (heading[i - 1]! + heading[i]!);
    x[i] = x[i - 1]! + Math.sin(h) * ds;
    z[i] = z[i - 1]! + Math.cos(h) * ds;
    y[i] = y[i - 1]! + 0.5 * (grade[i - 1]! + grade[i]!) * ds;
  }
  return { x, y, z, heading };
}

const paved = (count: number, [from, to]: [number, number]): Surface[] =>
  Array.from({ length: count }, (_, i) => (i * TRACK_STEP >= from && i * TRACK_STEP <= to ? 'cobble' : 'asphalt'));

function surveyed(def: SurveyDef): Track {
  const ds = TRACK_STEP;
  const curvature = Float64Array.from(def.curvature);
  const grade = Float64Array.from(def.grade);
  const count = curvature.length;
  const length = (count - 1) * ds;
  return {
    name: def.name, halfWidth: def.halfWidth, ds, count, length, agility: def.agility,
    startS: START_S, finishS: length - def.runout,
    ...integrate(curvature, grade, def.startHeading), curvature, grade,
    surface: paved(count, def.cobble ?? [Infinity, -Infinity]),
    corners: def.corners.map((c) => ({ ...c, from: c.from * ds, apex: ((c.from + c.to) / 2) * ds, to: c.to * ds })),
  };
}

function drawn(def: TrackDef): Track {
  const ds = TRACK_STEP;
  const raw: number[] = [];
  const spans: { from: number; to: number; dir: 1 | -1; def: CornerDef }[] = [];

  const push = (length: number, k: number): void => {
    const n = Math.max(1, Math.round(length / ds));
    // La lunghezza arrotondata non deve alterare l'angolo totale.
    const kk = (k * length) / (n * ds);
    for (let i = 0; i < n; i++) raw.push(kk);
  };

  let dir: 1 | -1 = 1;
  for (const c of def.corners) {
    const kink = (c.kinkDeg * Math.PI) / 180;
    if (kink === 0) {
      push(c.approach, 0);
    } else {
      // S a somma nulla: esce con la stessa direzione con cui è entrata.
      const q = c.approach / 6;
      push(q, 0);
      push(q, kink / q);
      push(2 * q, -kink / q);
      push(q, kink / q);
      push(q, 0);
    }
    const angle = (c.angleDeg * Math.PI) / 180;
    const from = raw.length;
    push(c.radius * angle, dir / c.radius);
    spans.push({ from, to: raw.length, dir, def: c });
    dir = dir === 1 ? -1 : 1;
  }
  push(def.exit, 0);

  // Media mobile: raccordi progressivi al posto di gradini di curvatura.
  const w = 3;
  const count = raw.length;
  const curvature = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    let sum = 0;
    for (let j = -w; j <= w; j++) sum += raw[i + j] ?? 0;
    curvature[i] = sum / (2 * w + 1);
  }

  // I tornanti sono più piatti dei rettilinei, come su una strada vera.
  const grade = curvature.map((k) => def.grade * lerp(1.15, 0.45, clamp(Math.abs(k) / 0.07, 0, 1)));

  const corners: Corner[] = spans.map((s) => ({
    name: s.def.name,
    from: s.from * ds,
    apex: ((s.from + s.to) / 2) * ds,
    to: s.to * ds,
    dir: s.dir,
    radius: s.def.radius,
    angleDeg: s.def.angleDeg,
  }));

  const length = (count - 1) * ds;
  return {
    name: def.name, halfWidth: def.halfWidth, ds, count, length,
    startS: START_S, finishS: length - def.runout,
    ...integrate(curvature, grade, (def.startHeadingDeg * Math.PI) / 180), curvature, grade,
    surface: paved(count, [Infinity, -Infinity]), corners,
  };
}

export interface TrackPoint {
  x: number;
  y: number;
  z: number;
  heading: number;
  curvature: number;
  grade: number;
}

export function sampleTrack(t: Track, s: number): TrackPoint {
  const f = clamp(s / t.ds, 0, t.count - 1.0001);
  const i = Math.floor(f);
  const u = f - i;
  const at = (a: Float64Array): number => lerp(a[i]!, a[i + 1]!, u);
  return {
    x: at(t.x), y: at(t.y), z: at(t.z),
    heading: at(t.heading), curvature: at(t.curvature), grade: at(t.grade),
  };
}

export function surfaceAt(t: Track, s: number): Surface {
  return t.surface[clamp(Math.round(s / t.ds), 0, t.count - 1)]!;
}

/**
 * Proietta un punto sulla mezzeria cercando solo attorno a `hintS`:
 * due rampe sovrapposte in pianta non possono scambiarsi l'auto.
 */
export function projectOnTrack(t: Track, px: number, pz: number, hintS: number): { s: number; lateral: number } {
  const center = clamp(Math.round(hintS / t.ds), 0, t.count - 1);
  const lo = Math.max(0, center - 5);
  const hi = Math.min(t.count - 2, center + 5);
  let best = Infinity;
  let s = hintS;
  let lateral = 0;
  for (let i = lo; i <= hi; i++) {
    const ax = t.x[i]!;
    const az = t.z[i]!;
    const dx = t.x[i + 1]! - ax;
    const dz = t.z[i + 1]! - az;
    const len2 = dx * dx + dz * dz;
    const u = clamp(((px - ax) * dx + (pz - az) * dz) / len2, 0, 1);
    const ex = px - (ax + dx * u);
    const ez = pz - (az + dz * u);
    const d2 = ex * ex + ez * ez;
    if (d2 < best) {
      best = d2;
      s = (i + u) * t.ds;
      const len = Math.sqrt(len2);
      lateral = (ex * dz - ez * dx) / len;
    }
  }
  return { s, lateral };
}

export function cornerAt(t: Track, s: number, margin = 0): number {
  return t.corners.findIndex((c) => s >= c.from - margin && s <= c.to + margin);
}

const reversed = (a: Float64Array, sign = 1): Float64Array => Float64Array.from(a, (_, i) => sign * a[a.length - 1 - i]!);

/** La stessa strada percorsa al contrario: chi saliva scende, e le curve a sinistra diventano a destra. */
export function reverseTrack(t: Track, name: string, runout: number): Track {
  return {
    ...t, name, finishS: t.length - runout,
    x: reversed(t.x), y: reversed(t.y), z: reversed(t.z),
    heading: reversed(t.heading).map((h) => h + Math.PI), curvature: reversed(t.curvature, -1), grade: reversed(t.grade, -1),
    surface: [...t.surface].reverse(),
    corners: t.corners.map((c): Corner => ({ ...c, from: t.length - c.to, apex: t.length - c.apex, to: t.length - c.from, dir: c.dir === 1 ? -1 : 1 })).reverse(),
  };
}

/** Da 0, facile, a 3, da prendere con rispetto: conta il raggio e quanta aderenza offre il fondo. */
export function difficulty(t: Track, c: Corner): 0 | 1 | 2 | 3 {
  const r = c.radius * SURFACE_GRIP[surfaceAt(t, c.apex)];
  return r >= 60 ? 0 : r >= 30 ? 1 : r >= 13.5 ? 2 : 3;
}
