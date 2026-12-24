import type { CarSpec, CarState } from '../sim/car';
import { clamp, wrapAngle } from '../sim/math';
import { sampleTrack, type Track } from '../sim/track';

/**
 * Danni alla carrozzeria: solo estetica, la guida non li legge mai.
 * Otto zone in giro attorno all'auto, ognuna da 0 (intatta) a 1 (da buttare). `left` è la x positiva del modello.
 */
export const ZONES = ['nose', 'noseLeft', 'left', 'tailLeft', 'tail', 'tailRight', 'right', 'noseRight'] as const;
export type Zone = (typeof ZONES)[number];
export type Damage = Readonly<Record<Zone, number>>;

export const INTACT: Damage = { nose: 0, noseLeft: 0, left: 0, tailLeft: 0, tail: 0, tailRight: 0, right: 0, noseRight: 0 };

/** Centro di ogni zona sul rettangolo dell'auto: metà larghezza e metà lunghezza valgono 1. */
export const ZONE_AT: Record<Zone, readonly [x: number, z: number]> = {
  nose: [0, 1], noseLeft: [1, 1], left: [1, 0], tailLeft: [1, -1], tail: [0, -1], tailRight: [-1, -1], right: [-1, 0], noseRight: [-1, 1],
};

/** Da qui in su si vedono, nell'ordine: ammaccature, fari rotti, paraurti che penzola. Sotto sono graffi. */
export const DENTED = 0.25;
export const SMASHED = 0.5;
export const HANGING = 0.7;

/** Urti sotto questa velocità in m/s non lasciano segni. */
const TOUCH = 0.8;

/** Quanto pesa un colpo, e fin dove può arrivare una zona a forza di colpi così: cento strusciate non staccano un paraurti. */
const blow = (impact: number): number => clamp((impact - TOUCH) / 7, 0, 1) ** 1.2;
const ceiling = (impact: number): number => clamp((impact - TOUCH) / 4, 0, 1);

/** Quanto sporge la fiancata verso il guardrail. */
function reachOf(spec: CarSpec, track: Track, c: CarState): { rel: number; centre: number; extent: number } {
  const rel = wrapAngle(c.yaw - sampleTrack(track, c.s).heading);
  return {
    rel,
    centre: c.lateral + Math.sin(rel) * (spec.bodyOffset ?? 0),
    extent: spec.halfWidth * Math.abs(Math.cos(rel)) + spec.halfLength * Math.abs(Math.sin(rel)),
  };
}

/** Chi ha urtato è a filo della lamiera: ha preso il guardrail, non l'altra auto. */
export function againstRail(spec: CarSpec, track: Track, c: CarState): boolean {
  const { centre, extent } = reachOf(spec, track, c);
  return Math.abs(centre) + extent > track.halfWidth - 0.05;
}

/** Dove si è toccato, sul rettangolo dell'auto: guardrail se la fiancata è a filo della lamiera, altrimenti l'altra auto. */
function contact(spec: CarSpec, track: Track, c: CarState, other: CarState | null): readonly [number, number] {
  if (!other || againstRail(spec, track, c)) {
    const { rel, centre } = reachOf(spec, track, c);
    const side = Math.sign(centre) || 1;
    // Di piatto si striscia tutta la fiancata; appena storti tocca lo spigolo.
    const lean = Math.sin(rel) * side;
    return [Math.sign(Math.cos(rel) * side), Math.abs(lean) < 0.05 ? 0 : Math.sign(lean)];
  }
  const dx = other.x - c.x;
  const dz = other.z - c.z;
  const x = (dx * Math.cos(c.yaw) - dz * Math.sin(c.yaw)) / spec.halfWidth;
  const z = (dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw)) / spec.halfLength;
  const reach = Math.max(Math.abs(x), Math.abs(z), 1e-6);
  return [x / reach, z / reach];
}

/** Danni dopo un passo di gara. Dipende solo da stato e urto, quindi il replay li ricostruisce uguali. */
export function damageStep(d: Damage, spec: CarSpec, track: Track, c: CarState, other: CarState | null): Damage {
  if (c.impact <= TOUCH) return d;
  const [x, z] = contact(spec, track, c, other);
  const next = { ...d };
  for (const zone of ZONES) {
    const [zx, zz] = ZONE_AT[zone];
    const near = clamp(1 - Math.hypot(x - zx, z - zz) / 1.3, 0, 1);
    const top = ceiling(c.impact) * near;
    if (d[zone] < top) next[zone] = Math.min(top, d[zone] + blow(c.impact) * near);
  }
  return next;
}

export const worst = (d: Damage): number => Math.max(...ZONES.map((k) => d[k]));
/** Danno medio, da 0 a 1: decide il conto. */
export const overall = (d: Damage): number => ZONES.reduce((sum, k) => sum + d[k], 0) / ZONES.length;

/** Il conto del carrozziere: poco, perché l'auto va uguale. */
export const bodyPrice = (listPrice: number, d: Damage): number =>
  (worst(d) === 0 ? 0 : Math.max(10, Math.round((listPrice * 0.06 * overall(d)) / 10) * 10));
