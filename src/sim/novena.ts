import data from '../data/passi/novena.json';
import { survey } from './survey';

/** La Novena vera, versante ticinese da duemila metri quasi fino al passo: lunghi tratti veloci fra un tornante e l'altro, poi quattro tornanti di fila. */
export const NOVENA = survey('Novena', data, { halfWidth: 5, agility: 8 });
