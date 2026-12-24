import { carById } from '../game/catalog';
import { COURSES } from '../game/courses';
import { HEATS, NEEDED, cupById, refusal } from '../game/cups';
import { admitted, climbReward, duelReward, passPrize } from '../game/day';
import { DRIFT_CORNERS, DRIFT_TARGETS } from '../game/drift';
import type { RaceEvent } from '../game/events';
import { chapterTonight, pending, waiting, type Challenge } from '../game/lot';
import { MEDALS } from '../game/medals';
import { classOf, type ClassId } from '../game/rating';
import { activeCar, cupPrize, passStake, specOf, stakeFor, type Save } from '../game/save';
import { CHAPTERS } from '../game/story';
import { trophyById } from '../game/trophies';
import { PART_INFO, tuned } from '../game/tuning';
import { stranded } from '../game/wear';
import { opponentAppearance, rivalAppearance } from '../render/appearance';
import type { Appearance } from '../render/carModel';
import { LEAD, type Rule } from '../sim/race';
import { formatTime } from './hud';
import { beginScreen, button, classTag, credits, forward, inline, render, root, topBar, type MenuHost } from './screen';

const RULES: Record<Rule, string> = {
  energy: 'A energia: vince chi ne conserva di più. Restare indietro e toccare il guardrail la consumano.',
  sprint: 'A tempo: niente energia, vince chi arriva primo.',
  lead: `A distacco: chi mette ${LEAD} metri fra sé e l'altro vince subito.`,
};

interface Doors {
  home: () => void;
  care: () => void;
  bench: () => void;
  cars: () => void;
  /** Fa passare il tempo. */
  pass: () => void;
  mine: () => Appearance;
}


const trophyName = (id: string): string => `<span class="trophy">${trophyById(id).name}</span>`;

/** Il parcheggio: chi c'è, cosa propone e cosa si rischia. */
export class Yard {
  private selected: string | null = null;
  /** Prima di lasciare sfide aperte si chiede conferma, sullo stesso tasto. */
  private sure = false;

  constructor(private readonly host: MenuHost, private readonly doors: Doors) {}

  /** Vero se la schermata aspettava la classe dell'auto e va ridisegnata. */
  get waiting(): boolean {
    return root.querySelector('[data-screen="yard-wait"]') !== null;
  }

  open(selected: string | null = null, focus?: string): void {
    const s = this.host.getSave();
    const car = activeCar(s);
    const time = this.host.rate(specOf(car));
    const night = s.calendar.night;
    const chapter = night ? chapterTonight(s) : null;
    const hour = night ? 'night' : 'day';
    const place = COURSES[chapter?.track ?? 'tremola'].name;
    const title = night ? 'Il parcheggio, di notte' : 'Il parcheggio';
    const me = { place: 0, car: this.doors.mine(), element: null };
    this.host.frame('lot');
    beginScreen();
    if (time === null) {
      this.host.park(hour, place, [me], null);
      render('yard-wait', `${topBar(s, title)}<div class="foot"><p>Sto pesando la tua auto…</p><div class="act">${button('home', 'Torna in garage', { kind: 'back' })}</div></div>`, { home: this.doors.home }, undefined, 'stage');
      return;
    }
    const mine = classOf(time);
    const there = waiting(s, mine);
    if (selected !== this.selected) this.sure = false;
    const pick = there.find((c) => c.slot === selected) ?? there.find((c) => !c.locked) ?? there[0] ?? null;
    this.selected = pick?.slot ?? null;
    const left = pending(s, mine);

    const tag = (c: Challenge): string => {
      if ('rival' in c.parked) return s.lost[c.slot] ? 'Ha un pezzo tuo' : c.parked.rival.boss ? 'Boss' : 'Rivale';
      return { duel: c.slot === 'above' ? 'Duello, classe sopra' : 'Duello', climb: 'A tempo', drift: 'Derapata', cup: 'Coppa', pass: 'Di passaggio', night: '' }[c.event.kind];
    };
    const boss = (c: Challenge): boolean => 'rival' in c.parked && c.parked.rival.boss;
    const cars = there.map((c) => `<button class="car ${boss(c) ? 'boss' : ''}" data-act="pick" data-value="${c.slot}" data-hover aria-pressed="${c === pick}"><span>${c.name}<small>${tag(c)}</small></span></button>`).join('');
    const names = there.map((c) => button('pick', c.name, { value: c.slot, kind: 'chip', pressed: c === pick })).join('');
    const many = left === 1 ? 'una sfida' : `${left} sfide`;
    const go = this.sure ? `Sicuro? Lasci ${many}` : night ? 'Vai a dormire' : left > 0 ? 'Aspetta la notte' : 'Scende la notte';
    const story = chapter ? `<p class="tale"><b>Capitolo ${CHAPTERS.indexOf(chapter) + 1}: ${chapter.title}.</b> ${chapter.text}</p>` : '';
    render('yard', `${topBar(s, title)}${story}${cars}
      <div class="foot"><div class="names">${names}</div>${pick ? this.duel(s, pick, mine) : `<p class="empty">${night ? 'Non c\'è più nessuno. Anche il custode è andato a letto.' : 'Per oggi sono andati via tutti. Restano le mucche, che non corrono.'}</p>`}
      <div class="act">${button('home', 'Torna in garage', { kind: 'back' })}${forward(go, { quiet: left > 0 && !this.sure })}</div></div>`, {
      home: () => { this.sure = false; this.doors.home(); },
      care: this.doors.care, bench: this.doors.bench, cars: this.doors.cars,
      // Confermare chi si sta già guardando porta alla sua sfida.
      pick: (slot) => { if (slot === this.selected) root.querySelector<HTMLElement>('.duel button')?.focus(); else this.open(slot, `.car[data-value="${slot}"], .names [data-value="${slot}"]`); },
      race: () => this.host.race(pick!.event),
      next: () => {
        if (left > 0 && !this.sure) { this.sure = true; this.open(this.selected, '.go'); return; }
        this.sure = false;
        this.selected = null;
        this.doors.pass();
      },
    }, focus ?? (left > 0 ? '.duel button' : '.go'), 'stage');
    const element = (slot: string): HTMLElement | null => root.querySelector<HTMLElement>(`.car[data-value="${slot}"]`);
    this.host.park(hour, place, [me, ...there.map((c) => ({
      place: c.place + 1, element: element(c.slot),
      car: 'rival' in c.parked ? rivalAppearance(c.parked.rival, s.lost[c.slot]) : opponentAppearance(c.parked.opponent),
    }))], pick && pick.place + 1);
  }

  /** Chi si è scelto, cosa si vince, cosa si perde e il tasto per correre. */
  private duel(s: Save, c: Challenge, mine: ClassId): string {
    const base = 'rival' in c.parked ? c.parked.rival : c.parked.opponent;
    const solo = c.event.kind === 'climb' || c.event.kind === 'drift';
    const model = carById(base.car);
    const who = solo ? '' : `<p>${model.name} ${classTag(this.host, tuned(model, base.tuning))}</p>`;
    const { win, how } = this.prize(s, c.event);
    const { lose, why } = this.risk(s, c.event);
    return `<div class="duel"><div class="who"><h3>${c.name}${'rival' in c.parked && c.parked.rival.boss ? '<em>Boss</em>' : ''}</h3>${who}<blockquote>«${c.says}»</blockquote></div>
      <div class="stake"><div><small>Se vinci prendi</small><b>${win}</b><p>${how}</p></div><div><small>Se perdi lasci</small><b class="${lose === 'Niente' ? '' : 'lose'}">${lose}</b><p>${why}</p></div></div>
      <div class="dare"><p>${this.rules(c.event)}</p>${this.door(s, c, mine)}</div></div>`;
  }

  private prize(s: Save, e: RaceEvent): { win: string; how: string } {
    switch (e.kind) {
      case 'night': {
        const { rival: r } = e;
        const t = trophyById(r.id);
        const back = s.lost[r.id];
        const extra = r.boss ? ', la sua auto e un indizio' : '';
        return { win: trophyName(r.id), how: `Pezzo unico, ${PART_INFO[t.slot].name.toLowerCase()}. Più ${credits(r.prize)}${extra}.${back ? ` E ti restituisce: ${back.map(trophyName).join(', ')}.` : ''}` };
      }
      case 'pass': return { win: credits(passPrize(e.day)), how: 'Niente pezzi: è solo di passaggio.' };
      case 'duel': return { win: credits(duelReward(e.day, true)), how: 'Vince chi arriva primo.' };
      case 'cup': return { win: credits(cupPrize(s, e.cup)), how: `${e.cup.name}. Tre manche, ne bastano ${NEEDED}.` };
      case 'climb': return { win: `Fino a ${credits(climbReward(e.day, 'oro'))}`, how: MEDALS.map((m, i) => `<b class="${m}">${formatTime(e.day.targets[e.course][i]!)}</b>`).join(' ') };
      case 'drift': return { win: `Fino a ${credits(climbReward(e.day, 'oro'))}`, how: `${MEDALS.map((m, i) => `<b class="${m}">${DRIFT_TARGETS[i]}</b>`).join(' ')} punti` };
      case 'test': return { win: '', how: '' };
    }
  }

  private risk(s: Save, e: RaceEvent): { lose: string; why: string } {
    if (e.kind === 'pass') return { lose: credits(passStake(s, e.day)), why: 'Solo crediti.' };
    if (e.kind === 'cup') return { lose: 'Niente', why: 'Ogni manche vinta paga qualcosa.' };
    if (e.kind !== 'night') return { lose: 'Niente', why: 'Di giorno anche chi perde prende il rimborso spese.' };
    const stake = stakeFor(s, e.rival);
    return 'part' in stake ? { lose: trophyName(stake.part), why: 'Va sempre l\'ultimo pezzo speciale che hai vinto.' }
      : { lose: credits(stake.credits), why: 'Non hai pezzi speciali: metti crediti.' };
  }

  private rules(e: RaceEvent): string {
    if (e.kind === 'test') return '';
    if (e.kind === 'drift') return `Tremola in discesa, ${DRIFT_CORNERS} tornanti di traverso, da soli. Il guardrail brucia i punti non incassati.`;
    const course = COURSES[e.kind === 'night' ? chapterTonight(this.host.getSave())!.track : e.kind === 'cup' ? e.cup.course : e.course];
    const road = `${course.name} in ${course.way.toLowerCase()}`;
    if (e.kind === 'night') return `${road}. ${RULES[e.rival.rule]}`;
    if (e.kind === 'pass') return `${road}. ${RULES.energy}`;
    if (e.kind === 'cup') return `${road}. ${e.cup.rule}, fino alla classe ${e.cup.limit}. Manche ${e.heat + 1} di ${HEATS}${e.heat > 0 ? `, finora vinte: ${this.host.getSave().cup?.won ?? 0}` : ''}.`;
    return `${road}${e.kind === 'climb' ? ', da soli contro il cronometro' : ''}.`;
  }

  /** Il pulsante per correre, o cosa serve prima di poterlo premere. */
  private door(s: Save, c: Challenge, mine: ClassId): string {
    const car = activeCar(s);
    if (c.locked) return '<p class="dim">Prima batti gli altri due rivali.</p>';
    const broken = stranded(car.wear);
    if (broken) return `<p class="trouble">${broken}.</p>${button('care', 'Vai a ripararla', { kind: 'primary' })}`;
    const other = s.cars.length > 1 ? button('cars', 'Cambia auto') : '';
    const limit = c.event.kind === 'night' ? chapterTonight(s)?.limit : undefined;
    if (limit && !admitted(mine, limit)) return `<p class="trouble">Qui si arriva fino alla classe ${limit}, la tua auto è in ${mine}.</p><div class="row">${button('bench', 'Smonta qualcosa', { kind: 'primary' })}${other}</div>`;
    const no = c.event.kind === 'cup' && refusal(cupById(c.event.cup.id), { spec: specOf(car), tuning: car.tuning }, mine);
    if (no) return `<p class="trouble">${no}</p><div class="row">${button('bench', 'Vai all\'auto', { kind: 'primary' })}${other}</div>`;
    return button('race', c.event.kind === 'climb' || c.event.kind === 'drift' ? 'Corri' : c.event.kind === 'cup' ? (c.event.heat > 0 ? `Corri la manche ${c.event.heat + 1}` : 'Iscriviti e corri') : `Sfida ${inline(c.name)}`, { kind: 'primary' });
  }
}

