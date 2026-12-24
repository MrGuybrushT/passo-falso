/** Il tempo della partita: ogni giorno ha una mezza di luce e una di buio. Passa solo quando lo decide il giocatore. */
export interface Calendar {
  day: number;
  night: boolean;
}

export const FIRST_DAY: Readonly<Calendar> = { day: 1, night: false };

export const nextMorning = (c: Calendar): Calendar => ({ day: c.day + 1, night: false });
/** Dal giorno alla sua notte, dalla notte al giorno dopo. Le sfide avanzate si perdono. */
export const turn = (c: Calendar): Calendar => (c.night ? nextMorning(c) : { ...c, night: true });

/** Titolo di chi finisce la storia entro tanti giorni. Soglie ricavate dalla campagna col pilota automatico. */
export const TITLES: readonly { within: number; name: string; note: string }[] = [
  { within: 9, name: 'Fantasma della Tremola', note: 'Ti hanno visto passare in pochi, e non ne vanno fieri.' },
  { within: 13, name: 'Padrone della notte', note: 'Il custode ha smesso di chiederti i documenti.' },
  { within: 20, name: 'Passista', note: 'Buon ritmo, poche soste, gomme finite.' },
  { within: 40, name: 'Pendolare', note: 'Su e giù ogni giorno, come chi ci lavora. Però arrivi sempre.' },
  { within: Infinity, name: 'Villeggiante', note: 'La storia può aspettare. Il garage, evidentemente, no.' },
];

export const titleFor = (days: number): (typeof TITLES)[number] => TITLES.find((t) => days <= t.within)!;
