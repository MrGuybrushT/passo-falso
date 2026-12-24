import type { TrackDef } from './track';

/**
 * Tracciato ispirato al Lucomagno: largo, tutto asfalto, curvoni veloci e quattro soli tornanti.
 * Anche questa planimetria è disegnata a mano, non deriva ancora da OpenStreetMap.
 *
 * [raggio, angolo, lunghezza del tratto precedente, piega a S]
 */
const SHAPE: [number, number, number, number][] = [
  [70, 62, 200, 0], [55, 84, 150, 0], [90, 48, 170, 10], [48, 76, 120, 0],
  [62, 70, 160, 0], [20, 156, 210, 0], [45, 72, 150, 0], [80, 58, 140, 0],
  [18, 158, 230, 12], [60, 66, 130, 0], [42, 80, 160, 0], [95, 46, 150, 0],
  [52, 74, 190, 0], [19, 154, 200, -10], [66, 60, 150, 0], [46, 78, 140, 0],
  [21, 152, 220, 0], [75, 54, 170, 0], [50, 70, 150, 0],
];

export const LUCOMAGNO: TrackDef = {
  name: 'Lucomagno',
  halfWidth: 5,
  startHeadingDeg: 30,
  grade: 0.062,
  corners: SHAPE.map(([radius, angleDeg, approach, kinkDeg], i) => {
    const hairpin = angleDeg > 140;
    const n = SHAPE.slice(0, i + 1).filter((c) => (c[1] > 140) === hairpin).length;
    return { name: `${hairpin ? 'Tornante' : 'Curva'} ${n}`, radius, angleDeg, approach, kinkDeg };
  }),
  exit: 260,
  runout: 110,
};
