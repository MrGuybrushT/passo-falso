/** Il tempo della partita: ogni giorno ha una mezza di luce e una di buio, con poche gare ciascuna. */
export interface Calendar {
  day: number;
  night: boolean;
  /** Gare ancora da correre prima di dover passare oltre. */
  left: number;
}

/** Gare di giorno, e altrettante di notte. */
export const RACES = 3;

export const FIRST_DAY: Readonly<Calendar> = { day: 1, night: false, left: RACES };

export const nextMorning = (c: Calendar): Calendar => ({ day: c.day + 1, night: false, left: RACES });
/** Dal giorno alla sua notte, dalla notte al giorno dopo. Le gare avanzate si perdono. */
export const turn = (c: Calendar): Calendar => (c.night ? nextMorning(c) : { ...c, night: true, left: RACES });

/** Titolo di chi finisce la storia entro tanti giorni. Soglie ricavate dalla campagna col pilota automatico. */
export const TITLES: readonly { within: number; name: string; note: string }[] = [
  { within: 8, name: 'Fantasma della Tremola', note: 'Ti hanno visto passare in pochi, e non ne vanno fieri.' },
  { within: 11, name: 'Padrone della notte', note: 'Il custode ha smesso di chiederti i documenti.' },
  { within: 18, name: 'Passista', note: 'Buon ritmo, poche soste, gomme finite.' },
  { within: 35, name: 'Pendolare', note: 'Su e giù ogni giorno, come chi ci lavora. Però arrivi sempre.' },
  { within: Infinity, name: 'Villeggiante', note: 'La storia può aspettare. Il garage, evidentemente, no.' },
];

export const titleFor = (days: number): (typeof TITLES)[number] => TITLES.find((t) => days <= t.within)!;
