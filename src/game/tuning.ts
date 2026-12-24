import { torqueAt, type CarSpec } from '../sim/car';
import { clamp } from '../sim/math';
import { trophyById, type Trophy } from './trophies';

export const PARTS = ['engine', 'exhaust', 'turbo', 'tyres', 'brakes', 'suspension', 'weight'] as const;
export type Part = (typeof PARTS)[number];

/** Cosa è montato in un punto: 0 di serie, da 1 a 3 lo stadio comprato, oppure l'id di un trofeo. */
export type PartRef = number | string;
export type Tuning = Record<Part, PartRef>;
export const MAX_LEVEL = 3;

export const STOCK: Readonly<Tuning> = { engine: 0, exhaust: 0, turbo: 0, tyres: 0, brakes: 0, suspension: 0, weight: 0 };

export const PART_INFO: Record<Part, { name: string; effect: string; stages: readonly [string, string, string] }> = {
  engine: { name: 'Motore', effect: 'Più coppia e più giri. Sfoghi e prese d\'aria sul cofano', stages: ['Filtro e centralina', 'Alberi a camme', 'Blocco rifatto'] },
  exhaust: { name: 'Scarico', effect: 'Qualche cavallo e molti decibel', stages: ['Terminale sportivo', 'Scarico in acciaio', 'Scarico diretto'] },
  turbo: { name: 'Turbo', effect: 'Molta coppia, ma più in alto. Intercooler nel paraurti', stages: ['Turbina piccola', 'Turbina media', 'Turbina grande'] },
  tyres: { name: 'Gomme', effect: 'Più aderenza ovunque. Battistrada più largo', stages: ['Gomme sportive', 'Semi-slick stradali', 'Semi-slick da gara'] },
  brakes: { name: 'Freni', effect: 'Più forza sul pedale. Rendono con gomme che la reggono', stages: ['Pastiglie da pista', 'Dischi baffati', 'Pinze a sei pistoncini'] },
  suspension: { name: 'Assetto', effect: 'Baricentro basso, risposta pronta: la senti tu, non il cronometro', stages: ['Molle corte', 'Ammortizzatori regolabili', 'Assetto da gara'] },
  weight: { name: 'Peso', effect: 'Meno massa. Pannelli in carbonio', stages: ['Cofano in carbonio', 'Cofano e baule in carbonio', 'Pannelli e tetto in carbonio'] },
};

/** Moltiplicatori sui parametri fisici: quelli assenti valgono 1. */
export interface Effect {
  torque?: number;
  redline?: number;
  /** Sposta in alto il regime di coppia massima. */
  lag?: number;
  grip?: number;
  brake?: number;
  cgHeight?: number;
  response?: number;
  mass?: number;
}

/** Effetto degli stadi 1, 2 e 3. Motore e scarico insieme valgono il vecchio upgrade del motore. */
const STAGES: Record<Part, readonly [Effect, Effect, Effect]> = {
  engine: [{ torque: 1.05 / 1.012, redline: 1.015 }, { torque: 1.1 / 1.025, redline: 1.03 }, { torque: 1.16 / 1.04, redline: 1.05 }],
  exhaust: [{ torque: 1.012 }, { torque: 1.025 }, { torque: 1.04 }],
  turbo: [{ torque: 1.07, lag: 1.03 }, { torque: 1.15, lag: 1.06 }, { torque: 1.24, lag: 1.1 }],
  tyres: [{ grip: 1.02 }, { grip: 1.04 }, { grip: 1.065 }],
  brakes: [{ brake: 1.06 }, { brake: 1.12 }, { brake: 1.2 }],
  suspension: [{ cgHeight: 0.96, response: 1.03 }, { cgHeight: 0.92, response: 1.06 }, { cgHeight: 0.87, response: 1.1 }],
  weight: [{ mass: 0.965 }, { mass: 0.93 }, { mass: 0.89 }],
};

export const trophyOf = (ref: PartRef): Trophy | null => (typeof ref === 'string' ? trophyById(ref) : null);
/** Stadio con cui un pezzo si presenta e sblocca le regolazioni. */
export const stageOf = (ref: PartRef): number => (typeof ref === 'number' ? ref : trophyById(ref).stage);
export const partName = (slot: Part, ref: PartRef): string =>
  ref === 0 ? 'Di serie' : trophyOf(ref)?.name ?? PART_INFO[slot].stages[(ref as number) - 1]!;

function effectOf(slot: Part, ref: PartRef): Effect {
  if (ref === 0) return {};
  return trophyOf(ref)?.effect ?? STAGES[slot][(ref as number) - 1]!;
}

// --- Regolazioni fini.

export const KNOBS = ['gearing', 'brakeBias', 'height', 'balance'] as const;
export type Knob = (typeof KNOBS)[number];
/** Scatti rispetto alla fabbrica, da -KNOB_RANGE a KNOB_RANGE. */
export type Settings = Record<Knob, number>;
export const KNOB_RANGE = 5;
export const FACTORY: Readonly<Settings> = { gearing: 0, brakeBias: 0, height: 0, balance: 0 };

export const KNOB_INFO: Record<Knob, { name: string; low: string; high: string; needs: Part; stage: number; effect: string }> = {
  gearing: { name: 'Rapporto finale', low: 'Lungo', high: 'Corto', needs: 'engine', stage: 1, effect: 'Corto spinge di più in uscita, ma il motore gira più in alto e si consuma' },
  brakeBias: { name: 'Ripartizione dei freni', low: 'Dietro', high: 'Davanti', needs: 'brakes', stage: 1, effect: 'Dietro aiuta a girare in staccata, davanti tiene dritta l\'auto' },
  height: { name: 'Altezza', low: 'Bassa', high: 'Alta', needs: 'suspension', stage: 1, effect: 'Bassa è più pronta, alta perdona di più' },
  balance: { name: 'Barre antirollio', low: 'Coda libera', high: 'Coda ferma', needs: 'suspension', stage: 2, effect: 'Sposta aderenza fra davanti e dietro' },
};

export const knobUnlocked = (knob: Knob, t: Tuning): boolean => stageOf(t[KNOB_INFO[knob].needs]) >= KNOB_INFO[knob].stage;

/** Le regolazioni che contano davvero: quelle senza il pezzo giusto restano memorizzate ma valgono zero. */
export const activeSettings = (t: Tuning, s: Settings): Settings =>
  Object.fromEntries(KNOBS.map((k) => [k, knobUnlocked(k, t) ? s[k] : 0])) as Settings;

/** Applica pezzi e regolazioni. Di serie e senza regolazioni restituisce esattamente i valori di fabbrica. */
export function tuned(spec: CarSpec, t: Tuning, settings: Settings = FACTORY): CarSpec {
  const total: Required<Effect> = { torque: 1, redline: 1, lag: 1, grip: 1, brake: 1, cgHeight: 1, response: 1, mass: 1 };
  for (const slot of PARTS) {
    for (const [key, factor] of Object.entries(effectOf(slot, t[slot])) as [keyof Effect, number][]) total[key] *= factor;
  }
  const k = activeSettings(t, settings);
  return {
    ...spec,
    mass: spec.mass * total.mass,
    inertia: spec.inertia * total.mass,
    peakTorque: spec.peakTorque * total.torque,
    peakTorqueRpm: spec.peakTorqueRpm * total.lag,
    redline: spec.redline * total.redline,
    finalDrive: spec.finalDrive * (1 + 0.02 * k.gearing),
    // Le barre spostano aderenza da un asse all'altro senza regalarne.
    grip: spec.grip * total.grip * (1 - 0.004 * k.balance),
    rearGripBias: spec.rearGripBias * (1 + 0.008 * k.balance),
    cgHeight: spec.cgHeight * total.cgHeight * (1 + 0.012 * k.height),
    tyreB: spec.tyreB * total.response * (1 - 0.012 * k.height),
    brakeForce: spec.brakeForce * total.brake,
    brakeFrontBias: spec.brakeFrontBias + 0.012 * k.brakeBias,
  };
}

type Blown = { factoryTurbo?: number };

/** Quanto spinge la turbina, di serie o montata: 1 se non c'è. Quella di serie è già nella coppia dell'auto. */
export const turboBoost = (car: Blown, t: Tuning): number => (car.factoryTurbo ?? 1) * (effectOf('turbo', t.turbo).torque ?? 1);
/** Misura della turbina per manometro e suono, da 0 a 3: un pezzo montato su quella di serie vale uno stadio in più. */
export const turbineSize = (car: Blown, t: Tuning): number => Math.min(3, stageOf(t.turbo) + (car.factoryTurbo ? 1 : 0));

export const uniform = (level: number): Tuning => Object.fromEntries(PARTS.map((p) => [p, level])) as Tuning;

// --- Prezzi.

/** Quota del listino per stadio. Ogni stadio si compra da solo: il terzo costa quanto l'intero percorso. */
const STAGE_SHARE = [0.06, 0.15, 0.3];
const SLOT_WEIGHT: Record<Part, number> = { engine: 0.7, exhaust: 0.35, turbo: 1.1, tyres: 1.2, brakes: 0.5, suspension: 0.6, weight: 0.9 };

export function partPrice(listPrice: number, slot: Part, stage: number): number {
  return Math.round((listPrice * STAGE_SHARE[stage - 1]! * SLOT_WEIGHT[slot]) / 10) * 10;
}

/** Valore di listino dei pezzi comprati che l'auto ha addosso. I trofei non hanno prezzo. */
export function tuningValue(listPrice: number, t: Tuning): number {
  let sum = 0;
  for (const slot of PARTS) {
    const ref = t[slot];
    if (typeof ref === 'number' && ref > 0) sum += partPrice(listPrice, slot, ref);
  }
  return sum;
}

/** Potenza massima in cavalli, ricavata dalla curva usata dalla simulazione. */
export function horsepower(spec: CarSpec): number {
  let best = 0;
  for (let rpm = 2000; rpm <= spec.redline; rpm += 100) best = Math.max(best, torqueAt(spec, rpm) * rpm);
  return Math.round((best * 2 * Math.PI) / 60 / 735.5);
}

export const clampKnob = (n: number): number => clamp(Math.round(n), -KNOB_RANGE, KNOB_RANGE);
