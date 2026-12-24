import survey from '../data/passi/tremola.json';
import { TRACK_STEP, type SurveyDef } from './track';

/**
 * La Tremola vera: asse e quote di swisstopo, addolciti da `tools/passi` quanto basta per una carreggiata da gara.
 * I tornanti sono numerati dal basso, come i cartelli del gioco. Il pavé non è nei dati: il tratto è scelto da noi.
 */
const COBBLE: [number, number] = [8, 19];

const counts = { Tornante: 0, Curva: 0 };
const corners: SurveyDef['corners'] = survey.curve.map((c) => {
  const kind = c.angolo >= 100 ? 'Tornante' : 'Curva';
  return { name: `${kind} ${++counts[kind]}`, from: c.da, to: c.a, dir: c.verso > 0 ? 1 : -1, radius: c.raggio, angleDeg: c.angolo };
});
const hairpin = (n: number): SurveyDef['corners'][number] => corners.find((c) => c.name === `Tornante ${n}`)!;

export const TREMOLA: SurveyDef = {
  name: 'Tremola',
  halfWidth: 4.5,
  startHeading: survey.direzione,
  curvature: survey.curvatura,
  grade: survey.pendenza,
  corners,
  runout: 110,
  agility: 8,
  cobble: [hairpin(COBBLE[0]).from * TRACK_STEP - 50, hairpin(COBBLE[1]).to * TRACK_STEP + 30],
};
