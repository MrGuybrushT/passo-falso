import { clamp, lerp } from '../src/sim/math';
import { TRACK_STEP, buildTrack, type SurveyDef, type Track } from '../src/sim/track';

/** La prima Tremola, disegnata a mano: resta come strada campione su cui la guida di riferimento non deve cambiare. */
const SHAPE: [number, number, number, number][] = [
  [17, 158, 190, 14], [15, 162, 150, 0], [14, 160, 118, 0], [16, 158, 160, 12],
  [13, 164, 128, 0], [13, 160, 104, 0], [15, 160, 142, -12], [13, 162, 120, 0],
  [12, 160, 92, 0], [14, 160, 112, 0], [13, 162, 136, 12], [12, 160, 98, 0],
  [13, 160, 86, 0], [15, 160, 150, -12], [13, 162, 124, 0], [12, 160, 94, 0],
  [13, 160, 108, 0], [14, 162, 146, 12], [13, 160, 116, 0], [12, 162, 90, 0],
  [15, 158, 128, 0], [14, 160, 156, -14], [16, 162, 132, 0], [18, 150, 170, 14],
];

/** Da misure disegnate a curvatura e pendenza: tratti, archi e pieghe a S, poi raccordi progressivi. */
function draw(): SurveyDef {
  const raw: number[] = [];
  const push = (length: number, k: number): void => {
    const n = Math.max(1, Math.round(length / TRACK_STEP));
    // La lunghezza arrotondata non deve alterare l'angolo totale.
    for (let i = 0; i < n; i++) raw.push((k * length) / (n * TRACK_STEP));
  };
  const corners = SHAPE.map(([radius, angleDeg, approach, kinkDeg], i): SurveyDef['corners'][number] => {
    const kink = (kinkDeg * Math.PI) / 180;
    const q = approach / 6;
    if (kink === 0) push(approach, 0);
    else for (const [n, k] of [[1, 0], [1, kink / q], [2, -kink / q], [1, kink / q], [1, 0]] as const) push(n * q, k);
    const angle = (angleDeg * Math.PI) / 180;
    const dir = i % 2 === 0 ? 1 : -1;
    const from = raw.length;
    push(radius * angle, dir / radius);
    return { name: `Tornante ${i + 1}`, from, to: raw.length, dir, radius, angleDeg };
  });
  push(260, 0);
  const curvature = raw.map((_, i) => {
    let sum = 0;
    for (let j = -3; j <= 3; j++) sum += raw[i + j] ?? 0;
    return sum / 7;
  });
  return {
    name: 'Strada campione', halfWidth: 4.5, startHeading: (-80 * Math.PI) / 180, runout: 110, corners, curvature,
    // I tornanti sono più piatti dei rettilinei.
    grade: curvature.map((k) => 0.077 * lerp(1.15, 0.45, clamp(Math.abs(k) / 0.07, 0, 1))),
    cobble: [corners[7]!.from * TRACK_STEP - 50, corners[18]!.to * TRACK_STEP + 30],
  };
}

export const BENCH_ROAD: Track = buildTrack(draw());
