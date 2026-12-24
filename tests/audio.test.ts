import { describe, expect, it } from 'vitest';
import cars from '../src/data/cars.json';
import { knock } from '../src/audio/hits';
import { RATE, engineLoop, failingTurbine, popoff, regimes, scrape } from '../src/audio/synth';
import { VOICES, voiceOf } from '../src/audio/voices';

const rms = (x: Float32Array): number => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);
const top = (x: Float32Array): number => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
/** Ampiezza di una frequenza esatta. */
function tone(x: Float32Array, hz: number): number {
  let re = 0, im = 0;
  x.forEach((v, i) => { const a = (2 * Math.PI * hz * i) / RATE; re += v * Math.cos(a); im += v * Math.sin(a); });
  return (2 * Math.hypot(re, im)) / x.length;
}

describe('suono del motore', () => {
  it('ogni auto ha la sua voce, coerente con i cilindri', () => {
    for (const car of cars) {
      const v = VOICES[car.id]!;
      expect([car.id, v.firing.length, v.bank.length, v.header.length]).toEqual([car.id, car.cylinders, car.cylinders, car.cylinders]);
      expect(v.level.length).toBe(v.pipe.length);
      expect(Math.max(...v.bank)).toBe(v.pipe.length - 1);
    }
  });

  it('i cicli non hanno giunte, non saturano e sono ripetibili', () => {
    for (const car of cars) for (const load of [true, false]) {
      const { data } = engineLoop(voiceOf(car.id), 4300, load);
      let step = 0;
      for (let i = 1; i < data.length; i++) step = Math.max(step, Math.abs(data[i]! - data[i - 1]!));
      expect(Math.abs(data[0]! - data[data.length - 1]!)).toBeLessThanOrEqual(step);
      expect(top(data)).toBeLessThan(1);
      expect(rms(data)).toBeCloseTo(0.22, 3);
      expect(engineLoop(voiceOf(car.id), 4300, load).data).toEqual(data);
    }
  });

  it('gli scoppi hanno la frequenza giusta per giri e cilindri', () => {
    const { data, rpm } = engineLoop(voiceOf('falena'), 4300, true);
    const firing = (rpm / 60) * 2;
    expect(Math.abs(rpm - 4300)).toBeLessThan(1);
    expect(tone(data, firing)).toBeGreaterThan(5 * tone(data, firing * 1.13));
  });

  it('i regimi coprono tutto il contagiri senza salti lunghi', () => {
    for (const { redline } of cars) {
      const r = regimes(redline);
      expect(r[0]).toBeCloseTo(1000);
      expect(r[r.length - 1]).toBeCloseTo(redline);
      r.slice(1).forEach((v, i) => expect(v / r[i]!).toBeLessThan(1.4));
    }
  });
});

describe('suono della turbina', () => {
  it('la popoff parte forte e si spegne', () => {
    for (const stage of [1, 2, 3]) {
      const x = popoff(stage);
      const third = Math.floor(x.length / 3);
      expect(top(x)).toBeCloseTo(0.8, 3);
      expect(rms(x.subarray(0, third))).toBeGreaterThan(3 * rms(x.subarray(2 * third)));
    }
  });

  it('la turbina che cede non satura', () => expect(top(failingTurbine())).toBeCloseTo(0.8, 3));
});

describe('suono degli urti', () => {
  it('uno sfioramento non batte, poi il colpo cresce con la botta', () => {
    expect(knock(0.3)).toBeNull();
    expect(knock(1.5)).toEqual({ force: 'soft', gain: 1 });
    expect(knock(5)).toEqual({ force: 'hard', gain: 1 });
    for (const [weak, strong] of [[0.7, 2.4], [2.6, 9]] as const) expect(knock(strong)!.gain).toBeGreaterThan(knock(weak)!.gain);
    for (const s of [0.6, 2.4, 2.6, 40]) expect(knock(s)!.gain).toBeLessThan(1.3);
  });

  it('lo striscio è continuo e senza giunta', () => {
    const x = scrape();
    let step = 0;
    for (let i = 1; i < x.length; i++) step = Math.max(step, Math.abs(x[i]! - x[i - 1]!));
    expect(Math.abs(x[0]! - x[x.length - 1]!)).toBeLessThanOrEqual(step);
    const parts = Array.from({ length: 10 }, (_, i) => rms(x.subarray((i * x.length) / 10, ((i + 1) * x.length) / 10)));
    expect(Math.max(...parts)).toBeLessThan(2 * Math.min(...parts));
  });
});
