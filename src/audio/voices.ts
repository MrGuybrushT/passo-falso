/** Carattere sonoro di ogni motore. Le fasi sono frazioni di ciclo, cioè di due giri dell'albero. */
export interface Voice {
  /** Istante di ogni scoppio, da 0 a 1. */
  firing: number[];
  /** Collettore in cui scarica ogni cilindro. */
  bank: number[];
  /** Ritardo di ogni ramo dello scarico, in millisecondi: rami diseguali fanno borbottare. */
  header: number[];
  /** Andata e ritorno dell'onda in ogni collettore, in millisecondi: più è lunga, più il tono è grave. */
  pipe: number[];
  /** Quanto si sente ogni collettore. */
  level: number[];
  /** Taglio del silenziatore, in Hz. */
  muffler: number;
  /** Risonanza dell'aspirazione, in Hz, e quanto si sente nell'abitacolo. */
  intake: number;
  breath: number;
  /** Irregolarità fra uno scoppio e l'altro. */
  rough: number;
}

const even = (n: number): number[] => Array.from({ length: n }, (_, i) => i / n);

const FOUR: Voice = {
  firing: even(4), bank: [0, 0, 0, 0], header: [0, 0.35, 0.1, 0.45], pipe: [9.5], level: [1],
  muffler: 1300, intake: 260, breath: 0.5, rough: 0.05,
};

export const VOICES: Record<string, Voice> = {
  zanzara: { ...FOUR, firing: even(3), bank: [0, 0, 0], header: [0, 0.5, 0.2], pipe: [7.5], muffler: 1500, intake: 330, breath: 0.7, rough: 0.09 },
  falena: { ...FOUR, breath: 0.6, muffler: 1450 },
  grillo: { ...FOUR, pipe: [11.5], muffler: 1050, intake: 220, breath: 0.35 },
  // Il motore è dietro la schiena: l'aspirazione copre lo scarico.
  libellula: { ...FOUR, pipe: [6.5], muffler: 1700, intake: 390, breath: 0.95 },
  vedova: { firing: even(6), bank: [0, 1, 0, 1, 0, 1], header: [0, 0, 0.25, 0.25, 0.1, 0.1], pipe: [10.5, 11.3], level: [1, 0.85], muffler: 1350, intake: 240, breath: 0.45, rough: 0.035 },
  // Quattro cilindri contrapposti con due rami lunghi: arrivano a coppie zoppe.
  tarantola: { firing: even(4), bank: [0, 0, 0, 0], header: [0, 0.2, 3.4, 3.1], pipe: [13], level: [1], muffler: 1050, intake: 210, breath: 0.35, rough: 0.07 },
  // Otto a V incrociato: ogni bancata scoppia a intervalli irregolari.
  gufo: { firing: even(8), bank: [0, 1, 1, 0, 1, 0, 0, 1], header: [0, 0.3, 0.1, 0.4, 0, 0.3, 0.1, 0.4], pipe: [12, 13.4], level: [1, 0.6], muffler: 1150, intake: 190, breath: 0.35, rough: 0.05 },
  cervo: { firing: even(6), bank: [0, 1, 0, 1, 0, 1], header: [0, 0.4, 0.7, 0.2, 0.3, 0.8], pipe: [6.8, 7.6], level: [1, 0.7], muffler: 1650, intake: 300, breath: 0.55, rough: 0.05 },
};

export const voiceOf = (car: string): Voice => VOICES[car] ?? FOUR;
