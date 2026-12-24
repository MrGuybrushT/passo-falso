import type { CarSpec } from '../sim/car';
import { carById, driveLabel } from './catalog';
import type { CourseId } from './courses';
import { opponent, type Opponent } from './day';
import { CLASSES, type ClassId } from './rating';
import { turbineSize, uniform, type Tuning } from './tuning';

/** Ciò che i commissari guardano: l'auto a nuovo con i pezzi che ha addosso. */
export interface Entry {
  spec: CarSpec;
  tuning: Tuning;
}

/** Tre manche contro tre avversari: chi ne vince due porta a casa la coppa. Solo crediti, come tutto il giorno. */
export interface Cup {
  id: string;
  name: string;
  text: string;
  /** Regola di ammissione, come la si legge sul cartello. */
  rule: string;
  allows(entry: Entry): boolean;
  /** Classe massima ammessa: è anche quella degli avversari più forti. */
  limit: ClassId;
  course: CourseId;
  prize: number;
  field: readonly [Opponent, Opponent, Opponent];
}

export const HEATS = 3;
export const NEEDED = 2;
/** Pezzo di premio pagato a ogni manche vinta, e quota della coppa dalla seconda volta in poi. */
export const HEAT_SHARE = 0.15;
export const REPEAT_CUP = 0.5;

const engineOf = (e: Entry): string => carById(e.spec.id).engine;
const turbo = (e: Entry): boolean => turbineSize(carById(e.spec.id), e.tuning) > 0;
const noTurbo = (level: number): Tuning => ({ ...uniform(level), turbo: 0 });

export const CUPS: readonly Cup[] = [
  {
    id: 'traino', name: 'Coppa Tira a Campare', limit: 'D', course: 'tremola', prize: 2200, rule: 'Trazione anteriore',
    text: 'Per chi crede che le ruote dietro servano a non strisciare.',
    allows: (e) => driveLabel(e.spec) === 'Anteriore',
    field: [
      opponent('Il Rappresentante', 'grillo', 1, 0.89, 'silver', 201), opponent('La Baby-sitter', 'grillo', 2, 0.9, 'purple', 202),
      opponent('Il Fattorino', 'grillo', 3, 0.92, 'orange', 203),
    ],
  },
  {
    id: 'piuma', name: 'Coppa Peso Piuma', limit: 'D', course: 'tremola-giu', prize: 2400, rule: 'Meno di 950 kg',
    text: 'Si pesa l\'auto, non il pilota. Per fortuna di molti.',
    allows: (e) => e.spec.mass < 950,
    field: [
      opponent('Il Fantino', 'zanzara', 2, 0.9, 'yellow', 204), opponent('La Ballerina', 'libellula', 0, 0.9, 'red', 205),
      opponent('Il Dietologo', 'zanzara', 3, 0.93, 'green', 206),
    ],
  },
  {
    id: 'polmoni', name: 'Coppa Polmoni Sani', limit: 'C', course: 'tremola', prize: 3400, rule: 'Senza turbina',
    text: 'Aspirazione naturale. Chi soffia va a casa.',
    allows: (e) => !turbo(e),
    field: [
      opponent('Lo Pneumologo', 'vedova', 0, 0.92, 'silver', 207, noTurbo(0)), opponent('La Soprano', 'libellula', 2, 0.92, 'red', 208, noTurbo(2)),
      opponent('L\'Apneista', 'vedova', 1, 0.93, 'blue', 209, noTurbo(1)),
    ],
  },
  {
    id: 'coda', name: 'Coppa Coda Lunga', limit: 'C', course: 'tremola-giu', prize: 3600, rule: 'Trazione posteriore',
    text: 'Si arriva anche di lato, purché si arrivi.',
    allows: (e) => driveLabel(e.spec) === 'Posteriore',
    field: [
      opponent('Il Maestro di ballo', 'falena', 3, 0.93, 'purple', 210), opponent('La Parrucchiera', 'libellula', 2, 0.93, 'orange', 211),
      opponent('Il Gelataio', 'vedova', 1, 0.92, 'yellow', 212),
    ],
  },
  {
    id: 'soffio', name: 'Coppa Soffio al Cuore', limit: 'B', course: 'tremola', prize: 5200, rule: 'Auto turbo',
    text: 'Obbligatorio il manometro. Guardarlo in curva è a rischio del concorrente.',
    allows: turbo,
    field: [
      opponent('Il Pompiere', 'libellula', 3, 0.93, 'red', 213), opponent('La Trombettista', 'vedova', 2, 0.94, 'purple', 214),
      opponent('Il Cardiopatico', 'gufo', 1, 0.94, 'black', 215),
    ],
  },
  {
    id: 'schiena', name: 'Coppa Mal di Schiena', limit: 'B', course: 'tremola-giu', prize: 5400, rule: 'Motore centrale o posteriore',
    text: 'Il bagagliaio sta davanti e la spesa si scalda lo stesso.',
    allows: (e) => engineOf(e) !== 'front',
    field: [
      opponent('L\'Osteopata', 'libellula', 3, 0.93, 'green', 216), opponent('La Scultrice', 'gufo', 0, 0.94, 'orange', 217),
      opponent('Il Traslocatore', 'gufo', 2, 0.94, 'red', 218),
    ],
  },
  {
    id: 'zampe', name: 'Coppa Quattro Zampe', limit: 'A', course: 'tremola', prize: 8000, rule: 'Trazione integrale',
    text: 'Quattro ruote che spingono e nessuna scusa.',
    allows: (e) => driveLabel(e.spec) === 'Integrale',
    field: [
      opponent('La Veterinaria', 'tarantola', 1, 0.94, 'blue', 219), opponent('Il Pastore bernese', 'gufo', 3, 0.94, 'silver', 220),
      opponent('La Capra', 'cervo', 1, 0.96, 'yellow', 221),
    ],
  },
];

export function cupById(id: string): Cup {
  const cup = CUPS.find((c) => c.id === id);
  if (!cup) throw new Error(`Coppa sconosciuta: ${id}`);
  return cup;
}

const rank = (id: ClassId): number => CLASSES.findIndex((c) => c.id === id);

/** Perché l'auto resta fuori, o null se può correre. */
export function refusal(cup: Cup, entry: Entry, carClass: ClassId): string | null {
  if (!cup.allows(entry)) return `Non è un'auto da questa coppa. Serve: ${cup.rule.toLowerCase()}.`;
  return rank(carClass) < rank(cup.limit) ? `È in classe ${carClass}, qui si arriva fino alla ${cup.limit}: smonta qualcosa.` : null;
}
