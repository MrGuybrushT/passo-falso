import type { Save } from './save';

/** Il garage è ipotecato: si riscatta a rate, senza scadenza né interessi. Ogni rata sblocca qualcosa. */
export interface Rate {
  price: number;
  name: string;
  text: string;
}

export const RATES: readonly Rate[] = [
  { price: 2000, name: 'La luce', text: 'Neon veri in garage, e il computer mostra le auto usate.' },
  { price: 5000, name: 'Il ponte', text: 'Riparazioni, tagliandi e carrozzeria a metà prezzo.' },
  { price: 9000, name: 'La cabina', text: 'Colori che il Turbina teneva per sé.' },
  { price: 16000, name: 'Il retrobottega', text: 'La cassa dello zio, mai aperta. Dentro c\'è un pezzo unico.' },
  { price: 28000, name: 'L\'atto', text: 'Il garage è tuo. Il Banchiere smette di salutare.' },
];

type Unlock = 'light' | 'lift' | 'booth' | 'crate' | 'deed';
const AFTER: Record<Unlock, number> = { light: 1, lift: 2, booth: 3, crate: 4, deed: 5 };
/** Cosa si può già usare, in base alle rate pagate. */
export const unlocked = (s: Save, what: Unlock): boolean => s.rates >= AFTER[what];

export const BANKER = 'Il Banchiere';
const RECEIPTS = [
  'Rata uno ricevuta. Peccato, mi ero già scelto le tende.',
  'Rata due. Il ponte regge due auto, o un\'auto e il suo mutuo.',
  'Rata tre. Verniciate pure: tanto, se torna mio, lo rifaccio in cartongesso.',
  'Rata quattro. La cassa era qui da prima di me. Non l\'ho aperta: ho solo provato.',
  'Rata cinque. Ecco l\'atto. Se trova la penna, me la restituisca.',
] as const;
/** Cosa dice il Banchiere incassando la rata appena pagata. */
export const receipt = (rates: number): string => RECEIPTS[rates - 1]!;

export interface Mail {
  from: string;
  text: string;
}

/** Messaggi al computer, dal più vecchio. Dipendono solo dai progressi: si salva soltanto quanti se ne sono già visti. */
export function mailbox(s: Save): Mail[] {
  const beaten = (id: string): boolean => s.beaten.includes(id);
  const all: [boolean, string, string][] = [
    [true, BANKER, 'Nessuna fretta per le rate. Passo solo a guardare il garage. Ogni giorno.'],
    [true, 'Il Turbina', 'Ordina quando vuoi, consegno subito: abito nel cassone del furgone. L\'olio e le gomme sono sempre sullo scaffale.'],
    [true, 'Tua madre', 'Hai mangiato? E se vedi tuo zio, digli che il servizio di piatti lo rivoglio.'],
    [beaten('turista'), 'Il Turista', 'Il noleggio chiede delle gomme. Io ho detto che erano così.'],
    [beaten('postina'), 'La Postina', 'A piedi si vedono un sacco di cose. Per esempio, chi non ha mai cambiato indirizzo davvero.'],
    [beaten('postina'), 'Il Turbina', 'Adesso che hai battuto la Postina, i pezzi seri me li fanno arrivare. Li trovi nel listino, secondo stadio.'],
    [s.rates >= 1, 'Il Turbina', 'Con la luce accesa ho visto il garage per la prima volta. Rispegnila.'],
    [beaten('frontaliere'), 'Il Frontaliere', 'Senza il tetto ho preso il sole in coda. Mi hanno fermato: non mi riconoscevano.'],
    [s.rates >= 2, BANKER, 'Vedo che paga. È una cosa rara, da queste parti e in quella famiglia.'],
    [beaten('notaia'), 'Il Turbina', 'La Notaia ha firmato, quindi posso venderti anche il terzo stadio. Prima era «roba da gara». Adesso è roba da te.'],
    [beaten('spalaneve'), 'Tua madre', 'Al bar dicono che vai forte. Lo dicevano anche di lui, e guarda. Metti la maglia.'],
    [s.rates >= 4, 'Il Turbina', 'La cassa del retrobottega era chiusa con un nodo da marinaio. Tuo zio il mare non l\'ha mai visto.'],
    [beaten('cantoniere'), 'Il Cantoniere', 'La chiave apre anche il Lucomagno. Mi ero scordato di dirlo. Mi ero scordato anche di altre cose.'],
    [beaten('astronoma'), 'L\'Astronoma', 'Giovedì il cielo è limpido. Lo dico così, senza un motivo.'],
    [s.rates >= 5, 'Tua madre', 'Il garage è nostro? Allora quel servizio di piatti cercalo lì dentro.'],
    [beaten('nonna'), 'La Nonna', 'La teglia va restituita. Lavata. E non dalla parte di chi l\'ha solo sciacquata.'],
    [beaten('zio'), 'Lo Zio', 'Ho chiamato tua madre. Ha parlato lei. Quaranta minuti sui piatti.'],
  ];
  return all.filter(([on]) => on).map(([, from, text]) => ({ from, text }));
}

const WAKE: readonly string[] = [
  'Ancora qui. Tu o io, uno dei due dovrebbe dormire.',
  'Ti ho tolto un tornante dalla marmitta. Era il nono, credo.',
  'Il caffè è quello di ieri. L\'olio pure, ma quello è meglio cambiarlo.',
  'Hai parcheggiato dritto. Mi sono preoccupato.',
  'Ha chiamato il guardrail. Vuole il tuo nome completo.',
  'Dormi in garage da una settimana. Le gomme cominciano ad avere un\'opinione.',
];
/** Il buongiorno del Turbina. */
export const wakeUp = (day: number): string =>
  day === 2 ? 'Sei tornato intero. Peccato, avevo già fatto il preventivo.' : WAKE[day % WAKE.length]!;

export const INTRO: readonly { scene: 'past' | 'outside' | 'garage'; text: string }[] = [
  { scene: 'past', text: 'La Tremola, una notte di tanti anni fa. L\'auto bianca davanti è quella di tuo zio. Poi lui guarda lo specchietto.' },
  { scene: 'outside', text: 'Ha perso la gara. Il giorno dopo non c\'era più. Di lui sono rimasti un garage e un debito col Banchiere.' },
  { scene: 'garage', text: 'Tua madre ti dà due chiavi. «Una è della sua Falena. L\'altra è del garage, finché ce lo lasciano.»' },
  { scene: 'garage', text: 'Il Turbina: «Preparavo le auto a tuo zio. Adesso le preparo a te, che paghi peggio. Di giorno corri per i soldi. Di notte corri per le risposte.»' },
];
