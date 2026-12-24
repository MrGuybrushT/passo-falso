import { COURSES, COURSE_IDS, type CourseId } from './courses';
import { CUPS, cupById, refusal, type Cup, type Entry } from './cups';
import { classAbove, dayClass, opponent, todaysOpponent, type Opponent } from './day';
import type { RaceEvent } from './events';
import { JURORS, LINES, PASSERS, TIMEKEEPERS, type Judge } from './people';
import { CLASSES, type ClassId } from './rating';
import { activeCar, heatOf, specOf, type Save } from './save';
import { CHAPTERS, chapterOf, chapterUnlocked, nextRival, rivalUnlocked, type Chapter, type Rival } from './story';

/** Un'auto ferma nel parcheggio e la gara che propone. */
export interface Challenge {
  /** Posto nel parcheggio, da 0 a 4. */
  place: number;
  /** Con questo nome si segna chi ha già corso. */
  slot: string;
  name: string;
  /** Come si presenta. */
  says: string;
  /** Chi si vede: un rivale della storia o un avversario qualunque. */
  parked: { rival: Rival } | { opponent: Opponent };
  event: Exclude<RaceEvent, { kind: 'test' }>;
  /** Boss che aspetta la caduta dei suoi rivali. */
  locked: boolean;
}

const turn = <T>(list: readonly T[], n: number): T => list[n % list.length]!;

/** Le strade già aperte, in salita e in discesa: un passo si apre col primo capitolo che ci si corre. */
export function openCourses(beaten: readonly string[]): CourseId[] {
  const places = CHAPTERS.filter((c) => chapterUnlocked(c, beaten)).map((c) => COURSES[c.track].place);
  return COURSE_IDS.filter((id) => places.includes(COURSES[id].place));
}

const rank = (id: ClassId): number => CLASSES.findIndex((c) => c.id === id);

/** La coppa di oggi: quella in corso, o una in cui l'auto entra e non è fuori portata. Prima quelle mai vinte. */
export function cupToday(s: Save, mine: ClassId): Cup | null {
  if (s.cup) return cupById(s.cup.id);
  const car = activeCar(s);
  const entry: Entry = { spec: specOf(car), tuning: car.tuning };
  const fit = CUPS.filter((c) => refusal(c, entry, mine) === null && rank(mine) - rank(c.limit) <= 1);
  const fresh = fit.filter((c) => !s.cups.includes(c.id));
  const list = fresh.length > 0 ? fresh : fit;
  return list.length > 0 ? turn(list, s.calendar.day) : null;
}

const judge = (j: Judge): { opponent: Opponent } => ({ opponent: opponent(j.name, j.car, 1, 0, j.paint, 0) });

/** Chi c'è di giorno: due duelli, uno dei quali contro una classe più veloce, due prove da soli e una coppa. */
function byDay(s: Save, mine: ClassId): Challenge[] {
  const n = s.calendar.day - 1;
  const day = dayClass(mine);
  const roads = openCourses(s.beaten);
  const duel = (place: number, slot: string, of: typeof day, who: number): Challenge => {
    const o = todaysOpponent(of, who);
    return { place, slot, name: o.name, says: LINES[o.name]![0], parked: { opponent: o }, locked: false, event: { kind: 'duel', day: of, course: turn(roads, n + place), opponent: o, slot } };
  };
  const above = classAbove(day);
  const climb = (place: number, slot: string, who: number): Challenge => {
    const keeper = turn(TIMEKEEPERS, who);
    return { place, slot, name: keeper.name, says: keeper.lines[0], parked: judge(keeper), locked: false, event: { kind: 'climb', day, course: turn(roads, who), slot, by: keeper.name } };
  };
  const cup = cupToday(s, mine);
  // Chi corre la coppa oggi non può anche fare da giuria.
  const juror = turn(JURORS.filter((j) => !cup?.field.some((o) => o.name === j.name)), n);
  const heat = cup ? heatOf(s, cup) : 0;
  const fifth: Challenge = cup
    ? { place: 3, slot: 'cup', name: cup.field[heat]!.name, says: cup.text, parked: { opponent: cup.field[heat]! }, locked: false, event: { kind: 'cup', cup, heat, slot: 'cup' } }
    // Senza coppe adatte c'è un duello in più; in cima, dove gli avversari sono due, un'altra salita a tempo.
    : above === day ? climb(3, 'cup', n + 1) : duel(3, 'cup', day, n + 1);
  return [
    duel(0, 'duel', day, n),
    // In cima non c'è una classe più veloce: si presenta l'altro della stessa.
    duel(1, 'above', above, above === day ? n + 1 : n),
    climb(2, 'climb', n),
    fifth,
    { place: 4, slot: 'drift', name: juror.name, says: juror.lines[0], parked: judge(juror), locked: false, event: { kind: 'drift', day, slot: 'drift', by: juror.name } },
  ];
}

/** Il capitolo di stanotte: battuto il boss, quelli del prossimo arrivano domani. Null a storia finita. */
export function chapterTonight(s: Save): Chapter | null {
  const boss = s.calendar.night ? s.done.find((id) => CHAPTERS.some((c) => c.rivals.at(-1)!.id === id) && s.beaten.includes(id)) : undefined;
  if (boss) return chapterOf(boss);
  const next = nextRival(s.beaten);
  return next && chapterOf(next.id);
}

/** Chi c'è di notte: i rivali del capitolo ancora da battere, e chi è solo di passaggio con un'auto della classe di chi sfida. */
function byNight(s: Save, mine: ClassId): Challenge[] {
  const n = s.calendar.day - 1;
  const day = dayClass(mine);
  const chapter = chapterTonight(s);
  const roads = openCourses(s.beaten);
  const passer = (place: number, i: number): Challenge => {
    const who = turn(PASSERS, n * 2 + i);
    const base = todaysOpponent(day, n + i);
    const o: Opponent = { ...base, name: who.name, look: { ...base.look, paint: who.paint } };
    const slot = `pass${i}`;
    return { place, slot, name: who.name, says: who.lines[0], parked: { opponent: o }, locked: false, event: { kind: 'pass', day, course: chapter ? chapter.track : turn(roads, n + i), opponent: o, slot } };
  };
  if (!chapter) return [0, 1, 2, 3, 4].map((i) => passer(i, i));
  const rivals = chapter.rivals.map((r, i): Challenge => ({
    place: r.boss ? 4 : i + 1, slot: r.id, name: r.name, says: r.intro, parked: { rival: r }, locked: !rivalUnlocked(r, s.beaten), event: { kind: 'night', rival: r },
  }));
  return [passer(0, 0), ...rivals.slice(0, -1), passer(3, 1), rivals.at(-1)!];
}

/** Tutti quelli che si sono presentati, anche chi ha già corso. Dipende solo dalla partita e dalla classe dell'auto: nessun sorteggio. */
export const castOf = (s: Save, mine: ClassId): Challenge[] => (s.calendar.night ? byNight(s, mine) : byDay(s, mine));

export const isGone = (s: Save, c: Challenge): boolean => s.done.includes(c.slot) || ('rival' in c.parked && s.beaten.includes(c.parked.rival.id));

/** Chi è ancora fermo ad aspettare, compreso il boss non ancora sfidabile. */
export const waiting = (s: Save, mine: ClassId): Challenge[] => castOf(s, mine).filter((c) => !isGone(s, c));
/** Sfide che si perderebbero facendo passare il tempo adesso. */
export const pending = (s: Save, mine: ClassId): number => waiting(s, mine).filter((c) => !c.locked).length;
