import type { CarInput, CarSpec, CarState } from '../sim/car';
import { clamp } from '../sim/math';
import { WARN, deficit, faultsOf, isBroken, type Fault, type Wear } from './wear';

/**
 * Guasti in gara. Agiscono solo sui comandi, mai sulla fisica: un'auto curata riceve esattamente ciò che
 * il pilota chiede, e il replay registra i comandi già passati di qui. Nessun sorteggio.
 */
export interface Condition {
  time: number;
  /** Temperatura del motore: da 1 in su taglia potenza. */
  temp: number;
  cut: boolean;
  /** Pressione della turbina rispetto a quella sana, 0..1. */
  spool: number;
  /** Quanto slitta la frizione, 0..1: serve a far salire i giri sul cruscotto. */
  slip: number;
}

export const COLD: Readonly<Condition> = { time: 0, temp: 0.55, cut: false, spool: 1, slip: 0 };

/** Sotto questa soglia lo sterzo trema: ultimo avviso prima della foratura. */
export const SHAKING = 0.15;
/** Velocità massima in m/s con una gomma a terra. */
const LIMP = 12.5;
/** Potenza che resta con motore surriscaldato e con frizione finita; frenata con le pastiglie al ferro. */
const HOT_POWER = 0.45;
const CLUTCH_POWER = 0.45;
const BARE_BRAKES = 0.5;
/** Il motore torna a spingere solo quando è sceso fin qui. */
const COOLED = 0.88;

/** `boost` è il moltiplicatore di coppia della turbina montata: 1 senza turbina. */
export function strain(input: CarInput, wear: Wear, was: Condition, spec: CarSpec, c: CarState, boost: number, dt: number): { input: CarInput; condition: Condition } {
  const time = was.time + dt;
  let { throttle, brake, steer } = input;
  // Col motore rotto si va avanti per inerzia.
  if (isBroken(wear)) throttle = 0;

  // Raffreddamento: col tagliando saltato la temperatura sale sotto sforzo e scende alzando il piede.
  let { temp, cut } = was;
  const due = deficit(wear, 'engine');
  if (due > 0 && !isBroken(wear)) {
    const load = throttle * (0.35 + (0.65 * c.rpm) / spec.redline);
    const target = COLD.temp + load * (0.55 + 0.6 * due);
    temp += (target - temp) * (1 - Math.exp(-dt / (throttle < 0.1 ? 6 : 16)));
    cut = cut ? temp > COOLED : temp > 1;
    if (cut) throttle *= HOT_POWER;
  } else {
    temp = COLD.temp;
    cut = false;
  }

  // Turbina: prima è pigra, poi resta il motore aspirato.
  let { spool } = was;
  const lazy = boost > 1 ? deficit(wear, 'turbo') : 0;
  if (lazy > 0) {
    const goal = wear.turbo <= 0 ? 0 : input.throttle;
    spool += (goal - spool) * (1 - Math.exp(-dt / (goal > spool ? 0.4 + 2.2 * lazy : 0.25)));
    throttle *= 1 - (1 - 1 / boost) * (1 - spool);
  } else spool = 1;

  // Frizione: a gas pieno i giri salgono e l'auto no.
  const worn = deficit(wear, 'clutch');
  const slip = worn > 0 && input.throttle > 0.5 ? worn : 0;
  throttle *= wear.clutch <= 0 && slip > 0 ? CLUTCH_POWER : 1 - 0.35 * slip;

  if (wear.brakes <= 0) brake *= BARE_BRAKES;

  // Gomme: trema lo sterzo, poi una si buca e si finisce la gara zoppicando.
  if (wear.tyres <= 0) {
    if (c.vx > LIMP) throttle = 0;
    steer = clamp(steer + (0.16 + 0.05 * Math.sin(time * 19)) * clamp(c.vx / 6, 0, 1), -1, 1);
  } else if (wear.tyres < SHAKING) {
    steer = clamp(steer + 0.07 * (1 - wear.tyres / SHAKING) * Math.sin(time * 47) * clamp((c.vx - 6) / 10, 0, 1), -1, 1);
  }

  const same = throttle === input.throttle && brake === input.brake && steer === input.steer;
  return { input: same ? input : { ...input, throttle, brake, steer }, condition: { time, temp, cut, spool, slip } };
}

/** Come si annuncia un guasto quando succede. */
const NEWS: Record<Fault, string> = {
  engine: 'Il motore è andato. Ora si sente il fiume.',
  turbo: 'Turbina morta: da qui in poi sei aspirato.',
  clutch: 'Frizione finita: i giri salgono, tu no.',
  tyres: 'Gomma a terra: piano, che si vede il cerchio.',
  brakes: 'Pastiglie finite: freni col ferro. Anticipa.',
};
const SHAKING_NEWS = 'Lo sterzo trema: una gomma sta per cedere.';
const HOT_NEWS = 'Motore bollente: alza il piede e lascialo respirare.';

/** Il guasto, o l'ultimo avviso, appena capitato fra un passo e l'altro, o null. */
export function news(before: Wear, after: Wear, was: Condition, now: Condition, turbine: boolean): string | null {
  const old = faultsOf(before);
  const fresh = faultsOf(after).find((k) => !old.includes(k) && (k !== 'turbo' || turbine));
  if (fresh) return NEWS[fresh];
  if (before.tyres >= SHAKING && after.tyres < SHAKING) return SHAKING_NEWS;
  return now.cut && !was.cut ? HOT_NEWS : null;
}

/** Fischio della turbina che sta cedendo, 0..1. */
export const whistle = (wear: Wear, condition: Condition, boost: number): number =>
  (boost > 1 && wear.turbo > 0 && wear.turbo < WARN.turbo ? condition.spool * (0.35 + 0.65 * deficit(wear, 'turbo')) : 0);
