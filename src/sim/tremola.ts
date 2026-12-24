import type { TrackDef } from './track';

/**
 * Tracciato ispirato alla Tremola: 24 tornanti, circa 4 km, circa 300 m di dislivello.
 * La planimetria è provvisoria e disegnata a mano, non deriva ancora da OpenStreetMap.
 * I tornanti sono numerati in attesa dei nomi reali.
 *
 * [raggio, angolo, lunghezza del tratto precedente, piega a S]
 */
const SHAPE: [number, number, number, number][] = [
  [17, 158, 190, 14], [15, 162, 150, 0], [14, 160, 118, 0], [16, 158, 160, 12],
  [13, 164, 128, 0], [13, 160, 104, 0], [15, 160, 142, -12], [13, 162, 120, 0],
  [12, 160, 92, 0], [14, 160, 112, 0], [13, 162, 136, 12], [12, 160, 98, 0],
  [13, 160, 86, 0], [15, 160, 150, -12], [13, 162, 124, 0], [12, 160, 94, 0],
  [13, 160, 108, 0], [14, 162, 146, 12], [13, 160, 116, 0], [12, 162, 90, 0],
  [15, 158, 128, 0], [14, 160, 156, -14], [16, 162, 132, 0], [18, 150, 170, 14],
];

export const TREMOLA: TrackDef = {
  name: 'Tremola',
  halfWidth: 4.5,
  startHeadingDeg: -80,
  grade: 0.077,
  corners: SHAPE.map(([radius, angleDeg, approach, kinkDeg], i) => ({
    name: `Tornante ${i + 1}`, radius, angleDeg, approach, kinkDeg,
  })),
  exit: 260,
  runout: 110,
  cobbleCorners: [7, 18],
};
