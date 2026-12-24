import { WARN, faultsOf, type Fault, type Job, type Wear } from './wear';

/** Il preparatore dell'officina. Capisce i motori, e le persone abbastanza da non fidarsi. */
export const MECHANIC = 'Il Turbina';

const DEAD: Record<Fault, string> = {
  engine: 'Ho aperto il cofano e mi ha risposto l\'eco. Si rifà, tranquillo: ho visto di peggio, ma ripescato dal lago.',
  turbo: 'Le turbine bevono olio, non promesse. Questa è morta di sete, e io ci tenevo.',
  clutch: 'Quella non è più una frizione, è un\'opinione. Gas e freno insieme si danno solo in tribunale.',
  tyres: 'Sulla tela ci si dipinge, non ci si guida. Te ne monto quattro, così fanno amicizia.',
  brakes: 'Hai frenato col ferro. Dal fondovalle ti hanno scambiato per il treno.',
};
const TIRED: readonly [keyof Wear, string][] = [
  ['oil', 'Questo olio lo conosco: l\'ho cambiato io, quando avevi ancora i capelli in ordine. Rifacciamolo, costa meno di un motore.'],
  ['turbo', 'Lo senti il fischio? Non ti sta salutando. Un\'altra gara così e la raccogli col cucchiaio.'],
  ['engine', 'Il tagliando non è un consiglio. Se la temperatura sale alza il piede, poi torna qui e fai finta di avermi ascoltato.'],
  ['brakes', 'Pastiglie finite. In salita non te ne accorgi, in discesa te ne accorgi una volta sola.'],
  ['tyres', 'Gomme lisce come il tuo alibi. Se lo sterzo comincia a tremare, non è emozione.'],
  ['clutch', 'La frizione puzza e so anche perché: freno a mano e gas insieme. Funziona, eh. Però poi paghi me.'],
  ['alignment', 'Va dritta solo se la guardi di sbieco. Il guardrail ti saluta e chiede se torni.'],
];
const FINE = 'Tutto a posto. Se non trovo niente da fare mi offendo, quindi almeno lavala.';

/** Cosa dice vedendo l'auto: prima i morti, poi i moribondi. */
export function greeting(wear: Wear, turbine: boolean): string {
  const dead = faultsOf(wear).find((k) => k !== 'turbo' || turbine);
  if (dead) return DEAD[dead];
  return TIRED.find(([k]) => wear[k] < WARN[k] && (k !== 'turbo' || turbine))?.[1] ?? FINE;
}

export const PATCH_OFFER = 'Soldi non ne hai e si vede. Te la rimetto in piedi gratis, con quello che trovo in fondo ai cassetti. Però ci lavoro fino a domani: le gare rimaste oggi te le scordi.';
export const patchDone = (day: number): string => `Rappezzata con fil di ferro e bestemmie leggere. È già il giorno ${day}: non tirarla, o la ritrovi per strada a pezzi numerati.`;
export const TURBO_FITTED = 'Montata io, quindi soffia. Da oggi l\'olio è una religione: salta un cambio e te la riporto in un secchio.';

const DONE: Record<Job, string> = {
  oil: 'Olio nuovo. Quello vecchio l\'ho messo da parte: ci asfaltiamo il parcheggio.',
  service: 'Tagliando fatto. Adesso puoi tornare a ignorarmi per altri cento chilometri.',
  turbo: 'Turbina rifatta. Gira che sembra nuova, perché ora lo è.',
  clutch: 'Frizione nuova. Trattala come le uova, o almeno come una cosa tua.',
  tyres: 'Quattro gomme nuove. Quelle vecchie le ho date a mio nipote per l\'altalena: ha rifiutato.',
  brakes: 'Dischi e pastiglie nuovi. Il pedale di mezzo, se ti eri chiesto a cosa servisse.',
  alignment: 'Convergenza fatta. Ora va dove punti, quindi la colpa torna a essere tua.',
  wash: 'Lavata. Sotto c\'era un\'auto.',
  rebuild: 'Motore rifatto. Il vecchio l\'ho tenuto come fermaporta.',
};
export const jobDone = (job: Job): string => DONE[job];
