import { boostTarget } from '../ui/dash';
import type { CarState } from '../sim/car';
import { clamp } from '../sim/math';
import { HIT_FILES, knock, type Force, type Obstacle } from './hits';
import { RATE, engineLoop, failingTurbine, popoff, regimes, scrape } from './synth';
import { voiceOf } from './voices';

/** Lo stesso motore a un certo regime, in tiro e in rilascio. */
export interface Layer {
  rpm: number;
  load: Float32Array;
  coast: Float32Array;
}

/** Stato della turbina: pressione rispetto a quella sana, quanto sta cedendo, se è già morta. */
export interface Turbine {
  spool: number;
  whistle: number;
  dead: boolean;
}

const HEALTHY: Turbine = { spool: 1, whistle: 0, dead: false };

interface Playing {
  rpm: number;
  sources: [AudioBufferSourceNode, AudioBufferSourceNode];
  gains: [GainNode, GainNode];
}

/** Sotto questa pressione, in bar, la valvola non ha niente da sfogare. */
const POP_FROM = 0.25;

/** Volume dello striscio a piena velocità. */
const SCRAPE = 0.5;

/** Motore, turbina, gomme e urti, mescolati (ADR 0010). I timbri sono calcolati in `synth.ts`; solo i colpi sono registrati. */
export class EngineAudio {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private engine!: GainNode;
  private tyres!: GainNode;
  private noise!: AudioBuffer;
  private playing: Playing[] = [];
  private readonly cache = new Map<string, Layer[]>();

  private stage = 0;
  /** Pressione, come sul manometro, e giri della girante, che dopo il rilascio calano con calma. */
  private boost = 0;
  private shaft = 0;
  private popAt = 0;
  private lastTime = 0;
  private hissBand!: BiquadFilterNode;
  private hissEdge!: BiquadFilterNode;
  private hiss!: GainNode;
  private rush!: GainNode;
  private failing!: AudioBufferSourceNode;
  private failingGain!: GainNode;
  private pops: (AudioBuffer | null)[] = [];

  private readonly crashes = new Map<string, AudioBuffer>();
  private lastHit: GainNode | null = null;
  private hitAt = -1;
  private hitStrength = 0;
  private scraper!: AudioBufferSourceNode;
  private scraping!: GainNode;
  private scrapeUntil = 0;

  /** Va chiamato da un gesto dell'utente: i browser bloccano l'audio automatico. */
  start(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = this.gain(0, ctx.destination);
    this.engine = this.gain(1, this.master);
    this.noise = this.buffer(Float32Array.from({ length: ctx.sampleRate * 2 }, () => Math.random() * 2 - 1), ctx.sampleRate);

    this.tyres = this.gain(0, this.master);
    this.loop(this.noise).connect(this.filter('bandpass', 1150, 5)).connect(this.tyres);

    // Sibilo sano: aria, non una nota. Una banda stretta che sale con la girante e il fruscio dell'aspirazione.
    this.hiss = this.gain(0, this.master);
    this.hissBand = this.filter('bandpass', 3000, 14);
    this.hissEdge = this.filter('bandpass', 4500, 5);
    const air = this.loop(this.noise);
    air.connect(this.hissBand).connect(this.hiss);
    air.connect(this.hissEdge).connect(this.gain(0.2, this.hiss));
    this.rush = this.gain(0, this.master);
    air.connect(this.filter('bandpass', 1500, 0.6)).connect(this.rush);

    this.failingGain = this.gain(0, this.master);
    this.failing = this.loop(this.buffer(failingTurbine()));
    this.failing.connect(this.failingGain);
    this.pops = [null, ...[1, 2, 3].map((stage) => this.buffer(popoff(stage)))];

    for (const against of ['rail', 'car'] as const) for (const force of ['soft', 'hard'] as const) void this.load(against, force);
    this.scraping = this.gain(0, this.master);
    this.scraper = this.loop(this.buffer(scrape()));
    this.scraper.connect(this.scraping);
  }

  /** Monta il motore di un'auto e la sua turbina: 0 aspirato, poi uno stadio per misura. */
  fit(car: string, redline: number, turboStage: number): void {
    const key = `${car} ${redline}`;
    let layers = this.cache.get(key);
    if (!layers) {
      const voice = voiceOf(car);
      layers = regimes(redline).map((wanted) => {
        const load = engineLoop(voice, wanted, true);
        return { rpm: load.rpm, load: load.data, coast: engineLoop(voice, wanted, false).data };
      });
      this.cache.set(key, layers);
    }
    this.mount(layers);
    this.stage = turboStage;
    this.boost = this.shaft = 0;
  }

  /** Tutti i regimi partono insieme e a velocità proporzionali: gli scoppi restano allineati in dissolvenza. */
  mount(layers: Layer[]): void {
    if (!this.ctx) return;
    for (const old of this.playing) {
      old.sources.forEach((s) => s.stop());
      old.gains.forEach((g) => g.disconnect());
    }
    const when = this.ctx.currentTime + 0.05;
    this.playing = layers.map(({ rpm, load, coast }) => {
      const gains: Playing['gains'] = [this.gain(0, this.engine), this.gain(0, this.engine)];
      const voice = (data: Float32Array, out: GainNode): AudioBufferSourceNode => {
        const source = this.loop(this.buffer(data), when);
        source.playbackRate.value = 1000 / rpm;
        source.connect(out);
        return source;
      };
      return { rpm, gains, sources: [voice(load, gains[0]), voice(coast, gains[1])] };
    });
  }

  /** `slip` sono i giri a vuoto della frizione, da 0 a 1. */
  update(c: CarState, throttle: number, active: boolean, turbine: Turbine = HEALTHY, slip = 0): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const dt = clamp(t - this.lastTime, 0, 0.1);
    this.lastTime = t;
    this.master.gain.setTargetAtTime(active ? 0.7 : 0, t, 0.08);
    const rpm = c.rpm * (1 + 0.22 * slip);
    // In cambiata il gas è chiuso anche se il pedale è giù.
    const gas = c.shiftTimer > 0 ? 0 : throttle;
    this.updateEngine(rpm, gas, t);
    this.updateTurbine(rpm, gas, active, turbine, t, dt);
    this.tyres.gain.setTargetAtTime(clamp(c.slide, 0, 1) * 0.8, t, 0.05);
    if (t > this.scrapeUntil) this.scraping.gain.setTargetAtTime(0, t, 0.05);
  }

  private updateEngine(rpm: number, gas: number, t: number): void {
    const { playing } = this;
    const top = playing[playing.length - 1]?.rpm ?? 1;
    const loud = 0.42 + 0.5 * clamp(rpm / top, 0, 1);
    const load = Math.sin((gas * Math.PI) / 2) * loud;
    const coast = Math.cos((gas * Math.PI) / 2) * loud * 0.55;
    playing.forEach((layer, i) => {
      const below = playing[i - 1]?.rpm ?? 0;
      const above = playing[i + 1]?.rpm ?? Infinity;
      let x = 1;
      if (rpm < layer.rpm && i > 0) x = Math.log(rpm / below) / Math.log(layer.rpm / below);
      else if (rpm > layer.rpm && above < Infinity) x = Math.log(above / rpm) / Math.log(above / layer.rpm);
      const mix = Math.sin((clamp(x, 0, 1) * Math.PI) / 2);
      layer.gains[0].gain.setTargetAtTime(mix * load, t, 0.03);
      layer.gains[1].gain.setTargetAtTime(mix * coast, t, 0.03);
      layer.sources.forEach((s) => s.playbackRate.setTargetAtTime(rpm / layer.rpm, t, 0.03));
    });
  }

  private updateTurbine(rpm: number, gas: number, active: boolean, turbine: Turbine, t: number, dt: number): void {
    const fitted = this.stage > 0 && !turbine.dead;
    const bar = fitted ? Math.max(0, boostTarget(this.stage, rpm, gas)) * turbine.spool : 0;
    if (active && bar === 0 && this.boost > POP_FROM && t > this.popAt) {
      this.pop(this.boost / 1.25);
      this.popAt = t + 0.3;
      this.boost = 0;
    }
    this.boost += (bar - this.boost) * (1 - Math.exp(-dt / (bar > this.boost ? 0.25 : 0.06)));
    this.shaft += (bar - this.shaft) * (1 - Math.exp(-dt / (bar > this.shaft ? 0.35 : 0.8)));
    const spin = clamp(this.shaft / 1.25, 0, 1);
    const sound = 1 - 0.8 * turbine.whistle;
    // Più grande è la girante, più gira piano e più il soffio è scuro.
    const pitch = (2700 + 5200 * Math.sqrt(spin)) * (1.12 - 0.1 * this.stage);
    this.hissBand.frequency.setTargetAtTime(pitch, t, 0.05);
    this.hissEdge.frequency.setTargetAtTime(Math.min(pitch * 1.5, 12000), t, 0.05);
    this.hiss.gain.setTargetAtTime(fitted ? spin * (0.3 + 0.7 * gas) * 0.24 * sound : 0, t, 0.04);
    this.rush.gain.setTargetAtTime(fitted ? spin * gas * 0.05 : 0, t, 0.06);
    this.failing.playbackRate.setTargetAtTime(0.65 + 0.55 * Math.sqrt(spin), t, 0.08);
    this.failingGain.gain.setTargetAtTime(fitted ? turbine.whistle * (0.12 + 0.5 * Math.sqrt(spin)) : 0, t, 0.08);
  }

  private pop(strength: number): void {
    const source = this.ctx!.createBufferSource();
    source.buffer = this.pops[clamp(this.stage, 1, 3)]!;
    // Mai due volte identica: varia poco, ma l'orecchio se ne accorge.
    source.playbackRate.value = 0.94 + 0.12 * Math.random();
    source.connect(this.gain(0.2 + 0.4 * clamp(strength, 0, 1), this.master));
    source.start();
  }

  silence(): void {
    if (this.ctx) this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
  }

  /** Un contatto, da chiamare a ogni passo in cui c'è: `strength` è la velocità d'urto in m/s, `speed` quella dell'auto. */
  touch(strength: number, against: Obstacle, speed: number): void {
    if (!this.ctx || strength <= 0) return;
    const t = this.ctx.currentTime;
    if (against === 'rail') {
      this.scrapeUntil = t + 0.12;
      this.scraping.gain.setTargetAtTime(SCRAPE * clamp(speed / 22, 0, 1), t, 0.02);
      this.scraper.playbackRate.setTargetAtTime(0.75 + 0.4 * clamp(speed / 40, 0, 1), t, 0.05);
    }
    // Un urto dura più passi: conta come nuovo solo dopo un attimo, o se è ben più forte.
    const hit = knock(strength);
    if (!hit || (t < this.hitAt + 0.16 && strength < this.hitStrength * 1.5)) return;
    const buffer = this.crashes.get(against + hit.force);
    if (!buffer) return;
    this.hitAt = t;
    this.hitStrength = strength;
    // Un colpo nuovo copre la coda del precedente, invece di sommarsi.
    this.lastHit?.gain.setTargetAtTime(0, t, 0.03);
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    // Mai due volte identico.
    source.playbackRate.value = 0.96 + 0.08 * Math.random();
    this.lastHit = this.gain(hit.gain, this.master);
    source.connect(this.lastHit);
    source.start();
  }

  /** Se un file non arriva, quel colpo resta muto e il gioco va avanti. */
  private async load(against: Obstacle, force: Force): Promise<void> {
    try {
      const file = await fetch(HIT_FILES[against][force]);
      this.crashes.set(against + force, await this.ctx!.decodeAudioData(await file.arrayBuffer()));
    } catch (error) {
      console.warn('Suono degli urti non caricato', error);
    }
  }

  private gain(value: number, to: AudioNode): GainNode {
    const g = this.ctx!.createGain();
    g.gain.value = value;
    g.connect(to);
    return g;
  }

  private filter(type: BiquadFilterType, hz: number, q: number): BiquadFilterNode {
    const f = this.ctx!.createBiquadFilter();
    f.type = type;
    f.frequency.value = hz;
    f.Q.value = q;
    return f;
  }

  private buffer(data: Float32Array, rate = RATE): AudioBuffer {
    const b = this.ctx!.createBuffer(1, data.length, rate);
    b.getChannelData(0).set(data);
    return b;
  }

  private loop(buffer: AudioBuffer, when = 0): AudioBufferSourceNode {
    const s = this.ctx!.createBufferSource();
    s.buffer = buffer;
    s.loop = true;
    s.start(when);
    return s;
  }
}
