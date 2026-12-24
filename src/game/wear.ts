import type { CarInput, CarSpec, CarState } from '../sim/car';
import { clamp } from '../sim/math';

/** Stato dell'auto, da 1 (a posto) a 0. La pulizia è solo estetica. */
export const WEAR_KEYS = ['oil', 'engine', 'turbo', 'clutch', 'tyres', 'brakes', 'alignment', 'clean'] as const;
export type WearKey = (typeof WEAR_KEYS)[number];
export type Wear = Record<WearKey, number>;

export const FRESH: Readonly<Wear> = { oil: 1, engine: 1, turbo: 1, clutch: 1, tyres: 1, brakes: 1, alignment: 1, clean: 1 };

/** Sotto questa soglia si accende la spia e l'auto comincia a perdere. Sopra, si guida come nuova. */
export const WARN: Record<WearKey, number> = { oil: 0.2, engine: 0.35, turbo: 0.6, clutch: 0.3, tyres: 0.35, brakes: 0.3, alignment: 0.4, clean: 0 };

/** Quanto si è sotto soglia, da 0 a 1. */
export const deficit = (w: Wear, key: WearKey): number => clamp((WARN[key] - w[key]) / WARN[key], 0, 1);

export const isBroken = (w: Wear): boolean => w.engine <= 0;

/** Perché l'auto non può presentarsi al via, o null. Con gli altri guasti si corre, male. */
export const stranded = (w: Wear): string | null => (isBroken(w) ? 'Motore rotto' : w.tyres <= 0 ? 'Gomma a terra' : null);

/** Guasti conclamati: cose arrivate a zero, che non si aggiustano da sole. */
export const FAULTS = ['engine', 'turbo', 'clutch', 'tyres', 'brakes'] as const;
export type Fault = (typeof FAULTS)[number];
export const faultsOf = (w: Wear): Fault[] => FAULTS.filter((k) => w[k] <= 0);

/** Un'auto in ordine resta identica; una trascurata peggiora poco alla volta. Si applica al via. */
export function worn(spec: CarSpec, w: Wear): CarSpec {
  return {
    ...spec,
    peakTorque: spec.peakTorque * (1 - 0.3 * deficit(w, 'engine')),
    grip: spec.grip * (1 - 0.07 * deficit(w, 'tyres')),
    brakeForce: spec.brakeForce * (1 - 0.35 * deficit(w, 'brakes')),
    tyreB: spec.tyreB * (1 - 0.15 * deficit(w, 'alignment')),
  };
}

/** Consumi. Una salita completa dura circa quattro minuti e quattro chilometri. */
const RATE = {
  oil: 1 / 1000,
  engine: 1 / 4000,
  /** Senza olio il motore si mangia da solo: è l'unico modo rapido di romperlo. */
  dry: 14,
  /** La turbina vive d'olio: si consuma solo quando l'olio è finito sotto la spia. */
  turbo: 1 / 200,
  /** La frizione soffre solo se la si tortura: gas col freno a mano, gas col freno, gas da fermi. */
  clutch: { handbrake: 1 / 70, brake: 1 / 60, still: 1 / 150 },
  tyres: 1 / 40000,
  brakes: 1 / 5000,
  impact: 0.012,
  clean: 1 / 12000,
};

/** Usura di un passo. Dipende solo da come si guida: nessun sorteggio. `turbine` dice se c'è una turbina montata. */
export function wearStep(w: Wear, spec: CarSpec, c: CarState, input: CarInput, dt: number, turbine = false): Wear {
  const metres = Math.hypot(c.vx, c.vy) * dt;
  const revs = c.rpm / spec.redline;
  // A mezzo regime si consuma poco, a fondo scala il triplo.
  const stress = 0.4 + 1.2 * revs ** 4 + 0.6 * input.throttle * revs;
  const oilStarved = w.oil <= 0 ? RATE.dry : 1 + 3 * deficit(w, 'oil');
  const crooked = 1 + deficit(w, 'alignment');
  const hit = Math.max(0, c.impact - 1.2);
  const gas = input.throttle > 0.3;
  const abuse = !gas ? 0 : (input.handbrake && c.vx > 2 ? RATE.clutch.handbrake : 0) + (input.brake > 0.3 ? RATE.clutch.brake : 0) + (Math.abs(c.vx) < 3 ? RATE.clutch.still : 0);
  const down = (value: number, by: number): number => Math.max(0, value - by);
  return {
    oil: down(w.oil, dt * RATE.oil * stress),
    engine: down(w.engine, dt * RATE.engine * stress * oilStarved),
    turbo: turbine && w.oil < WARN.oil ? down(w.turbo, dt * RATE.turbo * input.throttle * revs) : w.turbo,
    clutch: down(w.clutch, dt * abuse),
    tyres: down(w.tyres, metres * RATE.tyres * (1 + 7 * c.slide) * crooked),
    brakes: down(w.brakes, metres * RATE.brakes * (input.handbrake ? 0.6 : input.brake)),
    alignment: down(w.alignment, Math.min(0.12, hit * RATE.impact)),
    clean: down(w.clean, metres * RATE.clean),
  };
}

export const JOBS = ['oil', 'service', 'turbo', 'clutch', 'tyres', 'brakes', 'alignment', 'wash', 'rebuild'] as const;
export type Job = (typeof JOBS)[number];

export const JOB_INFO: Record<Job, { name: string; key: WearKey; share: number; restores: Partial<Wear> }> = {
  oil: { name: 'Cambio olio', key: 'oil', share: 0.012, restores: { oil: 1 } },
  service: { name: 'Tagliando', key: 'engine', share: 0.045, restores: { engine: 1, oil: 1 } },
  turbo: { name: 'Revisione della turbina', key: 'turbo', share: 0.06, restores: { turbo: 1 } },
  clutch: { name: 'Frizione nuova', key: 'clutch', share: 0.035, restores: { clutch: 1 } },
  tyres: { name: 'Treno di gomme', key: 'tyres', share: 0.03, restores: { tyres: 1 } },
  brakes: { name: 'Dischi e pastiglie', key: 'brakes', share: 0.02, restores: { brakes: 1 } },
  alignment: { name: 'Convergenza', key: 'alignment', share: 0.01, restores: { alignment: 1 } },
  wash: { name: 'Lavaggio', key: 'clean', share: 0.002, restores: { clean: 1 } },
  rebuild: { name: 'Rifare il motore', key: 'engine', share: 0.14, restores: { engine: 1, oil: 1 } },
};

export const jobPrice = (listPrice: number, job: Job): number => Math.max(10, Math.round((listPrice * JOB_INFO[job].share) / 10) * 10);

/** Il lavoro serve? Col motore rotto il tagliando non basta: va rifatto. */
export function jobNeeded(w: Wear, job: Job): boolean {
  if (job === 'rebuild') return isBroken(w);
  if (job === 'service' && isBroken(w)) return false;
  return w[JOB_INFO[job].key] < 0.995;
}

/** Rappezzo gratuito per chi è a terra: riparte con la spia accesa e meno cavalli, ma riparte. */
const PATCH: Record<Fault, Partial<Wear>> = {
  engine: { engine: 0.2, oil: 0.3 }, turbo: { turbo: 0.3 }, clutch: { clutch: 0.15 }, tyres: { tyres: 0.3 }, brakes: { brakes: 0.2 },
};
export const patched = (w: Wear): Wear => {
  const next = Object.assign({ ...w }, ...faultsOf(w).map((k) => PATCH[k])) as Wear;
  return { ...next, oil: Math.max(w.oil, next.oil) };
};
