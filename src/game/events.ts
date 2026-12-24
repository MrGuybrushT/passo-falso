import { DRIFT_TRACK, COURSES, type Course, type CourseId, type Place } from './courses';
import type { Cup } from './cups';
import type { DayClass, Opponent } from './day';
import { chapterOf, type Rival } from './story';
import type { Track } from '../sim/track';

/** Tutto ciò che si può correre. La posta è in crediti: le gare con l'auto in palio aggiungeranno qui il loro caso. */
export type RaceEvent =
  | { kind: 'night'; rival: Rival }
  | { kind: 'duel'; day: DayClass; course: CourseId; opponent: Opponent }
  | { kind: 'climb'; day: DayClass; course: CourseId }
  /** Punti derapata, da soli. La classe è quella dell'auto e decide solo il premio. */
  | { kind: 'drift'; day: DayClass }
  | { kind: 'cup'; cup: Cup; heat: number }
  | { kind: 'test' };

export const isDay = (e: RaceEvent): boolean => e.kind !== 'night' && e.kind !== 'test';

/** Chi sta sulla griglia accanto a noi, di giorno. */
export const dayOpponent = (e: RaceEvent): Opponent | null =>
  (e.kind === 'duel' ? e.opponent : e.kind === 'cup' ? e.cup.field[e.heat]! : null);

const courseOf = (e: RaceEvent): Course => {
  switch (e.kind) {
    case 'night': return COURSES[chapterOf(e.rival.id).track];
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
