import outside from '../assets/storia/fuori.webp';
import past from '../assets/storia/passato.webp';
import { titleFor } from '../game/calendar';
import { CATEGORIES, carById } from '../game/catalog';
import { cluesOf, CLUES } from '../game/clues';
import { COURSES } from '../game/courses';
import type { Cup } from '../game/cups';
import type { Opponent } from '../game/day';
import { DRIFT_TARGETS } from '../game/drift';
import type { RaceEvent } from '../game/events';
import { INTRO, RATES, unlocked, wakeUp } from '../game/home';
import { MECHANIC } from '../game/mechanic';
import { LINES, JURORS, PASSERS, TIMEKEEPERS, type Lines } from '../game/people';
import { activeCar, closeOpen, keepBest, looseParts, newSave, parseSave, passTime, resaleValue, sellCar, snapshot, specOf, type ClimbOutcome, type Dawn, type HeatOutcome, type Outcome, type OwnedCar, type Save } from '../game/save';
import { downloadSave } from '../game/storage';
import { CHAPTERS, chapterOf, rivalById, type Rival } from '../game/story';
import { trophyById } from '../game/trophies';
import { activeSettings } from '../game/tuning';
import { padName } from '../input/controls';
import type { Appearance } from '../render/carModel';
import { LEAD, type RaceState } from '../sim/race';
import { Bench, troubles, type BenchMode } from './bench';
import { Computer, unread } from './computer';
import { formatTime } from './hud';
import { beginScreen, button, classLine, classTag, closeMenu, credits, forward, inline, render, root, stats, topBar, when, type MenuHost } from './screen';
import { clueCard, corkboard } from './wall';
import { Yard } from './yard';

export { closeMenu, type MenuHost };

const KEYS = `
  <dl class="keys">
    <dt>Frecce o WASD</dt><dd>sterzo, gas, freno e retromarcia</dd>
    <dt>Spazio</dt><dd>freno a mano</dd>
    <dt>C</dt><dd>telecamera</dd>
    <dt>R</dt><dd>ricomincia, finché non si è partiti</dd>
    <dt>Esc</dt><dd>pausa</dd>
    <dt>N</dt><dd>nei menu, va avanti</dd>
    <dt>Gamepad</dt><dd>levetta sinistra, grilletti, A per il freno a mano. Nei menu Y va avanti</dd>
  </dl>`;

const dayCount = (n: number): string => (n === 1 ? '1 giorno' : `${n} giorni`);

/** Quale controller vede il browser. La riga e i tasti suggeriti si aggiornano da soli quando se ne collega uno. */
const padLine = (): string => {
  const name = padName();
  return name ? `Controller: ${name.replace(/[<>&]/g, '')}` : 'Nessun controller rilevato: collegalo e premi un tasto.';
};
const hintKeys = (): void => {
  root.classList.toggle('padded', padName() !== null);
  const line = root.querySelector('#pad');
  if (line) line.textContent = padLine();
};
for (const event of ['gamepadconnected', 'gamepaddisconnected']) window.addEventListener(event, hintKeys);

export function showPause(onResume: () => void, onRestart: (() => void) | null, onQuit: () => void, quitLabel: string, note = ''): void {
  render(
    'pause',
    `<h1>Pausa</h1>${note && `<p class="trouble">${note}</p>`}<div class="row">${button('resume', 'Riprendi', { kind: 'primary' })}${onRestart ? button('restart', 'Ricomincia') : ''}${button('quit', quitLabel)}</div>${KEYS}`,
    { resume: onResume, ...(onRestart && { restart: onRestart }), quit: onQuit },
  );
}

type Result = NonNullable<RaceState['result']>;

/** Le frasi di chi si è incontrato, per nome. Chi corre una coppa non ne ha. */
const linesOf = (name: string): Lines | undefined => LINES[name] ?? [...TIMEKEEPERS, ...JURORS, ...PASSERS].find((p) => p.name === name)?.lines;

const trophyLine = (id: string): string => `<b class="trophy">${trophyById(id).name}</b>`;

export class Menu {
  private warning: string | null = null;
  /** L'avviso si mostra una volta sola. */
  private once = false;

  /** Voce in più nella schermata iniziale: la usa solo il banco prova. */
  extra: { label: string; open: () => void } | null = null;

  private readonly bench: Bench;
  private readonly computer: Computer;
  private readonly yard: Yard;

  constructor(private readonly host: MenuHost) {
    this.bench = new Bench(host, () => this.home(), (slot, stage) => this.computer.open('parts', `[data-act="order"][data-value="${slot}:${stage}"]`));
    this.computer = new Computer(host, () => this.home(), (slot, stage) => this.bench.openPart(slot, stage));
    this.yard = new Yard(host, {
      home: () => this.home(), care: () => this.workshop('care'), bench: () => this.workshop('parts'), cars: () => this.cars(), pass: () => this.pass(),
      mine: () => this.appearanceOf(activeCar(this.save)),
    });
    hintKeys();
  }

  warn(text: string | null, once = false): void {
    this.warning = text;
    this.once = once;
  }

  /** Da chiamare quando arrivano nuovi tempi di salita. */
  rated(): void {
    if (this.yard.waiting) this.lot();
  }

  private get save(): Save {
    return this.host.getSave();
  }

  /** Le schermate col pannello a sinistra: si riparte da un riquadro pulito. */
  private side(): void {
    this.host.frame('side');
    beginScreen();
  }

  private appearanceOf(c: OwnedCar): Appearance {
    return { spec: specOf(c), look: c.look, tuning: c.tuning, kit: c.kit, height: activeSettings(c.tuning, c.settings).height, clean: c.wear.clean, damage: c.damage };
  }

  /** Mette in garage un'auto del giocatore com'è adesso. */
  previewOwned(c: OwnedCar): void {
    this.host.preview(this.appearanceOf(c));
  }

  workshop(mode: BenchMode = 'parts', message = ''): void {
    this.bench.open(mode, message);
  }

  lot(selected?: string): void {
    this.yard.open(selected ?? null);
  }

  // --- Titolo e introduzione.

  title(): void {
    const s = this.save;
    this.host.frame('room');
    this.previewOwned(activeCar(s));
    // La classe serve appena si arriva al parcheggio: si comincia a calcolarla qui.
    this.host.rate(specOf(activeCar(s)));
    beginScreen();
    const score = s.finished !== null ? `<p>Storia finita in ${dayCount(s.finished)}: <b class="oro">${titleFor(s.finished).name}</b>. Il tuo record: ${dayCount(s.best!)}.</p>`
      : s.best !== null ? `<p>Record da battere: ${dayCount(s.best)}.</p>` : '';
    render('title', `<div class="picture" style="background-image:url(${past})"></div><div class="title"><h1>Passo<br>Falso</h1>
      ${this.warning ? '<p class="warning" role="alert"></p>' : ''}
      <p>${s.begun ? when(s) : 'Un garage ipotecato, uno zio sparito<br>e una strada chiusa di notte.'}</p>${score}
      ${forward(s.begun ? 'Continua' : 'Comincia')}
      <div class="row">${button('data', 'Comandi e dati')}${this.extra ? button('extra', this.extra.label) : ''}</div>
      <p class="dim small"><span id="pad">${padLine()}</span><br>Browser consigliato: Chrome.</p></div>`,
    { next: () => (s.begun ? this.home() : this.intro(0)), data: () => this.data(), extra: () => this.extra?.open() }, undefined, 'stage');
    const box = root.querySelector('.warning');
    if (box) box.textContent = this.warning;
    if (this.once) this.warn(null);
  }

  private intro(step: number): void {
    const { scene, text } = INTRO[step]!;
    const enter = (): void => { this.host.setSave({ ...this.save, begun: true }); this.home(); };
    const last = step === INTRO.length - 1;
    this.host.frame('room');
    this.previewOwned(activeCar(this.save));
    beginScreen();
    const picture = scene === 'garage' ? '' : `<div class="picture" style="background-image:url(${scene === 'past' ? past : outside})"></div>`;
    render('intro', `${picture}<div class="narration"><p>${text}</p><div class="act">${button('skip', 'Salta', { kind: 'back' })}${forward(last ? 'Entra in garage' : 'Avanti')}</div></div>`,
      { skip: enter, next: () => (last ? enter() : this.intro(step + 1)) }, undefined, 'stage');
  }

  // --- Il garage.

  home = (): void => {
    const s = this.save;
    const car = activeCar(s);
    this.host.frame('room');
    this.previewOwned(car);
    this.host.rate(specOf(car));
    beginScreen();
    const loose = looseParts(s, car).length;
    const ill = troubles(car).length > 0;
    const news = unread(s);
    const due = RATES[s.rates];
    const pin = (act: string, name: string, note: string, hot: boolean, at: string): string => `<button class="spot ${hot ? 'news' : ''}" data-act="${act}" style="${at}">${name}<small>${note}</small></button>`;
    render('home', `${topBar(s, 'Il garage')}<div class="frame">
        ${pin('car', carById(car.model).name, loose ? (loose === 1 ? 'Un pezzo da montare' : `${loose} pezzi da montare`) : ill ? 'Da riparare' : 'Monta, regola, ripara', loose > 0 || ill, 'left:77%;top:72%')}
        ${pin('computer', 'Computer', news ? (news === 1 ? 'Un messaggio nuovo' : `${news} messaggi nuovi`) : due && s.money >= due.price ? 'Puoi pagare una rata' : 'Pezzi, usato, banca', news > 0 || Boolean(due && s.money >= due.price), 'left:83%;top:30%')}
        ${pin('wall', 'Muro degli indizi', `${cluesOf(s.beaten).length} di ${CLUES.length}`, false, 'left:20.6%;top:46%')}
      </div><div class="foot"><div class="act">${button('title', 'Menu', { kind: 'back' })}${s.cars.length > 1 ? button('cars', `Cambia auto (${s.cars.length})`) : ''}${forward(s.calendar.night ? 'Al parcheggio, di notte' : 'Al parcheggio')}</div></div>`, {
      car: () => this.workshop(ill && !loose ? 'care' : 'parts'), computer: () => this.computer.open(), wall: () => this.wall(), title: () => this.title(), cars: () => this.cars(), next: () => this.lot(),
    }, undefined, 'stage');
  };

  private wall(): void {
    const s = this.save;
    const found = cluesOf(s.beaten);
    this.host.frame('room');
    beginScreen();
    render('wall', `${topBar(s, 'Il muro degli indizi')}${corkboard(found)}<div class="foot"><div class="act">${button('home', 'Indietro', { kind: 'back' })}<p class="dim">${found.length === CLUES.length ? 'Tutto torna. Anche lo zio.' : 'Ogni boss battuto lascia un indizio.'}</p></div></div>`,
      { home: this.home }, undefined, 'stage soft');
  }

  private header(title: string): string {
    return `<div class="bar">${button('home', 'Indietro', { kind: 'quiet back' })}${when(this.save)}<b class="money">${credits(this.save.money)}</b></div><h2>${title}</h2>`;
  }

  cars(selected = this.save.activeId, confirmSale = false): void {
    const s = this.save;
    const car = s.cars.find((c) => c.id === selected) ?? activeCar(s);
    this.side();
    this.previewOwned(car);
    const groups = CATEGORIES.map((cat) => {
      const mine = s.cars.filter((c) => carById(c.model).category === cat);
      if (mine.length === 0) return '';
      const rows = mine.map((c) => button('pick', `<span>${carById(c.model).name}</span><small>${[c.kit && 'Kit unico', troubles(c).length > 0 && 'Da riparare', c.id === s.activeId && 'In uso'].filter(Boolean).join(', ')} ${classTag(this.host, specOf(c))}</small>`, {
        value: String(c.id), kind: 'item', pressed: c.id === car.id,
      })).join('');
      return `<h3>${cat}</h3><div class="list">${rows}</div>`;
    }).join('');
    const active = car.id === s.activeId;
    const sale = s.cars.length === 1 ? '' : confirmSale
      ? button('sell', `Conferma: vendi per ${credits(resaleValue(car))}`, { kind: 'danger' })
      : button('ask', `Vendi per ${credits(resaleValue(car))}`);
    render(
      'cars',
      `${this.header('Le tue auto')}${groups}
       <div class="card dock"><p><b>${carById(car.model).name}</b><br><span class="dim">${carById(car.model).note}</span><br>${classLine(this.host, specOf(car))}</p>${stats(specOf(car))}
       ${car.kit ? `<p>Kit unico, ceduto da: ${rivalById(car.kit).name}.${confirmSale ? ' Se la vendi non torna più.' : ''}</p>` : ''}
       ${confirmSale ? '<p class="dim">I pezzi comprati vanno via con l\'auto, quelli unici tornano sullo scaffale.</p>' : ''}
       <div class="row">${active ? button('home', 'È già in uso', { kind: 'primary' }) : button('use', 'Prendi questa', { kind: 'primary' })}${sale}</div></div>`,
      {
        home: this.home,
        pick: (id) => this.cars(Number(id)),
        use: () => { this.host.setSave({ ...s, activeId: car.id }); this.home(); },
        ask: () => this.cars(car.id, true),
        sell: () => { this.host.setSave(sellCar(s, car.id)); this.cars(); },
      },
      confirmSale ? 'button.danger' : `button[data-act="pick"][data-value="${car.id}"]`,
    );
  }

  // --- Il tempo che passa.

  private pass(): void {
    const before = this.save.dawn;
    this.host.setSave(passTime(this.save));
    if (this.save.calendar.night) this.lot(); else this.morning(before);
  }

  /** Il risveglio: cosa è cambiato dal mattino prima. */
  private morning(before: Dawn): void {
    const s = this.save;
    const now = snapshot(s);
    const earned = now.money - before.money;
    const won = now.trophies.filter((t) => !before.trophies.includes(t));
    const lost = before.trophies.filter((t) => !now.trophies.includes(t));
    const next = CHAPTERS.find((c) => c.rivals.some((r) => !s.beaten.includes(r.id)));
    const opened = now.clues > before.clues && next;
    const rows = [
      `<b>${earned > 0 ? '+' : ''}${credits(earned)}</b> fra un risveglio e l'altro`,
      ...won.map((t) => `Pezzo unico vinto: ${trophyLine(t)}`),
      ...lost.map((t) => `<b class="lose">${trophyById(t).name}</b> perso: è sull'auto di chi ti ha battuto`),
      ...(now.clues > before.clues ? ['<b>Un indizio</b> in più sul muro'] : []),
      ...(now.cars > before.cars ? ['<b>Un\'auto</b> in più in garage'] : []),
      ...(opened ? [`Stanotte comincia il <b>capitolo ${CHAPTERS.indexOf(opened) + 1}, ${opened.title}</b>`] : []),
    ];
    this.host.frame('room');
    this.previewOwned(activeCar(s));
    beginScreen();
    render('morning', `<div class="sheet"><h1>Giorno ${s.calendar.day}</h1><blockquote>${MECHANIC}: «${wakeUp(s.calendar.day)}»</blockquote>
      <ul class="gain">${rows.map((r) => `<li>${r}</li>`).join('')}</ul><div class="act">${forward('Alzati')}</div></div>`, { next: this.home }, undefined, 'stage soft');
  }

  /** L'indizio che un boss lascia dopo la gara. */
  private clue(boss: Rival): void {
    this.host.frame('room');
    beginScreen();
    render('clue', `<div class="sheet"><p>Dopo la gara, ${inline(boss.name)} ti mette in mano una cosa.</p>${clueCard(CLUES.find((c) => c.boss === boss.id)!)}<div class="act">${forward('Appendilo al muro')}</div></div>`,
      { next: () => this.lot() }, undefined, 'stage soft');
  }

  // --- Dati.

  /** Importare e ricominciare sovrascrivono i progressi: si chiede conferma mostrando cosa cambia. */
  data(message = '', pending: { save: Save; label: string } | null = null): void {
    const s = this.save;
    this.side();
    const confirm = pending
      ? `<div class="card"><p>${pending.label}: ${pending.save.cars.length} auto, ${credits(pending.save.money)}, ${pending.save.beaten.length} rivali battuti. Sostituisce i progressi attuali: ${s.cars.length} auto, ${credits(s.money)}, ${s.beaten.length} rivali battuti.</p>
         <div class="row">${button('apply', 'Sostituisci', { kind: 'danger' })}${button('cancel', 'Annulla')}</div></div>` : '';
    render(
      'data',
      `${this.header('Comandi e dati')}${KEYS}<p class="dim" id="pad">${padLine()}</p>
       <h3>Salvataggio</h3>
       <p class="dim">Giorno ${s.calendar.day}. Gare corse: ${s.races}, vinte: ${s.wins}.${s.best === null ? '' : ` Record: ${dayCount(s.best)}, resta anche se ricominci.`} I progressi stanno in questo browser: esportali prima di svuotarne i dati.</p>
       <p role="status" class="message"></p>${confirm}
       <div class="row">${button('export', 'Esporta')}${button('import', 'Importa')}${button('reset', 'Ricomincia da zero')}</div>
       <p class="dim small">Software libero, licenza AGPL-3.0. Nessuna garanzia, nemmeno sui freni.</p>
       <input type="file" id="save-file" accept="application/json,.json" hidden>`,
      {
        home: () => this.title(),
        export: () => { downloadSave(s); this.data('Salvataggio esportato.'); },
        import: () => document.getElementById('save-file')!.click(),
        reset: () => this.data('', { save: keepBest(newSave(), s), label: 'Nuova partita' }),
        apply: () => { this.host.setSave(pending!.save); this.warning = null; this.title(); },
        cancel: () => this.data(),
      },
      pending ? 'button.danger' : 'button[data-act="export"]',
    );
    root.querySelector('.message')!.textContent = message;
    document.getElementById('save-file')!.addEventListener('change', (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      file.text().then((t) => this.data('', { save: keepBest(closeOpen(parseSave(JSON.parse(t))), s), label: 'File importato' })).catch((err: Error) => {
        this.data(err instanceof SyntaxError ? 'Il file non è un JSON valido.' : err.message);
      });
    });
  }

  // --- Risultati, davanti alla strada appena corsa.

  private verdict(title: string, body: string, save: Save, opts: { next?: { label: string; go: () => void }; cup?: () => void } = {}): void {
    const list = troubles(activeCar(save));
    this.host.frame('road');
    beginScreen();
    render('result', `<h1>${title}</h1>${body}${list.map((t) => `<p class="trouble">${t}</p>`).join('')}<p class="dim">In cassa: ${credits(save.money)}</p>
      <div class="row after">${forward(opts.next?.label ?? 'Torna al parcheggio')}${opts.cup ? button('lot', 'Torna al parcheggio') : ''}${list.length ? button('care', 'Vai all\'auto') : ''}${button('replay', 'Rivedi')}</div>`,
    { next: opts.next?.go ?? (() => this.lot()), lot: () => this.lot(), replay: () => this.host.replay(), care: () => this.workshop('care') });
  }

  result(result: Result, r: Rival, outcome: Outcome): void {
    const won = result.winner === 'player';
    const where = result.corner ? ` ${result.corner.startsWith('Curva') ? 'alla' : 'al'} ${result.corner}` : '';
    const how = result.reason === 'lead' ? (won ? `Hai staccato ${inline(r.name)} di ${LEAD} metri${where}.` : `Sei rimasto indietro di ${LEAD} metri${where}.`)
      : result.reason === 'finish' && r.rule !== 'energy' ? (won ? 'Sei arrivato primo.' : `${r.name} ti ha preceduto al traguardo.`)
      : result.reason === 'finish'
      ? `${COURSES[chapterOf(r.id).track].way === 'Discesa' ? 'In fondo alla discesa' : 'In cima al passo'} la maggiore energia rimasta è ${won ? 'la tua' : 'la sua'}.`
      : won ? `${r.name} ha finito l'energia${where}.` : `Hai finito l'energia${where}.`;
    const { finish, lost } = outcome;
    const gain = [
      ...(outcome.reward > 0 ? [`<b>+${credits(outcome.reward)}</b>`] : outcome.reward < 0 ? [`<b class="lose">${credits(outcome.reward)}</b>`] : []),
      ...outcome.returned.map((t) => `${trophyLine(t)}<br>Torna a casa.`),
      ...(outcome.trophy ? [`${trophyLine(outcome.trophy)}<br>${trophyById(outcome.trophy).note}`] : []),
      ...(outcome.wonCar ? [`<b>${carById(outcome.wonCar).name}</b><br>È nel tuo garage, col kit che non vende nessuno.`] : []),
      ...(lost ? [`<b class="lose">Perdi: ${trophyById(lost).name}</b><br>Adesso è sulla sua auto, e si vede. Torna domani notte a riprendertelo.`] : []),
    ];
    const ending = finish ? `<p>Hai chiuso la storia in <b>${dayCount(finish.days)}</b>. Titolo: <b class="oro">${titleFor(finish.days).name}</b>. ${titleFor(finish.days).note} ${finish.previous === null ? 'È il tuo primo record.' : finish.days < finish.previous ? `Nuovo record, prima erano ${dayCount(finish.previous)}.` : `Il tuo record resta ${dayCount(finish.previous)}.`}</p>
      <p>${unlocked(outcome.save, 'deed') ? 'Il garage è vostro e lo zio torna a casa in corriera. Tu no.' : 'Lo zio torna a casa in corriera. Il garage è ancora del Banchiere: finisci di pagarlo, o dormite in tre nel furgone del Turbina.'}</p>` : '';
    this.verdict(won ? 'Hai vinto' : 'Passo falso', `<blockquote>${r.name}: «${won ? r.beaten : r.won}»</blockquote><p>${how} Tempo: ${formatTime(result.time)}.</p>
      <ul class="gain">${gain.map((g) => `<li>${g}</li>`).join('')}</ul>${ending}`, outcome.save,
    outcome.wonCar ? { next: { label: 'Guarda cosa ti ha lasciato', go: () => this.clue(r) } } : {});
  }

  /** Duelli di giorno e sfide con chi è di passaggio. */
  duelResult(result: Result, opponent: Opponent, outcome: { save: Save; reward: number }): void {
    const won = result.winner === 'player';
    const quote = linesOf(opponent.name)?.[won ? 1 : 2];
    this.verdict(won ? 'Hai vinto' : 'Hai perso', `${quote ? `<blockquote>${opponent.name}: «${quote}»</blockquote>` : ''}<p>Tempo: ${formatTime(result.time)}.</p>${this.earned(outcome.reward, won)}`, outcome.save);
  }

  private earned(reward: number, won: boolean): string {
    if (reward === 0) return '';
    return `<ul class="gain"><li><b class="${reward < 0 ? 'lose' : ''}">${reward > 0 ? '+' : ''}${credits(reward)}</b>${!won && reward > 0 ? ' di rimborso spese' : ''}</li></ul>`;
  }

  heatResult(result: Result, cup: Cup, heat: number, outcome: HeatOutcome): void {
    const { won, total, final, save } = outcome;
    const rival = cup.field[heat]!.name;
    const title = final === 'won' ? 'Coppa vinta' : final === 'lost' ? 'Coppa persa' : won ? 'Manche vinta' : 'Manche persa';
    const tale = final === 'won' ? `La ${cup.name} è tua. È brutta, ma è tua.` : final === 'lost' ? `La ${cup.name} la alza qualcun altro. Pesa poco, dicono.`
      : `Prossima manche contro: ${cup.field[heat + 1]!.name}.`;
    this.verdict(title, `<p>${won ? `${rival} arriva dopo di te.` : `${rival} ti aspetta al traguardo.`} Tempo: ${formatTime(result.time)}. Manche vinte: ${total}.</p><p>${tale}</p>${this.earned(outcome.reward, true)}`, save,
      final ? {} : { next: { label: `Corri la manche ${heat + 2}`, go: () => this.host.race({ kind: 'cup', cup, heat: heat + 1, slot: 'cup' }) }, cup: () => this.lot() });
  }

  climbResult(time: number, event: RaceEvent & { kind: 'climb' }, outcome: ClimbOutcome): void {
    const { day, course } = event;
    const { medal, previous } = outcome;
    const next = [...day.targets[course]].reverse().find((t) => t < time);
    const record = previous === null ? 'Primo tempo in questa classe.' : time < previous ? `Nuovo record, ${(previous - time).toFixed(1)} s in meno.` : `Il tuo record resta ${formatTime(previous)}.`;
    const missing = next === undefined ? 'Più di così c\'è solo la classe superiore.' : `Ti mancano ${(time - next).toFixed(1)} s per la medaglia ${medal ? 'successiva' : 'di bronzo'}.`;
    this.solo(formatTime(time), missing, record, event.by, outcome);
  }

  driftResult(points: number, by: string | undefined, outcome: ClimbOutcome): void {
    const { medal, previous } = outcome;
    const next = [...DRIFT_TARGETS].reverse().find((t) => t > points);
    const missing = next === undefined ? 'I gommisti della valle ti salutano per nome.' : `Ti mancano ${next - points} punti per la medaglia ${medal ? 'successiva' : 'di bronzo'}.`;
    const record = previous === null ? '' : points > previous ? `Nuovo record, prima era ${previous}.` : `Il tuo record resta ${previous}.`;
    this.solo(`${points} punti`, missing, record, by, outcome);
  }

  private solo(title: string, missing: string, record: string, by: string | undefined, { medal, reward, save }: ClimbOutcome): void {
    const quote = by && linesOf(by)?.[medal ? 1 : 2];
    this.verdict(title, `${quote ? `<blockquote>${by}: «${quote}»</blockquote>` : ''}<p>${medal ? `Medaglia: <b class="${medal}">${medal}</b>. ` : ''}${missing}</p>${record && `<p>${record}</p>`}${this.earned(reward, medal !== null)}`, save);
  }
}
