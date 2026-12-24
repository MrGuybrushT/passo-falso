import { carById } from '../game/catalog';
import type { Opponent } from '../game/day';
import { kitOf, type Rival } from '../game/story';
import { tuned } from '../game/tuning';
import type { Appearance } from './carModel';

/** L'auto di un rivale come si presenta al via: upgrade montati e, per i boss, il kit. */
export const rivalAppearance = (r: Rival): Appearance => ({
  spec: tuned(carById(r.car), r.tuning), look: r.look, tuning: r.tuning, kit: kitOf(r),
});

export const opponentAppearance = (o: Opponent): Appearance => ({ spec: tuned(carById(o.car), o.tuning), look: o.look, tuning: o.tuning });
