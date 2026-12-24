import { titleFor } from '../game/calendar';
import { CARS, CATEGORIES, carById, type CatalogCar } from '../game/catalog';
import { CUPS, HEATS, NEEDED, cupById, refusal, type Cup } from '../game/cups';
import { COURSES, COURSE_IDS, DRIFT_TRACK, type CourseId } from '../game/courses';
import { DAY, admitted, climbReward, dayClass, duelReward, medalFor, todaysOpponent, type DayClass, type Opponent } from '../game/day';
import { DRIFT_CORNERS, DRIFT_TARGETS } from '../game/drift';
import { factoryLook } from '../game/look';
import { activeCar, buyCar, cupPrize, heatOf, newSave, parseSave, nightPrize, nightStake, canRace, keepBest, passTime, resaleValue, sellCar, specOf, closeOpen, type ClimbOutcome, type HeatOutcome, type Outcome, type OwnedCar, type Save } from '../game/save';
import { downloadSave } from '../game/storage';
import { CHAPTERS, chapterOf, chapterUnlocked, RIVALS, nextRival, rivalById, rivalUnlocked, type Rival } from '../game/story';
import { MEDALS } from '../game/medals';
import { classOf, type ClassId } from '../game/rating';
import { trophyById } from '../game/trophies';
import { PART_INFO, activeSettings, tuned } from '../game/tuning';
import { stranded } from '../game/wear';
import { padName } from '../input/controls';
import { opponentAppearance, rivalAppearance } from '../render/appearance';
import { LEAD, type RaceState, type Rule } from '../sim/race';
import { Bench, troubles, type BenchMode } from './bench';
import { formatTime } from './hud';
import { beginScreen, button, classLine, classTag, closeMenu, credits, render, root, stats, when, type MenuHost } from './screen';

export { closeMenu, type MenuHost };

const KEYS = `
  <dl class="keys">
    <dt>Frecce o WASD</dt><dd>sterzo, gas, freno e retromarcia</dd>
    <dt>Spazio</dt><dd>freno a mano</dd>
    <dt>C</dt><dd>telecamera</dd>
    <dt>R</dt><dd>ricomincia</dd>
    <dt>Esc</dt><dd>pausa</dd>
    <dt>Gamepad</dt><dd>levetta sinistra, grilletti, A per il freno a mano</dd>
  </dl>`;

const RULES: Record<Rule, { name: string; how: string }> = {
  energy: { name: 'A energia', how: 'Vince chi ne conserva di più. Restare indietro e toccare il guardrail la consumano.' },
  sprint: { name: 'A tempo', how: 'Niente energia: vince chi arriva primo.' },
  lead: { name: 'A distacco', how: `Chi mette ${LEAD} metri fra sé e l'altro vince subito. Altrimenti decide il traguardo.` },
};

const dayCount = (n: number): string => (n === 1 ? '1 giorno' : `${n} giorni`);

const kitNote = (kit: string): string => `Kit unico, ceduto da: ${rivalById(kit).name}.`;

/** Quale controller vede il browser. La riga si aggiorna da sola quando se ne collega uno. */
const padLine = (): string => {
  const name = padName();
  return name ? `Controller: ${name.replace(/[<>&]/g, '')}` : 'Nessun controller rilevato: collegalo e premi un tasto.';
};
for (const event of ['gamepadconnected', 'gamepaddisconnected']) {
  window.addEventListener(event, () => { const line = root.querySelector('#pad'); if (line) line.textContent = padLine(); });
}

export function showPause(onResume: () => void, onRestart: (() => void) | null, onQuit: () => void, quitLabel: string, note = ''): void {
  render(
    'pause',
    `<h1>Pausa</h1>${note && `<p class="trouble">${note}</p>`}<div class="row">${button('resume', 'Riprendi', { kind: 'primary' })}${onRestart ? button('restart', 'Ricomincia') : ''}${button('quit', quitLabel)}</div>${KEYS}`,
    { resume: onResume, ...(onRestart && { restart: onRestart }), quit: onQuit },
  );
}

export class Menu {
  private warning: string | null = null;
  /** L'avviso si mostra una volta sola. */
  private once = false;
  /** Schermata del giorno in attesa della classe dell'auto: si ridisegna quando arriva. */
  private waiting: (() => void) | null = null;

  /** Voce in più nella schermata iniziale: la usa solo il banco prova. */
  extra: { label: string; open: () => void } | null = null;

  /** Verso scelto per le gare di classe. */
  private course: CourseId = 'tremola';

  private readonly benchScreen: Bench;

  constructor(private readonly host: MenuHost) {
    this.benchScreen = new Bench(host, () => this.home());
  }

  warn(text: string | null, once = false): void {
    this.warning = text;
    this.once = once;
  }

  /** Da chiamare quando arrivano nuovi tempi di salita. */
  rated(): void {
    if (root.querySelector('[data-screen="day"], [data-screen="cups"], [data-screen="slides"], [data-screen="story"]')) this.waiting?.();
  }

  private get save(): Save {
    return this.host.getSave();
  }

  /** Le schermate col pannello a sinistra: si riparte da un riquadro pulito. */
  private side(): void {
    this.host.frame('side');
    beginScreen();
  }

  /** Mette sulla pedana un'auto del giocatore com'è adesso. */
  previewOwned(c: OwnedCar): void {
    this.host.preview({ spec: specOf(c), look: c.look, tuning: c.tuning, kit: c.kit, height: activeSettings(c.tuning, c.settings).height, clean: c.wear.clean, damage: c.damage });
  }

  workshop(mode: BenchMode = 'parts', message = ''): void {
    this.benchScreen.open(mode, message);
  }

  private header(title: string): string {
    return `<div class="bar">${button('home', 'Indietro', { kind: 'quiet' })}${when(this.save)}<b class="money">${credits(this.save.money)}</b></div><h2>${title}</h2>`;
  }

  private passButton(primary = false): string {
    const { day, night } = this.save.calendar;
    return button('pass', night ? `Dormi fino al giorno ${day + 1}` : 'Passa alla notte', { kind: primary ? 'primary' : '' });
  }

  /** Fa passare il tempo e resta dove si è, se adesso è l'ora giusta per questa schermata. */
  private pass(day: boolean, here: () => void): void {
    this.host.setSave(passTime(this.save));
    if (canRace(this.save, day)) here(); else this.home();
  }

  /** Cosa mostrare al posto del pulsante di gara quando non si può correre, o null se si può. */
  private closed(day: boolean): string | null {
    const s = this.save;
    if (canRace(s, day)) return null;
    const why = s.calendar.night === !day ? (day ? 'Per oggi hai corso abbastanza.' : 'Per stanotte hai corso abbastanza.')
      : day ? 'Di notte i commissari dormono: se ne riparla domani.' : 'Di giorno la sbarra è alzata per i turisti: i rivali escono col buio.';
    return `<p>${why}</p>${this.passButton(true)}`;
  }

  home = (): void => {
    const s = this.save;
    const car = activeCar(s);
    this.side();
    this.previewOwned(car);
    const next = nextRival(s.beaten);
    const status = next
      ? `Capitolo ${CHAPTERS.indexOf(chapterOf(next.id)) + 1}, ${chapterOf(next.id).title}. Prossimo: ${next.name}.`
      : 'Due passi, una chiave e uno zio ritrovato. Chi vuole salire, adesso, chiede a te.';
    const { left } = s.calendar;
    const race = (act: string, label: string): string => (left === 0 ? '' : button(act, label, { kind: 'primary' }));
    const score = s.finished !== null ? `<p>Storia finita in ${dayCount(s.finished)}: <b class="oro">${titleFor(s.finished).name}</b>. Il tuo record: ${dayCount(s.best!)}.</p>`
      : s.best !== null ? `<p class="dim">Record da battere: ${dayCount(s.best)}.</p>` : '';
    render(
      'home',
      `<h1>Passo Falso</h1>
       ${this.warning ? '<p class="warning" role="alert"></p>' : ''}
       <p>${when(s)}</p>
       <p>${status}</p>${score}
       <p class="dim">In pedana: ${carById(car.model).name} ${classTag(this.host, specOf(car))} In cassa: <b>${credits(s.money)}</b></p>
       ${troubles(car).map((t) => `<p class="trouble">${t}</p>`).join('')}
       <div class="stack">
         ${s.calendar.night ? race('story', 'Corri di notte') : race('day', 'Corri di giorno')}${this.passButton(left === 0)}${s.calendar.night ? button('day', 'Guarda le gare di domani') : button('story', 'Guarda chi c\'è stanotte')}
       </div><div class="stack two">${button('workshop', 'Officina')}${button('garage', `Garage (${s.cars.length})`)}${button('dealer', 'Concessionaria')}${button('data', 'Comandi e dati')}${this.extra ? button('extra', this.extra.label) : ''}
       </div>
       <p class="dim small"><span id="pad">${padLine()}</span><br>Browser consigliato: Chrome.</p>`,
      { pass: () => this.pass(!s.calendar.night, this.home), story: () => this.story(), day: () => this.day(), workshop: () => this.workshop(), garage: () => this.garage(), dealer: () => this.dealer(), data: () => this.data(), extra: () => this.extra?.open() },
    );
    const box = root.querySelector('.warning');
    if (box) box.textContent = this.warning;
    if (this.once) this.warn(null);
  };

  story(selected?: string): void {
    const { beaten } = this.save;
    const pick = selected ? rivalById(selected) : nextRival(beaten) ?? RIVALS.at(-1)!;
    const mine = this.host.rate(specOf(activeCar(this.save)));
    this.waiting = mine === null ? () => this.story(selected) : null;
    this.side();
    this.host.preview(rivalAppearance(pick));
    const chapters = CHAPTERS.map((c, i) => {
      // Dei capitoli chiusi si annuncia solo il primo.
      if (i > 0 && !chapterUnlocked(CHAPTERS[i - 1]!, beaten)) return '';
      if (!chapterUnlocked(c, beaten)) return `<section class="chapter locked"><h3>Capitolo ${i + 1}</h3><p class="dim">Si apre battendo il boss precedente.</p></section>`;
      const rows = c.rivals.map((r) => {
        const open = rivalUnlocked(r, beaten);
        const state = beaten.includes(r.id) ? 'Battuto' : open ? credits(r.prize) : 'Prima gli altri';
        return button('pick', `<span>${r.name}${r.boss ? ' <em>Boss</em>' : ''}</span><small>${state}</small>`, {
          value: r.id, kind: 'item', disabled: !open, pressed: r.id === pick.id,
        });
      }).join('');
      const card = c.rivals.includes(pick) ? this.rivalCard(pick, mine === null ? null : classOf(mine)) : '';
      return `<section class="chapter"><h3>Capitolo ${i + 1}: ${c.title}</h3><p class="dim">${c.text}</p><p>${COURSES[c.track].name}, ${COURSES[c.track].way.toLowerCase()}${c.limit ? `. Auto fino alla classe <b class="cls cls-${c.limit}">${c.limit}</b>` : ''}${COURSES[c.track].way === 'Discesa' ? '. Occhio ai freni' : ''}.</p><div class="list">${rows}</div>${card}</section>`;
    });
    render('story', `${this.header('Di notte')}${chapters.join('')}`, {
        home: this.home, pick: (id) => this.story(id), go: () => this.host.race({ kind: 'night', rival: pick }), bench: () => this.workshop(), garage: () => this.garage(), care: () => this.workshop('care'), pass: () => this.pass(false, () => this.story(pick.id)),
    });
    if (!selected) root.querySelector('.card')?.scrollIntoView({ block: 'center' });
  }

  private rivalCard(r: Rival, mineClass: ClassId | null): string {
    const { beaten } = this.save;
    const again = beaten.includes(r.id);
    const car = carById(r.car);
    const trophy = trophyById(r.id);
    const stake = again ? `Rivincita: premio ridotto a ${credits(nightPrize(this.save, r))}`
      : `In palio: ${credits(r.prize)}, il pezzo unico <b class="trophy">${trophy.name}</b> (${PART_INFO[trophy.slot].name.toLowerCase()})${r.boss ? ` e la sua ${car.name}, col kit che non vende nessuno` : ''}`;
    const mine = activeCar(this.save);
    const broken = stranded(mine.wear);
    const { limit } = chapterOf(r.id);
    const barred = !limit ? null : mineClass === null ? '<p class="dim">Sto pesando la tua auto…</p>' : admitted(mineClass, limit) ? null
      : `<p class="trouble">La tua auto è in classe ${mineClass}, qui si arriva fino alla ${limit}. Smonta qualcosa o prendi un'altra auto.</p><div class="row">${button('bench', 'Vai in officina', { kind: 'primary' })}${button('garage', 'Garage')}</div>`;
    return `<div class="card"><blockquote>${r.intro}</blockquote><p><b>${car.name}</b><br>${classLine(this.host, tuned(car, r.tuning))}</p>${stats(tuned(car, r.tuning))}<p><b>${RULES[r.rule].name}.</b> ${RULES[r.rule].how}</p><p>${stake}.</p><p>Se perdi: ${credits(nightStake(this.save, r))}.</p>
      <p class="dim">Tu corri con: ${carById(mine.model).name}, ${classLine(this.host, specOf(mine))}</p>
      ${broken ? button('care', `${broken}: vai in officina`, { kind: 'primary' }) : barred ?? this.closed(false) ?? button('go', `Sfida ${r.name[0]!.toLowerCase()}${r.name.slice(1)}`, { kind: 'primary' })}</div>`;
  }

  /** Gare di giorno: si entra con un'auto della classe scelta o di una più lenta. */
  day(selected?: ClassId): void {
    const s = this.save;
    const car = activeCar(s);
    const time = this.host.rate(specOf(car));
    const mine = time === null ? null : classOf(time);
    this.waiting = mine === null ? () => this.day(selected) : null;
    const pick = dayClass(selected ?? mine ?? 'E');
    // Il Lucomagno si apre con la chiave del Cantoniere.
    const open = COURSE_IDS.filter((id) => COURSES[id].place === 'tremola' || s.beaten.includes('cantoniere'));
    if (!open.includes(this.course)) this.course = 'tremola';
    const opponent = todaysOpponent(pick, s.races);
    this.side();
    this.host.preview(opponentAppearance(opponent));
    const rows = DAY.map((d) => {
      const best = s.records[`${this.course}:${d.id}`];
      const medal = best === undefined ? null : medalFor(d, this.course, best);
      const state = best === undefined ? credits(d.prize) : `<b class="${medal ?? ''}">${formatTime(best)}</b>`;
      return button('pick', `<span><b class="cls cls-${d.id}">${d.id}</b>${d.id === mine ? ' La tua' : ''}</span><small>${state}</small>`, { value: d.id, kind: 'item', pressed: d.id === pick.id });
    }).join('');
    render('day', `${this.header('Di giorno')}
      ${this.dayTabs('day')}
      <div class="row tight">${open.map((id) => button('course', open.length > 2 ? `${COURSES[id].name} ${COURSES[id].way === 'Salita' ? 'su' : 'giù'}` : COURSES[id].way, { value: id, kind: 'chip', pressed: id === this.course })).join('')}</div>
      <p class="dim">${COURSES[this.course].way === 'Salita' ? 'Il rimborso spese lo prende anche chi perde.' : 'Oltre i 500 gradi i freni frenano sempre meno.'}</p>
      <div class="list pair">${rows}</div>${this.dayCard(pick, opponent, mine)}`, {
      home: this.home, pick: (id) => this.day(id as ClassId), care: () => this.workshop('care'), bench: () => this.workshop(), cups: () => this.cups(), slides: () => this.slides(),
      course: (id) => { this.course = id as CourseId; this.day(pick.id); root.querySelector<HTMLElement>(`[data-act="course"][data-value="${id}"]`)?.focus(); },
      pass: () => this.pass(true, () => this.day(selected)),
      duel: () => this.host.race({ kind: 'duel', day: pick, course: this.course, opponent }), climb: () => this.host.race({ kind: 'climb', day: pick, course: this.course }),
    }, selected ? `button[data-act="pick"][data-value="${selected}"]` : undefined);
  }

  private dayTabs(open: 'day' | 'slides' | 'cups'): string {
    return `<div class="tabbar">${button('day', 'Gare di classe', { kind: 'chip tab', pressed: open === 'day' })}${button('slides', 'Derapata', { kind: 'chip tab', pressed: open === 'slides' })}${button('cups', `Coppe (${this.save.cups.length} di ${CUPS.length})`, { kind: 'chip tab', pressed: open === 'cups' })}</div>`;
  }

  /** Prova di derapata: da soli, contro tre soglie. Entra qualsiasi auto. */
  slides(): void {
    const s = this.save;
    const car = activeCar(s);
    const time = this.host.rate(specOf(car));
    const day = time === null ? null : dayClass(classOf(time));
    this.waiting = day ? null : () => this.slides();
    this.side();
    this.previewOwned(car);
    const go = stranded(car.wear) ? button('care', `${stranded(car.wear)}: vai in officina`, { kind: 'primary' })
      : day ? this.closed(true) ?? button('go', `Corri: fino a ${credits(climbReward(day, 'oro'))}`, { kind: 'primary' }) : '<p class="dim">Sto pesando la tua auto…</p>';
    const metres = Math.round((DRIFT_TRACK.finishS - DRIFT_TRACK.startS) / 100) * 100;
    render('slides', `${this.header('Di giorno')}${this.dayTabs('slides')}
      <p>${DRIFT_CORNERS} tornanti in discesa, ${metres} metri, da soli. Non conta il tempo: contano i punti.</p>
      <p class="dim">Si fanno punti di traverso in curva. Più angolo, più velocità e più strada valgono di più. Raddrizzi e li incassi, tocchi il guardrail e li perdi. Girare su te stesso vale zero: è una prova di guida, non una lavatrice.</p>
      <div class="card"><p class="medals">${MEDALS.map((m, i) => `<span><b class="${m}">${DRIFT_TARGETS[i]}</b> ${m}</span>`).join('')}</p>
      <p>${s.drift ? `Il tuo record: <b>${s.drift} punti</b>.` : 'Nessun punteggio, per ora.'}</p>
      <p class="dim">Tu corri con: ${carById(car.model).name} ${classTag(this.host, specOf(car))} Entra qualsiasi auto, il premio dipende dalla classe.</p>${go}</div>`, {
      home: this.home, day: () => this.day(), cups: () => this.cups(), care: () => this.workshop('care'), pass: () => this.pass(true, () => this.slides()), go: () => { if (day) this.host.race({ kind: 'drift', day }); },
    });
  }

  driftResult(points: number, outcome: ClimbOutcome, onRestart: () => void): void {
    const { medal, previous } = outcome;
    const next = [...DRIFT_TARGETS].reverse().find((t) => t > points);
    const missing = next === undefined ? 'I gommisti della valle ti salutano per nome.' : `Ti mancano ${next - points} punti per la medaglia ${medal ? 'successiva' : 'di bronzo'}.`;
    const record = previous === null ? '' : points > previous ? `Nuovo record, prima era ${previous}.` : `Il tuo record resta ${previous}.`;
    this.dayEnd(`${points} punti`, `<p>${medal ? `Medaglia: <b class="${medal}">${medal}</b>. ` : ''}${missing}</p>${record && `<p>${record}</p>`}`, outcome.reward, outcome.save, onRestart, 'Riprova', () => this.slides());
  }

  /** Coppe a tema: la regola la decide il cartello, non il cronometro. */
  cups(selected?: string): void {
    const s = this.save;
    const car = activeCar(s);
    const time = this.host.rate(specOf(car));
    const mine = time === null ? null : classOf(time);
    this.waiting = mine === null ? () => this.cups(selected) : null;
    const fits = (c: Cup, o: OwnedCar): boolean => c.allows({ spec: specOf(o), tuning: o.tuning });
    const pick = cupById(selected ?? s.cup?.id ?? (CUPS.find((c) => fits(c, car) && !s.cups.includes(c.id)) ?? CUPS[0]!).id);
    const heat = heatOf(s, pick);
    this.side();
    this.host.preview(opponentAppearance(pick.field[heat]!));
    const rows = CUPS.map((c) => {
      const state = s.cup?.id === c.id ? `Manche ${s.cup.heat + 1} di ${HEATS}` : s.cups.includes(c.id) ? '<b class="oro">Vinta</b>' : credits(c.prize);
      return button('pick', `<span>${c.name}</span><small>${state}</small>`, { value: c.id, kind: 'item', pressed: c.id === pick.id });
    }).join('');
    const no = mine && refusal(pick, { spec: specOf(car), tuning: car.tuning }, mine);
    const other = no && !fits(pick, car) ? s.cars.find((o) => o.id !== car.id && fits(pick, o)) : undefined;
    const go = stranded(car.wear) ? button('care', `${stranded(car.wear)}: vai in officina`, { kind: 'primary' })
      : mine === null ? '<p class="dim">Sto pesando la tua auto…</p>'
        : no ? `<p class="trouble">${no}</p><div class="row">${other ? button('swap', `Prendi: ${carById(other.model).name}`, { kind: 'primary', value: String(other.id) }) : ''}${button('bench', 'Vai in officina', { kind: other ? '' : 'primary' })}</div>`
          : this.closed(true) ?? button('go', heat === 0 ? 'Iscriviti e corri' : `Corri la manche ${heat + 1}`, { kind: 'primary' });
    const lost = s.cup && s.cup.id !== pick.id ? `<p class="dim">Hai in corso la ${cupById(s.cup.id).name}: se cominci questa, la perdi.</p>` : '';
    render('cups', `${this.header('Di giorno')}${this.dayTabs('cups')}<div class="list dense">${rows}</div>
      <div class="card"><p><b>${pick.rule}</b>, fino alla classe <b class="cls cls-${pick.limit}">${pick.limit}</b><br><span class="dim">${pick.text}</span></p>
      <p>Tre manche in ${COURSES[pick.course].way.toLowerCase()}, ne bastano ${NEEDED}, anche in giorni diversi. In palio: ${credits(cupPrize(s, pick))}${heat > 0 ? `. Finora ne hai vinte ${s.cup!.won}` : ''}.</p>
      <p class="dim">Manche ${heat + 1}: ${pick.field[heat]!.name}, ${carById(pick.field[heat]!.car).name}. Tu corri con: ${carById(car.model).name} ${classTag(this.host, specOf(car))}</p>${lost}${go}</div>`, {
      home: this.home, day: () => this.day(), slides: () => this.slides(), pick: (id) => this.cups(id), care: () => this.workshop('care'), bench: () => this.workshop(),
      pass: () => this.pass(true, () => this.cups(pick.id)),
      swap: (id) => { this.host.setSave({ ...s, activeId: Number(id) }); this.cups(pick.id); },
      go: () => this.host.race({ kind: 'cup', cup: pick, heat }),
    }, selected ? `button[data-act="pick"][data-value="${selected}"]` : undefined);
  }

  private readonly solo = (): string => (COURSES[this.course].way === 'Salita' ? 'Cronoscalata' : 'A tempo');

  private dayCard(day: DayClass, opponent: Opponent, mine: ClassId | null): string {
    const car = activeCar(this.save);
    const spec = tuned(carById(opponent.car), opponent.tuning);
    const go = stranded(car.wear) ? button('care', `${stranded(car.wear)}: vai in officina`, { kind: 'primary' })
      : mine === null ? '<p class="dim">Sto pesando la tua auto…</p>'
        : admitted(mine, day.id) ? this.closed(true) ?? `<div class="row">${button('duel', `Duello: ${duelReward(day, true)}`, { kind: 'primary' })}${button('climb', `${this.solo()}: fino a ${climbReward(day, 'oro')}`)}</div>`
          : `<p class="trouble">La tua auto è in classe ${mine}: qui è troppo veloce. Smonta qualcosa o cambia scheda di assetto.</p>${button('bench', 'Vai in officina', { kind: 'primary' })}`;
    return `<div class="card"><p><b>${opponent.name}</b> ti aspetta con: ${carById(opponent.car).name}<br>${classLine(this.host, spec)}. Vince chi arriva primo.</p>
      <p class="medals"><span class="dim">${this.solo()}</span>${MEDALS.map((m, i) => `<b class="${m}">${formatTime(day.targets[this.course][i]!)}</b>`).join('')}</p>
      <p class="dim">Tu corri con: ${carById(car.model).name} ${classTag(this.host, specOf(car))}</p>${go}</div>`;
  }

  garage(selected = this.save.activeId, confirmSale = false): void {
    const s = this.save;
    const car = s.cars.find((c) => c.id === selected) ?? activeCar(s);
    this.side();
    this.previewOwned(car);
    const groups = CATEGORIES.map((cat) => {
      const mine = s.cars.filter((c) => carById(c.model).category === cat);
      if (mine.length === 0) return '';
      const rows = mine.map((c) => button('pick', `<span>${carById(c.model).name}</span><small>${[c.kit && 'Kit unico', troubles(c).length > 0 && 'Da officina', c.id === s.activeId && 'In uso'].filter(Boolean).join(', ')} ${classTag(this.host, specOf(c))}</small>`, {
        value: String(c.id), kind: 'item', pressed: c.id === car.id,
      })).join('');
      return `<h3>${cat}</h3><div class="list">${rows}</div>`;
    }).join('');
    const active = car.id === s.activeId;
    const sale = s.cars.length === 1 ? '' : confirmSale
      ? button('sell', `Conferma: vendi per ${credits(resaleValue(car))}`, { kind: 'danger' })
      : button('ask', `Vendi per ${credits(resaleValue(car))}`);
    render(
      'garage',
      `${this.header('Garage')}${groups}
       <div class="card dock"><p><b>${carById(car.model).name}</b><br><span class="dim">${carById(car.model).note}</span><br>${classLine(this.host, specOf(car))}</p>${stats(specOf(car))}
       ${car.kit ? `<p>${kitNote(car.kit)}${confirmSale ? ' Se la vendi non torna più.' : ''}</p>` : ''}
       ${confirmSale ? '<p class="dim">I pezzi comprati vanno via con l\'auto, i trofei tornano in magazzino.</p>' : ''}
       <div class="row">${active ? button('bench', 'Officina', { kind: 'primary' }) : button('use', 'Usa questa', { kind: 'primary' })}${sale}</div></div>`,
      {
        home: this.home,
        pick: (id) => this.garage(Number(id)),
        use: () => { this.host.setSave({ ...s, activeId: car.id }); this.garage(car.id); },
        bench: () => this.workshop(),
        ask: () => this.garage(car.id, true),
        sell: () => { this.host.setSave(sellCar(s, car.id)); this.garage(); },
      },
      confirmSale ? 'button.danger' : `button[data-act="pick"][data-value="${car.id}"]`,
    );
  }

  dealer(selected = CARS[1]!.id): void {
    const s = this.save;
    const car: CatalogCar = carById(selected);
    this.side();
    this.host.preview({ spec: car, look: factoryLook(car.id) });
    const groups = CATEGORIES.map((cat) => {
      const rows = CARS.filter((c) => c.category === cat).map((c) => {
        const owned = s.cars.filter((o) => o.model === c.id).length;
        return button('pick', `<span>${c.name}</span><small>${owned ? 'Già tua, ' : ''}${credits(c.price)}</small>`, { value: c.id, kind: 'item', pressed: c.id === car.id });
      }).join('');
      return `<h3>${cat}</h3><div class="list">${rows}</div>`;
    }).join('');
    const short = car.price - s.money;
    render(
      'dealer',
      `${this.header('Concessionaria')}${groups}
       <div class="card dock"><p><b>${car.name}</b><br><span class="dim">${car.note}</span><br>${classLine(this.host, car)}</p>${stats(car)}
       ${button('buy', short > 0 ? `Ti mancano ${credits(short)}` : `Compra per ${credits(car.price)}`, { kind: 'primary', disabled: short > 0 })}</div>`,
      {
        home: this.home, pick: (id) => this.dealer(id),
        buy: () => { this.host.setSave(buyCar(s, car.id)); this.garage(); },
      },
      `button[data-act="pick"][data-value="${car.id}"]`,
    );
  }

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
        home: this.home,
        export: () => { downloadSave(s); this.data('Salvataggio esportato.'); },
        import: () => document.getElementById('save-file')!.click(),
        reset: () => this.data('', { save: keepBest(newSave(), s), label: 'Nuova partita' }),
        apply: () => { this.host.setSave(pending!.save); this.warning = null; this.data('Fatto.'); },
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

  result(result: NonNullable<RaceState['result']>, r: Rival, outcome: Outcome, onRestart: () => void): void {
    this.side();
    const won = result.winner === 'player';
    const where = result.corner ? ` ${result.corner.startsWith('Curva') ? 'alla' : 'al'} ${result.corner}` : '';
    const how = result.reason === 'lead' ? (won ? `Hai staccato ${r.name.replace(/^./, (x) => x.toLowerCase())} di ${LEAD} metri${where}.` : `Sei rimasto indietro di ${LEAD} metri${where}.`)
      : result.reason === 'finish' && r.rule !== 'energy' ? (won ? 'Sei arrivato primo.' : `${r.name} ti ha preceduto al traguardo.`)
      : result.reason === 'finish'
      ? `${COURSES[chapterOf(r.id).track].way === 'Discesa' ? 'In fondo alla discesa' : 'In cima al passo'} la maggiore energia rimasta è ${won ? 'la tua' : 'la sua'}.`
      : won ? `${r.name} ha finito l'energia${where}.` : `Hai finito l'energia${where}.`;
    const chapter = chapterOf(r.id);
    const following = CHAPTERS[CHAPTERS.indexOf(chapter) + 1];
    const news = outcome.wonCar
      ? `<p class="prize">${carById(outcome.wonCar).name} è nel tuo garage, col suo kit unico.</p><p>${following ? `Si apre il capitolo ${CHAPTERS.indexOf(following) + 1}: ${following.title}.` : 'Lo zio torna a casa in corriera. Tu no.'}</p>` : '';
    const trophy = outcome.trophy ? `<p>Pezzo unico: <b class="trophy">${trophyById(outcome.trophy).name}</b>. ${trophyById(outcome.trophy).note} È in magazzino, pronto da montare.</p>` : '';
    const broken = stranded(activeCar(outcome.save).wear);
    const list = troubles(activeCar(outcome.save));
    const again = (label: string, primary = false): string => (outcome.save.calendar.left > 0 && !broken ? button('restart', label, { kind: primary ? 'primary' : '' }) : this.passButton(primary));
    const forward = broken || (!won && list.length) ? `${button('care', 'Vai in officina', { kind: 'primary' })}${again('Riprova')}${button('home', 'Torna in garage')}` : won
      ? `${button('home', outcome.wonCar ? 'Vai a vederla' : 'Continua', { kind: 'primary' })}${again('Rivincita')}`
      : `${again('Riprova', true)}${button('home', 'Torna in garage')}`;
    const { finish } = outcome;
    const ending = finish ? `<p>Hai chiuso la storia in <b>${dayCount(finish.days)}</b>. Titolo: <b class="oro">${titleFor(finish.days).name}</b>. ${titleFor(finish.days).note} ${finish.previous === null ? 'È il tuo primo record.' : finish.days < finish.previous ? `Nuovo record, prima erano ${dayCount(finish.previous)}.` : `Il tuo record resta ${dayCount(finish.previous)}.`}</p>` : '';
    render(
      'result',
      `<h1>${won ? 'Hai vinto' : 'Passo falso'}</h1><blockquote>${won ? r.beaten : r.won}</blockquote>
       <p>${how} Tempo: ${formatTime(result.time)}.</p>${news}${ending}${trophy}${list.map((t) => `<p class="trouble">${t}</p>`).join('')}<p>${won ? 'Incasso' : 'Hai pagato'}: <b>${credits(Math.abs(outcome.reward))}</b></p>${!won && outcome.save.money < 300 ? '<p class="dim">Cassa quasi vuota. Di giorno si guadagna anche perdendo.</p>' : ''}${when(outcome.save)}<div class="row after">${forward}${button('replay', 'Rivedi')}</div>`,
      { home: () => (outcome.wonCar ? this.garage(outcome.save.cars.at(-1)!.id) : this.home()), restart: onRestart, replay: () => this.host.replay(), care: () => this.workshop('care'), pass: () => this.pass(true, this.home) },
    );
  }

  private dayEnd(title: string, body: string, reward: number, save: Save, onRestart: () => void, again: string, onHome = (): void => this.day(), closed = false): void {
    const car = activeCar(save);
    const list = troubles(car);
    const broken = stranded(car.wear);
    // Senza gare rimaste si può solo passare oltre, a meno che "again" non sia un'altra schermata.
    const more = broken ? '' : closed || save.calendar.left > 0 ? button('restart', again, { kind: 'primary' }) : this.passButton(true);
    this.side();
    render('result', `<h1>${title}</h1>${body}${list.map((t) => `<p class="trouble">${t}</p>`).join('')}<p>Incasso: <b>${credits(reward)}</b></p>${when(save)}
      <div class="row after">${more}${list.length ? button('care', 'Vai in officina', { kind: broken ? 'primary' : '' }) : ''}${button('home', 'Continua')}${button('replay', 'Rivedi')}</div>`,
    { home: onHome, restart: onRestart, replay: () => this.host.replay(), care: () => this.workshop('care'), pass: () => this.pass(false, this.home) });
  }

  duelResult(result: NonNullable<RaceState['result']>, opponent: Opponent, outcome: { save: Save; reward: number }, onRestart: () => void): void {
    const won = result.winner === 'player';
    this.dayEnd(won ? 'Primo' : 'Secondo', `<p>${won ? `${opponent.name} è ancora nella nebbia.` : `${opponent.name} è già alla malga, davanti a una gazzosa.`} Tempo: ${formatTime(result.time)}.</p>`, outcome.reward, outcome.save, onRestart, 'Rivincita');
  }

  heatResult(result: NonNullable<RaceState['result']>, cup: Cup, heat: number, outcome: HeatOutcome): void {
    const { won, total, final, save } = outcome;
    const rival = cup.field[heat]!.name;
    const title = final === 'won' ? 'Coppa vinta' : final === 'lost' ? 'Coppa persa' : won ? 'Manche vinta' : 'Manche persa';
    const tale = final === 'won' ? `La ${cup.name} è tua. È brutta, ma è tua.` : final === 'lost' ? `La ${cup.name} la alza qualcun altro. Pesa poco, dicono.`
      : `Prossima manche contro: ${cup.field[heat + 1]!.name}.`;
    const next = (): void => { if (final) this.cups(cup.id); else this.host.race({ kind: 'cup', cup, heat: heat + 1 }); };
    this.dayEnd(title, `<p>${won ? `${rival} arriva dopo di te.` : `${rival} ti aspetta al traguardo.`} Tempo: ${formatTime(result.time)}. Manche vinte: ${total}.</p><p>${tale}</p>`,
      outcome.reward, save, next, final ? 'Torna alle coppe' : `Corri la manche ${heat + 2}`, () => this.cups(cup.id), final !== null);
  }

  climbResult(time: number, day: DayClass, course: CourseId, outcome: ClimbOutcome, onRestart: () => void): void {
    const { medal, previous } = outcome;
    const next = [...day.targets[course]].reverse().find((t) => t < time);
    const record = previous === null ? 'Primo tempo in questa classe.' : time < previous ? `Nuovo record, ${(previous - time).toFixed(1)} s in meno.` : `Il tuo record resta ${formatTime(previous)}.`;
    const missing = next === undefined ? 'Più di così c\'è solo la classe superiore.' : `Ti mancano ${(time - next).toFixed(1)} s per la medaglia ${medal ? 'successiva' : 'di bronzo'}.`;
    this.dayEnd(formatTime(time), `<p>${medal ? `Medaglia: <b class="${medal}">${medal}</b>. ` : ''}${missing}</p><p>${record}</p>`, outcome.reward, outcome.save, onRestart, 'Riprova');
  }
}
