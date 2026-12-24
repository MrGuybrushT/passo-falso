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
   * Quelli della Tremola sono provvisori: spostati quanto i tempi degli avversari sul tracciato vero, in attesa di una prova al volante.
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
      lucomagno: [100, 103, 112], 'lucomagno-giu': [104, 107, 115] },
    field: [
      opponent('Il Fungaiolo', 'zanzara', 1, 0.9, 'green', 101), opponent('La Suocera', 'falena', 0, 0.91, 'silver', 102),
      opponent('Il Ciclista pentito', 'grillo', 1, 0.9, 'blue', 103),
    ],
  },
  {
    id: 'D', prize: 800, targets: { tremola: [106.5, 109, 116.5], 'tremola-giu': [113.5, 116, 123.5],
      lucomagno: [96, 98.5, 107], 'lucomagno-giu': [99, 101.5, 110] },
    field: [
      opponent('Il Casaro', 'grillo', 2, 0.945, 'yellow', 104), opponent('La Guida alpina', 'falena', 1, 0.95, 'red', 105),
      opponent('Il Campeggiatore', 'zanzara', 3, 0.925, 'orange', 106), opponent('La Geologa', 'libellula', 0, 0.95, 'silver', 107),
    ],
  },
  {
    id: 'C', prize: 1300, targets: { tremola: [106, 108, 115], 'tremola-giu': [112, 114.5, 122],
      lucomagno: [94, 96.5, 103], 'lucomagno-giu': [97, 99.5, 107] },
    field: [
      opponent('Il Papà col portabici', 'vedova', 1, 0.9, 'blue', 108), opponent('La Violoncellista', 'libellula', 2, 0.925, 'purple', 109),
      opponent('Il Supplente', 'falena', 3, 0.94, 'orange', 110),
    ],
  },
  {
    id: 'B', prize: 2000, targets: { tremola: [103, 105, 112.5], 'tremola-giu': [113, 115.5, 121.5],
      lucomagno: [93, 95.5, 101], 'lucomagno-giu': [96, 98.5, 105] },
    field: [
      opponent('Il Dentista', 'gufo', 1, 0.95, 'silver', 111), opponent('La Fotografa', 'vedova', 3, 0.93, 'yellow', 112),
      opponent('Il Pastore', 'tarantola', 0, 0.92, 'silver', 113),
    ],
  },
  {
    id: 'A', prize: 3100, targets: { tremola: [98, 101, 109], 'tremola-giu': [107.5, 111, 119],
      lucomagno: [87, 90.5, 98], 'lucomagno-giu': [91, 94.5, 102] },
    field: [
      opponent('Il Cardiologo', 'cervo', 0, 0.94, 'green', 114), opponent('La Meteorologa', 'tarantola', 2, 0.91, 'red', 115),
      opponent('Il Collezionista', 'gufo', 3, 0.94, 'black', 116),
    ],
  },
  {
    id: 'S', prize: 4800, targets: { tremola: [95.5, 98, 105.5], 'tremola-giu': [104.5, 107.5, 115],
      lucomagno: [84.5, 87.5, 94], 'lucomagno-giu': [88.5, 91.5, 99] },
    field: [opponent('Il Banchiere', 'cervo', 3, 0.96, 'purple', 117), opponent('La Collaudatrice', 'tarantola', 3, 0.955, 'panda', 118)],
  },
];

export const dayClass = (id: string): DayClass => DAY.find((d) => d.id === id)!;

/** Chi si presenta oggi: cambia a ogni gara corsa, senza sorteggi. */
export const todaysOpponent = (day: DayClass, races: number): Opponent => day.field[races % day.field.length]!;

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

const round = (n: number): number => Math.round(n / 10) * 10;
export const duelReward = (day: DayClass, won: boolean): number => round(day.prize * (won ? 1 : CONSOLATION));
export const climbReward = (day: DayClass, medal: Medal | null): number => round(day.prize * (medal ? MEDAL_SHARE[medal] : CONSOLATION));
