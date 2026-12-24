import type { BotProfile } from '../sim/bot';
import type { CourseId } from './courses';
import { factoryLook, type Look } from './look';
import { MEDALS, type Medal } from './medals';
import { CLASSES, type ClassId } from './rating';
import { uniform, type Tuning } from './tuning';

export interface Opponent extends BotProfile {
  name: string;
  car: string;
  tuning: Tuning;
  look: Look;
}

export interface DayClass {
  id: ClassId;
  prize: number;
  /**
   * Tempi da battere nella cronoscalata, in secondi: oro, argento, bronzo.
   * Provvisori: spostati quanto i tempi degli avversari sui tracciati veri, in attesa di una prova al volante.
   */
  targets: Record<CourseId, readonly [number, number, number]>;
  field: readonly Opponent[];
}

export function opponent(name: string, car: string, level: number, pace: number, paint: string, seed: number, tuning = uniform(level)): Opponent {
  return { name, car, pace, mistakeRate: 0.1, seed, tuning, look: { ...factoryLook(car), paint } };
}

/** Dalla più lenta alla più veloce. Ogni auto in griglia appartiene davvero alla sua classe: lo verifica un test. */
export const DAY: readonly DayClass[] = [
  {
    id: 'E', prize: 500, targets: { tremola: [113.5, 115.5, 122.5], 'tremola-giu': [119, 121, 129],
      lucomagno: [77.5, 80, 87], 'lucomagno-giu': [86, 88, 95],
      novena: [90.5, 93.5, 101.5], 'novena-giu': [90.5, 93, 100],
      sanbernardino: [111, 114.5, 124.5], 'sanbernardino-giu': [110, 113.5, 122],
      spluga: [125.5, 129.5, 141], 'spluga-giu': [110.5, 114, 122.5] },
    field: [
      opponent('Il Fungaiolo', 'zanzara', 1, 0.9, 'green', 101), opponent('La Suocera', 'falena', 0, 0.91, 'silver', 102),
      opponent('Il Ciclista pentito', 'grillo', 1, 0.9, 'blue', 103),
    ],
  },
  {
    id: 'D', prize: 800, targets: { tremola: [106.5, 109, 116.5], 'tremola-giu': [113.5, 116, 123.5],
      lucomagno: [74.5, 76.5, 83], 'lucomagno-giu': [80.5, 82.5, 89.5],
      novena: [87, 89.5, 97], 'novena-giu': [84.5, 86.5, 94],
      sanbernardino: [105.5, 108.5, 118], 'sanbernardino-giu': [102.5, 105, 114.5],
      spluga: [120, 123.5, 134], 'spluga-giu': [103.5, 106, 116] },
    field: [
      opponent('Il Casaro', 'grillo', 2, 0.945, 'yellow', 104), opponent('La Guida alpina', 'falena', 1, 0.95, 'red', 105),
      opponent('Il Campeggiatore', 'zanzara', 3, 0.925, 'orange', 106), opponent('La Geologa', 'libellula', 0, 0.95, 'silver', 107),
    ],
  },
  {
    id: 'C', prize: 1300, targets: { tremola: [106, 108, 115], 'tremola-giu': [112, 114.5, 122],
      lucomagno: [73, 74.5, 79.5], 'lucomagno-giu': [80.5, 82.5, 89],
      novena: [84.5, 86, 92], 'novena-giu': [84, 86.5, 93],
      sanbernardino: [103.5, 105, 112.5], 'sanbernardino-giu': [102, 105, 113],
      spluga: [118, 119.5, 128], 'spluga-giu': [103, 106, 114] },
    field: [
      opponent('Il Papà col portabici', 'vedova', 1, 0.9, 'blue', 108), opponent('La Violoncellista', 'libellula', 2, 0.925, 'purple', 109),
      opponent('Il Supplente', 'falena', 3, 0.94, 'orange', 110),
    ],
  },
  {
    id: 'B', prize: 2000, targets: { tremola: [103, 105, 112.5], 'tremola-giu': [113, 115.5, 121.5],
      lucomagno: [71.5, 73.5, 77.5], 'lucomagno-giu': [77.5, 79.5, 84.5],
      novena: [82, 84.5, 89], 'novena-giu': [82, 84, 89.5],
      sanbernardino: [102, 105, 110.5], 'sanbernardino-giu': [99.5, 102, 108.5],
      spluga: [116.5, 119.5, 126], 'spluga-giu': [100.5, 103, 109.5] },
    field: [
      opponent('Il Dentista', 'gufo', 1, 0.95, 'silver', 111), opponent('La Fotografa', 'vedova', 3, 0.93, 'yellow', 112),
      opponent('Il Pastore', 'tarantola', 0, 0.92, 'silver', 113),
    ],
  },
  {
    id: 'A', prize: 3100, targets: { tremola: [98, 101, 109], 'tremola-giu': [107.5, 111, 119],
      lucomagno: [67.5, 70, 76], 'lucomagno-giu': [74.5, 77.5, 83.5],
      novena: [77, 80, 86.5], 'novena-giu': [78.5, 81.5, 88],
      sanbernardino: [96, 100, 108], 'sanbernardino-giu': [96, 99.5, 107.5],
      spluga: [109.5, 114, 123], 'spluga-giu': [97, 100.5, 108.5] },
    field: [
      opponent('Il Cardiologo', 'cervo', 0, 0.94, 'green', 114), opponent('La Meteorologa', 'tarantola', 2, 0.91, 'red', 115),
      opponent('Il Collezionista', 'gufo', 3, 0.94, 'black', 116),
    ],
  },
  {
    id: 'S', prize: 4800, targets: { tremola: [95.5, 98, 105.5], 'tremola-giu': [104.5, 107.5, 115],
      lucomagno: [65, 67, 72], 'lucomagno-giu': [72.5, 75, 81],
      novena: [73.5, 76, 81.5], 'novena-giu': [77, 80, 86],
      sanbernardino: [93, 96.5, 103.5], 'sanbernardino-giu': [93.5, 97, 104.5],
      spluga: [105.5, 109.5, 117.5], 'spluga-giu': [94.5, 98, 105.5] },
    field: [opponent('Il Banchiere', 'cervo', 3, 0.96, 'purple', 117), opponent('La Collaudatrice', 'tarantola', 3, 0.955, 'panda', 118)],
  },
];

export const dayClass = (id: string): DayClass => DAY.find((d) => d.id === id)!;

/** Avversario di turno in una classe, senza sorteggi. */
export const todaysOpponent = (day: DayClass, turn: number): Opponent => day.field[turn % day.field.length]!;

const speed = (id: ClassId): number => CLASSES.findIndex((c) => c.id === id);
/** Si può correre nella propria classe o in una più veloce, mai in una più lenta. */
export const admitted = (car: ClassId, event: ClassId): boolean => speed(event) <= speed(car);

export function medalFor(day: DayClass, course: CourseId, time: number): Medal | null {
  const i = day.targets[course].findIndex((t) => time <= t);
  return i < 0 ? null : MEDALS[i]!;
}

/** Quota del premio di classe: si paga ogni volta, perché il giorno serve a guadagnare. */
const MEDAL_SHARE: Record<Medal, number> = { oro: 0.9, argento: 0.6, bronzo: 0.35 };
const CONSOLATION = 0.15;

/** Chi di notte è solo di passaggio vale un po' meno di un duello di giorno, ma qui chi perde paga. */
const PASSING = 0.8;

const round = (n: number): number => Math.round(n / 10) * 10;
export const duelReward = (day: DayClass, won: boolean): number => round(day.prize * (won ? 1 : CONSOLATION));
export const climbReward = (day: DayClass, medal: Medal | null): number => round(day.prize * (medal ? MEDAL_SHARE[medal] : CONSOLATION));
export const passPrize = (day: DayClass): number => round(day.prize * PASSING);
/** La classe subito più veloce, o la stessa in cima. */
export const classAbove = (day: DayClass): DayClass => DAY[Math.min(DAY.indexOf(day) + 1, DAY.length - 1)]!;
