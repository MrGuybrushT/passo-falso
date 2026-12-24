import { DRIFT_TRACK, COURSES, type Course, type CourseId, type Place } from './courses';
import type { Cup } from './cups';
import type { DayClass, Opponent } from './day';
import { chapterOf, type Rival } from './story';
import type { Track } from '../sim/track';

/** Posto occupato nel parcheggio da chi propone la gara: chi ha già corso non si ripresenta. Al banco prova manca. */
interface Parked {
  slot?: string;
  /** Chi propone la prova, per le gare che si corrono da soli. */
  by?: string;
}

/** Tutto ciò che si può correre. */
export type RaceEvent =
  /** Un rivale della storia: in palio ci sono i pezzi unici. */
  | { kind: 'night'; rival: Rival }
  /** Di notte, contro chi è solo di passaggio: soltanto crediti. */
  | { kind: 'pass'; day: DayClass; course: CourseId; opponent: Opponent } & Parked
  | { kind: 'duel'; day: DayClass; course: CourseId; opponent: Opponent } & Parked
  | { kind: 'climb'; day: DayClass; course: CourseId } & Parked
  /** Punti derapata, da soli. La classe è quella dell'auto e decide solo il premio. */
  | { kind: 'drift'; day: DayClass } & Parked
  | { kind: 'cup'; cup: Cup; heat: number } & Parked
  | { kind: 'test' };

export const isDay = (e: RaceEvent): boolean => e.kind !== 'night' && e.kind !== 'pass' && e.kind !== 'test';

/** Posto nel parcheggio, o null se la gara non ne occupa. */
export const slotOf = (e: RaceEvent): string | null => (e.kind === 'night' ? e.rival.id : e.kind === 'test' ? null : e.slot ?? null);

/** Chi sta sulla griglia accanto a noi, se non è un rivale della storia. */
export const opponentOf = (e: RaceEvent): Opponent | null =>
  (e.kind === 'duel' || e.kind === 'pass' ? e.opponent : e.kind === 'cup' ? e.cup.field[e.heat]! : null);

const courseOf = (e: RaceEvent): Course => {
  switch (e.kind) {
    case 'night': return COURSES[chapterOf(e.rival.id).track];
    case 'pass':
    case 'duel':
    case 'climb': return COURSES[e.course];
    case 'cup': return COURSES[e.cup.course];
    case 'drift': return COURSES['tremola-giu'];
    case 'test': return COURSES.tremola;
  }
};

export const placeOf = (e: RaceEvent): Place => courseOf(e).place;

/** Di notte si corre la strada intera, di giorno solo una parte. */
export const trackOf = (e: RaceEvent): Track => (e.kind === 'drift' ? DRIFT_TRACK : isDay(e) ? courseOf(e).short : courseOf(e).track);
