import { LUCOMAGNO } from '../sim/lucomagno';
import { isHairpin } from '../sim/line';
import { NOVENA } from '../sim/novena';
import { SAN_BERNARDINO } from '../sim/san-bernardino';
import { SPLUGA } from '../sim/spluga';
import { buildTrack, reverseTrack, type Corner, type SurveyDef, type Track } from '../sim/track';
import { TREMOLA } from '../sim/tremola';
import { DRIFT_CORNERS } from './drift';

/** Una strada in un verso. Salita e discesa condividono geometria e paesaggio. */
export interface Course {
  id: CourseId;
  /** Il passo: decide paesaggio e mappa. */
  place: Place;
  name: string;
  /** Come si chiama il verso nei menu. */
  way: 'Salita' | 'Discesa';
  track: Track;
  /** La stessa strada accorciata, per le gare di giorno. */
  short: Track;
}

export type Place = 'tremola' | 'lucomagno' | 'novena' | 'sanbernardino' | 'spluga';
export const COURSE_IDS = ['tremola', 'tremola-giu', 'lucomagno', 'lucomagno-giu', 'novena', 'novena-giu', 'sanbernardino', 'sanbernardino-giu', 'spluga', 'spluga-giu'] as const;
export type CourseId = (typeof COURSE_IDS)[number];

/** Accorcia la strada dopo le prime `count` curve fra quelle che contano. */
const cut = (t: Track, count: number, counts: (c: Corner) => boolean): Track => ({ ...t, finishS: t.corners.filter(counts)[count - 1]!.to + 60 });

/** Di giorno si corre solo mezza strada, fino alla curva `up` in salita e `down` in discesa: l'altra metà è piena di mucche e di ciclisti. */
function pass(place: Place, name: string, def: SurveyDef, up: number, down: number, counts: (c: Corner) => boolean = () => true): [Course, Course] {
  const climb = buildTrack(def);
  const descent = reverseTrack(climb, name, def.runout);
  return [
    { id: place, place, name, way: 'Salita', track: climb, short: cut(climb, up, counts) },
    { id: `${place}-giu`, place, name, way: 'Discesa', track: descent, short: cut(descent, down, counts) },
  ];
}

const [tremola, tremolaDown] = pass('tremola', 'Tremola', TREMOLA, 12, 12, isHairpin);
const [lucomagno, lucomagnoDown] = pass('lucomagno', 'Lucomagno', LUCOMAGNO, 10, 10);
const [novena, novenaDown] = pass('novena', 'Novena', NOVENA, 6, 13);
const [sanBernardino, sanBernardinoDown] = pass('sanbernardino', 'San Bernardino', SAN_BERNARDINO, 9, 9, isHairpin);
const [spluga, splugaDown] = pass('spluga', 'Spluga', SPLUGA, 12, 7, isHairpin);

export const COURSES: Record<CourseId, Course> = {
  tremola, 'tremola-giu': tremolaDown, lucomagno, 'lucomagno-giu': lucomagnoDown, novena, 'novena-giu': novenaDown,
  sanbernardino: sanBernardino, 'sanbernardino-giu': sanBernardinoDown, spluga, 'spluga-giu': splugaDown,
};

/** La prova di derapata: pochi tornanti in discesa, da soli. */
export const DRIFT_TRACK: Track = cut(tremolaDown.track, DRIFT_CORNERS, isHairpin);
