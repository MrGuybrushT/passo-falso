import type { CarSpec } from '../sim/car';

/**
 * Tempi di salita, calcolati una volta per configurazione in un worker: il garage non si ferma mai.
 * `peek` risponde subito con ciò che sa e, se manca, mette in coda il calcolo.
 */
export class Ratings {
  private readonly times = new Map<string, number>();
  private readonly pending = new Set<string>();
  private readonly worker = new Worker(new URL('./rating.worker.ts', import.meta.url), { type: 'module' });

  constructor(onReady: () => void) {
    this.worker.onmessage = ({ data }: MessageEvent<{ key: string; time: number }>) => {
      this.times.set(data.key, data.time);
      this.pending.delete(data.key);
      onReady();
    };
  }

  peek(spec: CarSpec): number | null {
    // La chiave sono i parametri stessi: due strade diverse per la stessa auto danno lo stesso tempo.
    const key = JSON.stringify(spec);
    const known = this.times.get(key);
    if (known !== undefined) return known;
    if (!this.pending.has(key)) {
      this.pending.add(key);
      this.worker.postMessage({ key, spec });
    }
    return null;
  }
}
