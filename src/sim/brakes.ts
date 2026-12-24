import type { CarInput, CarSpec, CarState } from './car';
import { G, clamp } from './math';
import type { Track } from './track';

/**
 * Temperatura dei freni, da 0 (ambiente) a 1 (cominciano a cedere) e oltre.
 * Conta solo in discesa: in salita fanno in tempo a raffreddarsi e la guida resta quella di sempre.
 */
const LIMIT = 780;
const STILL_AIR = 0.035;
const MOVING_AIR = 0.0006;
/** Oltre questa temperatura non si perde altro: resta quasi metà frenata, mai il pedale a vuoto. */
const COOKED = 1.4;
const WEAKEST = 0.4;
/** Il calore non si accumula all'infinito: bastano un paio di rettilinei puliti per riaverli. */
const HOTTEST = 1.6;

export const isDescent = (t: Track): boolean => t.y[t.count - 1]! < t.y[0]!;

/**
 * Calore che l'impianto regge: più per auto pesanti, che nascono con dischi più grandi, e molto più per freni potenti.
 * È qui che gli stadi dei freni si ripagano.
 */
const capacity = (spec: CarSpec): number => LIMIT * (spec.mass / 1000) ** 0.75 * (spec.brakeForce / (spec.mass * 10.2)) ** 2.5;

export function heatStep(heat: number, spec: CarSpec, c: CarState, input: CarInput, dt: number): number {
  const speed = Math.max(0, c.vx);
  const force = Math.min(input.brake * spec.brakeForce, spec.mass * G * spec.grip);
  return Math.min(HOTTEST, heat + ((force * speed) / spec.mass / capacity(spec) - heat * (STILL_AIR + MOVING_AIR * speed)) * dt);
}

/** Quanta forza resta sul pedale. */
export const fade = (heat: number): number => 1 - (1 - WEAKEST) * clamp((heat - 1) / (COOKED - 1), 0, 1);
