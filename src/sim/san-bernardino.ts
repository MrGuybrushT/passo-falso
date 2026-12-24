import data from '../data/passi/sanbernardino.json';
import { survey } from './survey';

/** Il San Bernardino vero, versante mesolcinese sopra il paese: stretto, venti tornanti a grappoli e un solo rettilineo per riprendere fiato. */
export const SAN_BERNARDINO = survey('San Bernardino', data, { halfWidth: 4.5, agility: 8 });
