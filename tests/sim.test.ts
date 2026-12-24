import { describe, expect, it } from 'vitest';
import { CARS, carById } from '../src/game/catalog';
import { BOTS, botInput, gripInput, type BotProfile } from '../src/sim/bot';
import { NO_INPUT, placeCar, stepCar, type CarInput, type CarSpec, type CarState } from '../src/sim/car';
import { resolveCars, resolveRail } from '../src/sim/collision';
import { buildRacingLine } from '../src/sim/line';
import { COUNTDOWN, SIM_DT, createContext, createRace, drainRate, impactDamage, stepRace, stepSolo, type RaceState } from '../src/sim/race';
import { buildTrack, projectOnTrack, reverseTrack, sampleTrack } from '../src/sim/track';
import { fade } from '../src/sim/brakes';
import { STOCK, tuned } from '../src/game/tuning';
import survey from '../src/data/passi/tremola.json';
import { TREMOLA } from '../src/sim/tremola';
import { driveHairpin } from './drift';
import { BENCH_ROAD } from './strada-campione';

const spec = carById('falena');
const track = buildTrack(TREMOLA);
const ctx = createContext(track, spec, spec, BOTS.medium);
const input = (p: Partial<CarInput>): CarInput => ({ ...NO_INPUT, ...p });

describe('tracciato', () => {
  it('ha le misure dichiarate', () => {
    expect(track.corners.filter((c) => c.angleDeg >= 100)).toHaveLength(24);
    expect(track.length).toBeGreaterThan(3800);
    expect(track.length).toBeLessThan(4700);
    expect(track.y[track.count - 1]!).toBeGreaterThan(270);
    expect(track.y[track.count - 1]!).toBeLessThan(340);
  });

  it('non si sovrappone a sé stesso', () => {
    let min = Infinity;
    for (let i = 0; i < track.count; i++) {
      for (let j = i + 40; j < track.count; j++) {
        min = Math.min(min, Math.hypot(track.x[i]! - track.x[j]!, track.z[i]! - track.z[j]!));
      }
    }
    expect(min).toBeGreaterThan(2 * track.halfWidth + 6);
  });

  it('non chiude mai più di quanto le auto sappiano girare, e non ha rampe da funicolare', () => {
    expect(Math.max(...track.curvature.map(Math.abs))).toBeLessThan(1 / 12.5);
    expect(Math.max(...track.grade)).toBeLessThan(0.12);
    expect(Math.min(...track.grade)).toBeGreaterThan(0);
  });

  it('arriva dove arriva la strada vera, a meno di quindici metri', () => {
    // Metri dalla partenza: est verso +x, sud verso +z.
    const last = track.count - 1;
    expect(Math.hypot(track.x[last]! - track.x[0]! - survey.arrivo[0]!, track.z[last]! - track.z[0]! - survey.arrivo[1]!)).toBeLessThan(15);
  });

  it('proietta un punto noto con segno positivo a sinistra', () => {
    const c = placeCar(track, 500, 2);
    const p = projectOnTrack(track, c.x, c.z, 496);
    expect(p.s).toBeCloseTo(500, 0);
    expect(p.lateral).toBeCloseTo(2, 1);
  });
});

describe('discesa', () => {
  const down = reverseTrack(track, 'giù', 110);

  it('è la stessa strada letta al contrario', () => {
    expect(down.y[0]).toBe(track.y[track.count - 1]);
    expect(down.corners[0]!.name).toBe('Tornante 24');
    expect(down.corners[0]!.dir).toBe(track.corners[23]!.dir === 1 ? -1 : 1);
    const c = placeCar(down, 500, 2);
    expect(projectOnTrack(down, c.x, c.z, 496).lateral).toBeCloseTo(2, 1);
    const p = sampleTrack(down, 500);
    const q = sampleTrack(down, 502);
    expect(Math.sin(p.heading) * (q.x - p.x) + Math.cos(p.heading) * (q.z - p.z)).toBeGreaterThan(1.9);
    expect(q.y).toBeLessThan(p.y);
  });

  it('scalda i freni solo in giù, e quelli migliori restano più freddi', () => {
    const peak = (t: typeof track, stage: number): number => {
      const car = tuned(spec, { ...STOCK, brakes: stage });
      const c = createContext(t, car, car, BOTS.hard);
      const far = { ...placeCar(t, 0, 0), s: -1000 };
      let s = { ...createRace(c), time: 0 };
      let top = 0;
      while (!s.result && s.time < 400) {
        s = stepSolo(c, s, botInput(car, t, c.botLine, BOTS.hard, s.player, far), t.finishS);
        top = Math.max(top, s.heat[0]);
      }
      return top;
    };
    // Misurato sulla strada campione: quanto scaldano dipende dalla strada, che cambia, e qui si prova il freno.
    const steep = reverseTrack(BENCH_ROAD, 'giù', 110);
    expect(peak(BENCH_ROAD, 0)).toBe(0);
    expect(peak(steep, 0)).toBeGreaterThan(1);
    expect(peak(steep, 3)).toBeLessThan(1);
    expect(fade(1)).toBe(1);
    expect(fade(9)).toBeGreaterThan(0.3);
  });
});

describe('auto', () => {
  it('sta ferma in salita senza comandi', () => {
    let c = placeCar(track, 100, 0);
    for (let i = 0; i < 600; i++) c = stepCar(spec, track, c, NO_INPUT, SIM_DT);
    expect(Math.abs(c.s - 100)).toBeLessThan(0.1);
  });

  it('accelera, frena e poi fa retromarcia', () => {
    let c = placeCar(track, 24, 0);
    for (let i = 0; i < 240; i++) c = stepCar(spec, track, c, input({ throttle: 1 }), SIM_DT);
    expect(c.vx).toBeGreaterThan(8);
    for (let i = 0; i < 480; i++) c = stepCar(spec, track, c, input({ brake: 1 }), SIM_DT);
    expect(c.vx).toBeLessThan(0);
    expect(c.vx).toBeGreaterThan(-8);
  });

  it('gira a sinistra con sterzo positivo', () => {
    let c = { ...placeCar(track, 60, 0), vx: 10 };
    const yaw = c.yaw;
    for (let i = 0; i < 60; i++) c = stepCar(spec, track, c, input({ steer: 1, throttle: 0.3 }), SIM_DT);
    expect(c.yaw).toBeGreaterThan(yaw + 0.1);
  });

  it('il freno a mano fa partire il posteriore, ma senza testacoda se lo si rilascia', () => {
    let c = { ...placeCar(track, 60, 0), vx: 16 };
    let peak = 0;
    for (let i = 0; i < 180; i++) {
      c = stepCar(spec, track, c, input(i < 40 ? { steer: 1, handbrake: true } : { throttle: 0.4 }), SIM_DT);
      if (c.vx > 3) peak = Math.max(peak, Math.abs(Math.atan2(c.vy, c.vx)));
    }
    expect(peak).toBeGreaterThan(0.15);
    expect(peak).toBeLessThan(1.2);
    expect(Math.abs(Math.atan2(c.vy, c.vx))).toBeLessThan(0.15);
  });
});

describe('contatti', () => {
  it('il guardrail trattiene l\'auto e segnala l\'urto', () => {
    const c = { ...placeCar(track, 300, 4.4), vx: 15, vy: 5 };
    const r = resolveRail(spec, track, c);
    expect(Math.abs(r.lateral) + spec.halfWidth).toBeLessThanOrEqual(track.halfWidth + 0.02);
    expect(r.impact).toBeGreaterThan(3);
    expect(impactDamage(r.impact)).toBeGreaterThan(0);
  });

  it('due auto sovrapposte si separano scambiando velocità', () => {
    const a = { ...placeCar(track, 300, 0), vx: 20 };
    const b = { ...placeCar(track, 303.5, 0), vx: 10 };
    const [na, nb] = resolveCars(a, b);
    expect(na.vx).toBeLessThan(20);
    expect(nb.vx).toBeGreaterThan(10);
    expect(na.vx + nb.vx).toBeCloseTo(30, 1);
  });
});

describe('SP Battle', () => {
  it('toglie energia solo a chi è staccato', () => {
    expect(drainRate(-2)).toBe(0);
    expect(drainRate(0.5)).toBe(0);
    expect(drainRate(2)).toBeGreaterThan(0);
    expect(drainRate(50)).toBe(drainRate(4));
  });

  it('chi resta fermo al via perde per energia', () => {
    let s = createRace(ctx);
    for (let i = 0; i < 120 * 60 && !s.result; i++) s = stepRace(ctx, s, NO_INPUT);
    expect(s.result?.winner).toBe('bot');
    expect(s.result?.reason).toBe('energy');
  });

  it('nessuno si muove durante il conto alla rovescia', () => {
    let s = createRace(ctx);
    for (let i = 0; i < 120 * COUNTDOWN - 1; i++) s = stepRace(ctx, s, input({ throttle: 1 }));
    expect(s.player.s).toBe(track.startS);
  });
});

/** Gara intera col bot al posto del giocatore. */
function simulate(player: keyof typeof BOTS, bot: keyof typeof BOTS): { end: RaceState; hits: number; worst: number } {
  const c = createContext(track, spec, spec, BOTS[bot]);
  let s = createRace(c);
  let hits = 0;
  let worst = 0;
  for (let i = 0; i < 120 * 600 && !s.result; i++) {
    s = stepRace(c, s, botInput(spec, track, ctx.botLine, BOTS[player], s.player, s.bot));
    for (const car of [s.player, s.bot]) {
      if (car.impact > 1.2) hits++;
      worst = Math.max(worst, Math.abs(car.lateral));
      if (!Number.isFinite(car.x + car.z + car.yaw + car.vx)) throw new Error('stato non finito');
    }
  }
  return { end: s, hits, worst };
}

describe('gara intera', () => {
  it('è deterministica', () => {
    expect(simulate('medium', 'medium').end).toEqual(simulate('medium', 'medium').end);
  });

  it('il pilota più forte vince quasi sempre, da entrambi i lati della griglia', () => {
    const line = ctx.botLine;
    const wins = (player: BotProfile, bot: BotProfile): number => {
      let n = 0;
      for (let seed = 0; seed < 10; seed++) {
        const c = createContext(track, spec, spec, { ...bot, seed });
        const me = { ...player, seed: 50 + seed };
        let s = createRace(c);
        while (!s.result) s = stepRace(c, s, botInput(spec, track, line, me, s.player, s.bot));
        if (s.result.winner === 'player') n++;
      }
      return n;
    };
    expect(wins(BOTS.hard, BOTS.easy)).toBeGreaterThanOrEqual(8);
    expect(wins(BOTS.easy, BOTS.hard)).toBeLessThanOrEqual(2);
  });

  it('ogni livello di bot completa il passo da solo', () => {
    const times: number[] = [];
    for (const id of ['easy', 'medium', 'hard'] as const) {
      const ghost = { ...placeCar(track, 0, 0), s: -1000 };
      let c = placeCar(track, track.startS, 0);
      let t = 0;
      let hits = 0;
      while (c.s < track.finishS && t < 600) {
        c = stepCar(spec, track, c, botInput(spec, track, ctx.botLine, BOTS[id], c, ghost), SIM_DT);
        c = resolveRail(spec, track, c);
        if (c.impact > 1.2) hits++;
        t += SIM_DT;
      }
      expect(c.s).toBeGreaterThanOrEqual(track.finishS);
      expect(hits).toBeLessThan(12);
      times.push(t);
    }
    expect(times[0]!).toBeGreaterThan(times[1]!);
    expect(times[1]!).toBeGreaterThan(times[2]!);
  });
});

describe('guida di riferimento', () => {
  const track = BENCH_ROAD;
  const line = buildRacingLine(track, spec);
  // Valori del prototipo approvato: in aderenza la Falena di serie non deve cambiare carattere.
  it.each([
    [{ pace: 0.76, mistakeRate: 0.2, seed: 11 }, [1195.784614, -1.532285, 25.990902], [3231.135473, 0.061859, 13.789188]],
    [{ pace: 0.84, mistakeRate: 0.13, seed: 23 }, [1226.371471, -1.292738, 17.467268], [3356.143904, 1.615852, 13.608394]],
  ] as const)('la Falena di serie in aderenza è quella del prototipo (%#)', (pilot, early, late) => {
    const ghost = { ...placeCar(track, 0, 0), s: -1000 };
    let c = placeCar(track, track.startS, 0);
    for (let i = 1; i <= 24000; i++) {
      c = resolveRail(spec, track, stepCar(spec, track, c, gripInput(spec, track, line, pilot, c, ghost), SIM_DT));
      const want = i === 8000 ? early : i === 24000 ? late : null;
      if (want) [c.s, c.lateral, c.vx].forEach((v, k) => expect(v).toBeCloseTo(want[k]!, 4));
    }
  });
});

describe('tornanti di traverso, da tastiera', () => {
  // Prova l'auto, non la strada: sulla Tremola vera molti tornanti sono attaccati e non c'è spazio per impostarli uno alla volta.
  const track = BENCH_ROAD;
  it.each(CARS.map((c) => [c.name, c] as const))('%s chiude i tornanti a 50-60 km/h senza toccare', (_, car) => {
    let clean = 0;
    let runs = 0;
    for (let k = 0; k < track.corners.length; k++) {
      for (const entry of [14, 15, 16, 17]) {
        for (const early of [0, 4, 8]) {
          const r = driveHairpin(car, track, k, { entry, early, handbrake: 0.45 });
          runs++;
          if (r.done && r.clean && r.angle > 0.35) clean++;
        }
      }
    }
    expect(clean / runs).toBeGreaterThan(0.5);
  });
});

describe('catalogo', () => {
  it.each(CARS.map((c) => [c.name, c] as const))('%s completa il passo senza sbattere di continuo', (_, car) => {
    const line = buildRacingLine(track, car);
    const ghost = { ...placeCar(track, 0, 0), s: -1000 };
    let c = placeCar(track, track.startS, 0);
    let hits = 0;
    for (let i = 0; i < 120 * 400 && c.s < track.finishS; i++) {
      c = resolveRail(car, track, stepCar(car, track, c, botInput(car, track, line, BOTS.medium, c, ghost), SIM_DT));
      if (c.impact > 1.2) hits++;
    }
    expect(c.s).toBeGreaterThanOrEqual(track.finishS);
    expect(hits).toBeLessThan(12);
  });
});

describe('livello dei bot', () => {
  const alone = { ...placeCar(track, 0, 0), s: -1000 };
  const climb = (car: CarSpec, pilot: BotProfile): { time: number; damage: number; sideways: number } => {
    const c = createContext(track, car, car, pilot);
    let s = createRace(c);
    let damage = 0;
    let sideways = 0;
    while (!s.result && s.tick < 120 * 400) {
      s = stepSolo(c, s, botInput(car, track, c.botLine, pilot, s.player, alone), track.finishS);
      damage += impactDamage(s.player.impact);
      if (Math.abs(Math.atan2(s.player.vy, Math.max(s.player.vx, 1))) > 0.3) sideways += SIM_DT;
    }
    return { time: s.time, damage, sideways };
  };

  it('chi è forte fa i tornanti di traverso, chi è lento in aderenza', () => {
    expect(climb(spec, { pace: 0.75, mistakeRate: 0, seed: 1 }).sideways).toBeLessThan(2);
    expect(climb(spec, { pace: 0.97, mistakeRate: 0, seed: 1 }).sideways).toBeGreaterThan(25);
  });

  it.each(CARS.map((c) => [c.name, c] as const))('%s: un pilota forte sale forte e pulito', (_, car) => {
    const slow = climb(car, { pace: 0.8, mistakeRate: 0, seed: 4 });
    const fast = climb(car, { pace: 0.97, mistakeRate: 0, seed: 4 });
    expect(fast.time).toBeLessThan(slow.time - 18);
    expect(fast.damage).toBeLessThan(25);
  });

  it('chi si pianta di muso contro il guardrail riparte da solo', () => {
    for (const rel of [1.4, -1.4, 2.6]) {
      const start = placeCar(track, track.startS + 60, 3 * Math.sign(rel));
      let c: CarState = { ...start, yaw: start.yaw + rel };
      for (let i = 0; i < 120 * 12; i++) c = resolveRail(spec, track, stepCar(spec, track, c, botInput(spec, track, ctx.botLine, BOTS.medium, c, alone), SIM_DT));
      expect(c.s).toBeGreaterThan(track.startS + 90);
    }
  });
});
