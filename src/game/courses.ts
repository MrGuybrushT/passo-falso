import { LUCOMAGNO } from '../sim/lucomagno';
import { buildTrack, reverseTrack, type Track, type TrackDef } from '../sim/track';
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

export type Place = 'tremola' | 'lucomagno';
export const COURSE_IDS = ['tremola', 'tremola-giu', 'lucomagno', 'lucomagno-giu'] as const;
export type CourseId = (typeof COURSE_IDS)[number];

/** Di giorno si corre solo mezza strada: l'altra metà è piena di mucche e di ciclisti. */
const DAY_CORNERS = 12;
const cut = (t: Track, corners: number): Track => ({ ...t, finishS: t.corners[corners - 1]!.to + 60 });

function pass(place: Place, name: string, def: TrackDef): [Course, Course] {
  const up = buildTrack(def);
  const down = reverseTrack(up, name, def.runout);
  return [
    { id: place, place, name, way: 'Salita', track: up, short: cut(up, DAY_CORNERS) },
    { id: `${place}-giu`, place, name, way: 'Discesa', track: down, short: cut(down, DAY_CORNERS) },
  ];
}

const [tremola, tremolaDown] = pass('tremola', 'Tremola', TREMOLA);
const [lucomagno, lucomagnoDown] = pass('lucomagno', 'Lucomagno', LUCOMAGNO);

export const COURSES: Record<CourseId, Course> = { tremola, 'tremola-giu': tremolaDown, lucomagno, 'lucomagno-giu': lucomagnoDown };

/** La prova di derapata: pochi tornanti in discesa, da soli. */
export const DRIFT_TRACK: Track = cut(tremolaDown.track, DRIFT_CORNERS);
