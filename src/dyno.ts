import { FIRST_DAY } from './game/calendar';
import { CARS, carById } from './game/catalog';
import { COURSES, COURSE_IDS, type CourseId } from './game/courses';
import { dayClass, todaysOpponent } from './game/day';
import { INTACT, type Damage } from './game/damage';
import type { RaceEvent } from './game/events';
import { CLASSES, classOf, climbTime, type ClassId } from './game/rating';
import { activeCar, addCar, setDamage, setWear, specOf, type OwnedCar, type Save } from './game/save';
import { CHAPTERS, nextRival } from './game/story';
import { PARTS, PART_INFO, partName, uniform } from './game/tuning';
import { FRESH, WEAR_KEYS, type Wear, type WearKey } from './game/wear';
import { hasTurbine, troubles } from './ui/bench';
import type { Menu } from './ui/menu';
import { beginScreen, button, credits, render, when, type Backdrop } from './ui/screen';

/**
 * Banco prova, aperto da `?dyno` nell'indirizzo. Usa un salvataggio suo e non tocca la partita vera.
 * Vive tutto qui: per toglierlo si cancellano questo file e i richiami a `DYNO` in main.ts.
 */
export const DYNO = new URLSearchParams(location.search).has('dyno');

interface Host {
  getSave(): Save;
  setSave(s: Save): void;
  race(event: RaceEvent): void;
  frame(backdrop: Backdrop): void;
}

/** Un guasto da provare: a pochi secondi dal cedere, e già ceduto. */
const TRIALS: { id: string; name: string; how: string; edge: Partial<Wear>; dead: Partial<Wear> | null; turbine?: true }[] = [
  { id: 'turbo', name: 'Turbina', how: 'Monta una turbina media se manca, e toglie l\'olio', edge: { oil: 0.02, turbo: 0.12 }, dead: { turbo: 0 }, turbine: true },
  { id: 'cooling', name: 'Raffreddamento', how: 'Tagliando saltato: si scalda e taglia', edge: { engine: 0.05 }, dead: null },
  { id: 'engine', name: 'Motore', how: 'Senza olio né tagliando', edge: { oil: 0, engine: 0.05 }, dead: { engine: 0 } },
  { id: 'brakes', name: 'Pastiglie', how: 'Meglio in discesa', edge: { brakes: 0.02 }, dead: { brakes: 0 } },
  { id: 'tyres', name: 'Gomme', how: 'Trema lo sterzo, poi fora', edge: { tyres: 0.03 }, dead: { tyres: 0 } },
  { id: 'clutch', name: 'Frizione', how: 'Gas col freno a mano per finirla', edge: { clutch: 0.06 }, dead: { clutch: 0 } },
];

/** Carrozzerie pronte da guardare, senza dover sbattere. */
const BODIES: Record<string, { name: string; damage: Damage }> = {
  scratched: { name: 'Graffiata', damage: { ...INTACT, left: 0.22, right: 0.2, noseLeft: 0.22, tailRight: 0.18 } },
  dented: { name: 'Ammaccata', damage: { ...INTACT, nose: 0.3, noseLeft: 0.45, left: 0.3, tailRight: 0.4, right: 0.25 } },
  smashed: { name: 'Fari rotti', damage: { ...INTACT, nose: 0.45, noseLeft: 0.65, left: 0.3, tail: 0.35, tailRight: 0.62 } },
  wrecked: { name: 'Paraurti giù', damage: { nose: 0.7, noseLeft: 1, left: 0.55, tailLeft: 0.4, tail: 0.6, tailRight: 0.9, right: 0.5, noseRight: 0.45 } },
};

const NAMES: Record<WearKey, string> = { oil: 'Olio', engine: 'Motore', turbo: 'Turbina', clutch: 'Frizione', tyres: 'Gomme', brakes: 'Freni', alignment: 'Convergenza', clean: 'Pulizia' };

export function installDyno(menu: Menu, host: Host): void {
  const badge = document.createElement('div');
  badge.id = 'dyno';
  badge.textContent = 'Warranty void';
  document.body.append(badge);
  /** Classe degli avversari di giorno; null: la stessa dell'auto. */
  let against: ClassId | null = null;

  const measured = new Map<string, ClassId>();
  /** Classe vera dell'auto com'è montata adesso, usura esclusa come nel gioco. */
  const classNow = (car: OwnedCar): ClassId => {
    const key = JSON.stringify([car.model, car.tuning, car.settings]);
    if (!measured.has(key)) measured.set(key, classOf(climbTime(COURSES.tremola.track, specOf(car))));
    return measured.get(key)!;
  };
  // L'auto si cambia anche in garage: la targhetta deve dire sempre cosa si sta guidando.
  const label = (): void => {
    const car = activeCar(host.getSave());
    const text = `Warranty void / ${carById(car.model).name} / classe ${classNow(car)}`;
    if (badge.textContent !== text) badge.textContent = text;
  };
  setInterval(label, 1000);

  const update = (change: (s: Save, car: OwnedCar) => Save, focus: string): void => {
    const s = host.getSave();
    host.setSave(change(s, activeCar(s)));
    open(focus);
  };
  const withCar = (s: Save, car: OwnedCar): Save => ({ ...s, cars: s.cars.map((c) => (c.id === car.id ? car : c)) });
  const wear = (s: Save, car: OwnedCar, next: Partial<Wear>): Save => setWear(s, car.id, { ...car.wear, ...next });
  /** Al banco le gare non finiscono mai. */
  const race = (night: boolean, event: (s: Save) => RaceEvent | null): void => {
    const s = host.getSave();
    host.setSave({ ...s, calendar: { ...s.calendar, night }, done: [] });
    const e = event(host.getSave());
    if (e) host.race(e);
  };

  const open = (focus = 'button[data-act="edge"]'): void => {
    host.frame('side');
    const s = host.getSave();
    const car = activeCar(s);
    const model = carById(car.model);
    label();
    menu.previewOwned(car);
    const mine = classNow(car);
    const level = [0, 1, 2, 3].find((n) => PARTS.every((k) => car.tuning[k] === n)) ?? -1;
    const fitted = PARTS.filter((k) => car.tuning[k] !== 0).map((k) => `${PART_INFO[k].name}: ${partName(k, car.tuning[k])}`);
    const field = dayClass(against ?? mine);
    const chapter = CHAPTERS.findIndex((c) => c.rivals.some((r) => !s.beaten.includes(r.id)));
    const ailing = troubles(car);
    beginScreen();
    const trials = TRIALS.map((t) => `<li><span><b>${t.name}</b><small>${t.how}</small></span>${button('edge', 'Al limite', { value: t.id, kind: 'chip' })}${button('dead', 'Rotto', { value: t.id, kind: 'chip', disabled: !t.dead })}</li>`).join('');
    const bars = WEAR_KEYS.map((k) => `<li><span><b>${NAMES[k]}</b><small>${(car.wear[k] * 100).toFixed(0)}%</small></span>${button('wear', 'Meno 10', { value: `${k}:-0.1`, kind: 'chip' })}${button('wear', 'Più 10', { value: `${k}:0.1`, kind: 'chip' })}</li>`).join('');
    const chips = <T extends string | number>(act: string, items: readonly (readonly [T, string])[], current: T): string => `<div class="row tight">${items.map(([v, label]) => button(act, label, { value: String(v), kind: 'chip', pressed: v === current })).join('')}</div>`;
    render('dyno', `<div class="bar">${button('home', 'Indietro', { kind: 'quiet back' })}${when(s)}<b class="money">${credits(s.money)}</b></div><h2>Banco prova</h2>
      <p class="dim">Salvataggio separato: la partita vera non si tocca.</p>
      <div class="card"><p><b>${model.name}</b>, classe <b class="cls cls-${mine}">${mine}</b></p><p>${fitted.length ? fitted.join('. ') : 'Tutta di serie'}.</p>
      <p>Di giorno trovi ${todaysOpponent(field, s.races).name}, classe <b class="cls cls-${field.id}">${field.id}</b>.</p></div>
      ${ailing.map((t) => `<p class="trouble">${t}</p>`).join('')}
      <h3>Parti</h3><div class="row tight">${COURSE_IDS.map((id) => button('duel', `${COURSES[id].name}, ${COURSES[id].way.toLowerCase()}`, { value: id, kind: 'primary' })).join('')}</div>
      <div class="row tight">${button('night', `Di notte contro: ${nextRival(s.beaten)?.name ?? 'nessuno, storia finita'}`, { kind: 'primary', disabled: !nextRival(s.beaten) })}${button('bench', 'Vai all\'auto')}</div>
      <h3>Classe dell'avversario</h3>${chips('against', [['', 'La mia'], ...CLASSES.map((c) => [c.id, c.id] as const)] as const, against ?? '')}
      <h3>Rompi qualcosa</h3><ul class="trials">${trials}</ul><div class="row">${button('fresh', 'Rimetti tutto a nuovo')}</div>
      <h3>Carrozzeria</h3><div class="row tight">${Object.entries(BODIES).map(([id, b]) => button('body', b.name, { value: id, kind: 'chip' })).join('')}</div>
      <h3>Auto</h3>${chips('car', CARS.map((c) => [c.id, c.name] as const), car.model)}
      <h3>Pezzi</h3>${chips('level', [0, 1, 2, 3].map((n) => [n, n === 0 ? 'Di serie' : `Stadio ${n}`] as const), level)}
      <h3>Capitolo</h3>${chips('chapter', CHAPTERS.map((_, i) => [i, String(i + 1)] as const), chapter)}
      <h3>Crediti</h3>${chips('money', [[0, 'Al verde'], [2000, '2000'], [50000, '50000']] as const, s.money)}
      <h3>Giorno</h3><div class="row tight">${button('day', 'Indietro di uno', { value: '-1', kind: 'chip', disabled: s.calendar.day <= 1 })}${button('day', 'Avanti di uno', { value: '1', kind: 'chip' })}${button('hour', s.calendar.night ? 'Fai giorno' : 'Fai notte', { kind: 'chip' })}</div>
      <h3>Usura, voce per voce</h3><ul class="trials">${bars}</ul>`, {
      home: () => menu.title(),
      bench: () => menu.workshop('care'),
      edge: (id) => {
        const t = TRIALS.find((x) => x.id === id)!;
        update((x, c) => wear(t.turbine && !hasTurbine(c) ? withCar(x, { ...c, tuning: { ...c.tuning, turbo: 2 } }) : x, c, { ...FRESH, ...t.edge }), `button[data-act="edge"][data-value="${id}"]`);
      },
      dead: (id) => {
        const t = TRIALS.find((x) => x.id === id)!;
        update((x, c) => wear(t.turbine && !hasTurbine(c) ? withCar(x, { ...c, tuning: { ...c.tuning, turbo: 2 } }) : x, c, { ...FRESH, ...t.dead }), `button[data-act="dead"][data-value="${id}"]`);
      },
      body: (id) => update((x, c) => setDamage(x, c.id, BODIES[id]!.damage), `button[data-act="body"][data-value="${id}"]`),
      fresh: () => update((x, c) => setDamage(wear(x, c, FRESH), c.id, INTACT), 'button[data-act="fresh"]'),
      wear: (v) => {
        const [k, step] = v.split(':') as [WearKey, string];
        update((x, c) => wear(x, c, { [k]: Math.min(1, Math.max(0, Math.round((c.wear[k] + Number(step)) * 100) / 100)) }), `button[data-act="wear"][data-value="${v}"]`);
      },
      duel: (id) => race(false, (x) => {
        const day = dayClass(against ?? classNow(activeCar(x)));
        return { kind: 'duel', day, course: id as CourseId, opponent: todaysOpponent(day, x.races) };
      }),
      against: (id) => { against = (id || null) as ClassId | null; open(`button[data-act="against"][data-value="${id}"]`); },
      night: () => race(true, (x) => { const rival = nextRival(x.beaten); return rival && { kind: 'night', rival }; }),
      car: (id) => update((x) => { const owned = x.cars.find((c) => c.model === id); return owned ? { ...x, activeId: owned.id } : { ...addCar(x, id), activeId: x.nextId }; }, `button[data-act="car"][data-value="${id}"]`),
      level: (n) => update((x, c) => withCar(x, { ...c, tuning: uniform(Number(n)) }), `button[data-act="level"][data-value="${n}"]`),
      chapter: (i) => update((x) => ({ ...x, beaten: CHAPTERS.slice(0, Number(i)).flatMap((c) => c.rivals.map((r) => r.id)), lost: {}, finished: null }), `button[data-act="chapter"][data-value="${i}"]`),
      money: (n) => update((x) => ({ ...x, money: Number(n) }), `button[data-act="money"][data-value="${n}"]`),
      day: (step) => update((x) => ({ ...x, done: [], calendar: { ...FIRST_DAY, night: x.calendar.night, day: Math.max(1, x.calendar.day + Number(step)) } }), `button[data-act="day"][data-value="${step}"]`),
      hour: () => update((x) => ({ ...x, done: [], calendar: { ...x.calendar, night: !x.calendar.night } }), 'button[data-act="hour"]'),
    }, focus);
  };
  menu.extra = { label: 'Banco prova', open: () => open() };
}
