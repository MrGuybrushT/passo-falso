import carHard from '../assets/suoni/auto-forte.mp3';
import carSoft from '../assets/suoni/auto-leggero.mp3';
import railHard from '../assets/suoni/guardrail-forte.mp3';
import railSoft from '../assets/suoni/guardrail-leggero.mp3';
import { clamp } from '../sim/math';

/** Contro cosa si è sbattuto. */
export type Obstacle = 'rail' | 'car';
export type Force = 'soft' | 'hard';

/** Registrazioni vere, le uniche del gioco: fonti e licenza in `src/assets/suoni/FONTI.md`. */
export const HIT_FILES: Record<Obstacle, Record<Force, string>> = {
  rail: { soft: railSoft, hard: railHard },
  car: { soft: carSoft, hard: carHard },
};

/** Velocità d'urto, in m/s, da cui si sente un colpo oltre allo striscio. */
const KNOCK_FROM = 0.6;
/** Da qui in su si usa la registrazione forte. */
const HARD_FROM = 2.5;

const loudness = (strength: number): number => 0.3 + 0.7 * Math.sqrt(clamp((strength - KNOCK_FROM) / 5, 0, 1));
/** Volume a cui è stata pareggiata ogni registrazione: quello di un urto a 1,5 e a 5 m/s. */
const LEVEL: Record<Force, number> = { soft: loudness(1.5), hard: loudness(5) };

/** Quale registrazione suona per un urto, e quanto forte. null se è solo uno sfioramento. */
export function knock(strength: number): { force: Force; gain: number } | null {
  if (strength < KNOCK_FROM) return null;
  const force = strength < HARD_FROM ? 'soft' : 'hard';
  return { force, gain: loudness(strength) / LEVEL[force] };
}
