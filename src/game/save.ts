import { INTACT, ZONES, bodyPrice, type Damage } from './damage';
import { FIRST_DAY, nextMorning, turn, type Calendar } from './calendar';
import { CARS, STARTER_CAR, carById } from './catalog';
import { cluesOf } from './clues';
import { climbReward, dayClass, duelReward, medalFor, passPrize, type DayClass } from './day';
import { driftMedal } from './drift';
import { RATES, unlocked } from './home';
import { LOOK_OPTIONS, factoryLook, paintById, type Look } from './look';
import type { Medal } from './medals';
import { COURSE_IDS, type CourseId } from './courses';
import { CUPS, HEATS, HEAT_SHARE, NEEDED, REPEAT_CUP, cupById, type Cup } from './cups';
import { CLASSES, type ClassId } from './rating';
import { isDay, slotOf, type RaceEvent } from './events';
import { CHAPTERS, RIVALS, kitOf, rivalById, rivalUnlocked, storyComplete, type Rival } from './story';
import { CRATE, isTrophy, trophyById } from './trophies';
import {
  FACTORY, KNOBS, KNOB_RANGE, MAX_LEVEL, PARTS, STOCK, clampKnob, partPrice, stageOf, trophyOf, tuned, tuningValue,
  type Knob, type Part, type PartRef, type Settings, type Tuning,
} from './tuning';
import { FRESH, JOB_INFO, WEAR_KEYS, faultsOf, jobNeeded, jobPrice, patched, worn, type Fault, type Job, type Wear } from './wear';
import type { CarSpec } from '../sim/car';

export const SAVE_VERSION = 7;
export const SHEETS = 3;

/** Un assetto memorizzato: quali pezzi e quali regolazioni. Non possiede i pezzi, li richiama. */
export interface Sheet {
  tuning: Tuning;
  settings: Settings;
}

export interface OwnedCar extends Sheet {
  id: number;
  model: string;
  /** Scheda in uso; la sua copia in `sheets` si aggiorna quando si passa a un'altra. */
  sheet: number;
  sheets: (Sheet | null)[];
  look: Look;
  /** Cerchi e alettoni già pagati per quest'auto, come `rims:mesh`. */
  styles: string[];
  /** Boss che ha ceduto l'auto col suo kit unico, o null. Il kit non si compra e non si smonta. */
  kit: string | null;
  wear: Wear;
  /** Danni alla carrozzeria: solo estetica, restano finché non si ripara. */
  damage: Damage;
}

/** Pezzo sullo scaffale. Quelli comprati vanno solo sul loro modello, i trofei ovunque. */
export interface Spare {
  slot: Part;
  part: PartRef;
  model: string | null;
}

export type RecordKey = `${CourseId}:${ClassId}`;

export interface Save {
  version: typeof SAVE_VERSION;
  money: number;
  cars: OwnedCar[];
  /** Un pezzo sta qui oppure su un'auto, mai in due posti. */
  spares: Spare[];
  activeId: number;
  nextId: number;
  /** Rivali battuti: è tutto lo stato della storia. Capitoli, indizi e messaggi si ricavano da qui. */
  beaten: string[];
  /** Pezzi unici vinti e ancora nostri, dal più vecchio. In palio va sempre l'ultimo. */
  trophies: string[];
  /** Pezzi unici persi, per rivale che li ha montati: si riprendono battendolo. */
  lost: Record<string, string[]>;
  /** Rate del garage già pagate. */
  rates: number;
  races: number;
  wins: number;
  /** Miglior tempo da soli, in secondi, per strada e classe. */
  records: Partial<Record<RecordKey, number>>;
  /** Miglior punteggio nella prova di derapata. */
  drift: number;
  /** Coppe vinte almeno una volta. */
  cups: string[];
  /** Coppa in corso: fra una manche e l'altra si può tornare in garage. */
  cup: { id: string; heat: number; won: number } | null;
  calendar: Calendar;
  /** Chi ha già corso nella mezza giornata in corso: ognuno corre una volta sola. */
  done: string[];
  /** Com'era la partita all'ultimo risveglio, per il riassunto del mattino dopo. */
  dawn: Dawn;
  /** Introduzione già vista. */
  begun: boolean;
  /** Messaggi al computer già visti. */
  read: number;
  /** Gara partita e non ancora chiusa, se lasciarla costa: chi ricarica la pagina la perde. */
  open: { kind: 'night' | 'cup' | 'pass'; id: string } | null;
  /** Giorno in cui è finita la storia, o null. */
  finished: number | null;
  /** Record personale di giorni: passa anche alle partite nuove. */
  best: number | null;
}

/** Ciò che cambia fra un risveglio e l'altro. */
export interface Dawn {
  money: number;
  trophies: string[];
  clues: number;
  cars: number;
}

function makeCar(id: number, model: string, tuning: Tuning = STOCK, look: Look = factoryLook(model), kit: string | null = null): OwnedCar {
  return {
    id, model, tuning: { ...tuning }, settings: { ...FACTORY }, sheet: 0, sheets: Array.from({ length: SHEETS }, () => null),
    look: { ...look }, styles: stylesOf(look), kit, wear: { ...FRESH }, damage: INTACT,
  };
}

const stylesOf = (look: Look): string[] => (['rims', 'wing'] as const).filter((k) => look[k] !== 'stock').map((k) => `${k}:${look[k]}`);

export function newSave(): Save {
  return {
    version: SAVE_VERSION, money: 1500, activeId: 1, nextId: 2, beaten: [], races: 0, wins: 0, records: {}, drift: 0, cups: [], cup: null,
    calendar: { ...FIRST_DAY }, open: null, finished: null, best: null, spares: [], cars: [makeCar(1, STARTER_CAR)],
    trophies: [], lost: {}, rates: 0, done: [], begun: false, read: 0, dawn: { money: 1500, trophies: [], clues: 0, cars: 1 },
  };
}

export const activeCar = (s: Save): OwnedCar => s.cars.find((c) => c.id === s.activeId)!;
/** L'auto a nuovo: è quella che conta per la classe. */
export const specOf = (c: OwnedCar): CarSpec => tuned(carById(c.model), c.tuning, c.settings);
/** L'auto com'è adesso, usura compresa: è quella che corre. */
export const raceSpecOf = (c: OwnedCar): CarSpec => worn(specOf(c), c.wear);

function carOf(s: Save, id: number): OwnedCar {
  const car = s.cars.find((c) => c.id === id);
  if (!car) throw new Error('Auto inesistente');
  return car;
}
const replaceCar = (s: Save, car: OwnedCar): Save => ({ ...s, cars: s.cars.map((c) => (c.id === car.id ? car : c)) });

function pay(s: Save, price: number): Save {
  if (s.money < price) throw new Error('Crediti insufficienti');
  return { ...s, money: s.money - price };
}

export function addCar(s: Save, model: string, tuning?: Tuning, look?: Look, kit?: string | null): Save {
  return { ...s, cars: [...s.cars, makeCar(s.nextId, model, tuning, look, kit)], nextId: s.nextId + 1 };
}

/** Le auto usate si vedono solo con la luce pagata. */
export function buyCar(s: Save, model: string): Save {
  if (!unlocked(s, 'light')) throw new Error('Non ancora in vendita');
  return { ...addCar(pay(s, carById(model).price), model), activeId: s.nextId };
}

const half = (value: number): number => Math.round(value * 0.05) * 10;

export function resaleValue(c: OwnedCar): number {
  const { price } = carById(c.model);
  return half(price + tuningValue(price, c.tuning));
}

/** Vende l'auto con i pezzi comprati che ha addosso; i trofei tornano sullo scaffale. */
export function sellCar(s: Save, id: number): Save {
  const car = carOf(s, id);
  if (s.cars.length === 1) throw new Error('Serve almeno un\'auto');
  const cars = s.cars.filter((c) => c.id !== id);
  const trophies = PARTS.filter((p) => trophyOf(car.tuning[p])).map((slot): Spare => ({ slot, part: car.tuning[slot], model: null }));
  return {
    ...s, cars, spares: [...s.spares, ...trophies], money: s.money + resaleValue(car),
    activeId: s.activeId === id ? cars[0]!.id : s.activeId,
  };
}

// --- Calendario.

export const snapshot = (s: Save): Dawn => ({ money: s.money, trophies: s.trophies, clues: cluesOf(s.beaten).length, cars: s.cars.length });
const moveTo = (s: Save, calendar: Calendar): Save => ({ ...s, calendar, done: [], dawn: calendar.day > s.calendar.day ? snapshot(s) : s.dawn });

export const passTime = (s: Save): Save => moveTo(s, turn(s.calendar));

/** L'ora è giusta e chi propone la gara non ha ancora corso. */
export function canRace(s: Save, event: RaceEvent): boolean {
  const slot = slotOf(event);
  return s.calendar.night !== isDay(event) && (slot === null || !s.done.includes(slot)) && !(event.kind === 'night' && s.beaten.includes(event.rival.id));
}

/** Alla partenza la gara è già contata: abbandonarla o ricaricare la pagina non la restituisce. */
export function spendRace(s: Save, event: RaceEvent): Save {
  if (!canRace(s, event)) throw new Error('Questa gara adesso non si corre');
  const slot = slotOf(event);
  const open: Save['open'] = event.kind === 'night' ? { kind: 'night', id: event.rival.id } : event.kind === 'cup' ? { kind: 'cup', id: event.cup.id }
    : event.kind === 'pass' ? { kind: 'pass', id: event.day.id } : null;
  // Le manche di una coppa si corrono di fila: il posto si libera quando è finita.
  return { ...s, done: slot === null || event.kind === 'cup' ? s.done : [...s.done, slot], open };
}

/** Chiude come persa una gara rimasta aperta. */
export function closeOpen(s: Save): Save {
  if (!s.open) return s;
  switch (s.open.kind) {
    case 'night': return settleRace(s, rivalById(s.open.id), false).save;
    case 'pass': return settlePass(s, dayClass(s.open.id), false).save;
    case 'cup': return settleHeat(s, cupById(s.open.id), false).save;
  }
}

const fewer = (a: number | null, b: number | null): number | null => (a === null ? b : b === null ? a : Math.min(a, b));
/** Il record non si perde ricominciando o importando un'altra partita. */
export const keepBest = (next: Save, old: Save): Save => ({ ...next, best: fewer(next.best, old.best) });

// --- Pezzi.

/** Dopo quali boss il negozio vende ciascuno stadio. */
const STAGE_AFTER = [null, 'postina', 'notaia'] as const;
export const stageSeller = (stage: number): string | null => STAGE_AFTER[stage - 1] ?? null;
export const stageOnSale = (s: Save, stage: number): boolean => {
  const boss = stageSeller(stage);
  return boss === null || s.beaten.includes(boss);
};

/** Dove si trova un pezzo, visto dall'auto che lo vuole. */
export type Whereabouts = 'fitted' | 'stored' | { car: OwnedCar } | 'missing';

export function locate(s: Save, car: OwnedCar, slot: Part, part: PartRef): Whereabouts {
  if (car.tuning[slot] === part) return 'fitted';
  if (part === 0) return 'stored';
  if (s.spares.some((x) => x.slot === slot && x.part === part && (x.model === null || x.model === car.model))) return 'stored';
  // Solo i trofei si prendono da un'altra auto: sono pezzi unici, gli altri si ricomprano.
  const holder = trophyOf(part) && s.cars.find((c) => c.tuning[slot] === part);
  return holder ? { car: holder } : 'missing';
}

/** Monta un pezzo posseduto; quello che c'era va sullo scaffale. Il pezzo 0 è quello di serie, sempre disponibile. */
export function mount(s: Save, id: number, slot: Part, part: PartRef): Save {
  const car = carOf(s, id);
  const where = locate(s, car, slot, part);
  if (where === 'fitted') return s;
  if (where === 'missing') throw new Error('Pezzo non disponibile');
  let next = s;
  if (typeof where === 'object') {
    next = replaceCar(next, { ...where.car, tuning: { ...where.car.tuning, [slot]: 0 } });
  } else if (part !== 0) {
    const i = next.spares.findIndex((x) => x.slot === slot && x.part === part && (x.model === null || x.model === car.model));
    next = { ...next, spares: next.spares.filter((_, k) => k !== i) };
  }
  const old = car.tuning[slot];
  if (old !== 0) next = { ...next, spares: [...next.spares, { slot, part: old, model: trophyOf(old) ? null : car.model }] };
  return replaceCar(next, { ...car, tuning: { ...car.tuning, [slot]: part } });
}

/** Ordina uno stadio per il modello. Il Turbina lo lascia subito in garage, da montare. */
export function orderPart(s: Save, model: string, slot: Part, stage: number): Save {
  if (!stageOnSale(s, stage)) throw new Error('Non ancora in vendita');
  const paid = pay(s, partPrice(carById(model).price, slot, stage));
  return { ...paid, spares: [...paid.spares, { slot, part: stage, model }] };
}

/** Punti dell'auto per cui in garage aspetta un pezzo di stadio più alto di quello montato. */
export const looseParts = (s: Save, car: OwnedCar): Part[] =>
  PARTS.filter((slot) => s.spares.some((x) => x.slot === slot && (x.model === null || x.model === car.model) && stageOf(x.part) > stageOf(car.tuning[slot])));

export const spareValue = (x: Spare): number =>
  x.model === null || typeof x.part !== 'number' ? 0 : half(partPrice(carById(x.model).price, x.slot, x.part));

export function sellSpare(s: Save, index: number): Save {
  const spare = s.spares[index];
  if (!spare || spareValue(spare) === 0) throw new Error('Non si può vendere');
  return { ...s, money: s.money + spareValue(spare), spares: s.spares.filter((_, i) => i !== index) };
}

// --- Schede e regolazioni.

export function setKnob(s: Save, id: number, knob: Knob, value: number): Save {
  const car = carOf(s, id);
  return replaceCar(s, { ...car, settings: { ...car.settings, [knob]: clampKnob(value) } });
}

export const resetKnobs = (s: Save, id: number): Save => replaceCar(s, { ...carOf(s, id), settings: { ...FACTORY } });

/**
 * Passa a un'altra scheda, rimontando i pezzi che servono. Una scheda vuota parte da com'è l'auto.
 * Restituisce anche i punti in cui il pezzo richiesto non c'è più: lì resta quello di serie.
 */
export function useSheet(s: Save, id: number, index: number): { save: Save; missing: Part[] } {
  const car = carOf(s, id);
  if (index === car.sheet || index < 0 || index >= SHEETS) return { save: s, missing: [] };
  const current: Sheet = { tuning: car.tuning, settings: car.settings };
  const wanted = car.sheets[index] ?? current;
  const sheets = car.sheets.map((x, i) => (i === car.sheet ? current : x));
  let save = replaceCar(s, { ...car, sheet: index, sheets, settings: { ...wanted.settings } });
  const missing: Part[] = [];
  for (const slot of PARTS) {
    const part = wanted.tuning[slot];
    const found = locate(save, carOf(save, id), slot, part) !== 'missing';
    if (!found) missing.push(slot);
    save = mount(save, id, slot, found ? part : 0);
  }
  return { save, missing };
}

/** Le schede come si vedono sul banco: quella in uso rispecchia l'auto. */
export const sheetOf = (c: OwnedCar, index: number): Sheet | null => (index === c.sheet ? c : c.sheets[index] ?? null);

// --- Estetica.

export function lookPrice(c: OwnedCar, slot: keyof Look, option: string): number {
  if (c.look[slot] === option || c.styles.includes(`${slot}:${option}`)) return 0;
  return LOOK_OPTIONS[slot].find((o) => o.id === option)?.price ?? 0;
}

export function buyLook(s: Save, id: number, slot: keyof Look, option: string): Save {
  const car = carOf(s, id);
  if (!LOOK_OPTIONS[slot].some((o) => o.id === option) || car.look[slot] === option) return s;
  if (slot === 'paint' && paintById(option).booth && !unlocked(s, 'booth')) throw new Error('Serve la cabina di verniciatura');
  const look = { ...car.look, [slot]: option };
  return replaceCar(pay(s, lookPrice(car, slot, option)), { ...car, look, styles: [...new Set([...car.styles, ...stylesOf(look)])] });
}

// --- Manutenzione.

/** Col ponte pagato il lavoro si fa in casa, a metà prezzo. */
const labour = (s: Save, price: number): number => (unlocked(s, 'lift') ? Math.ceil(price / 20) * 10 : price);

export const jobCost = (s: Save, c: OwnedCar, job: Job): number => labour(s, jobPrice(carById(c.model).price, job));

export function doJob(s: Save, id: number, job: Job): Save {
  const car = carOf(s, id);
  if (!jobNeeded(car.wear, job)) return s;
  return replaceCar(pay(s, jobCost(s, car, job)), { ...car, wear: { ...car.wear, ...JOB_INFO[job].restores } });
}

/** Il lavoro che rimedia a ciascun guasto. */
export const REMEDY: Record<Fault, Job> = { engine: 'rebuild', turbo: 'turbo', clutch: 'clutch', tyres: 'tyres', brakes: 'brakes' };

/** Chi ha un guasto e non può pagarlo riceve un rappezzo, ma perde la giornata. */
export const canPatch = (s: Save, car: OwnedCar): boolean => faultsOf(car.wear).some((k) => s.money < jobCost(s, car, REMEDY[k]));

export function patchCar(s: Save, id: number): Save {
  const car = carOf(s, id);
  if (!canPatch(s, car)) throw new Error('Il rappezzo è per chi non può pagare');
  return replaceCar(moveTo(s, nextMorning(s.calendar)), { ...car, wear: patched(car.wear) });
}

export const setDamage = (s: Save, id: number, damage: Damage): Save => replaceCar(s, { ...carOf(s, id), damage });
export const bodyCost = (s: Save, c: OwnedCar): number => labour(s, bodyPrice(carById(c.model).price, c.damage));

export function fixBody(s: Save, id: number): Save {
  const car = carOf(s, id);
  return setDamage(pay(s, bodyCost(s, car)), id, INTACT);
}

export const setWear = (s: Save, id: number, wear: Wear): Save => replaceCar(s, { ...carOf(s, id), wear });

// --- Il garage a rate.

/** Paga la prossima rata. Con la quarta si apre la cassa dello zio. */
export function payRate(s: Save): Save {
  const rate = RATES[s.rates];
  if (!rate) throw new Error('Il garage è già pagato');
  const next = { ...pay(s, rate.price), rates: s.rates + 1 };
  return unlocked(next, 'crate') && !unlocked(s, 'crate') ? { ...next, spares: [...next.spares, { slot: trophyById(CRATE).slot, part: CRATE, model: null }] } : next;
}

// --- La posta in palio di notte.

export interface Outcome {
  save: Save;
  /** Crediti incassati, o persi se negativo. */
  reward: number;
  /** Modello ceduto dal boss. */
  wonCar: string | null;
  /** Pezzo unico vinto. */
  trophy: string | null;
  /** Pezzi nostri che il rivale teneva, e che tornano. */
  returned: string[];
  /** Pezzo unico perso. */
  lost: string | null;
  /** Con questa vittoria è finita la storia: giorni impiegati e record precedente. */
  finish: { days: number; previous: number | null } | null;
}

/** Quota del premio che paga chi perde e non ha pezzi unici da mettere in palio. */
const STAKE_SHARE = 0.3;

const tens = (n: number): number => Math.round(n / 10) * 10;
const share = (s: Save, prize: number): number => Math.min(s.money, tens(prize * STAKE_SHARE));

/** Cosa si lascia a un rivale perdendo: l'ultimo pezzo unico vinto, o crediti se non se ne hanno. Mai più di quelli in cassa. */
export type Stake = { part: string } | { credits: number };
export function stakeFor(s: Save, r: Rival): Stake {
  const part = s.trophies.at(-1);
  return part === undefined ? { credits: share(s, r.prize) } : { part };
}
export const passStake = (s: Save, day: DayClass): number => share(s, passPrize(day));

/** Toglie un pezzo unico, ovunque sia. Al suo posto torna il migliore fra quelli comprati per quell'auto. */
function handOver(s: Save, id: string): Save {
  const { slot } = trophyById(id);
  const holder = s.cars.find((c) => c.tuning[slot] === id);
  if (!holder) return { ...s, spares: s.spares.filter((x) => x.part !== id) };
  const best = Math.max(0, ...s.spares.filter((x) => x.slot === slot && x.model === holder.model).map((x) => x.part as number));
  return mount(replaceCar(s, { ...holder, tuning: { ...holder.tuning, [slot]: 0 } }), holder.id, slot, best);
}

/** Chiude una sfida notturna con un rivale della storia. */
export function settleRace(s: Save, rival: Rival, won: boolean): Outcome {
  const base: Save = { ...s, open: null, races: s.races + 1, wins: s.wins + (won ? 1 : 0) };
  const none = { wonCar: null, trophy: null, returned: [], lost: null, finish: null };
  if (!won) {
    const stake = stakeFor(s, rival);
    if ('credits' in stake) return { ...none, save: { ...base, money: s.money - stake.credits }, reward: -stake.credits || 0 };
    const after = handOver(base, stake.part);
    return {
      ...none, reward: 0, lost: stake.part,
      save: { ...after, trophies: s.trophies.slice(0, -1), lost: { ...s.lost, [rival.id]: [...(s.lost[rival.id] ?? []), stake.part] } },
    };
  }
  // Un rivale battuto non torna al parcheggio: non può pagare due volte.
  if (s.beaten.includes(rival.id)) return { ...none, save: base, reward: 0 };
  const { [rival.id]: returned = [], ...lost } = s.lost;
  const gained = [...returned, rival.id];
  let save: Save = {
    ...base, money: s.money + rival.prize, beaten: [...s.beaten, rival.id], lost, trophies: [...s.trophies, ...gained],
    spares: [...s.spares, ...gained.map((id): Spare => ({ slot: trophyById(id).slot, part: id, model: null }))],
  };
  const wonCar = rival.boss ? rival.car : null;
  if (wonCar) save = addCar(save, wonCar, rival.gift, rival.look, kitOf(rival));
  const finish = storyComplete(save.beaten) ? { days: s.calendar.day, previous: s.best } : null;
  if (finish) save = { ...save, finished: finish.days, best: fewer(finish.days, s.best) };
  return { ...none, save, reward: rival.prize, wonCar, trophy: rival.id, returned, finish };
}

/** Di notte contro chi è di passaggio: si vincono o si perdono soltanto crediti. */
export function settlePass(s: Save, day: DayClass, won: boolean): { save: Save; reward: number } {
  const reward = won ? passPrize(day) : -passStake(s, day) || 0;
  return { save: { ...s, open: null, money: s.money + reward, races: s.races + 1, wins: s.wins + (won ? 1 : 0) }, reward };
}

/** Duello di giorno: solo crediti. */
export function settleDuel(s: Save, day: DayClass, won: boolean): { save: Save; reward: number } {
  const reward = duelReward(day, won);
  return { save: { ...s, money: s.money + reward, races: s.races + 1, wins: s.wins + (won ? 1 : 0) }, reward };
}

export interface HeatOutcome {
  save: Save;
  reward: number;
  won: boolean;
  /** Manche vinte finora, compresa questa. */
  total: number;
  /** Esito della coppa, o null se restano manche da correre. */
  final: 'won' | 'lost' | null;
}

/** Quanto vale oggi la coppa: la prima volta per intero. */
export const cupPrize = (s: Save, cup: Cup): number => tens(cup.prize * (s.cups.includes(cup.id) ? REPEAT_CUP : 1));
/** Manche da correre in questa coppa: si riparte dalla prima se se ne era cominciata un'altra. */
export const heatOf = (s: Save, cup: Cup): number => (s.cup?.id === cup.id ? s.cup.heat : 0);

export function settleHeat(s: Save, cup: Cup, won: boolean): HeatOutcome {
  const heat = heatOf(s, cup);
  const total = (heat > 0 ? s.cup!.won : 0) + (won ? 1 : 0);
  const last = heat === HEATS - 1 || total >= NEEDED || heat + 1 - total > HEATS - NEEDED;
  const champion = total >= NEEDED;
  const reward = (won ? tens(cup.prize * HEAT_SHARE) : 0) + (last && champion ? cupPrize(s, cup) : 0);
  return {
    save: {
      ...s, open: null, money: s.money + reward, races: s.races + 1, wins: s.wins + (won ? 1 : 0),
      // Finita la coppa, chi la proponeva se ne va per oggi.
      done: last ? [...s.done, 'cup'] : s.done,
      cup: last ? null : { id: cup.id, heat: heat + 1, won: total },
      cups: last && champion && !s.cups.includes(cup.id) ? [...s.cups, cup.id] : s.cups,
    },
    reward, won, total, final: last ? (champion ? 'won' : 'lost') : null,
  };
}

export interface ClimbOutcome {
  save: Save;
  reward: number;
  medal: Medal | null;
  /** Record precedente della classe, o null se è il primo tempo. */
  previous: number | null;
}

export function settleClimb(s: Save, day: DayClass, course: CourseId, time: number): ClimbOutcome {
  const key: RecordKey = `${course}:${day.id}`;
  const medal = medalFor(day, course, time);
  const reward = climbReward(day, medal);
  const previous = s.records[key] ?? null;
  const records = { ...s.records, [key]: previous === null ? time : Math.min(previous, time) };
  return { save: { ...s, money: s.money + reward, races: s.races + 1, wins: s.wins + (medal ? 1 : 0), records }, reward, medal, previous };
}

/** Prova di derapata: paga come la cronoscalata nella classe dell'auto. */
export function settleDrift(s: Save, day: DayClass, points: number): ClimbOutcome {
  const medal = driftMedal(points);
  const reward = climbReward(day, medal);
  const save = { ...s, money: s.money + reward, races: s.races + 1, wins: s.wins + (medal ? 1 : 0), drift: Math.max(s.drift, points) };
  return { save, reward, medal, previous: s.drift || null };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;

/** Un salvataggio di un'altra versione del gioco: per ora non si converte, si riparte. */
export class OtherVersion extends Error {}

/** Valida un salvataggio letto da disco o importato. */
export function parseSave(raw: unknown): Save {
  const fail = (what: string): never => {
    throw new Error(`Salvataggio non valido: ${what}`);
  };
  if (!isRecord(raw) || !isCount(raw['version'])) return fail('formato sconosciuto');
  if (raw['version'] !== SAVE_VERSION) throw new OtherVersion('Salvataggio non valido: viene da un\'altra versione del gioco');
  const { money, cars, spares, activeId, races, wins, beaten } = raw;
  if (!isCount(money)) return fail('crediti');
  if (!isCount(races) || !isCount(wins)) return fail('statistiche');
  if (!Array.isArray(cars) || cars.length === 0) return fail('garage vuoto');
  if (!Array.isArray(spares)) return fail('magazzino');

  const parsePart = (slot: Part, v: unknown): PartRef => {
    if (isCount(v) && v <= MAX_LEVEL) return v;
    return isTrophy(v) && trophyById(v).slot === slot ? v : fail('pezzo');
  };
  const parseSheet = (v: unknown): Sheet => {
    if (!isRecord(v) || !isRecord(v['tuning']) || !isRecord(v['settings'])) return fail('assetto');
    const tuning = { ...STOCK };
    for (const p of PARTS) tuning[p] = parsePart(p, v['tuning'][p]);
    const settings = { ...FACTORY };
    for (const k of KNOBS) {
      const n = v['settings'][k];
      if (typeof n !== 'number' || !Number.isInteger(n) || Math.abs(n) > KNOB_RANGE) return fail('regolazioni');
      settings[k] = n;
    }
    return { tuning, settings };
  };

  const parsed = cars.map((c: unknown): OwnedCar => {
    if (!isRecord(c) || !isCount(c['id']) || !CARS.some((x) => x.id === c['model'])) return fail('auto');
    const { look, sheet, sheets, styles, wear } = c;
    if (!isRecord(look) || !isRecord(wear) || !isCount(sheet) || sheet >= SHEETS) return fail('auto');
    if (!Array.isArray(sheets) || sheets.length !== SHEETS || !Array.isArray(styles)) return fail('auto');
    const model = c['model'] as string;
    const style = factoryLook(model);
    for (const slot of ['paint', 'rims', 'wing'] as const) {
      // Un'opzione estetica rimossa dal gioco non deve costare il salvataggio.
      const id = look[slot];
      if (typeof id === 'string' && LOOK_OPTIONS[slot].some((o) => o.id === id)) style[slot] = id;
    }
    const state = { ...FRESH };
    for (const k of WEAR_KEYS) {
      // Le voci aggiunte dopo mancano nei salvataggi più vecchi: si parte da nuove.
      const v = wear[k] ?? 1;
      if (typeof v !== 'number' || !(v >= 0 && v <= 1)) return fail('usura');
      state[k] = v;
    }
    // Prima dei danni estetici la carrozzeria era sempre intatta.
    const bumps = isRecord(c['damage']) ? c['damage'] : {};
    const damage: Record<string, number> = { ...INTACT };
    for (const zone of ZONES) {
      const v = bumps[zone] ?? 0;
      if (typeof v !== 'number' || !(v >= 0 && v <= 1)) return fail('carrozzeria');
      damage[zone] = v;
    }
    const boss = RIVALS.find((r) => r.boss && r.id === c['kit'] && r.car === model);
    return {
      id: c['id'], model, ...parseSheet(c), sheet, sheets: sheets.map((x: unknown) => (x === null ? null : parseSheet(x))),
      look: style, styles: styles.filter((x): x is string => typeof x === 'string'), kit: boss ? kitOf(boss) : null, wear: state, damage: damage as unknown as Damage,
    };
  });
  if (new Set(parsed.map((c) => c.id)).size !== parsed.length) return fail('auto duplicate');
  if (!parsed.some((c) => c.id === activeId)) return fail('auto attiva');

  const store = spares.map((x: unknown): Spare => {
    if (!isRecord(x) || !PARTS.includes(x['slot'] as Part)) return fail('magazzino');
    const slot = x['slot'] as Part;
    const part = parsePart(slot, x['part']);
    if (part === 0) return fail('magazzino');
    if (typeof part === 'string') return { slot, part, model: null };
    if (!CARS.some((k) => k.id === x['model'])) return fail('magazzino');
    return { slot, part, model: x['model'] as string };
  });
  const trophies = [...store.map((x) => x.part), ...parsed.flatMap((c) => PARTS.map((p) => c.tuning[p]))].filter((x) => typeof x === 'string');
  if (new Set(trophies).size !== trophies.length) return fail('trofei duplicati');
  if (!isCount(raw['rates']) || raw['rates'] > RATES.length) return fail('rate');

  // La storia si ricostruisce in ordine: niente boss battuti senza i loro rivali.
  if (!Array.isArray(beaten)) return fail('storia');
  const progress: string[] = [];
  for (const r of RIVALS) if (beaten.includes(r.id) && rivalUnlocked(r, progress)) progress.push(r.id);

  // Ogni pezzo unico vinto è nostro oppure di un rivale ancora da battere. L'ordine decide cosa va in palio.
  const names = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  const ours = trophies.filter((x) => x !== CRATE) as string[];
  const order = names(raw['trophies']).filter((x, i, all) => ours.includes(x) && all.indexOf(x) === i);
  const won = [...ours.filter((x) => !order.includes(x)), ...order];
  const lost: Save['lost'] = {};
  if (isRecord(raw['lost'])) {
    const taken = new Set(won);
    for (const r of RIVALS.filter((x) => !progress.includes(x.id))) {
      const parts = names(raw['lost'][r.id]).filter((x) => progress.includes(x) && !taken.has(x) && taken.add(x));
      if (parts.length > 0) lost[r.id] = parts;
    }
  }

  const records: Save['records'] = {};
  if (isRecord(raw['records'])) {
    for (const { id } of CLASSES) {
      for (const course of COURSE_IDS) {
        const t = raw['records'][`${course}:${id}`];
        if (typeof t === 'number' && t > 0) records[`${course}:${id}`] = t;
      }
    }
  }

  const cups = Array.isArray(raw['cups']) ? CUPS.map((c) => c.id).filter((id) => (raw['cups'] as unknown[]).includes(id)) : [];
  const running = raw['cup'];
  const cup = isRecord(running) && CUPS.some((c) => c.id === running['id']) && isCount(running['heat']) && running['heat'] > 0
    && running['heat'] < HEATS && isCount(running['won']) && running['won'] <= running['heat'] && running['won'] < NEEDED
    ? { id: running['id'] as string, heat: running['heat'], won: running['won'] } : null;

  const { calendar, open, finished, best, dawn } = raw;
  if (!isRecord(calendar) || !isCount(calendar['day']) || calendar['day'] < 1) return fail('calendario');
  // Un capitolo per notte: un record più basso viene da una storia più corta e non vale più.
  const days = (v: unknown): number | null => (isCount(v) && v >= CHAPTERS.length ? v : null);
  const pending: Save['open'] = isRecord(open) && open['kind'] === 'night' && RIVALS.some((r) => r.id === open['id']) ? { kind: 'night', id: open['id'] as string }
    : isRecord(open) && open['kind'] === 'pass' && CLASSES.some((c) => c.id === open['id']) ? { kind: 'pass', id: open['id'] as string }
    : isRecord(open) && open['kind'] === 'cup' && CUPS.some((c) => c.id === open['id']) ? { kind: 'cup', id: open['id'] as string } : null;

  const save: Save = {
    version: SAVE_VERSION, money, races, wins, records, drift: isCount(raw['drift']) ? raw['drift'] : 0, cups, cup, cars: parsed, spares: store, activeId: activeId as number,
    nextId: Math.max(...parsed.map((c) => c.id)) + 1, beaten: progress,
    trophies: won, lost, rates: raw['rates'], done: [...new Set(names(raw['done']))], begun: raw['begun'] === true, read: isCount(raw['read']) ? raw['read'] : 0,
    calendar: { day: calendar['day'], night: calendar['night'] === true }, open: pending,
    finished: storyComplete(progress) ? days(finished) : null, best: days(best), dawn: { money, trophies: won, clues: 0, cars: parsed.length },
  };
  const known = isRecord(dawn) && isCount(dawn['money']) && isCount(dawn['clues']) && isCount(dawn['cars']);
  return { ...save, dawn: known ? { money: dawn['money'] as number, trophies: names(dawn['trophies']).filter(isTrophy), clues: dawn['clues'] as number, cars: dawn['cars'] as number } : snapshot(save) };
}
