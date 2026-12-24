import data from '../data/passi/spluga.json';
import { survey } from './survey';

/** Lo Spluga vero, versante grigionese: dieci tornanti impilati uno sull'altro, poi altri cinque prima del confine. */
export const SPLUGA = survey('Spluga', data, { halfWidth: 4.5, agility: 8 });
