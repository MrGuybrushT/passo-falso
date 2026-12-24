import data from '../data/passi/tremola.json';
import { survey } from './survey';

/**
 * La Tremola vera: asse e quote di swisstopo, addolciti da `tools/passi` quanto basta per una carreggiata da gara.
 * Il pavé non è nei dati: il tratto è scelto da noi.
 */
export const TREMOLA = survey('Tremola', data, { halfWidth: 4.5, agility: 8, cobble: [8, 19] });
