import type { Effect, Part } from './tuning';

/** Pezzo unico, vinto battendo un rivale. Non si compra, non si vende e va su qualsiasi auto, una alla volta. */
export interface Trophy {
  /** Lo stesso id del rivale che lo cede, o `CRATE`. */
  id: string;
  slot: Part;
  name: string;
  note: string;
  /** Stadio a cui somiglia: decide le forme che monta e le regolazioni che sblocca. */
  stage: 1 | 2 | 3;
  /** Colore che lo distingue sull'auto. */
  tint: string;
  effect: Effect;
}

export const TROPHIES: readonly Trophy[] = [
  { id: 'turista', slot: 'tyres', name: 'Gomme del noleggio', note: 'Mai trattate bene da nessuno. Si sono indurite nel carattere.', stage: 1, tint: '#d8322a', effect: { grip: 1.028 } },
  { id: 'locale', slot: 'suspension', name: 'Molle del trattore', note: 'Accorciate col flessibile da uno che la strada la sa a memoria.', stage: 2, tint: '#3f8f3a', effect: { cgHeight: 0.93, response: 1.08 } },
  { id: 'postina', slot: 'weight', name: 'Sacco vuoto', note: 'Consegnato tutto. Anche i sedili.', stage: 2, tint: '#d9a514', effect: { mass: 0.925 } },
  { id: 'fornaio', slot: 'exhaust', name: 'Canna fumaria', note: 'Tira come il forno alle quattro del mattino.', stage: 3, tint: '#c8682a', effect: { torque: 1.055, redline: 0.99 } },
  { id: 'infermiera', slot: 'brakes', name: 'Pinze sterili', note: 'Fermano l\'emorragia. E tutto il resto.', stage: 3, tint: '#f2f4f5', effect: { brake: 1.2, mass: 0.99 } },
  { id: 'frontaliere', slot: 'engine', name: 'Centralina della terza', note: 'Mappata da chi la terza l\'ha vista solo in foto: gira altissima.', stage: 2, tint: '#d8322a', effect: { torque: 1.07, redline: 1.08, lag: 1.04 } },
  { id: 'geometra', slot: 'suspension', name: 'Assetto in bolla', note: 'Tolleranza zero, con timbro e firma.', stage: 3, tint: '#f08a24', effect: { cgHeight: 0.85, response: 1.06 } },
  { id: 'assicuratrice', slot: 'tyres', name: 'Gomme kasko', note: 'Coprono tutto, tranne il dolo. Pesano come la polizza.', stage: 3, tint: '#8a55c8', effect: { grip: 1.07, mass: 1.025 } },
  { id: 'notaia', slot: 'turbo', name: 'Turbina registrata', note: 'Risponde subito, a norma di legge.', stage: 2, tint: '#d9a441', effect: { torque: 1.19 } },
  { id: 'maestro', slot: 'tyres', name: 'Gomme da slalom', note: 'Lamine affilate di fresco. Ginocchia non incluse.', stage: 2, tint: '#3f8fe0', effect: { grip: 1.055, response: 1.05 } },
  { id: 'doganiere', slot: 'weight', name: 'Doppio fondo', note: 'Quello che manca non è mai stato dichiarato.', stage: 3, tint: '#4f8f5a', effect: { mass: 0.885, cgHeight: 0.97 } },
  { id: 'spalaneve', slot: 'engine', name: 'Blocco della fresa', note: 'Coppia da spazzaneve, giri da spazzaneve.', stage: 3, tint: '#f08a24', effect: { torque: 1.23, redline: 0.94, lag: 0.88, mass: 1.015 } },
  { id: 'casellante', slot: 'brakes', name: 'Freni del casello', note: 'Si fermano tutti. Senza resto.', stage: 3, tint: '#8a55c8', effect: { brake: 1.28 } },
  { id: 'carrozziera', slot: 'weight', name: 'Scocca battuta a mano', note: 'Raddrizzata così tante volte che si è assottigliata.', stage: 3, tint: '#9aa4b0', effect: { mass: 0.86 } },
  { id: 'cantoniere', slot: 'turbo', name: 'Turbina del Cantoniere', note: 'Stava dietro lo specchietto di tuo zio. Adesso sta davanti a te.', stage: 3, tint: '#e8b23a', effect: { torque: 1.32, lag: 1.07 } },
  { id: 'pastora', slot: 'suspension', name: 'Molle di capra', note: 'Stanno in piedi su pendenze dove tu non parcheggeresti.', stage: 3, tint: '#3f8f3a', effect: { cgHeight: 0.88, response: 1.12 } },
  { id: 'affinatore', slot: 'exhaust', name: 'Paiolo di rame', note: 'Settanta litri di siero e un rombo che caglia il latte.', stage: 2, tint: '#c8682a', effect: { torque: 1.045, mass: 0.99 } },
  { id: 'astronoma', slot: 'engine', name: 'Motore a stella', note: 'Nel senso che di notte lo si vede da lontano.', stage: 3, tint: '#8a7ce0', effect: { torque: 1.17, redline: 1.05 } },
  { id: 'campanaro', slot: 'exhaust', name: 'Campana del dieci', note: 'Suona le ore. Tutte insieme.', stage: 3, tint: '#d9a441', effect: { torque: 1.075, mass: 1.01 } },
  { id: 'maestra', slot: 'brakes', name: 'Freni da nota sul diario', note: 'Un richiamo solo e si sta fermi.', stage: 2, tint: '#d8322a', effect: { brake: 1.16, mass: 0.98 } },
  { id: 'nonna', slot: 'weight', name: 'Dieta della Nonna', note: 'Unica al mondo che toglie peso. Ha tolto i sedili, non le lasagne.', stage: 3, tint: '#e88aa8', effect: { mass: 0.845, cgHeight: 1.02 } },
  { id: 'apicoltore', slot: 'turbo', name: 'Turbina delle api', note: 'Ronza a lungo prima di pungere. Poi punge.', stage: 3, tint: '#e8b23a', effect: { torque: 1.38, lag: 0.86 } },
  { id: 'becchina', slot: 'tyres', name: 'Gomme eterne', note: 'Riposano in pace, ma tengono.', stage: 3, tint: '#5a5f68', effect: { grip: 1.08, response: 0.97, mass: 1.02 } },
  { id: 'zio', slot: 'engine', name: 'Il motore che mancava', note: 'Quello vero della Falena. Lo aveva in cantina, avvolto in una coperta.', stage: 3, tint: '#f2f4f5', effect: { torque: 1.21, lag: 1.05 } },
  { id: 'cassa', slot: 'exhaust', name: 'Scarico del giovedì', note: 'Lo zio lo montava una sera a settimana. I vicini sapevano quale.', stage: 3, tint: '#9fd4e6', effect: { torque: 1.08, mass: 0.985 } },
];

/** Il pezzo nella cassa dello zio: arriva pagando il garage, non battendo qualcuno, e non finisce mai in palio. */
export const CRATE = 'cassa';

export const isTrophy = (id: unknown): id is string => TROPHIES.some((t) => t.id === id);

export function trophyById(id: string): Trophy {
  const t = TROPHIES.find((x) => x.id === id);
  if (!t) throw new Error(`Trofeo sconosciuto: ${id}`);
  return t;
}
