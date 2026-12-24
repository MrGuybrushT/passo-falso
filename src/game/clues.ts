/** Un indizio sullo zio: ogni boss battuto ne lascia uno. Si appendono al muro del garage. */
export interface Clue {
  /** Id del boss che lo lascia. */
  boss: string;
  name: string;
  text: string;
}

export const CLUES: readonly Clue[] = [
  { boss: 'postina', name: 'Cartolina tornata indietro', text: 'Per tuo zio. Sul timbro non c\'è scritto «sconosciuto»: c\'è scritto «trasferito». Quindi qualcuno sa dove.' },
  { boss: 'frontaliere', name: 'Scontrino della dogana', text: '«Un motore usato, avvolto in una coperta.» Firmato da tuo zio. Allora quello che hai sotto il cofano non è il suo.' },
  { boss: 'notaia', name: 'L\'ipoteca del garage', text: 'La data è quella del giorno dopo la gara. Chi sparisce, di solito, non passa prima dal notaio.' },
  { boss: 'spalaneve', name: 'Registro della neve', text: 'Gennaio, passo chiuso: tracce di gomme in salita. Stessa misura della tua Falena, che però era qui sotto un telo.' },
  { boss: 'cantoniere', name: 'La foto nel cruscotto', text: 'Due auto, una sbarra e una data che non torna: è di tre anni dopo.' },
  { boss: 'astronoma', name: 'Lastra a lunga posa', text: 'Una scia di fari sul passo. Sempre di giovedì, sempre verso mezzanotte.' },
  { boss: 'nonna', name: 'Vasetto di miele, vuoto', text: '«Me lo porta uno educato, che guida troppo. Somiglia a te, ma mangia di più.»' },
  { boss: 'zio', name: 'Lo specchietto', text: 'Quello della Falena, di quella notte. «Adesso è tuo. Non guardarlo.»' },
];

/** Gli indizi già sul muro, in ordine di storia. */
export const cluesOf = (beaten: readonly string[]): Clue[] => CLUES.filter((c) => beaten.includes(c.boss));
