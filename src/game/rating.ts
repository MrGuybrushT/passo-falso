import { gripInput } from '../sim/bot';
import { placeCar, stepCar, type CarSpec } from '../sim/car';
import { resolveRail } from '../sim/collision';
import { buildRacingLine } from '../sim/line';
import { G } from '../sim/math';
import { SIM_DT } from '../sim/race';
import type { Track } from '../sim/track';

/** Classi dal tempo sulla Tremola del collaudatore, in secondi: ognuna arriva fino al suo limite escluso. */
export const CLASSES = [
  { id: 'S', under: 223 },
  { id: 'A', under: 231 },
  { id: 'B', under: 237.7 },
  { id: 'C', under: 242 },
  { id: 'D', under: 249 },
  { id: 'E', under: Infinity },
] as const;
export type ClassId = (typeof CLASSES)[number]['id'];

export const classOf = (time: number): ClassId => CLASSES.find((c) => time < c.under)!.id;

/** Secondi da guadagnare per salire di classe, o null se si è già in cima. */
export function toNextClass(time: number): { id: ClassId; seconds: number } | null {
  const i = CLASSES.findIndex((c) => time < c.under);
  const above = CLASSES[i - 1];
  return above ? { id: above.id, seconds: time - above.under } : null;
}

/** Ritmo del collaudatore: abbastanza basso da non toccare mai i guardrail e confondere il tempo. */
const PACE = 0.8;
const TESTER = { pace: 1, mistakeRate: -1, seed: 5 };

/**
 * Fa salire l'auto da sola, a nuovo e sempre con lo stesso pilota, e ne misura il tempo.
 * Dipende solo dai parametri dell'auto: stessi pezzi, stesso tempo. Arrotondato al decimo.
 */
export function climbTime(track: Track, spec: CarSpec): number {
  // La staccata si calcola su ciò che l'auto sa frenare davvero, non solo sulle gomme.
  const stopping = Math.min(1, spec.brakeForce / (spec.mass * spec.grip * G));
  const base = buildRacingLine(track, spec, stopping);
  const line = { ...base, speed: base.speed.map((v) => v * PACE) };
  const pedal = (10.3 * spec.mass) / spec.brakeForce;
  const alone = { ...placeCar(track, 0, 0), s: -1e6 };
  let car = placeCar(track, track.startS, 0);
  let tick = 0;
  while (car.s < track.finishS && tick < 600 / SIM_DT) {
    const input = gripInput(spec, track, line, TESTER, car, alone);
    input.brake = Math.min(1, input.brake * pedal);
    car = resolveRail(spec, track, stepCar(spec, track, car, input, SIM_DT));
    tick++;
  }
  return Math.round(tick * SIM_DT * 10) / 10;
}
