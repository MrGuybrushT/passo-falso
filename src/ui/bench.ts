import { carById } from '../game/catalog';
import { LOOK_NAMES, LOOK_OPTIONS, PAINTS, type Look } from '../game/look';
import { classOf, toNextClass } from '../game/rating';
import {
  SHEETS, activeCar, bodyCost, buyLook, canPatch, doJob, fixBody, jobCost, locate, lookPrice, mount, patchCar, resetKnobs, sellSpare,
  setKnob, sheetOf, spareValue, specOf, stageOnSale, stageSeller, useSheet, type OwnedCar, type Save,
} from '../game/save';
import { worst } from '../game/damage';
import { BODY_DONE, MECHANIC, PATCH_OFFER, TURBO_FITTED, greeting, jobDone, patchDone } from '../game/mechanic';
import { unlocked } from '../game/home';
import { rivalById } from '../game/story';
import { CRATE, TROPHIES } from '../game/trophies';
import {
  KNOBS, KNOB_INFO, KNOB_RANGE, PARTS, PART_INFO, activeSettings, horsepower, knobUnlocked, partName, partPrice, trophyOf, tuned, turbineSize,
  type Knob, type Part, type PartRef,
} from '../game/tuning';
import { JOBS, JOB_INFO, WARN, WEAR_KEYS, faultsOf, isBroken, jobNeeded, stranded, type Fault, type Job, type WearKey } from '../game/wear';
import { formatTime } from './hud';
import { beginScreen, button, classTag, credits, inline, liveText, render, when, type MenuHost } from './screen';

export type BenchMode = 'parts' | 'knobs' | 'look' | 'care' | 'store';

const MODES: [BenchMode, string][] = [['parts', 'Pezzi'], ['knobs', 'Regolazioni'], ['look', 'Estetica'], ['care', 'Manutenzione'], ['store', 'Scaffale']];

const WEAR_NAMES: Record<WearKey, string> = { oil: 'Olio', engine: 'Motore', turbo: 'Turbina', clutch: 'Frizione', tyres: 'Gomme', brakes: 'Freni', alignment: 'Convergenza', clean: 'Pulizia' };

const WEAR_TROUBLE: Record<WearKey, string> = {
  oil: 'Olio alla fine: senza, il motore si rompe in poche gare.',
  engine: 'Il motore perde cavalli e si scalda. Serve un tagliando, prima che si rompa.',
  turbo: 'La turbina è rimasta senz\'olio: fischia, è pigra e tra poco si ferma.',
  clutch: 'La frizione slitta a gas pieno.',
  tyres: 'Gomme finite: l\'auto tiene meno. Quando trema lo sterzo, manca poco alla foratura.',
  brakes: 'Pastiglie quasi finite: la staccata si allunga.',
  alignment: 'Convergenza storta dagli urti: risponde in ritardo e mangia le gomme.',
  clean: '',
};

const WEAR_FAULT: Record<Fault, string> = {
  engine: 'Motore rotto: così non si corre.', tyres: 'Gomma a terra: così non si corre.', turbo: 'Turbina morta: resta il motore aspirato.',
  clutch: 'Frizione finita: metà dei cavalli resta per strada.', brakes: 'Pastiglie finite: si frena col ferro.',
};

export const hasTurbine = (c: OwnedCar): boolean => turbineSize(carById(c.model), c.tuning) > 0;

const meter = (name: string, value: number, low: boolean): string => {
  const n = Math.round(value * 100);
  return `<div class="wear"><span>${name}</span><span class="meter ${low ? 'low' : ''}" role="img" aria-label="${n} su 100"><i style="width:${n}%"></i></span></div>`;
};

/** Guai da mostrare, dal più grave. */
export function troubles(c: OwnedCar): string[] {
  const relevant = (k: WearKey): boolean => k !== 'turbo' || hasTurbine(c);
  const dead = faultsOf(c.wear).filter(relevant);
  if (isBroken(c.wear)) return [WEAR_FAULT.engine];
  const tired = WEAR_KEYS.filter((k) => WARN[k] > 0 && c.wear[k] < WARN[k] && relevant(k) && !(dead as WearKey[]).includes(k));
  return [...dead.map((k) => WEAR_FAULT[k]), ...tired.map((k) => WEAR_TROUBLE[k])];
}

const theName = (id: string): string => inline(rivalById(id).name);

/** Dove sta un pezzo unico che non è nostro. */
function keeper(s: Save, id: string): string {
  if (id === CRATE) return 'Nella cassa dello zio';
  const thief = Object.keys(s.lost).find((r) => s.lost[r]!.includes(id));
  return thief ? `Te l'ha preso ${theName(thief)}` : `Lo tiene ${theName(id)}`;
}

/** Il lavoro sull'auto: lei al centro, i numeri a sinistra, i pezzi a destra. */
export class Bench {
  private mode: BenchMode = 'parts';
  private slot: Part | null = null;
  /** Pezzo ed estetica in prova: si vedono sull'auto prima di pagare. */
  private trial: PartRef | null = null;
  private look: Look | null = null;
  private message = '';
  /** Ultima battuta del meccanico; null finché non ha fatto niente. */
  private said: string | null = null;

  constructor(private readonly host: MenuHost, private readonly home: () => void, private readonly order: (slot: Part, stage: number) => void) {}

  open(mode: BenchMode = this.mode, message = ''): void {
    this.mode = mode;
    this.slot = null;
    this.trial = null;
    this.look = null;
    this.message = message;
    this.said = null;
    this.host.focus(null);
    this.draw(`button[data-act="mode"][data-value="${mode}"]`);
  }

  /** Apre un punto preciso, col pezzo già in prova: ci si arriva dal computer appena ordinato. */
  openPart(slot: Part, stage: number): void {
    this.open('parts');
    this.pick(slot);
    this.trial = stage;
    this.draw('.dock button:enabled');
  }

  private get save(): Save {
    return this.host.getSave();
  }

  private draw(focus: string): void {
    const s = this.save;
    const car = activeCar(s);
    const model = carById(car.model);
    const tuning = this.slot && this.trial !== null ? { ...car.tuning, [this.slot]: this.trial } : car.tuning;
    const look = this.look ?? car.look;
    const next = tuned(model, tuning, car.settings);
    this.host.frame('bench');
    this.host.preview({ spec: next, look, tuning, kit: car.kit, height: activeSettings(tuning, car.settings).height, clean: car.wear.clean, damage: car.damage });
    beginScreen();

    const tabs = Array.from({ length: SHEETS }, (_, i) => {
      const sheet = sheetOf(car, i);
      return button('sheet', `Assetto ${'ABC'[i]} ${sheet ? classTag(this.host, tuned(model, sheet.tuning, sheet.settings)) : '<small>vuoto</small>'}`, { value: String(i), kind: 'tab', pressed: i === car.sheet });
    }).join('');
    const pins = PARTS.map((p) => `<button class="pin" data-act="slot" data-value="${p}" data-pin="${p}" aria-pressed="${p === this.slot}"><i></i><span>${PART_INFO[p].name}</span></button>`).join('');
    const foot = MODES.map(([id, name]) => button('mode', name, { value: id, pressed: id === this.mode, kind: id === 'care' && troubles(car).length ? 'alert' : '' })).join('');
    const right = { parts: () => (this.slot ? this.partPanel(s, car, this.slot) : this.slotList(car)), knobs: () => this.knobPanel(car), look: () => this.lookPanel(s, car, look), care: () => this.carePanel(s, car), store: () => this.storePanel(s) }[this.mode]();

    render(
      `bench-${this.mode}-${this.slot ?? ''}`,
      `<header class="bench-top">${button('home', 'Indietro', { kind: 'quiet back' })}<h2>${model.name}</h2><div class="tabs">${tabs}</div>${when(s)}<b class="money">${credits(s.money)}</b></header>
       <aside class="bench-side bench-left">${this.numbers(car, next)}</aside>
       <div class="bench-stage" data-orbit>${this.mode === 'parts' ? pins : ''}</div>
       <aside class="bench-side bench-right">${this.message ? `<p class="message" role="status">${this.message}</p>` : ''}${right}</aside>
       <footer class="bench-foot">${button('test', 'Giro di prova', { kind: 'primary', disabled: stranded(car.wear) !== null })}${foot}</footer>`,
      {
        home: this.home,
        test: () => this.host.race({ kind: 'test' }),
        mode: (m) => this.open(m as BenchMode),
        sheet: (i) => this.switchSheet(Number(i)),
        slot: (p) => this.pick(p as Part),
        back: () => { const was = this.slot; this.open('parts'); this.refocus(`.slots button[data-value="${was}"]`); },
        try: (v) => { this.trial = /^\d$/.test(v) ? Number(v) : v; this.message = ''; this.draw(`button[data-act="try"][data-value="${v}"]`); },
        fit: () => { this.message = this.slot === 'turbo' && this.trial !== 0 ? `${MECHANIC}: «${TURBO_FITTED}»` : ''; this.commit(mount(s, car.id, this.slot!, this.trial!)); },
        order: () => this.order(this.slot!, Number(this.trial)),
        knob: (v) => {
          const [knob, step] = v.split(':') as [Knob, string];
          this.host.setSave(setKnob(s, car.id, knob, car.settings[knob] + Number(step)));
          this.draw(`button[data-act="knob"][data-value="${v}"]`);
        },
        reset: () => { this.host.setSave(resetKnobs(s, car.id)); this.draw('button[data-act="reset"]'); },
        look: (v) => {
          const [k, id] = v.split(':') as [keyof Look, string];
          this.look = { ...look, [k]: id };
          this.draw(`button[data-act="look"][data-value="${v}"]`);
        },
        dress: () => {
          this.host.setSave((['paint', 'rims', 'wing'] as const).reduce((acc, k) => buyLook(acc, car.id, k, look[k]), s));
          this.look = null;
          this.draw('button[data-act="mode"][data-value="look"]');
        },
        undress: () => { this.look = null; this.draw('button[data-act="mode"][data-value="look"]'); },
        job: (j) => { this.host.setSave(doJob(s, car.id, j as Job)); this.said = jobDone(j as Job); this.draw('button[data-act="job"]:enabled'); },
        body: () => { this.host.setSave(fixBody(s, car.id)); this.said = BODY_DONE; this.draw('button[data-act="job"]:enabled'); },
        patch: () => { this.host.setSave(patchCar(s, car.id)); this.said = patchDone(s.calendar.day + 1); this.draw('button[data-act="test"]'); },
        sell: (i) => { this.host.setSave(sellSpare(s, Number(i))); this.draw('button[data-act="sell"]:enabled'); },
      },
      focus,
      'bench',
    );
    this.host.pin([...document.querySelectorAll<HTMLElement>('[data-pin]')].map((element) => ({ part: element.dataset['pin'] as Part, element })));
  }

  private refocus(selector: string): void {
    document.querySelector<HTMLElement>(selector)?.focus();
  }

  private pick(slot: Part): void {
    this.mode = 'parts';
    this.slot = slot;
    this.trial = activeCar(this.save).tuning[slot];
    this.message = '';
    this.host.focus(slot);
    this.draw('.options button[aria-pressed="true"]');
  }

  private commit(next: Save): void {
    this.host.setSave(next);
    this.trial = activeCar(next).tuning[this.slot!];
    this.draw('.options button[aria-pressed="true"]');
  }

  private switchSheet(index: number): void {
    const { save, missing } = useSheet(this.save, activeCar(this.save).id, index);
    this.host.setSave(save);
    this.trial = this.slot ? activeCar(save).tuning[this.slot] : null;
    this.message = missing.length ? `Non hai più il pezzo di questa scheda per: ${missing.map((p) => PART_INFO[p].name.toLowerCase()).join(', ')}. Lì c'è quello di serie.` : '';
    this.draw(`button[data-act="sheet"][data-value="${index}"]`);
  }

  /** Colonna fissa: ogni numero com'è e, se si sta provando un pezzo, come diventerebbe. */
  private numbers(car: OwnedCar, next: ReturnType<typeof specOf>): string {
    const now = specOf(car);
    const trying = JSON.stringify(now) !== JSON.stringify(next);
    const change = (a: string, b: string, better: boolean): string => (trying && a !== b ? `<s>${a}</s><b class="${better ? 'up' : 'down'}">${b}</b>` : `<b>${a}</b>`);
    const badge = liveText(() => {
      const [a, b] = [this.host.rate(now), this.host.rate(next)];
      if (a === null || b === null) return '<b class="cls big">·</b>';
      const tag = (t: number): string => `<b class="cls big cls-${classOf(t)}">${classOf(t)}</b>`;
      return classOf(a) === classOf(b) ? tag(a) : `${tag(a)}<span class="to">diventa</span>${tag(b)}`;
    });
    const time = liveText(() => {
      const [a, b] = [this.host.rate(now), this.host.rate(next)];
      return a === null || b === null ? '<b>…</b>' : change(formatTime(a), formatTime(b), b < a);
    });
    const hint = liveText(() => {
      const t = this.host.rate(next);
      const up = t === null ? null : toNextClass(t);
      return up ? `Alla classe ${up.id} mancano ${Math.max(0.1, up.seconds).toFixed(1)} s` : t === null ? '' : 'Più su non c\'è niente';
    });
    const list = troubles(car);
    return `<div class="badge"><small>Classe</small>${badge}</div>
      <dl class="figures">
        <div><dt>Tremola in salita</dt><dd>${time}</dd></div>
        <div><dt>Potenza</dt><dd>${change(`${horsepower(now)} CV`, `${horsepower(next)} CV`, next.peakTorque > now.peakTorque)}</dd></div>
        <div><dt>Peso</dt><dd>${change(`${Math.round(now.mass)} kg`, `${Math.round(next.mass)} kg`, next.mass < now.mass)}</dd></div>
        <div><dt>Aderenza</dt><dd>${change(now.grip.toFixed(2), next.grip.toFixed(2), next.grip > now.grip)}</dd></div>
      </dl>
      <p class="dim small">${hint}</p>
      ${list.map((t) => `<p class="trouble">${t}</p>`).join('')}
      ${car.kit ? `<p class="dim small">Kit unico, ceduto da: ${rivalById(car.kit).name}.</p>` : ''}`;
  }

  private slotList(car: OwnedCar): string {
    const rows = PARTS.map((p) => {
      const ref = car.tuning[p];
      return button('slot', `<span>${PART_INFO[p].name}</span><small class="${trophyOf(ref) ? 'trophy' : ''}">${partName(p, ref)}</small>`, { value: p, kind: 'item' });
    }).join('');
    return `<h3>Cosa c'è montato</h3><div class="list slots">${rows}</div><p class="dim small">Scegli un punto sull'auto o dalla lista. Trascina per girarla.</p>`;
  }

  private partPanel(s: Save, car: OwnedCar, slot: Part): string {
    const { price } = carById(car.model);
    const pickRef = this.trial ?? car.tuning[slot];
    const option = (ref: PartRef, note: string, disabled = false): string =>
      button('try', `<span>${partName(slot, ref)}</span><small>${note}</small>`, { value: String(ref), kind: trophyOf(ref) ? 'item won' : 'item', pressed: ref === pickRef, disabled });
    const where = (ref: PartRef): string | null => {
      const place = locate(s, car, slot, ref);
      if (place === 'fitted') return 'Montato';
      if (place === 'stored') return ref === 0 ? 'Sempre tuo' : 'Sullo scaffale';
      return place === 'missing' ? null : `Su ${carById(place.car.model).name}`;
    };
    const stages = [1, 2, 3].map((stage) => {
      const own = where(stage);
      if (own) return option(stage, own);
      return stageOnSale(s, stage) ? option(stage, credits(partPrice(price, slot, stage))) : option(stage, `Dopo aver battuto ${theName(stageSeller(stage)!)}`, true);
    }).join('');
    const trophies = TROPHIES.filter((t) => t.slot === slot).map((t) => {
      const own = where(t.id);
      return own ? option(t.id, own) : `<button class="item won" disabled><span>Pezzo unico</span><small>${keeper(s, t.id)}</small></button>`;
    }).join('');
    const place = locate(s, car, slot, pickRef);
    const cost = typeof pickRef === 'number' && pickRef > 0 ? partPrice(price, slot, pickRef) : 0;
    const go = place === 'fitted' ? button('fit', 'Montato', { kind: 'primary', disabled: true })
      : place === 'stored' ? button('fit', pickRef === 0 ? 'Smonta' : 'Monta', { kind: 'primary' })
        : place === 'missing' ? button('order', `Ordina al computer, ${credits(cost)}`, { kind: 'primary' })
          : button('fit', `Togli da ${carById(place.car.model).name} e monta`, { kind: 'primary' });
    return `<div class="bar">${button('back', 'Tutti i pezzi', { kind: 'quiet' })}</div><h3>${PART_INFO[slot].name}</h3>
      <div class="list options">${option(0, where(0)!)}${stages}</div><h4>Pezzi unici</h4><div class="list options">${trophies}</div>
      <div class="card dock"><p><b>${partName(slot, pickRef)}</b><br><span class="dim">${trophyOf(pickRef)?.note ?? PART_INFO[slot].effect}</span></p>${go}</div>`;
  }

  private knobPanel(car: OwnedCar): string {
    const rows = KNOBS.map((k) => {
      const info = KNOB_INFO[k];
      const value = car.settings[k];
      if (!knobUnlocked(k, car.tuning)) {
        return `<li class="knob off"><b>${info.name}</b><small>Si sblocca con ${PART_INFO[info.needs].name.toLowerCase()}: ${PART_INFO[info.needs].stages[info.stage - 1]!.toLowerCase()} o meglio</small></li>`;
      }
      const ticks = Array.from({ length: 2 * KNOB_RANGE + 1 }, (_, i) => `<i class="${i - KNOB_RANGE === value ? 'on' : i === KNOB_RANGE ? 'zero' : ''}"></i>`).join('');
      return `<li class="knob"><b>${info.name}</b><small>${info.effect}</small>
        <div class="dial">${button('knob', info.low, { value: `${k}:-1`, disabled: value <= -KNOB_RANGE })}<span class="ticks" role="img" aria-label="${value} rispetto alla fabbrica">${ticks}</span>${button('knob', info.high, { value: `${k}:1`, disabled: value >= KNOB_RANGE })}</div></li>`;
    }).join('');
    const touched = KNOBS.some((k) => car.settings[k] !== 0);
    return `<h3>Regolazioni</h3><p class="dim small">Al centro c'è la fabbrica. Restano memorizzate nella scheda in uso.</p><ul class="knobs">${rows}</ul>${button('reset', 'Ripristina', { disabled: !touched })}`;
  }

  private lookPanel(s: Save, car: OwnedCar, look: Look): string {
    const slots = (['paint', 'rims', 'wing'] as const).map((slot) => {
      const options = LOOK_OPTIONS[slot].filter((o) => !('booth' in o) || unlocked(s, 'booth')).map((o) => {
        const paint = slot === 'paint' ? PAINTS.find((p) => p.id === o.id)! : null;
        const inner = paint
          ? `<span class="swatch" style="background:linear-gradient(${paint.upper} 62%, ${paint.lower} 62%)"></span><span class="sr">${o.name}</span>` : o.name;
        return button('look', inner, { value: `${slot}:${o.id}`, kind: paint ? 'chip paint' : 'chip', pressed: look[slot] === o.id });
      }).join('');
      const chosen = LOOK_OPTIONS[slot].find((o) => o.id === look[slot])!;
      const cost = lookPrice(car, slot, look[slot]);
      return `<h3>${LOOK_NAMES[slot]}: <span class="dim">${chosen.name}${cost ? `, ${credits(cost)}` : ''}</span></h3><div class="row tight">${options}</div>`;
    }).join('');
    const changed = (['paint', 'rims', 'wing'] as const).filter((k) => look[k] !== car.look[k]);
    const total = changed.reduce((sum, k) => sum + lookPrice(car, k, look[k]), 0);
    const confirm = changed.length === 0 ? '' : `<div class="card dock row">
      ${button('dress', total > s.money ? `Ti mancano ${credits(total - s.money)}` : total === 0 ? 'Monta' : `Monta per ${credits(total)}`, { kind: 'primary', disabled: total > s.money })}
      ${button('undress', 'Lascia com\'era')}</div>`;
    return `${slots}<p class="dim small">Cerchi e alettoni comprati restano di quest'auto: si rimontano gratis.${unlocked(s, 'booth') ? '' : ' Altri quattro colori aspettano la cabina, terza rata del garage.'}</p>${confirm}`;
  }

  private carePanel(s: Save, car: OwnedCar): string {
    const bars = WEAR_KEYS.filter((k) => k !== 'turbo' || hasTurbine(car)).map((k) => {
      const v = car.wear[k];
      const low = WARN[k] > 0 && v < WARN[k];
      return meter(WEAR_NAMES[k], v, low);
    }).join('');
    const jobs = JOBS.filter((j) => (j === 'rebuild' ? isBroken(car.wear) : j === 'turbo' ? hasTurbine(car) : j !== 'service' || !isBroken(car.wear))).map((j) => {
      const cost = jobCost(s, car, j);
      const needed = jobNeeded(car.wear, j);
      return button('job', `<span>${JOB_INFO[j].name}</span><small>${needed ? credits(cost) : 'A posto'}</small>`, { value: j, kind: 'item', disabled: !needed || cost > s.money });
    }).join('');
    const bill = bodyCost(s, car);
    const body = button('body', `<span>Carrozzeria</span><small>${bill > 0 ? credits(bill) : 'A posto'}</small>`, { kind: 'item', disabled: bill === 0 || bill > s.money });
    const patch = canPatch(s, car)
      ? `<div class="card rescue">${button('patch', 'Accetta il rappezzo', { kind: 'primary' })}</div>` : '';
    const words = this.said ?? (canPatch(s, car) ? PATCH_OFFER : greeting(car.wear, hasTurbine(car), car.damage));
    return `<figure class="mechanic"><blockquote>${words}</blockquote><figcaption>${MECHANIC}</figcaption></figure>${patch}<h3>Come sta</h3>${bars}${meter('Carrozzeria', 1 - worst(car.damage), false)}<h3>Lavori</h3><div class="list">${jobs}${body}</div>
      <p class="dim small">Il tagliando comprende l'olio. Sopra la soglia di spia l'auto va come nuova. Sporco e botte si vedono e basta.${unlocked(s, 'lift') ? ' Col ponte pagato è tutto a metà prezzo.' : ''}</p>`;
  }

  private storePanel(s: Save): string {
    const shelf = TROPHIES.map((t) => {
      const holder = s.cars.find((c) => c.tuning[t.slot] === t.id);
      const mine = holder ?? s.spares.some((x) => x.part === t.id);
      const note = holder ? `Su ${carById(holder.model).name}` : mine ? 'Sullo scaffale' : keeper(s, t.id);
      return `<li class="${mine ? 'won' : 'locked'}"><span>${mine ? t.name : '???'}<small>${PART_INFO[t.slot].name}</small></span><small>${note}</small></li>`;
    }).join('');
    const parts = s.spares.map((x, i) => ({ x, i })).filter(({ x }) => x.model !== null).map(({ x, i }) =>
      `<li><span>${partName(x.slot, x.part)}<small>${PART_INFO[x.slot].name}, per ${carById(x.model!).name}</small></span>${button('sell', `Vendi, ${credits(spareValue(x))}`, { value: String(i), kind: 'quiet' })}</li>`).join('');
    return `<h3>Pezzi unici</h3><ul class="shelf">${shelf}</ul><h3>Comprati, smontati</h3>${parts ? `<ul class="shelf">${parts}</ul>` : '<p class="dim">Niente sugli scaffali: quello che hai è tutto montato.</p>'}`;
  }
}
