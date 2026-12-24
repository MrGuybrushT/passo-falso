import type { Voice } from './voices';

/**
 * Suoni calcolati al caricamento, senza campioni registrati. Ogni motore è una serie di impulsi di
 * scarico, uno per scoppio, che attraversa collettori, silenziatore e aspirazione. Funzioni pure.
 */
export const RATE = 44100;

/** Generatore ripetibile: stesso seme, stesso suono. */
function randomFrom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Filtro a un polo: quota da aggiungere a ogni campione. */
const onePole = (hz: number): number => 1 - Math.exp((-2 * Math.PI * hz) / RATE);

/** Risonatore a due poli, guadagno circa unitario al centro. */
function resonator(hz: number, q: number): (x: number) => number {
  const w = (2 * Math.PI * hz) / RATE;
  const alpha = Math.sin(w) / (2 * q);
  const b = alpha / (1 + alpha);
  const a1 = (-2 * Math.cos(w)) / (1 + alpha);
  const a2 = (1 - alpha) / (1 + alpha);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x) => {
    const y = b * (x - x2) - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    return y;
  };
}

function normalise(x: Float32Array, rms: number): Float32Array {
  let sum = 0;
  for (const v of x) sum += v * v;
  const k = rms / Math.sqrt(sum / x.length || 1);
  for (let i = 0; i < x.length; i++) x[i]! *= k;
  return x;
}

function peak(x: Float32Array, to: number): Float32Array {
  const k = to / x.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-6);
  return x.map((v) => v * k);
}

export interface Loop {
  data: Float32Array;
  /** Giri esatti a cui suona il ciclo: contiene un numero intero di cicli motore. */
  rpm: number;
}

/** Un regime del motore, in tiro o in rilascio, che si ripete senza giunta. */
export function engineLoop(voice: Voice, wanted: number, load: boolean, seed = 1): Loop {
  const random = randomFrom(seed + Math.round(wanted) * 2 + (load ? 1 : 0));
  const cycles = Math.ceil((0.9 * wanted) / 120);
  const n = Math.round((cycles * 120 * RATE) / wanted);
  const period = n / cycles;
  const banks = voice.pipe.length;
  const flow = Array.from({ length: banks }, () => new Float32Array(n));
  const inlet = new Float32Array(n);
  const ticks = new Float32Array(n);
  // L'apertura della valvola dura un angolo fisso, ma il colpo non può essere più ripido di così.
  const attack = Math.max(period * 0.022, RATE * 0.00035);
  const decay = period * (load ? 0.05 : 0.075);
  const span = Math.ceil(Math.min(period * 0.5, attack + decay * 7));
  const rough = voice.rough * (load ? 1 : 2.6);
  voice.firing.forEach((phase, c) => {
    const own = 1 + (random() - 0.5) * 0.16;
    for (let k = 0; k < cycles; k++) {
      const power = own * (1 + (random() - 0.5) * 2 * rough);
      const at = (k + phase) * period + (random() - 0.5) * rough * 0.04 * period;
      const out = at + (voice.header[c]! * RATE) / 1000;
      const pipe = flow[voice.bank[c]!]!;
      const first = Math.ceil(out);
      for (let i = first; i < first + span; i++) {
        const t = i - out;
        const rise = t < attack ? 0.5 - 0.5 * Math.cos((Math.PI * t) / attack) : 1;
        pipe[((i % n) + n) % n]! += power * rise * Math.exp(-t / decay);
      }
      const suck = at + period * 0.5;
      const width = period * 0.24;
      for (let i = Math.ceil(suck); i < suck + width; i++) inlet[((i % n) + n) % n]! -= power * Math.sin((Math.PI * (i - suck)) / width) ** 2;
      ticks[Math.floor(at + period * 0.31) % n]! += 0.6 + 0.8 * random();
      ticks[Math.floor(at + period * 0.62) % n]! += 0.6 + 0.8 * random();
    }
  });
  const hiss = Float32Array.from({ length: n }, () => random() * 2 - 1);
  const out = new Float32Array(n);

  // Due passate sullo stesso anello: la prima porta a regime i filtri, la seconda resta.
  const line = voice.pipe.map((ms) => new Float32Array(Math.round((ms * RATE) / 1000)));
  const damp = new Float64Array(banks);
  const last = new Float64Array(banks);
  const reflect = onePole(load ? 1500 : 900);
  // Agli alti regimi la pressione cresce e il silenziatore filtra meno.
  const open = voice.muffler * (0.8 + 0.6 * (wanted / 7000)) * (load ? 1 : 0.62);
  const mute = onePole(open);
  const mute2 = onePole(open * 3.2);
  const body = resonator(118, 1.1);
  const airbox = resonator(voice.intake, 3.2);
  const airbox2 = resonator(voice.intake * 2.6, 2.4);
  const valves = resonator(3700, 2.5);
  const jet = resonator(1900, 0.55);
  let m1 = 0, m2 = 0;
  for (let i = 0; i < 2 * n; i++) {
    const j = i % n;
    let tail = 0, gas = 0;
    for (let b = 0; b < banks; b++) {
      const d = line[b]!;
      const p = i % d.length;
      damp[b]! += (d[p]! - damp[b]!) * reflect;
      const wave = flow[b]![j]! - 0.62 * damp[b]!;
      d[p] = wave;
      // Dal terminale esce la variazione di portata, non la portata.
      tail += voice.level[b]! * (wave - last[b]!);
      last[b] = wave;
      gas += voice.level[b]! * flow[b]![j]!;
    }
    m1 += (tail - m1) * mute;
    m2 += (m1 - m2) * mute2;
    const exhaust = m2 * 26 + jet(hiss[j]! * gas) * (load ? 0.5 : 0.2);
    const air = airbox(inlet[j]!) + 0.35 * airbox2(inlet[j]!);
    const y = exhaust + 1.2 * body(exhaust) + voice.breath * (load ? 5 : 1.2) * air + valves(ticks[j]!) * 0.5;
    if (i >= n) out[j] = y;
  }
  normalise(out, 0.32);
  for (let i = 0; i < n; i++) out[i] = Math.tanh(1.25 * out[i]!);
  return { data: normalise(out, 0.22), rpm: (cycles * 120 * RATE) / n };
}

/** Regimi da calcolare: ognuno copre meno di mezza ottava, così il timbro non si deforma. */
export function regimes(redline: number): number[] {
  const count = Math.ceil(Math.log(redline / 1000) / Math.log(1.36)) + 1;
  return Array.from({ length: count }, (_, i) => 1000 * (redline / 1000) ** (i / (count - 1)));
}

/**
 * Popoff: la valvola sfoga l'aria compressa quando si chiude il gas. Le turbine piccole sbuffano a singhiozzo,
 * le grandi soffiano in un colpo solo.
 */
export function popoff(stage: number): Float32Array {
  const random = randomFrom(77 + stage);
  const seconds = [0, 0.42, 0.5, 0.62][stage] ?? 0.5;
  const flutter = [0, 0.85, 0.4, 0.12][stage] ?? 0.4;
  const n = Math.round(seconds * RATE);
  const out = new Float32Array(n);
  let low = 0, band = 0, beat = 0, slow = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const centre = 1250 + (4300 - stage * 350) * Math.exp(-4.2 * t);
    const f = 2 * Math.sin((Math.PI * centre) / RATE);
    const high = random() * 2 - 1 - low - 0.75 * band;
    band += f * high;
    low += f * band;
    // I singhiozzi rallentano mentre la pressione cala.
    beat += (30 - 13 * t) / RATE;
    const gate = 1 - flutter * (0.5 - 0.5 * Math.cos(2 * Math.PI * beat)) ** 1.5;
    slow += (random() - 0.5 - slow) * 0.02;
    const swell = Math.min(1, i / (0.006 * RATE)) * Math.exp(-3.6 * t) * (1 - t) ** 0.7;
    out[i] = (band + 0.35 * high * Math.exp(-9 * t)) * gate * swell * (1 + slow);
  }
  return peak(out, 0.8);
}

/**
 * Turbina che sta per cedere: l'albero balla e la girante sfrega. Tono sporco e pulsante,
 * tutto diverso dal soffio largo di una turbina sana.
 */
export function failingTurbine(): Float32Array {
  const random = randomFrom(5);
  const n = RATE * 2;
  const out = new Float32Array(n);
  // Frequenze con un numero intero di periodi nell'anello: nessuna giunta.
  const partials = [[1690, 1], [1785, 0.7], [2712, 0.45], [3984, 0.3]] as const;
  const scrape = resonator(3300, 1.6);
  const hiss = Float32Array.from({ length: n }, () => random() * 2 - 1);
  const wobble = Float32Array.from({ length: 74 }, () => random());
  for (let i = 0; i < 2 * n; i++) {
    const j = i % n;
    const s = j / RATE;
    const turn = s * 37;
    const beat = (0.5 + 0.5 * Math.cos(2 * Math.PI * turn)) ** 2;
    const depth = wobble[Math.floor(turn) % 74]!;
    let tone = 0;
    for (const [hz, level] of partials) tone += level * Math.sin(2 * Math.PI * hz * s + 0.9 * Math.sin(2 * Math.PI * 37 * s));
    const y = tone * (0.45 + 0.55 * beat * depth) + scrape(hiss[j]!) * 4 * beat * depth;
    if (i >= n) out[j] = y;
  }
  return peak(out, 0.8);
}

/** Contro cosa si è sbattuto. */
export type Obstacle = 'rail' | 'car';

/** Modi propri: frequenza, livello, secondi in cui si spengono. La lamiera del guardrail risuona, la carrozzeria si accartoccia. */
const MODES: Record<Obstacle, readonly (readonly [hz: number, level: number, decay: number])[]> = {
  rail: [[196, 1, 0.16], [337, 0.9, 0.2], [563, 0.8, 0.24], [911, 0.6, 0.22], [1487, 0.45, 0.17], [2390, 0.3, 0.12], [3720, 0.18, 0.08]],
  car: [[148, 1, 0.07], [231, 1, 0.08], [372, 0.8, 0.07], [610, 0.55, 0.05], [1040, 0.3, 0.035]],
};

/** Un colpo secco. Semi diversi danno varianti dello stesso urto. */
export function crash(against: Obstacle, seed: number): Float32Array {
  const rail = against === 'rail';
  const random = randomFrom(900 + seed * 2 + (rail ? 1 : 0));
  const n = Math.round((rail ? 0.9 : 0.5) * RATE);
  const out = new Float32Array(n);
  // Il botto: grave, breve, scende di tono mentre la struttura cede.
  let turn = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    turn += (2 * Math.PI * (62 + 110 * Math.exp(-t / 0.03))) / RATE;
    out[i] = Math.sin(turn) * Math.min(1, t / 0.002) * Math.exp(-t / (rail ? 0.06 : 0.085));
  }
  for (const [hz, level, decay] of MODES[against]) {
    const step = (2 * Math.PI * hz * (0.97 + 0.06 * random())) / RATE;
    const phase = random() * 2 * Math.PI;
    for (let i = 0; i < n; i++) {
      const t = i / RATE;
      out[i]! += 0.5 * level * Math.sin(step * i + phase) * Math.min(1, t / 0.001) * Math.exp(-t / decay);
    }
  }
  // Schianti fitti all'inizio e poi radi: bulloni e paletti da una parte, plastica e vetri dall'altra.
  const bright = resonator(rail ? 2600 : 1900, rail ? 1.4 : 0.8);
  const spread = rail ? 0.09 : 0.06;
  let crackle = 0;
  const fall = Math.exp(-1 / (RATE * (rail ? 0.004 : 0.0025)));
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    if (random() < (rail ? 0.012 : 0.03) * Math.exp(-t / spread)) crackle += random() * Math.exp(-t / (spread * 2));
    out[i]! += 2.2 * bright(crackle * (random() * 2 - 1));
    crackle *= fall;
  }
  const tail = Math.round(0.03 * RATE);
  for (let i = 0; i < tail; i++) out[n - 1 - i]! *= i / tail;
  return peak(out.map((v) => Math.tanh(0.9 * v)), 0.9);
}

/** Fiancata che gratta lungo il guardrail: attrito a scatti sulla lamiera. Si ripete senza giunta. */
export function scrape(): Float32Array {
  const random = randomFrom(41);
  const n = RATE * 2;
  const out = new Float32Array(n);
  const hiss = Float32Array.from({ length: n }, () => random() * 2 - 1);
  const grip = Float32Array.from({ length: 180 }, () => 0.35 + 0.65 * random());
  const sheet = ([[740, 5, 1], [1310, 7, 0.9], [2240, 6, 0.8], [3650, 4, 0.5]] as const).map(([hz, q, level]) => ({ ring: resonator(hz, q), level }));
  // Due passate: la prima porta a regime i filtri, la seconda resta.
  for (let i = 0; i < 2 * n; i++) {
    const j = i % n;
    const at = (j / n) * grip.length;
    const k = Math.floor(at);
    const mix = grip[k]! + (grip[(k + 1) % grip.length]! - grip[k]!) * (at - k);
    let y = 0;
    for (const { ring, level } of sheet) y += level * ring(hiss[j]! * mix);
    if (i >= n) out[j] = y;
  }
  return peak(out, 0.8);
}
