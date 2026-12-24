import { clamp, wrapAngle } from './math';
import { withWorldVelocity, worldVelocity, type CarSpec, type CarState } from './car';
import { projectOnTrack, sampleTrack, type Track } from './track';

/** Contatto con i guardrail: ingombro proiettato sulla normale della strada. */
export function resolveRail(spec: CarSpec, track: Track, c: CarState): CarState {
  const p = sampleTrack(track, c.s);
  const rel = wrapAngle(c.yaw - p.heading);
  const extent = spec.halfWidth * Math.abs(Math.cos(rel)) + spec.halfLength * Math.abs(Math.sin(rel));
  const centre = c.lateral + Math.sin(rel) * (spec.bodyOffset ?? 0);
  const over = Math.abs(centre) + extent - track.halfWidth;
  if (over <= 0) return c;

  const side = Math.sign(centre) || 1;
  const nx = Math.cos(p.heading) * side;
  const nz = -Math.sin(p.heading) * side;
  const v = worldVelocity(c);
  const outward = v.x * nx + v.z * nz;
  let next: CarState = { ...c, x: c.x - nx * over, z: c.z - nz * over };

  if (outward > 0) {
    const tx = v.x - outward * nx;
    const tz = v.z - outward * nz;
    // L'attrito cresce con l'urto: strisciare costa poco, piantarsi costa caro.
    const keep = clamp(1 - 0.045 * outward, 0.5, 0.998);
    next = withWorldVelocity(next, tx * keep - nx * outward * 0.22, tz * keep - nz * outward * 0.22);
    // La lamiera riallinea il muso alla strada.
    const facing = Math.abs(rel) < Math.PI / 2 ? 0 : Math.PI * Math.sign(rel);
    next.yawRate = c.yawRate * 0.6 + clamp((facing - rel) * outward * 0.35, -1.6, 1.6);
    next.impact = Math.max(c.impact, outward);
  }
  const proj = projectOnTrack(track, next.x, next.z, next.s);
  return { ...next, s: proj.s, lateral: proj.lateral };
}

const CIRCLE_OFFSET = 1.15;
const CIRCLE_RADIUS = 0.92;

/** Contatto fra due auto, ciascuna approssimata da due cerchi. La più leggera subisce di più. */
export function resolveCars(a: CarState, b: CarState, massA = 1, massB = 1): [CarState, CarState] {
  if (Math.abs(a.s - b.s) > 12) return [a, b];
  let depth = 0;
  let nx = 0;
  let nz = 0;
  let armA = 0;
  let armB = 0;
  for (const oa of [CIRCLE_OFFSET, -CIRCLE_OFFSET]) {
    for (const ob of [CIRCLE_OFFSET, -CIRCLE_OFFSET]) {
      const dx = b.x + Math.sin(b.yaw) * ob - a.x - Math.sin(a.yaw) * oa;
      const dz = b.z + Math.cos(b.yaw) * ob - a.z - Math.cos(a.yaw) * oa;
      const d = Math.hypot(dx, dz);
      const pen = 2 * CIRCLE_RADIUS - d;
      if (pen > depth && d > 1e-6) {
        depth = pen;
        nx = dx / d;
        nz = dz / d;
        armA = oa;
        armB = ob;
      }
    }
  }
  if (depth <= 0) return [a, b];

  const shareA = massB / (massA + massB);
  const shareB = 1 - shareA;
  let na: CarState = { ...a, x: a.x - nx * depth * shareA, z: a.z - nz * depth * shareA };
  let nb: CarState = { ...b, x: b.x + nx * depth * shareB, z: b.z + nz * depth * shareB };
  const va = worldVelocity(a);
  const vb = worldVelocity(b);
  const closing = (va.x - vb.x) * nx + (va.z - vb.z) * nz;
  if (closing > 0) {
    const jA = shareA * 1.2 * closing;
    const jB = shareB * 1.2 * closing;
    na = withWorldVelocity(na, va.x - nx * jA, va.z - nz * jA);
    nb = withWorldVelocity(nb, vb.x + nx * jB, vb.z + nz * jB);
    // Componente laterale dell'urto per il braccio: fa ruotare l'auto colpita.
    const latA = Math.cos(a.yaw) * nx - Math.sin(a.yaw) * nz;
    const latB = Math.cos(b.yaw) * nx - Math.sin(b.yaw) * nz;
    na.yawRate -= clamp(latA * armA * jA * 0.18, -0.8, 0.8);
    nb.yawRate += clamp(latB * armB * jB * 0.18, -0.8, 0.8);
    na.impact = Math.max(a.impact, closing * 1.2 * shareA);
    nb.impact = Math.max(b.impact, closing * 1.2 * shareB);
  }
  return [na, nb];
}
