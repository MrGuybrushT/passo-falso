import { NO_INPUT, placeCar, stepCar, type CarInput, type CarSpec, type CarState } from '../src/sim/car';
import { resolveRail } from '../src/sim/collision';
import { SIM_DT } from '../src/sim/race';
import { sampleTrack, type Track } from '../src/sim/track';
import { clamp, wrapAngle } from '../src/sim/math';

export interface DriftPlan {
  /** Velocità di ingresso in m/s, metri di anticipo sull'inserimento, secondi di freno a mano. */
  entry: number;
  early: number;
  handbrake: number;
}

export interface DriftRun {
  clean: boolean;
  done: boolean;
  time: number;
  angle: number;
}

/** Guida un tornante come da tastiera: staccata, freno a mano, poi gas e tasti sterzo a scatti. */
export function driveHairpin(spec: CarSpec, track: Track, index: number, plan: DriftPlan): DriftRun {
  const corner = track.corners[index]!;
  const { dir } = corner;
  const turnAt = corner.from - plan.early;
  let c: CarState = { ...placeCar(track, corner.from - 55, -dir * 2.4), vx: 19, gear: 2 };
  let steer = 0;
  let pulled = 0;
  let time = 0;
  let worst = 0;
  let angle = 0;
  while (c.s < corner.to + 45 && time < 20) {
    const v = Math.hypot(c.vx, c.vy);
    const turning = c.s >= turnAt || pulled > 0;
    const cmd: CarInput = { ...NO_INPUT };
    let key: number;
    if (!turning) {
      if (v > Math.sqrt(plan.entry ** 2 + 14 * (turnAt - c.s))) cmd.brake = 0.85;
      else if (v < plan.entry) cmd.throttle = 1;
      const error = wrapAngle(sampleTrack(track, c.s + 6).heading - c.yaw) - (c.lateral + dir * 2.4) * 0.05;
      key = Math.abs(error) > 0.04 ? Math.sign(error) : 0;
    } else if (pulled < plan.handbrake) {
      cmd.handbrake = true;
      pulled += SIM_DT;
      key = dir;
    } else {
      // Muso puntato oltre la strada finché il tornante non finisce, poi si raddrizza.
      cmd.throttle = 1;
      const left = corner.to - c.s;
      const nose = left > 6 ? dir * 0.55 : 0;
      const drift = left > 6 ? dir * Math.max(0, c.lateral * dir - 0.6) * 0.16 : c.lateral * 0.06;
      const error = wrapAngle(sampleTrack(track, c.s + v * 0.25 + 2).heading + nose - c.yaw - c.yawRate * 0.22) - drift;
      key = Math.abs(error) > 0.07 ? Math.sign(error) : 0;
      if (left > 0 && c.vx > 3) angle = Math.max(angle, Math.abs(Math.atan2(c.vy, c.vx)));
    }
    // Stesse rampe della tastiera in Controls.
    const rate = cmd.handbrake ? 9 : key === 0 || Math.sign(key) !== Math.sign(steer) ? 7 : 3.6;
    steer += clamp(key - steer, -rate * SIM_DT, rate * SIM_DT);
    cmd.steer = steer;
    c = resolveRail(spec, track, stepCar(spec, track, c, cmd, SIM_DT));
    if (turning) worst = Math.max(worst, c.impact);
    time += SIM_DT;
  }
  return { clean: worst < 1.2, done: time < 20, time, angle };
}
