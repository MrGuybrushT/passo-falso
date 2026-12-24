import { G, clamp, lerp } from './math';
import { SURFACE_GRIP, projectOnTrack, sampleTrack, surfaceAt, type Track } from './track';

export interface CarSpec {
  id: string;
  name: string;
  category: string;
  mass: number;
  inertia: number;
  /** Distanza del baricentro dall'asse anteriore e posteriore. */
  cgFront: number;
  cgRear: number;
  cgHeight: number;
  halfLength: number;
  halfWidth: number;
  /** Quanto il centro della carrozzeria sta davanti al baricentro: serve alle auto col motore dietro. */
  bodyOffset?: number;
  grip: number;
  /** Aderenza posteriore relativa all'anteriore: sotto 1 favorisce il sovrasterzo. */
  rearGripBias: number;
  tyreB: number;
  tyreC: number;
  brakeForce: number;
  brakeFrontBias: number;
  dragArea: number;
  rollingResistance: number;
  peakTorque: number;
  peakTorqueRpm: number;
  redline: number;
  gears: number[];
  finalDrive: number;
  wheelRadius: number;
  drivetrainEfficiency: number;
  /** Quota di coppia all'asse anteriore: 0 trazione posteriore, 1 anteriore. */
  driveFront: number;
  /** 0 nessun aiuto, 1 controsterzo automatico completo. */
  driftAssist: number;
}

export interface CarInput {
  /** -1 destra, 1 sinistra. */
  steer: number;
  throttle: number;
  brake: number;
  handbrake: boolean;
}

export const NO_INPUT: CarInput = { steer: 0, throttle: 0, brake: 0, handbrake: false };

export interface CarState {
  x: number;
  z: number;
  yaw: number;
  /** Velocità nel riferimento dell'auto: avanti e sinistra. */
  vx: number;
  vy: number;
  yawRate: number;
  ax: number;
  steerAngle: number;
  gear: number;
  shiftTimer: number;
  rpm: number;
  /** Quanto l'asse posteriore supera il picco di aderenza, 0..1. */
  slide: number;
  s: number;
  lateral: number;
  energy: number;
  /** Velocità normale dell'ultimo urto in questo passo, 0 se nessuno. */
  impact: number;
}

/** Auto ferma nell'origine, senza strada sotto. */
export function placeholderCar(): CarState {
  return {
    x: 0, z: 0, yaw: 0, vx: 0, vy: 0, yawRate: 0, ax: 0, steerAngle: 0,
    gear: 0, shiftTimer: 0, rpm: 1000, slide: 0, s: 0, lateral: 0, energy: 100, impact: 0,
  };
}

export function placeCar(track: Track, s: number, lateral: number): CarState {
  const p = sampleTrack(track, s);
  return {
    ...placeholderCar(),
    x: p.x + Math.cos(p.heading) * lateral,
    z: p.z - Math.sin(p.heading) * lateral,
    yaw: p.heading, s, lateral,
  };
}

export function torqueAt(spec: CarSpec, rpm: number): number {
  if (rpm > spec.redline) return 0;
  const r = rpm / spec.peakTorqueRpm;
  return spec.peakTorque * clamp(1 - 0.55 * (r - 1) * (r - 1), 0.35, 1);
}

function wheelRpm(spec: CarSpec, vx: number, gear: number): number {
  const ratio = spec.gears[gear]! * spec.finalDrive;
  return (Math.abs(vx) / spec.wheelRadius) * ratio * (60 / (2 * Math.PI));
}

/**
 * Derapata indulgente. Entra in gioco solo con l'auto di traverso e lo sterzo tenuto
 * verso l'interno: la guida in aderenza non ne risente.
 */
export const DRIFT = {
  /** Angolo di deriva a cui l'aiuto comincia e a cui è pieno, in radianti. */
  from: 0.13,
  full: 0.34,
  /** Quanto il controsterzo automatico cede allo sterzo del giocatore. */
  yield: 0.85,
  /** Sterzo aggiuntivo, in radianti. */
  extraLock: 0.2,
  /** Accelerazione verso l'interno della curva, in g per unità di aderenza. */
  pull: 0.5,
  /** Angolo che lo sterzo tutto dentro mantiene: sotto il muso entra, sopra viene trattenuto. */
  angle: 0.55,
  /** Prontezza con cui l'imbardata insegue l'angolo voluto. */
  hold: 7,
  /** Tetto alla spinta del motore, in frazione del peso: con un tasto il gas è tutto o niente. */
  power: 0.5,
};

/** Avanza un'auto di un passo. Funzione pura: non modifica `c`. */
export function stepCar(spec: CarSpec, track: Track, c: CarState, input: CarInput, dt: number): CarState {
  const throttle = clamp(input.throttle, 0, 1);
  const brake = clamp(input.brake, 0, 1);
  const steer = clamp(input.steer, -1, 1);
  const wheelbase = spec.cgFront + spec.cgRear;
  const mu = spec.grip * SURFACE_GRIP[surfaceAt(track, c.s)];
  const speed = Math.hypot(c.vx, c.vy);

  // Sterzo: l'angolo utile scende con la velocità. Oltre il limite si aggiunge
  // solo lo slip necessario a raggiungere il picco della gomma.
  const maxSteer = clamp(Math.atan((wheelbase * mu * G * 1.15) / Math.max(speed * speed, 1)) + 0.11, 0.1, 0.62);
  const beta = speed > 4 && c.vx > 0 ? Math.atan2(c.vy, c.vx) : 0;
  const counter = Math.abs(beta) > 0.06 ? spec.driftAssist * (beta - Math.sign(beta) * 0.06) : 0;
  // Con la coda fuori a destra (beta negativo) si sta girando a sinistra, e viceversa.
  const inward = clamp(-steer * Math.sign(beta), 0, 1);
  const drift = inward * clamp((Math.abs(beta) - DRIFT.from) / (DRIFT.full - DRIFT.from), 0, 1);
  const lock = maxSteer + DRIFT.extraLock * drift;
  const steerTarget = clamp(steer * lock + counter * (1 - DRIFT.yield * drift), -0.7, 0.7);
  const steerAngle = c.steerAngle + clamp(steerTarget - c.steerAngle, -5 * dt, 5 * dt);

  // Cambio automatico.
  let gear = c.gear;
  let shiftTimer = Math.max(0, c.shiftTimer - dt);
  if (shiftTimer === 0) {
    if (gear < spec.gears.length - 1 && wheelRpm(spec, c.vx, gear) > spec.redline * 0.96) {
      gear++;
      shiftTimer = 0.16;
    } else if (gear > 0 && wheelRpm(spec, c.vx, gear) < 3600 && wheelRpm(spec, c.vx, gear - 1) < spec.redline * 0.85) {
      gear--;
      shiftTimer = 0.12;
    }
  }
  const rpm = clamp(Math.max(wheelRpm(spec, c.vx, gear), 1000 + throttle * 2600), 1000, spec.redline);

  // Forze longitudinali richieste.
  const reversing = brake > 0 && throttle === 0 && c.vx < 0.6;
  let drive = 0;
  if (reversing) {
    drive = c.vx > -6 ? -brake * spec.mass * 3 : 0;
  } else if (shiftTimer === 0) {
    const ratio = spec.gears[gear]! * spec.finalDrive * spec.drivetrainEfficiency;
    drive = (throttle * torqueAt(spec, rpm) * ratio) / spec.wheelRadius;
    if (throttle < 0.05 && c.vx > 3) drive -= 0.05 * spec.mass * G; // freno motore
  }
  if (drift > 0) drive = Math.min(drive, spec.mass * G * mu * lerp(1.5, DRIFT.power, drift));
  const direction = Math.sign(c.vx);
  const stopForce = (Math.abs(c.vx) * spec.mass) / dt;
  const braking = reversing ? 0 : Math.min(brake * spec.brakeForce, stopForce);

  // Carichi verticali con trasferimento longitudinale.
  const weight = spec.mass * G;
  const transfer = (spec.mass * c.ax * spec.cgHeight) / wheelbase;
  const loadF = Math.max(0.15 * weight, (weight * spec.cgRear) / wheelbase - transfer);
  const loadR = Math.max(0.15 * weight, (weight * spec.cgFront) / wheelbase + transfer);

  const limitF = mu * loadF;
  const limitR = mu * loadR * spec.rearGripBias;
  const fxF = clamp(drive * spec.driveFront - direction * braking * spec.brakeFrontBias, -limitF, limitF);
  let fxRWanted = drive * (1 - spec.driveFront) - direction * braking * (1 - spec.brakeFrontBias);
  if (input.handbrake) fxRWanted = -direction * Math.min(limitR * 0.6, stopForce);
  const fxR = clamp(fxRWanted, -limitR, limitR);

  // Forze laterali: Magic Formula ridotta ed ellisse di aderenza ammorbidita.
  const vRef = Math.max(Math.abs(c.vx), 3);
  const alphaF = steerAngle * (c.vx >= 0 ? 1 : -1) - Math.atan2(c.vy + spec.cgFront * c.yawRate, vRef);
  const alphaR = -Math.atan2(c.vy - spec.cgRear * c.yawRate, vRef);
  const curve = (a: number): number => Math.sin(spec.tyreC * Math.atan(spec.tyreB * a));
  const ellipse = (fx: number, limit: number, floor: number): number =>
    Math.max(floor, Math.sqrt(Math.max(0, 1 - (fx / limit) ** 2)));
  // Con le ruote anteriori motrici un differenziale conserva parte della direzionalità.
  const frontFloor = 0.45 + 0.25 * Math.min(1, spec.driveFront * 2.5);
  const fyF = limitF * curve(alphaF) * ellipse(fxF, limitF, frontFloor);
  const fyR = limitR * curve(alphaR) * (input.handbrake ? 0.42 : ellipse(fxR, limitR, 0.62));

  // Gravità lungo la pendenza e resistenze.
  const p = sampleTrack(track, c.s);
  const slope = -spec.mass * G * p.grade;
  const rel = c.yaw - p.heading;
  const resist = 0.5 * 1.2 * spec.dragArea * c.vx * Math.abs(c.vx)
    + direction * Math.min(spec.rollingResistance, stopForce);

  const sinD = Math.sin(steerAngle);
  const cosD = Math.cos(steerAngle);
  const fx = fxR + fxF * cosD - fyF * sinD + slope * Math.cos(rel) - resist;
  const fy = fyR + fyF * cosD + fxF * sinD - slope * Math.sin(rel);
  const slide = clamp((Math.abs(alphaR) - 0.12) / 0.25, 0, 1) * clamp(speed / 6, 0, 1);
  const yawDamping = spec.driftAssist * slide * 2.2 * spec.inertia * c.yawRate;
  // In derapata l'imbardata segue la curva più quanto serve per l'angolo richiesto.
  const turnRate = (mu * G * (1 + DRIFT.pull)) / Math.max(speed, 6) + 2.5 * (DRIFT.angle * inward - Math.abs(beta));
  const holdDrift = drift * DRIFT.hold * spec.inertia * (-Math.sign(beta) * turnRate - c.yawRate);
  const torque = spec.cgFront * (fyF * cosD + fxF * sinD) - spec.cgRear * fyR - yawDamping * (1 - drift) + holdDrift;

  // Spinta perpendicolare alla velocità: piega la traiettoria senza regalare velocità.
  const pull = -Math.sign(beta) * drift * DRIFT.pull * mu * G;
  const pullX = speed > 0 ? (-c.vy / speed) * pull : 0;
  const pullY = speed > 0 ? (c.vx / speed) * pull : 0;

  const axBody = fx / spec.mass;
  let vx = c.vx + (axBody + pullX + c.vy * c.yawRate) * dt;
  let vy = c.vy + (fy / spec.mass + pullY - c.vx * c.yawRate) * dt;
  let yawRate = c.yawRate + (torque / spec.inertia) * dt;

  // Da fermi il modello dinamico è mal condizionato: si raccorda a quello cinematico.
  const dynamic = clamp((Math.abs(vx) - 1.5) / 2.5, 0, 1);
  if (dynamic < 1) {
    const kinYaw = (vx * Math.tan(steerAngle)) / wheelbase;
    const keep = lerp(0.9, 1, dynamic);
    yawRate = lerp(kinYaw, yawRate, keep);
    vy = lerp(kinYaw * spec.cgRear, vy, keep);
  }
  // Freno di stazionamento automatico in salita.
  if (throttle === 0 && !reversing && Math.abs(vx) < 0.5) {
    vx = 0;
    vy *= 0.8;
    yawRate *= 0.8;
  }

  const yaw = c.yaw + yawRate * dt;
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  const x = c.x + (sin * vx + cos * vy) * dt;
  const z = c.z + (cos * vx - sin * vy) * dt;
  const proj = projectOnTrack(track, x, z, c.s);

  return {
    x, z, yaw, vx, vy, yawRate,
    ax: lerp(c.ax, clamp(axBody, -14, 14), Math.min(1, 12 * dt)),
    steerAngle, gear, shiftTimer, rpm, slide,
    s: proj.s, lateral: proj.lateral, energy: c.energy, impact: 0,
  };
}

export function worldVelocity(c: CarState): { x: number; z: number } {
  const sin = Math.sin(c.yaw);
  const cos = Math.cos(c.yaw);
  return { x: sin * c.vx + cos * c.vy, z: cos * c.vx - sin * c.vy };
}

export function withWorldVelocity(c: CarState, wx: number, wz: number): CarState {
  const sin = Math.sin(c.yaw);
  const cos = Math.cos(c.yaw);
  return { ...c, vx: sin * wx + cos * wz, vy: cos * wx - sin * wz };
}
