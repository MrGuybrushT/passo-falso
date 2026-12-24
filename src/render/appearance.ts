import { carById } from '../game/catalog';
import type { Opponent } from '../game/day';
import { kitOf, type Rival } from '../game/story';
import { trophyById } from '../game/trophies';
import { tuned } from '../game/tuning';
import type { Appearance } from './carModel';

/**
 * L'auto di un rivale come si presenta al via: upgrade montati, kit per i boss e, bene in vista, i pezzi che ci ha preso.
 * Quelli sono solo da vedere: la gara usa sempre i suoi parametri.
 */
export const rivalAppearance = (r: Rival, taken: readonly string[] = []): Appearance => ({
  spec: tuned(carById(r.car), r.tuning), look: r.look, kit: kitOf(r),
  tuning: taken.reduce((t, id) => ({ ...t, [trophyById(id).slot]: id }), r.tuning),
});

export const opponentAppearance = (o: Opponent): Appearance => ({ spec: tuned(carById(o.car), o.tuning), look: o.look, tuning: o.tuning });
