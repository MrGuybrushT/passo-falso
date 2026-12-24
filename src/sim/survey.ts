import { TRACK_STEP, type SurveyDef } from './track';

/** Ciò che `tools/passi` scrive in `src/data/passi`. */
export interface SurveyFile {
  direzione: number;
  curvatura: number[];
  pendenza: number[];
  curve: { da: number; a: number; verso: number; raggio: number; angolo: number }[];
}

export interface SurveyOptions {
  halfWidth: number;
  agility: number;
  /** Primo e ultimo tornante in pavé, inclusi. */
  cobble?: [number, number];
}

/** Da qui in su, in gradi, una curva si chiama tornante. Curve e tornanti sono numerati dal basso. */
const HAIRPIN = 110;

export function survey(name: string, file: SurveyFile, { halfWidth, agility, cobble }: SurveyOptions): SurveyDef {
  const counts = { Tornante: 0, Curva: 0 };
  const corners = file.curve.map((c): SurveyDef['corners'][number] => {
    const kind = c.angolo >= HAIRPIN ? 'Tornante' : 'Curva';
    return { name: `${kind} ${++counts[kind]}`, from: c.da, to: c.a, dir: c.verso > 0 ? 1 : -1, radius: c.raggio, angleDeg: c.angolo };
  });
  const hairpin = (n: number): SurveyDef['corners'][number] => corners.find((c) => c.name === `Tornante ${n}`)!;
  return {
    name, halfWidth, agility, corners, startHeading: file.direzione, curvature: file.curvatura, grade: file.pendenza, runout: 110,
    ...(cobble && { cobble: [hairpin(cobble[0]).from * TRACK_STEP - 50, hairpin(cobble[1]).to * TRACK_STEP + 30] as [number, number] }),
  };
}
