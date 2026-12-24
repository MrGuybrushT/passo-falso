import data from '../data/passi/lucomagno.json';
import { survey } from './survey';

/** Il Lucomagno vero, sul versante ticinese sopra Olivone: largo, tutto asfalto, curvoni veloci e quattro tornanti nel mezzo. */
export const LUCOMAGNO = survey('Lucomagno', data, { halfWidth: 5, agility: 8 });
