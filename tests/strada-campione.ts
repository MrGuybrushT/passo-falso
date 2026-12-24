import { buildTrack, type Track, type TrackDef } from '../src/sim/track';

/** La prima Tremola, disegnata a mano: resta come strada campione su cui la guida di riferimento non deve cambiare. */
const SHAPE: [number, number, number, number][] = [
  [17, 158, 190, 14], [15, 162, 150, 0], [14, 160, 118, 0], [16, 158, 160, 12],
  [13, 164, 128, 0], [13, 160, 104, 0], [15, 160, 142, -12], [13, 162, 120, 0],
  [12, 160, 92, 0], [14, 160, 112, 0], [13, 162, 136, 12], [12, 160, 98, 0],
  [13, 160, 86, 0], [15, 160, 150, -12], [13, 162, 124, 0], [12, 160, 94, 0],
  [13, 160, 108, 0], [14, 162, 146, 12], [13, 160, 116, 0], [12, 162, 90, 0],
  [15, 158, 128, 0], [14, 160, 156, -14], [16, 162, 132, 0], [18, 150, 170, 14],
];

const DRAWN: TrackDef = {
  name: 'Tremola',
  halfWidth: 4.5,
  startHeadingDeg: -80,
  grade: 0.077,
  corners: SHAPE.map(([radius, angleDeg, approach, kinkDeg], i) => ({
    name: `Tornante ${i + 1}`, radius, angleDeg, approach, kinkDeg,
  })),
  exit: 260,
  runout: 110,
};

const road = buildTrack(DRAWN);
const [from, to] = [road.corners[7]!.from - 50, road.corners[18]!.to + 30];
export const BENCH_ROAD: Track = { ...road, surface: road.surface.map((_, i) => (i * road.ds >= from && i * road.ds <= to ? 'cobble' : 'asphalt')) };
