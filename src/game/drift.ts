import type { CarState } from '../sim/car';
import { clamp } from '../sim/math';
import type { Track } from '../sim/track';
import { MEDALS, type Medal } from './medals';

/**
 * Punti derapata. Contano i metri di strada percorsi di traverso, quindi girare su sé stessi non rende nulla;
 * contano solo in curva, sopra una velocità minima, e un urto brucia quelli non ancora incassati.
 */
export interface DriftScore {
  /** Punti incassati. */
  total: number;
  /** Punti della derapata in corso: si incassano raddrizzando l'auto. */
  running: number;
  /** Secondi passati da quando l'auto si è raddrizzata. */
  calm: number;
  /** Punto più avanti già premiato: lo stesso asfalto non paga due volte. */
  furthest: number;
  /** Ultimo esito, per il messaggio a schermo. */
  last: { points: number; lost: boolean; at: number } | null;
}

export const NO_DRIFT: DriftScore = { total: 0, running: 0, calm: 0, furthest: 0, last: null };

const MIN_ANGLE = 0.2;
const MAX_ANGLE = 0.9;
const MIN_SPEED = 6;
/** Metri prima e dopo la curva in cui il traverso vale ancora. */
const APPROACH = 20;
/** Raddrizzare per un attimo, nel cambio di direzione, non chiude la derapata. */
const GRACE = 0.5;
const HIT = 1.2;

export const slipAngle = (c: CarState): number => Math.abs(Math.atan2(c.vy, Math.max(c.vx, 0.1)));

export function driftStep(d: DriftScore, track: Track, c: CarState, time: number, dt: number): DriftScore {
  if (c.impact > HIT) {
    return { ...d, running: 0, calm: 0, furthest: Math.max(d.furthest, c.s), last: d.running >= 1 ? { points: d.running, lost: true, at: time } : d.last };
  }
  const speed = Math.hypot(c.vx, c.vy);
  const angle = slipAngle(c);
  const near = track.corners.some((k) => c.s > k.from - APPROACH && c.s < k.to + APPROACH);
  if (near && c.vx > 0 && speed > MIN_SPEED && angle > MIN_ANGLE) {
    const metres = Math.max(0, c.s - d.furthest);
    const points = d.furthest === 0 ? 0 : metres * 16 * Math.min(angle, MAX_ANGLE) * clamp(speed / 11, 0.5, 1.6);
    return { ...d, running: d.running + points, calm: 0, furthest: Math.max(d.furthest, c.s) };
  }
  const calm = d.calm + dt;
  const furthest = Math.max(d.furthest, c.s);
  if (d.running >= 1 && calm > GRACE) return { total: d.total + d.running, running: 0, calm, furthest, last: { points: d.running, lost: false, at: time } };
  return { ...d, calm, furthest };
}

/** Al traguardo si incassa anche la derapata in corso. */
export const driftTotal = (d: DriftScore): number => Math.round(d.total + d.running);

/** Curve della prova: poche, tutte in discesa. */
export const DRIFT_CORNERS = 7;
/** Punti da raggiungere: oro, argento, bronzo. */
export const DRIFT_TARGETS: readonly [number, number, number] = [2300, 1500, 800];

export function driftMedal(points: number): Medal | null {
  const i = DRIFT_TARGETS.findIndex((t) => points >= t);
  return i < 0 ? null : MEDALS[i]!;
}
