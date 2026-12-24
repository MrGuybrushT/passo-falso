import { fade } from './brakes';
import { G, clamp, hash01, lerp, wrapAngle } from './math';
import type { CarInput, CarSpec, CarState } from './car';
import { TURN_IN, isHairpin, type Profile, type RacingLine } from './line';
import { sampleTrack, type Track } from './track';

export interface BotProfile {
  /**
   * Livello: frazione della velocità limite nei tratti in aderenza, e quanti tornanti prende di traverso.
   * Sotto 0.76 nessuno, da 0.96 in su tutti.
   */
  pace: number;
  /** Probabilità di sbagliare la staccata, per tornante. */
  mistakeRate: number;
  seed: number;
}

export const BOTS = {
  easy: { pace: 0.78, mistakeRate: 0.2, seed: 11 },
  medium: { pace: 0.87, mistakeRate: 0.13, seed: 23 },
  hard: { pace: 0.95, mistakeRate: 0.07, seed: 37 },
} satisfies Record<string, BotProfile>;

function at(a: Float64Array, track: Track, s: number): number {
  const f = clamp(s / track.ds, 0, track.count - 1.0001);
  const i = Math.floor(f);
  return lerp(a[i]!, a[i + 1]!, f - i);
}

/**
 * Ritmo per il tratto corrente: varia da un tornante all'altro e ogni tanto è troppo ottimista.
 * Dipende solo da seme e tornante, mai dal distacco: nessun effetto elastico.
 */
export function botPace(track: Track, bot: BotProfile, s: number): number {
  const corner = track.corners.findIndex((c) => s <= c.to);
  if (corner < 0) return bot.pace;
  if (hash01(bot.seed, corner) < bot.mistakeRate) return bot.pace * 1.13;
  return bot.pace * lerp(0.97, 1.03, hash01(bot.seed + 1, corner));
}

/** Il coraggio cresce col ritmo: i più lenti fanno i tornanti in aderenza, i più forti tutti di traverso. */
function goesSideways(bot: BotProfile, corner: number): boolean {
  return hash01(bot.seed + 2, corner) < clamp((bot.pace - 0.76) / 0.2, 0, 1);
}

/** In derapata la velocità giusta è una sola: il livello si vede da quanto ci si va vicino. */
function hairpinPace(bot: BotProfile, corner: number): number {
  if (hash01(bot.seed, corner) < bot.mistakeRate) return 1.13;
  return 1 + (hash01(bot.seed + 1, corner) - 0.5) * 2 * clamp(1 - bot.pace, 0.01, 0.1) * 0.4;
}

/** Nel veloce una correzione di troppo si paga sul guardrail: anche i migliori tengono un margine. */
function fastPace(track: Track, bot: BotProfile, me: CarState): number {
  return Math.min(botPace(track, bot, me.s), lerp(1.1, 0.97, clamp((me.vx - 21) / 7, 0, 1)));
}

/**
 * Guida in aderenza, senza mai mettere l'auto di traverso. Con `steady` guarda più lontano e smorza di più:
 * serve nel veloce. Senza, è la guida del collaudatore che assegna le classi: non va toccata.
 */
export function gripInput(
  spec: CarSpec, track: Track, line: Profile, bot: BotProfile, me: CarState, other: CarState,
  pace = botPace(track, bot, me.s), steady = false,
): CarInput {
  const speed = Math.max(0, me.vx);
  const look = clamp(3.5 + speed * 0.38, 4.5, 16) + (steady ? 0.4 * Math.max(0, speed - 18) : 0);
  const room = track.halfWidth - spec.halfWidth - 0.35;

  let offset = at(line.offset, track, me.s + look);
  const gap = other.s - me.s;
  const side = me.lateral - other.lateral;
  // Entra e esce per gradi: uno scarto improvviso a sorpasso finito porta sul guardrail.
  // Chi è già davanti pensa alla strada, non agli specchietti.
  const heed = Math.min(clamp((14 - gap) / 5, 0, 1), clamp((gap + 4.4) / 1.6, 0, 1));
  if (heed > 0 && Math.abs(side) < 2.6) {
    // Sceglie il lato libero e tiene la distanza da una fiancata all'altra.
    // Prima di una curva è l'interno: chi sta davanti si allarga per impostarla, e la porta resta aperta.
    const next = track.corners.find((c) => me.s < c.apex);
    const inside = gap > 1 && Math.abs(side) < 1.5 && next && next.from - me.s < 70 ? next.dir : 0;
    const dir = inside || (Math.abs(side) > 0.4 ? Math.sign(side) : other.lateral > 0 ? -1 : 1);
    const wanted = other.lateral + dir * 2.3;
    offset = lerp(offset, dir > 0 ? Math.max(offset, wanted) : Math.min(offset, wanted), heed);
  }
  offset = clamp(offset, -room, room);

  const p = sampleTrack(track, me.s + look);
  const tx = p.x + Math.cos(p.heading) * offset - me.x;
  const tz = p.z - Math.sin(p.heading) * offset - me.z;
  // Inseguimento rispetto alla direzione di marcia, non al muso: controsterza da solo.
  const travel = speed > 4 ? me.yaw + Math.atan2(me.vy, me.vx) : me.yaw;
  const error = wrapAngle(Math.atan2(tx, tz) - travel);
  const wheelbase = spec.cgFront + spec.cgRear;
  const curvature = (2 * Math.sin(error)) / Math.max(Math.hypot(tx, tz), 1);
  // Il termine sull'imbardata smorza le oscillazioni prima che diventino pendoli.
  const angle = Math.atan(wheelbase * curvature) + (steady ? 0.26 : 0.1) * (speed * curvature - me.yawRate);
  const maxSteer = clamp(Math.atan((wheelbase * spec.grip * 9.81 * 1.15) / Math.max(speed * speed, 1)) + 0.11, 0.1, 0.62);
  const steer = clamp(angle / maxSteer, -1, 1);

  let target = at(line.speed, track, me.s + speed * 0.12) * pace;
  if (gap > 0 && gap < 5.5 && Math.abs(side) < 1.5) target = Math.min(target, Math.max(4, other.vx + 0.3));

  const delta = target - speed;
  // Con la trazione anteriore il gas allarga la traiettoria: si dosa a sterzo aperto.
  const pull = 1 - 0.8 * Math.min(1, spec.driveFront * 2) * clamp((Math.abs(steer) - 0.45) * 2.2, 0, 1);
  const calm = (1 - 0.75 * me.slide) * pull;
  return {
    steer,
    throttle: delta > 0 ? clamp(delta * 0.5 + 0.15, 0, 1) * calm : 0,
    brake: delta < -0.4 && speed > 2 ? clamp(-delta * 0.35, 0, 1) : 0,
    handbrake: false,
  };
}

/** Finito di muso contro il guardrail: manovra come farebbe chiunque, retromarcia e via. */
function unstick(track: Track, me: CarState): CarInput | null {
  const rel = wrapAngle(me.yaw - sampleTrack(track, me.s).heading);
  // Da quasi fermo basta poco: col muso appoggiato di sbieco il gas serve solo a lucidare la lamiera.
  if (Math.abs(rel) < (Math.abs(me.vx) < 1 ? 0.35 : 0.7) || me.vx > 1.5) return null;
  // Metri di strada già usati nella direzione del muso.
  const ahead = me.lateral * Math.sign(Math.sin(rel));
  const reversing = me.vx < -0.2 ? ahead > -2.2 : ahead > 0;
  // Prima si stacca il muso, poi si gira: sterzare contro la lamiera incastra e basta.
  return reversing ? { steer: ahead > 1.5 ? 0 : Math.sign(rel), throttle: 0, brake: 1, handbrake: false }
    : { steer: -Math.sign(rel), throttle: 1, brake: 0, handbrake: false };
}

/** Con i freni caldi si stacca prima: nessuno spreca un tornante per non aver guardato il termometro. */
function easeOnHotBrakes(spec: CarSpec, track: Track, line: Profile, me: CarState, heat: number, cmd: CarInput): CarInput {
  const corner = track.corners.find((c) => me.s < c.from + TURN_IN);
  if (heat < 0.6 || !corner) return cmd;
  const turnIn = corner.from + TURN_IN;
  const force = (spec.brakeForce / spec.mass) * fade(heat + 0.15) * 0.8 + G * at(track.grade, track, me.s);
  const cap = Math.sqrt(at(line.speed, track, turnIn) ** 2 + 2 * Math.max(force, 1) * (turnIn - me.s));
  if (me.vx < cap - 0.5) return cmd;
  return { ...cmd, throttle: 0, brake: Math.max(cmd.brake, clamp((me.vx - cap) * 0.5, 0, 1)) };
}

/**
 * Il bot vede ciò che vede il giocatore, temperatura dei freni compresa, e restituisce gli stessi comandi:
 * aderenza nei tratti veloci, freno a mano e derapata nei tornanti.
 */
export function botInput(
  spec: CarSpec, track: Track, line: RacingLine, bot: BotProfile, me: CarState, other: CarState, heat = 0,
): CarInput {
  const manoeuvre = unstick(track, me);
  if (manoeuvre) return manoeuvre;

  const index = track.corners.findIndex((c) => me.s < c.to);
  const corner = track.corners[index];
  if (!corner || !isHairpin(corner) || !goesSideways(bot, index)) {
    return easeOnHotBrakes(spec, track, line, me, heat, gripInput(spec, track, line, bot, me, other, fastPace(track, bot, me), true));
  }

  const pace = hairpinPace(bot, index);
  // Fino al tornante si guida in aderenza, ma con la staccata di chi sa di metterla di traverso.
  if (me.s < corner.from + TURN_IN) {
    return easeOnHotBrakes(spec, track, line.attack, me, heat, gripInput(spec, track, line.attack, bot, me, other, Math.min(pace, fastPace(track, bot, me) + 0.05), true));
  }

  const { dir } = corner;
  const speed = Math.hypot(me.vx, me.vy);
  const slip = me.vx > 3 ? -Math.atan2(me.vy, me.vx) * dir : 0;
  // Una tirata di freno a mano stacca il posteriore; se si arriva piano si resta in aderenza.
  if (slip < 0.27 && me.s < corner.apex && speed > 6) return { steer: dir, throttle: 0, brake: 0, handbrake: true };

  const left = corner.to - me.s;
  const target = at(line.attack.speed, track, me.s + speed * 0.1) * pace;
  const nose = left > 11.5 ? dir * (0.45 - clamp(me.lateral * dir * 0.05, -0.25, 0.4)) : -me.lateral * 0.06;
  const error = wrapAngle(sampleTrack(track, me.s + speed * 0.25 + 2).heading + nose - me.yaw - me.yawRate * 0.18);
  const delta = target - speed;
  return {
    steer: clamp(error * 4.2, -1, 1),
    throttle: clamp(0.52 + delta * 0.76, 0, 1),
    brake: delta < -2 ? clamp(-delta * 0.1, 0, 0.5) : 0,
    handbrake: false,
  };
}
