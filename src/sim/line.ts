import { G, clamp, lerp } from './math';
import { SURFACE_GRIP, type Corner, type Track } from './track';
import type { CarSpec } from './car';

export interface Profile {
  offset: Float64Array;
  /** Velocità ammissibile a piena aderenza, con le frenate già propagate all'indietro. */
  speed: Float64Array;
}

export interface RacingLine extends Profile {
  /** Come sopra, ma con i tornanti presi di traverso: ingresso ritardato, staccata più tarda. */
  attack: Profile;
}

/** Tornanti abbastanza stretti da rendere di traverso, e metri di anticipo sull'inserimento. */
export const isHairpin = (c: Corner): boolean => c.angleDeg >= 100 && c.radius <= 25;
/** Metri rispetto all'inizio del tornante: il freno a mano si tira appena dentro. */
export const TURN_IN = 6;
/** Aderenza laterale utile in derapata rispetto alle gomme, e quanta frenata in più regge chi attacca. */
const DRIFT_GRIP = 1.31;
const LATE_BRAKING = 1.24;
/** Sotto questa velocità, in m/s, un cambio di direzione non scompone nessuno. */
const SWING_FLOOR = 15;
/** Metri dalla fine del tornante in cui si comincia a riaprire. */
const OPENING = 15;

interface Path {
  offset: Float64Array;
  px: Float64Array;
  pz: Float64Array;
}

/** La traiettoria dipende solo dall'ingombro: si calcola una volta per tracciato e larghezza. */
const paths = new WeakMap<Track, Map<number, Path>>();

/** Traiettoria a curvatura minima entro i margini. */
function minimumCurvaturePath(track: Track, halfWidth: number): Path {
  const cached = paths.get(track)?.get(halfWidth);
  if (cached) return cached;
  const n = track.count;
  const margin = track.halfWidth - halfWidth - 1;
  const offset = new Float64Array(n);
  const px = Float64Array.from(track.x);
  const pz = Float64Array.from(track.z);

  // Dal passo largo a quello fine: i raccordi lunghi convergono in poche iterazioni.
  for (const stride of [8, 4, 2, 1]) {
    for (let iter = 0; iter < 500; iter++) {
      for (let i = 2 * stride; i < n - 2 * stride; i++) {
        const fit = (p: Float64Array): number =>
          (4 * (p[i - stride]! + p[i + stride]!) - p[i - 2 * stride]! - p[i + 2 * stride]!) / 6;
        const lx = Math.cos(track.heading[i]!);
        const lz = -Math.sin(track.heading[i]!);
        const want = (fit(px) - track.x[i]!) * lx + (fit(pz) - track.z[i]!) * lz;
        const o = clamp(offset[i]! + 0.8 * (want - offset[i]!), -margin, margin);
        offset[i] = o;
        px[i] = track.x[i]! + lx * o;
        pz[i] = track.z[i]! + lz * o;
      }
    }
  }
  const path = { offset, px, pz };
  if (!paths.has(track)) paths.set(track, new Map());
  paths.get(track)!.set(halfWidth, path);
  return path;
}

/**
 * Traiettoria e profilo di velocità per un'auto. `stopping` è la quota di aderenza che i freni sanno usare,
 * `agility` la rapidità massima con cui può cambiare l'accelerazione laterale, in m/s³.
 */
export function buildRacingLine(track: Track, spec: CarSpec, stopping = 1, agility = Infinity): RacingLine {
  const n = track.count;
  const { offset, px, pz } = minimumCurvaturePath(track, spec.halfWidth);

  const speed = new Float64Array(n).fill(70);
  const bend = new Float64Array(n);
  const w = 3;
  for (let i = w; i < n - w; i++) {
    const ax = px[i]! - px[i - w]!;
    const az = pz[i]! - pz[i - w]!;
    const bx = px[i + w]! - px[i]!;
    const bz = pz[i + w]! - pz[i]!;
    const la = Math.hypot(ax, az);
    const lb = Math.hypot(bx, bz);
    bend[i] = Math.asin(clamp((ax * bz - az * bx) / (la * lb), -1, 1)) / (0.5 * (la + lb));
    const k = Math.abs(bend[i]!);
    const mu = spec.grip * SURFACE_GRIP[track.surface[i]!];
    speed[i] = Math.min(70, Math.sqrt((mu * G) / Math.max(k, 1e-4)));
  }
  // Fra due curve veloci e opposte non conta solo l'aderenza: serve il tempo di spostare il peso da un lato all'altro.
  for (let i = 2 * w; i < n - 2 * w; i++) {
    const swing = Math.abs(bend[i + w]! - bend[i - w]!) / (2 * w * track.ds);
    speed[i] = Math.min(speed[i]!, Math.max(SWING_FLOOR, Math.cbrt(agility / Math.max(swing, 1e-6))));
  }
  const attack = Float64Array.from(speed);
  const wide = Float64Array.from(offset);
  for (const c of track.corners) {
    if (!isHairpin(c)) continue;
    const mu = spec.grip * SURFACE_GRIP[track.surface[Math.round(c.apex / track.ds)]!];
    const drift = Math.sqrt(DRIFT_GRIP * mu * G * c.radius);
    for (let i = Math.floor((c.from + TURN_IN) / track.ds); i * track.ds < c.to - OPENING; i++) attack[i] = drift;
    // Si resta a centro strada fino all'inserimento: tagliare prima porta il muso nel guardrail interno.
    const from = c.from + TURN_IN;
    for (let i = Math.max(0, Math.floor((from - 30) / track.ds)); i * track.ds < c.apex; i++) {
      wide[i] = lerp(wide[i]!, 0, clamp((i * track.ds - from + 30) / 30, 0, 1));
    }
  }
  return { offset, speed: braked(track, spec, speed, stopping), attack: { offset: wide, speed: braked(track, spec, attack, stopping * LATE_BRAKING) } };
}

/** La linea di chi corre: su una strada rilevata tiene conto anche dei cambi di direzione. */
export const pilotLine = (track: Track, spec: CarSpec): RacingLine =>
  buildRacingLine(track, spec, 1, track.agility && track.agility * spec.grip ** 2);

/** Propaga all'indietro le frenate: a ogni punto si arriva alla velocità che permette di fare il successivo. */
function braked(track: Track, spec: CarSpec, corner: Float64Array, stopping: number): Float64Array {
  const speed = Float64Array.from(corner);
  for (let i = track.count - 2; i >= 0; i--) {
    const mu = spec.grip * SURFACE_GRIP[track.surface[i]!];
    // Cerchio di aderenza: in curva resta meno gomma per frenare.
    const lateralUse = Math.min(1, (speed[i + 1]! / corner[i]!) ** 2);
    const decel = 0.7 * stopping * mu * G * Math.sqrt(1 - lateralUse ** 2) + G * track.grade[i]!;
    speed[i] = Math.min(speed[i]!, Math.sqrt(speed[i + 1]! ** 2 + 2 * decel * track.ds));
  }
  return speed;
}
