import { describe, expect, it } from 'vitest';
import { CARS, CATEGORIES, carById } from '../src/game/catalog';
import { hasKit } from '../src/render/kits';
import { CLASSES, classOf, climbTime, toNextClass } from '../src/game/rating';
import {
  OtherVersion, activeCar, bodyCost, closeOpen, keepBest, passTime, spendRace, buyCar, buyLook, canPatch, canRace, doJob, fixBody, jobCost, locate, looseParts, mount, newSave, orderPart, parseSave, passStake, payRate, patchCar, raceSpecOf,
  resaleValue, sellCar, sellSpare, setDamage, setKnob, setWear, settleClimb, settleDuel, settleHeat, settlePass, settleRace, specOf, stakeFor, useSheet, type Save,
} from '../src/game/save';
import { CUPS, HEATS, cupById, refusal } from '../src/game/cups';
import { TITLES, titleFor } from '../src/game/calendar';
import { CLUES, cluesOf } from '../src/game/clues';
import { RATES, mailbox } from '../src/game/home';
import { castOf, chapterTonight, cupToday, isGone, openCourses, pending, waiting } from '../src/game/lot';
import { JURORS, LINES, PASSERS, TIMEKEEPERS } from '../src/game/people';
import { COURSES, COURSE_IDS, DRIFT_TRACK } from '../src/game/courses';
import { DRIFT_TARGETS, NO_DRIFT, driftMedal, driftStep, driftTotal } from '../src/game/drift';
import { DAY, admitted, dayClass, climbReward, duelReward, medalFor, todaysOpponent } from '../src/game/day';
import { CHAPTERS, RIVALS, nextRival, rivalById, rivalUnlocked, storyComplete } from '../src/game/story';
import { CRATE, TROPHIES } from '../src/game/trophies';
import { FACTORY, PARTS, STOCK, tuned, turbineSize, turboBoost, uniform, type Part } from '../src/game/tuning';
import { COLD, SHAKING, news, strain, type Condition } from '../src/game/faults';
import { DENTED, HANGING, INTACT, SMASHED, ZONES, damageStep, overall, worst } from '../src/game/damage';
import { greeting } from '../src/game/mechanic';
import { FAULTS, FRESH, WARN, faultsOf, isBroken, stranded, wearStep, worn, type Wear } from '../src/game/wear';
import { NO_INPUT, placeCar, placeholderCar, type CarState } from '../src/sim/car';
import { botInput } from '../src/sim/bot';
import { pilotLine } from '../src/sim/line';
import { SIM_DT, createContext, createRace, stepRace } from '../src/sim/race';
import { buildTrack, sampleTrack } from '../src/sim/track';
import { TREMOLA } from '../src/sim/tremola';
import { BENCH_ROAD } from './strada-campione';
import { boostTarget } from '../src/ui/dash';
import { litLamps } from '../src/ui/lamps';

const rich = (): Save => ({ ...newSave(), money: 500000, rates: 1, beaten: RIVALS.map((r) => r.id) });
/** Ordina al computer e monta, come fa il giocatore in due passi. */
const buyPart = (s: Save, id: number, slot: Part, stage: number): Save => mount(orderPart(s, s.cars.find((c) => c.id === id)!.model, slot, stage), id, slot, stage);
const withTrophy = (s: Save, id: string): Save => ({ ...s, spares: [...s.spares, { slot: TROPHIES.find((t) => t.id === id)!.slot, part: id, model: null }] });
/** Tutto ciò che il giocatore possiede, ordinato: montare e smontare non deve creare né perdere pezzi. */
const inventory = (s: Save): string[] =>
  [...s.spares.map((x) => `${x.slot}:${x.part}`), ...s.cars.flatMap((c) => PARTS.filter((p) => c.tuning[p] !== 0).map((p) => `${p}:${c.tuning[p]}`))].sort();

describe('pezzi', () => {
  it('di serie e senza regolazioni non cambiano nulla', () => {
    for (const car of CARS) expect(tuned(car, STOCK)).toEqual(car);
  });

  it('tutti i pezzi dello stesso stadio valgono gli upgrade su cui è stata approvata la guida', () => {
    const before = [[1.05 * 1.07, 1.015, 1.02, 0.965], [1.1 * 1.15, 1.03, 1.04, 0.93], [1.16 * 1.24, 1.05, 1.065, 0.89]] as const;
    for (const car of CARS) {
      before.forEach(([torque, redline, grip, mass], i) => {
        const now = tuned(car, uniform(i + 1));
        expect(now.peakTorque / car.peakTorque).toBeCloseTo(torque, 10);
        expect(now.redline / car.redline).toBeCloseTo(redline, 10);
        expect(now.grip / car.grip).toBeCloseTo(grip, 10);
        expect(now.mass / car.mass).toBeCloseTo(mass, 10);
      });
    }
  });

  it('si comprano, si smontano e si rimontano senza ripagarli', () => {
    let s = buyPart(rich(), 1, 'turbo', 2);
    const { money } = s;
    s = mount(s, 1, 'turbo', 0);
    expect(specOf(activeCar(s))).toEqual(carById('falena'));
    expect(s.spares).toEqual([{ slot: 'turbo', part: 2, model: 'falena' }]);
    s = mount(s, 1, 'turbo', 2);
    expect(s.money).toBe(money);
    expect(s.spares).toEqual([]);
  });

  it('un pezzo comprato va solo sul suo modello, un trofeo ovunque ma su un\'auto alla volta', () => {
    let s = withTrophy(buyCar(mount(buyPart(rich(), 1, 'turbo', 1), 1, 'turbo', 0), 'vedova'), 'cantoniere');
    expect(() => mount(s, 2, 'turbo', 1)).toThrow();
    s = mount(s, 1, 'turbo', 'cantoniere');
    const all = inventory(s);
    expect(locate(s, s.cars[1]!, 'turbo', 'cantoniere')).toEqual({ car: s.cars[0] });
    s = mount(s, 2, 'turbo', 'cantoniere');
    expect(s.cars.map((c) => c.tuning.turbo)).toEqual([0, 'cantoniere']);
    expect(inventory(s)).toEqual(all);
  });

  it('gli stadi alti arrivano in negozio battendo i boss', () => {
    const early = { ...rich(), beaten: [] };
    expect(() => buyPart(early, 1, 'engine', 2)).toThrow('vendita');
    expect(activeCar(buyPart({ ...early, beaten: ['turista', 'locale', 'postina'] }, 1, 'engine', 2)).tuning.engine).toBe(2);
  });

  it('le schede rimontano i pezzi e dicono quali mancano', () => {
    let s = buyPart(rich(), 1, 'engine', 3);
    s = setKnob(s, 1, 'gearing', 3);
    s = useSheet(s, 1, 1).save;
    s = setKnob(mount(s, 1, 'engine', 0), 1, 'gearing', 0);
    const all = inventory(s);
    s = useSheet(s, 1, 0).save;
    expect(activeCar(s).tuning.engine).toBe(3);
    expect(activeCar(s).settings.gearing).toBe(3);
    expect(inventory(s)).toEqual(all);
    s = useSheet(s, 1, 1).save;
    const back = useSheet(sellSpare(s, 0), 1, 0);
    expect(back.missing).toEqual(['engine']);
    expect(activeCar(back.save).tuning.engine).toBe(0);
  });

  it('le regolazioni valgono solo col pezzo che le sblocca', () => {
    const odd = { gearing: 5, brakeBias: -5, height: -5, balance: 5 };
    expect(tuned(carById('falena'), STOCK, odd)).toEqual(carById('falena'));
    const spec = tuned(carById('falena'), uniform(2), odd);
    const base = tuned(carById('falena'), uniform(2), FACTORY);
    for (const k of ['finalDrive', 'brakeFrontBias', 'cgHeight', 'rearGripBias'] as const) expect(spec[k]).not.toBe(base[k]);
  });

  it('ogni rivale ha il suo trofeo', () => {
    expect(TROPHIES.map((t) => t.id).sort()).toEqual([...RIVALS.map((r) => r.id), CRATE].sort());
  });
});

describe('classi', () => {
  const track = buildTrack(TREMOLA);
  const time = (model: string, t = STOCK): number => climbTime(track, tuned(carById(model), t));

  it('la stessa configurazione dà sempre lo stesso tempo', () => {
    expect(time('vedova', uniform(2))).toBe(time('vedova', { ...uniform(2) }));
  });

  it('i pezzi che spingono o tengono fanno salire più in fretta, e smontarli fa tornare indietro', () => {
    for (const { id } of CARS) {
      for (const slot of ['engine', 'turbo', 'tyres', 'weight'] as const) expect(time(id, { ...STOCK, [slot]: 3 })).toBeLessThan(time(id));
      // Con i soli pezzi in vendita si attraversa almeno un confine: le schede servono a qualcosa.
      expect(classOf(time(id, uniform(3)))).not.toBe(classOf(time(id)));
    }
  }, 30000);

  it('coprono tutti i tempi senza buchi', () => {
    expect(classOf(0)).toBe('S');
    expect(classOf(999)).toBe('E');
    CLASSES.slice(0, -1).forEach((c, i) => expect(classOf(c.under)).toBe(CLASSES[i + 1]!.id));
    expect(toNextClass(CLASSES[0].under + 1)).toEqual({ id: 'S', seconds: 1 });
    expect(toNextClass(100)).toBeNull();
  });
});

describe('manutenzione', () => {
  const spec = carById('falena');
  const driving = { ...placeholderCar(), vx: 18, rpm: spec.redline * 0.8 };
  const drive = (wear: typeof FRESH, seconds: number, car = driving): typeof FRESH => {
    let w = wear;
    for (let i = 0; i < seconds / SIM_DT; i++) w = wearStep(w, spec, car, { ...NO_INPUT, throttle: 1 }, SIM_DT);
    return w;
  };

  it('sopra le soglie l\'auto si guida come nuova, sotto peggiora', () => {
    expect(worn(spec, WARN)).toEqual(spec);
    expect(worn(spec, { ...FRESH, engine: 0.1 }).peakTorque).toBeLessThan(spec.peakTorque);
    expect(worn(spec, { ...FRESH, tyres: 0 }).grip).toBeGreaterThan(spec.grip * 0.9);
  });

  it('il motore si rompe solo se lo si trascura, e prima avvisa', () => {
    const hour = drive({ ...FRESH }, 600);
    expect(isBroken(hour)).toBe(false);
    let w = { ...FRESH, oil: 0 };
    let warned = 0;
    let seconds = 0;
    for (; !isBroken(w) && seconds < 3600; seconds += 10) {
      w = drive(w, 10);
      if (w.engine < WARN.engine) warned += 10;
    }
    expect(isBroken(w)).toBe(true);
    expect(seconds).toBeGreaterThan(120);
    expect(warned).toBeGreaterThan(40);
  });

  it('guidare di traverso e sbattere consuma di più', () => {
    expect(drive({ ...FRESH }, 5, { ...driving, slide: 1 }).tyres).toBeLessThan(drive({ ...FRESH }, 5).tyres);
    expect(wearStep(FRESH, spec, { ...driving, impact: 8 }, NO_INPUT, SIM_DT).alignment).toBeLessThan(1);
  });

  it('i lavori si pagano e rimettono a posto; chi è a secco riceve il rappezzo', () => {
    const tired = setWear(rich(), 1, { oil: 0, engine: 0, turbo: 0.1, clutch: 0.1, tyres: 0.1, brakes: 0.1, alignment: 0.1, clean: 0 });
    let s = tired;
    for (const job of ['rebuild', 'turbo', 'clutch', 'tyres', 'brakes', 'alignment', 'wash'] as const) s = doJob(s, 1, job);
    expect(activeCar(s).wear).toEqual(FRESH);
    expect(s.money).toBeLessThan(tired.money);
    expect(() => patchCar(tired, 1)).toThrow();
    const broke = { ...tired, money: jobCost(tired, activeCar(tired), 'rebuild') - 1 };
    expect(canPatch(broke, activeCar(broke))).toBe(true);
    const running = patchCar(broke, 1);
    expect(isBroken(activeCar(running).wear)).toBe(false);
    expect(running.money).toBe(broke.money);
    expect(raceSpecOf(activeCar(running)).peakTorque).toBeLessThan(spec.peakTorque);
  });
});

describe('economia', () => {
  it('non si compra senza soldi', () => {
    expect(() => buyCar({ ...newSave(), rates: 1 }, 'cervo')).toThrow('Crediti');
    expect(() => buyPart({ ...newSave(), money: 0 }, 1, 'engine', 1)).toThrow('Crediti');
  });

  it('comprare e rivendere è sempre in perdita', () => {
    const start = rich();
    let s = buyCar(start, 'vedova');
    for (const p of PARTS) s = buyPart(s, s.activeId, p, 3);
    s = sellCar(s, s.activeId);
    expect(s.money).toBeLessThan(start.money);
    expect(s.activeId).toBe(1);
  });

  it('l\'ultima auto non si vende', () => {
    expect(() => sellCar(rich(), 1)).toThrow();
  });

  it('vendendo un\'auto i trofei restano', () => {
    const s = mount(withTrophy(buyCar(rich(), 'vedova'), 'notaia'), 2, 'turbo', 'notaia');
    expect(sellCar(s, 2).spares).toEqual([{ slot: 'turbo', part: 'notaia', model: null }]);
  });

  it('cerchi e alettoni comprati si rimontano gratis', () => {
    let s = buyLook(rich(), 1, 'rims', 'mesh');
    const { money } = s;
    s = buyLook(buyLook(s, 1, 'rims', 'stock'), 1, 'rims', 'mesh');
    expect(s.money).toBe(money);
  });

  it('lo stato originale non viene modificato', () => {
    const s = rich();
    const copy = structuredClone(s);
    buyLook(buyPart(buyCar(s, 'gufo'), 2, 'tyres', 1), 2, 'paint', 'red');
    expect(s).toEqual(copy);
  });
});

describe('storia', () => {
  it('ha identificativi unici, auto esistenti e un boss per capitolo', () => {
    expect(new Set(RIVALS.map((r) => r.id)).size).toBe(RIVALS.length);
    for (const c of CHAPTERS) {
      expect(c.rivals.filter((r) => r.boss)).toEqual([c.rivals.at(-1)]);
      for (const r of c.rivals) expect(CATEGORIES).toContain(carById(r.car).category);
    }
  });

  it('il boss si sblocca dopo i suoi rivali, il capitolo dopo il boss', () => {
    expect(rivalUnlocked(rivalById('postina'), ['turista'])).toBe(false);
    expect(rivalUnlocked(rivalById('postina'), ['turista', 'locale'])).toBe(true);
    expect(rivalUnlocked(rivalById('fornaio'), ['turista', 'locale'])).toBe(false);
    expect(rivalUnlocked(rivalById('fornaio'), ['turista', 'locale', 'postina'])).toBe(true);
  });

  it('il boss cede l\'auto con le sue modifiche, una volta sola', () => {
    const boss = rivalById('postina');
    const ready = { ...newSave(), beaten: ['turista', 'locale'] };
    const first = settleRace(ready, boss, true);
    expect(first.trophy).toBe('postina');
    expect(first.save.spares).toEqual([{ slot: 'weight', part: 'postina', model: null }]);
    expect(first.wonCar).toBe('grillo');
    expect(first.save.cars).toHaveLength(2);
    expect(first.save.cars[1]!.tuning).toEqual(uniform(1));
    expect(first.save.cars[1]!.kit).toBe('postina');
    // Un boss battuto non torna, e se tornasse non pagherebbe due volte.
    const again = settleRace(first.save, boss, true);
    expect([again.wonCar, again.trophy, again.reward]).toEqual([null, null, 0]);
    expect(again.save).toEqual({ ...first.save, races: 2, wins: 2 });
  });

  it('ogni boss ha un kit suo e cede un\'auto già preparata, senza toccare quelle del giocatore', () => {
    const bosses = RIVALS.filter((r) => r.boss);
    for (const boss of bosses) {
      expect(hasKit(boss.id)).toBe(true);
      const own = { ...buyCar(rich(), boss.car), beaten: RIVALS.slice(0, RIVALS.indexOf(boss)).map((r) => r.id) };
      const { save } = settleRace(own, boss, true);
      expect(save.cars.map((c) => c.kit)).toEqual([null, null, boss.id]);
      expect(save.cars[1]).toEqual(own.cars[1]);
      for (const p of PARTS) expect(save.cars[2]!.tuning[p] as number).toBeGreaterThanOrEqual(1);
    }
    for (const r of RIVALS.filter((x) => !x.boss)) expect(hasKit(r.id)).toBe(false);
  });

  it('si completa sfidando sempre il prossimo', () => {
    let s = newSave();
    for (let r = nextRival(s.beaten); r; r = nextRival(s.beaten)) s = settleRace(s, r, true).save;
    expect(storyComplete(s.beaten)).toBe(true);
    expect(s.cars).toHaveLength(1 + CHAPTERS.length);
  });
});

describe('coppe', () => {
  it('ogni avversario rispetta la regola e la classe della sua coppa, e almeno uno è al limite', () => {
    const track = buildTrack(TREMOLA);
    for (const cup of CUPS) {
      const classes = cup.field.map((o) => {
        const spec = tuned(carById(o.car), o.tuning);
        const cls = classOf(climbTime(track, spec));
        expect([cup.id, o.name, refusal(cup, { spec, tuning: o.tuning }, cls)]).toEqual([cup.id, o.name, null]);
        return cls;
      });
      expect(classes).toContain(cup.limit);
    }
  }, 30000);

  it('ferma chi non c\'entra e chi va troppo forte', () => {
    const cup = CUPS.find((c) => c.id === 'traino')!;
    expect(refusal(cup, { spec: carById('falena'), tuning: STOCK }, 'E')).toMatch(/trazione anteriore/);
    expect(refusal(cup, { spec: carById('grillo'), tuning: STOCK }, 'C')).toMatch(/classe C/);
    expect(refusal(cup, { spec: carById('grillo'), tuning: STOCK }, 'E')).toBeNull();
  });

  it('si vince con due manche su tre, e la seconda volta paga meno', () => {
    const cup = CUPS[0]!;
    const run = (s: Save, results: boolean[]) => results.reduce((o, won) => settleHeat(o.save, cup, won), { save: s } as ReturnType<typeof settleHeat>);
    const early = run(newSave(), [true, true]);
    expect([early.final, early.save.cups, early.save.cup]).toEqual(['won', [cup.id], null]);
    expect(run(newSave(), [false, true]).final).toBeNull();
    expect(run(newSave(), [false, true, true]).final).toBe('won');
    expect(run(newSave(), [false, false]).final).toBe('lost');
    expect(run(newSave(), [false, false]).save.money).toBe(newSave().money);
    expect(run(early.save, [true, true]).save.money - early.save.money).toBeLessThan(early.save.money - newSave().money);
    const middle = run(newSave(), [true]).save;
    expect(parseSave(JSON.parse(JSON.stringify(middle)))).toEqual(middle);
    expect(middle.cup!.heat).toBeLessThan(HEATS);
    // Cominciarne un'altra azzera quella in corso.
    expect(settleHeat(middle, CUPS[1]!, true).total).toBe(1);
  });
});

describe('regole di notte', () => {
  const [a, b] = [carById('falena'), carById('cervo')];
  const flat = { pace: 0.85, mistakeRate: 0, seed: 1 };
  const from = (rule: 'sprint' | 'lead', mine: number, his: number) => {
    const ctx = createContext(COURSES.lucomagno.track, a, b, flat, rule);
    const s = createRace(ctx);
    return stepRace(ctx, { ...s, tick: 3000, player: placeCar(ctx.track, mine, 2), bot: placeCar(ctx.track, his, -2) }, NO_INPUT).result;
  };

  it('a distacco chiude chi va oltre gli 80 metri, a tempo solo il traguardo', () => {
    expect(from('lead', 600, 500)).toMatchObject({ winner: 'player', reason: 'lead' });
    expect(from('lead', 500, 600)).toMatchObject({ winner: 'bot', reason: 'lead' });
    expect(from('lead', 560, 500)).toBeNull();
    expect(from('sprint', 900, 500)).toBeNull();
    const end = COURSES.lucomagno.track.finishS;
    expect(from('sprint', end + 1, end - 20)).toMatchObject({ winner: 'player', reason: 'finish' });
    expect(from('lead', end - 20, end + 1)).toMatchObject({ winner: 'bot', reason: 'finish' });
  });

  it('chi impone una classe la rispetta', () => {
    for (const c of CHAPTERS) {
      if (!c.limit) continue;
      for (const r of c.rivals) expect(admitted(classOf(climbTime(COURSES.tremola.track, tuned(carById(r.car), r.tuning))), c.limit), r.id).toBe(true);
    }
  });

  it('un record di quando la storia era più corta non vale più', () => {
    expect(parseSave({ ...newSave(), best: 5 }).best).toBeNull();
    expect(parseSave({ ...newSave(), best: 8 }).best).toBe(8);
  });
});

describe('calendario', () => {
  const night = (id: string) => ({ kind: 'night', rival: rivalById(id) }) as const;
  const drift = { kind: 'drift', day: DAY[0]!, slot: 'drift' } as const;

  it('alterna giorno e notte, e ognuno corre una volta sola', () => {
    let s = newSave();
    expect(s.calendar).toEqual({ day: 1, night: false });
    expect(canRace(s, night('turista'))).toBe(false);
    s = spendRace(s, drift);
    expect(() => spendRace(s, drift)).toThrow();
    s = passTime(s);
    expect([s.calendar, s.done]).toEqual([{ day: 1, night: true }, []]);
    expect(() => spendRace(s, drift)).toThrow();
    s = spendRace(s, night('turista'));
    expect(canRace(s, night('turista'))).toBe(false);
    s = passTime(s);
    expect([s.calendar, canRace(s, drift)]).toEqual([{ day: 2, night: false }, true]);
  });

  it('una gara lasciata a metà è persa anche ricaricando la pagina', () => {
    const s = passTime(newSave());
    const back = closeOpen(parseSave(JSON.parse(JSON.stringify(spendRace(s, night('turista'))))));
    expect([back.done, back.open, back.races]).toEqual([['turista'], null, 1]);
    expect(back.money).toBe(s.money - 240);
    expect(closeOpen(back)).toBe(back);
    const day = DAY[0]!;
    const passing = closeOpen(spendRace(s, { kind: 'pass', day, course: 'tremola', opponent: day.field[0]!, slot: 'pass0' }));
    expect([passing.money, passing.done]).toEqual([s.money - passStake(s, day), ['pass0']]);
    const heat = closeOpen(spendRace(newSave(), { kind: 'cup', cup: CUPS[0]!, heat: 0, slot: 'cup' }));
    expect([heat.cup, heat.done]).toEqual([{ id: CUPS[0]!.id, heat: 1, won: 0 }, []]);
    // La coppa continua il giorno dopo.
    expect(passTime(passTime(heat)).cup).toEqual(heat.cup);
  });

  it('il garage non consuma tempo, il rappezzo sì', () => {
    const s = passTime(newSave());
    const dead = { ...s, cars: [{ ...s.cars[0]!, wear: { ...FRESH, engine: 0 } }] };
    expect(doJob({ ...dead, money: 100000 }, 1, 'rebuild').calendar).toEqual(s.calendar);
    expect(patchCar({ ...dead, money: 0 }, 1).calendar).toEqual({ day: 2, night: false });
  });

  it('il record è il minor numero di giorni e resta nelle partite nuove', () => {
    const all = RIVALS.map((r) => r.id);
    const last = rivalById(all.at(-1)!);
    const at = (day: number, best: number | null): Save => ({ ...newSave(), beaten: all.slice(0, -1), best, calendar: { day, night: true } });
    const first = settleRace(at(9, null), last, true);
    expect([first.finish, first.save.finished, first.save.best]).toEqual([{ days: 9, previous: null }, 9, 9]);
    expect(settleRace(at(12, 9), last, true).save.best).toBe(9);
    expect(settleRace(first.save, last, true).finish).toBeNull();
    expect(keepBest(newSave(), first.save).best).toBe(9);
    expect(parseSave(JSON.parse(JSON.stringify(first.save)))).toEqual(first.save);
  });

  it('il titolo migliore è raggiungibile, e i peggiori non scadono', () => {
    expect(TITLES[0]!.within).toBeGreaterThanOrEqual(CHAPTERS.length);
    expect(TITLES.map((t) => t.within)).toEqual([...TITLES].map((t) => t.within).sort((a, b) => a - b));
    expect(titleFor(500).name).toBe('Villeggiante');
  });

  it('al risveglio si sa cosa è cambiato dal mattino prima', () => {
    const s = passTime(newSave());
    const won = passTime(settleRace(spendRace(s, night('turista')), rivalById('turista'), true).save);
    expect(won.dawn).toEqual({ money: 2300, trophies: ['turista'], clues: 0, cars: 1 });
    expect(passTime(won).dawn).toEqual(won.dawn);
  });
});

describe('pezzi in palio', () => {
  const beat = (s: Save, ...ids: string[]): Save => ids.reduce((x, id) => settleRace(x, rivalById(id), true).save, s);

  it('chi non ha pezzi unici perde crediti, mai più di quanti ne ha', () => {
    const r = rivalById('turista');
    const before = newSave();
    expect(stakeFor(before, r)).toEqual({ credits: 240 });
    const lost = settleRace(before, r, false);
    expect(lost.save).toEqual({ ...before, money: before.money - 240, races: 1 });
    const broke = settleRace({ ...before, money: 40 }, r, false);
    expect([broke.reward, broke.save.money]).toEqual([-40, 0]);
    expect(settleRace(broke.save, r, false).save.money).toBe(0);
  });

  it('va sempre l\'ultimo vinto, e battendo chi lo tiene torna insieme al suo', () => {
    const s = beat(newSave(), 'turista', 'locale');
    const postina = rivalById('postina');
    expect(stakeFor(s, postina)).toEqual({ part: 'locale' });
    const lost = settleRace(s, postina, false);
    expect([lost.lost, lost.reward, lost.save.trophies, lost.save.lost]).toEqual(['locale', 0, ['turista'], { postina: ['locale'] }]);
    expect(inventory(lost.save)).toEqual(['tyres:turista']);
    const twice = settleRace(lost.save, postina, false).save;
    expect([twice.trophies, twice.lost]).toEqual([[], { postina: ['locale', 'turista'] }]);
    expect(stakeFor(twice, postina)).toEqual({ credits: 600 });
    const back = settleRace(twice, postina, true);
    expect([back.returned, back.save.trophies, back.save.lost]).toEqual([['locale', 'turista'], ['locale', 'turista', 'postina'], {}]);
    expect(inventory(back.save).filter((x) => /:[a-z]/.test(x))).toEqual(['suspension:locale', 'tyres:turista', 'weight:postina']);
    for (const x of [lost.save, twice, back.save]) expect(parseSave(JSON.parse(JSON.stringify(x)))).toEqual(x);
  });

  it('un pezzo perso si smonta dall\'auto, e al suo posto torna il migliore comprato', () => {
    let s = { ...beat(newSave(), 'turista'), money: 50000 };
    s = mount(buyPart(s, 1, 'tyres', 1), 1, 'tyres', 'turista');
    const { save } = settleRace(s, rivalById('locale'), false);
    expect([activeCar(save).tuning.tyres, save.spares]).toEqual([1, []]);
    const bare = settleRace(mount(beat(newSave(), 'turista'), 1, 'tyres', 'turista'), rivalById('locale'), false).save;
    expect(activeCar(bare).tuning).toEqual(STOCK);
  });

  it('i pezzi non si duplicano né spariscono, comunque vada', () => {
    let s = newSave();
    for (let i = 0; nextRival(s.beaten); i++) {
      s = settleRace(s, nextRival(s.beaten)!, i % 3 === 2).save;
      const held = [...s.trophies, ...Object.values(s.lost).flat()];
      expect([...held].sort()).toEqual([...s.beaten].sort());
    }
    expect(s.lost).toEqual({});
  });

  it('un salvataggio ritoccato a mano non regala pezzi', () => {
    const s = beat(newSave(), 'turista', 'locale');
    expect(parseSave({ ...s, trophies: ['zio', 'locale', 'locale'] }).trophies).toEqual(['turista', 'locale']);
    expect(parseSave({ ...s, lost: { postina: ['turista', 'zio'], turista: ['locale'] } }).lost).toEqual({});
  });
});

describe('garage', () => {
  it('le rate si pagano in ordine e sbloccano auto, sconto, colori e cassa', () => {
    const s = { ...newSave(), money: 100000 };
    expect(() => buyCar(s, 'zanzara')).toThrow('vendita');
    expect(() => payRate(newSave())).toThrow('Crediti');
    const [one, two, three, four, five] = RATES.reduce<Save[]>((all) => [...all, payRate(all.at(-1)!)], [s]).slice(1) as [Save, Save, Save, Save, Save];
    expect(buyCar(one, 'zanzara').cars).toHaveLength(2);
    const worn = (x: Save): Save => setWear(x, 1, { ...FRESH, tyres: 0.1 });
    expect(jobCost(two, activeCar(worn(two)), 'tyres')).toBeLessThanOrEqual(jobCost(one, activeCar(worn(one)), 'tyres') / 2 + 10);
    expect(() => buyLook(two, 1, 'paint', 'dawn')).toThrow('cabina');
    expect(activeCar(buyLook(three, 1, 'paint', 'dawn')).look.paint).toBe('dawn');
    expect([three.spares, four.spares.map((x) => x.part)]).toEqual([[], [CRATE]]);
    expect(five.money).toBe(100000 - RATES.reduce((sum, r) => sum + r.price, 0));
    expect(() => payRate(five)).toThrow();
    // Il pezzo dello zio non finisce mai in palio, nemmeno se è l'unico.
    expect(stakeFor(five, rivalById('turista'))).toEqual({ credits: 240 });
    expect(parseSave(JSON.parse(JSON.stringify(five)))).toEqual(five);
  });

  it('un pezzo ordinato arriva subito e aspetta di essere montato', () => {
    const s = orderPart(rich(), 'falena', 'engine', 1);
    expect([looseParts(s, activeCar(s)), activeCar(s).tuning.engine]).toEqual([['engine'], 0]);
    expect(looseParts(mount(s, 1, 'engine', 1), activeCar(s))).toEqual([]);
  });

  it('ogni boss lascia un indizio, e la posta cresce con la storia', () => {
    expect(CLUES.map((c) => c.boss)).toEqual(CHAPTERS.map((c) => c.rivals.at(-1)!.id));
    expect(cluesOf(['turista', 'locale', 'postina']).map((c) => c.boss)).toEqual(['postina']);
    expect(mailbox(rich()).length).toBeGreaterThan(mailbox(newSave()).length);
  });
});

describe('parcheggio', () => {
  const night = (s: Save): Save => ({ ...s, calendar: { ...s.calendar, night: true }, done: [] });

  it('ha sempre cinque posti diversi, di giorno e di notte, e tutti sanno cosa dire', () => {
    const cars = [newSave(), { ...newSave(), beaten: RIVALS.slice(0, 15).map((r) => r.id) }, { ...newSave(), beaten: RIVALS.map((r) => r.id) }];
    for (const base of cars) for (const { id } of CLASSES) for (let day = 1; day <= 12; day++) for (const dark of [false, true]) {
      const cast = castOf({ ...base, calendar: { day, night: dark } }, id);
      expect(cast.map((c) => c.place).sort()).toEqual([0, 1, 2, 3, 4]);
      expect(new Set(cast.map((c) => c.slot)).size).toBe(5);
      expect(new Set(cast.map((c) => c.name)).size, `${id} giorno ${day}`).toBe(5);
      for (const c of cast) expect(c.says?.length, c.name).toBeGreaterThan(3);
      // Le manche dopo portano altra gente: nemmeno loro stanno già in un altro posto.
      for (const c of cast) if (c.event.kind === 'cup') for (const o of c.event.cup.field) expect(cast.filter((x) => x !== c).map((x) => x.name)).not.toContain(o.name);
    }
    expect(DAY.flatMap((d) => d.field.map((o) => o.name)).filter((n) => !LINES[n])).toEqual([]);
    expect(new Set([...TIMEKEEPERS, ...JURORS, ...PASSERS].map((x) => x.name)).size).toBe(TIMEKEEPERS.length + JURORS.length + PASSERS.length);
  });

  it('di giorno si vincono solo crediti contro la propria classe o quella sopra', () => {
    for (const { id } of CLASSES) for (const c of castOf(newSave(), id)) {
      expect(['duel', 'climb', 'drift', 'cup']).toContain(c.event.kind);
      if ('day' in c.event) expect(admitted(id, c.event.day.id)).toBe(true);
    }
  });

  it('di notte il boss aspetta i suoi due rivali, e chi è battuto non torna', () => {
    let s = night(newSave());
    expect(castOf(s, 'E').map((c) => c.slot)).toEqual(['pass0', 'turista', 'locale', 'pass1', 'postina']);
    expect(pending(s, 'E')).toBe(4);
    for (const id of ['turista', 'locale']) s = settleRace(spendRace(s, { kind: 'night', rival: rivalById(id) }), rivalById(id), true).save;
    expect(waiting(s, 'E').map((c) => [c.slot, c.locked])).toEqual([['pass0', false], ['pass1', false], ['postina', false]]);
    s = settleRace(spendRace(s, { kind: 'night', rival: rivalById('postina') }), rivalById('postina'), true).save;
    // Il capitolo nuovo comincia la notte dopo.
    expect([chapterTonight(s)!.id, waiting(s, 'E').map((c) => c.slot)]).toEqual(['sbarra', ['pass0', 'pass1']]);
    const next = night(passTime(s));
    expect(chapterTonight(next)!.id).toBe('turno');
    expect(waiting(next, 'E')).toHaveLength(5);
  });

  it('chi perde ritrova lo stesso rivale la notte dopo', () => {
    const s = settleRace(spendRace(night(newSave()), { kind: 'night', rival: rivalById('turista') }), rivalById('turista'), false).save;
    const slot = (x: Save) => castOf(x, 'E').find((c) => c.slot === 'turista')!;
    expect(isGone(s, slot(s))).toBe(true);
    const next = night(passTime(s));
    expect(isGone(next, slot(next))).toBe(false);
  });

  it('di passaggio si vincono e si perdono soltanto crediti', () => {
    const d = DAY[0]!;
    const s = settleRace(newSave(), rivalById('turista'), true).save;
    const [won, lost] = [settlePass(s, d, true), settlePass(s, d, false)];
    expect([won.reward, lost.reward]).toEqual([400, -120]);
    for (const x of [won.save, lost.save]) expect([x.trophies, x.spares]).toEqual([s.trophies, s.spares]);
  });

  it('la coppa di oggi ammette l\'auto, e quella in corso resta finché non finisce', () => {
    expect(cupToday(newSave(), 'E')).toBeNull();
    const s = { ...buyCar(rich(), 'grillo') };
    const cup = cupToday(s, 'E')!;
    expect(refusal(cup, { spec: carById('grillo'), tuning: STOCK }, 'E')).toBeNull();
    const running = settleHeat(s, cup, true).save;
    expect([running.done, cupToday({ ...running, activeId: 1 }, 'S')!.id]).toEqual([[], cup.id]);
    expect(settleHeat(running, cup, true).save.done).toEqual(['cup']);
  });

  it('ogni passo si apre col suo primo capitolo, in salita e in discesa', () => {
    const until = (boss: string) => openCourses(RIVALS.slice(0, RIVALS.findIndex((r) => r.id === boss) + 1).map((r) => r.id)).filter((id) => !id.endsWith('-giu'));
    expect(openCourses([])).toEqual(['tremola', 'tremola-giu']);
    expect(until('postina')).toEqual(['tremola', 'novena']);
    expect(until('frontaliere')).toEqual(['tremola', 'novena', 'sanbernardino']);
    expect(until('notaia')).toEqual(['tremola', 'novena', 'sanbernardino', 'spluga']);
    // Il Lucomagno ha una sbarra, e la chiave la tiene il Cantoniere.
    expect(until('spalaneve')).not.toContain('lucomagno');
    expect(until('cantoniere')).toContain('lucomagno');
    expect(openCourses(RIVALS.map((r) => r.id))).toHaveLength(COURSE_IDS.length);
  });
});

describe('derapata', () => {
  const { from, to } = DRIFT_TRACK.corners[0]!;
  const at = (s: number, more: object = {}) => ({ ...placeCar(DRIFT_TRACK, s, 0), vx: 11, vy: 5, ...more });
  /** Percorre la prima curva con lo stesso assetto a ogni metro. */
  const slide = (more: object, d = NO_DRIFT) => {
    for (let s = from; s <= to; s += 0.1) d = driftStep(d, DRIFT_TRACK, at(s, more), 1, SIM_DT);
    return d;
  };

  it('premia angolo e velocità, non la guida pulita', () => {
    const normal = driftTotal(slide({}));
    expect(normal).toBeGreaterThan(100);
    expect(driftTotal(slide({ vy: 0.5 }))).toBe(0);
    expect(driftTotal(slide({ vx: 11, vy: 8 }))).toBeGreaterThan(normal);
    expect(driftTotal(slide({ vx: 6.6, vy: 3 }))).toBeLessThan(normal);
  });

  it('girare sul posto o ripassare sullo stesso asfalto non rende nulla', () => {
    let d = driftStep(NO_DRIFT, DRIFT_TRACK, at(from + 5), 1, SIM_DT);
    for (let i = 0; i < 1000; i++) d = driftStep(d, DRIFT_TRACK, at(from + 5), 1, SIM_DT);
    expect(driftTotal(d)).toBe(0);
    const once = slide({});
    expect(driftTotal(slide({}, once))).toBe(driftTotal(once));
  });

  it('raddrizzando si incassa, contro il guardrail si perde', () => {
    let safe = slide({});
    const points = driftTotal(safe);
    for (let i = 0; i < 120; i++) safe = driftStep(safe, DRIFT_TRACK, at(to + 1, { vy: 0 }), 2, SIM_DT);
    expect([safe.running, driftTotal(safe)]).toEqual([0, points]);
    const crash = driftStep(slide({}), DRIFT_TRACK, at(to, { impact: 4 }), 2, SIM_DT);
    expect([driftTotal(crash), crash.last?.lost]).toEqual([0, true]);
    expect(driftTotal(driftStep(safe, DRIFT_TRACK, at(to + 2, { impact: 4 }), 3, SIM_DT))).toBe(points);
  });

  it('ha soglie in ordine', () => {
    expect(DRIFT_TARGETS.map(driftMedal)).toEqual(['oro', 'argento', 'bronzo']);
    expect(driftMedal(DRIFT_TARGETS[2] - 1)).toBeNull();
  });
});

describe('manometro', () => {
  it('sale coi giri e con lo stadio, va in depressione a gas chiuso', () => {
    expect(boostTarget(2, 6000, 0)).toBeLessThan(0);
    expect(boostTarget(2, 6000, 1)).toBeGreaterThan(boostTarget(2, 3000, 1));
    expect(boostTarget(3, 6000, 1)).toBeGreaterThan(boostTarget(1, 6000, 1));
  });

  it('senza turbina che spinge resta fra la depressione e lo zero', () => {
    for (const rpm of [1000, 4000, 7000]) {
      expect(boostTarget(0, rpm, 0)).toBeLessThan(-0.5);
      expect(boostTarget(0, rpm, 1)).toBeCloseTo(0);
      for (const gas of [0, 0.3, 0.7, 1]) expect(boostTarget(0, rpm, gas)).toBeLessThanOrEqual(0);
    }
  });
});

describe('turbo di fabbrica', () => {
  it('Tarantola e Cervo ce l\'hanno di serie, e un pezzo montato conta di più', () => {
    const size = (id: string, turbo = 0) => turbineSize(carById(id), { ...STOCK, turbo });
    expect(CARS.filter((c) => size(c.id) > 0).map((c) => c.id)).toEqual(['tarantola', 'cervo']);
    expect(size('tarantola', 1)).toBeGreaterThan(size('tarantola'));
    expect([size('falena', 1), size('cervo', 3)]).toEqual([1, 3]);
    expect(turboBoost(carById('falena'), STOCK)).toBe(1);
    expect(turboBoost(carById('cervo'), { ...STOCK, turbo: 1 })).toBeGreaterThan(turboBoost(carById('cervo'), STOCK));
  });

  it('apre la coppa delle turbo e, a turbina morta, resta aspirata', () => {
    const entry = (id: string) => ({ spec: carById(id), tuning: STOCK });
    expect([cupById('soffio').allows(entry('tarantola')), cupById('soffio').allows(entry('gufo'))]).toEqual([true, false]);
    expect([cupById('polmoni').allows(entry('tarantola')), cupById('polmoni').allows(entry('gufo'))]).toEqual([false, true]);
    const spec = carById('tarantola');
    const c = placeCar(COURSES.tremola.track, 0, 0);
    const gas = { ...NO_INPUT, throttle: 1 };
    const run = (turbo: number) => {
      let k = COLD;
      let throttle = 1;
      for (let i = 0; i < 240; i++) { const o = strain(gas, { ...FRESH, turbo }, k, spec, c, turboBoost(spec, STOCK), SIM_DT); k = o.condition; throttle = o.input.throttle; }
      return throttle;
    };
    expect(run(1)).toBe(1);
    expect(run(0)).toBeCloseTo(1 / 1.25, 2);
  });
});

describe('giorno', () => {
  it('ogni avversario corre davvero nella sua classe', () => {
    const track = buildTrack(TREMOLA);
    expect(DAY.map((d) => d.id)).toEqual([...CLASSES.map((c) => c.id)].reverse());
    for (const d of DAY) for (const o of d.field) expect([o.name, classOf(climbTime(track, tuned(carById(o.car), o.tuning)))]).toEqual([o.name, d.id]);
  }, 30000);

  it('si entra nella propria classe o in una più veloce', () => {
    expect(admitted('C', 'C')).toBe(true);
    expect(admitted('C', 'A')).toBe(true);
    expect(admitted('C', 'D')).toBe(false);
    expect(DAY.every((d) => admitted('E', d.id))).toBe(true);
  });

  it('paga sempre, anche chi perde ed è al verde, e soltanto in crediti', () => {
    const broke = { ...newSave(), money: 0 };
    for (const d of DAY) {
      for (const save of [settleDuel(broke, d, true).save, settleDuel(broke, d, false).save, settleClimb(broke, d, 'tremola', 999).save]) {
        expect(save.money).toBeGreaterThan(0);
        expect(save).toEqual({ ...broke, money: save.money, races: 1, wins: save.wins, records: save.records });
      }
      expect(duelReward(d, true)).toBeGreaterThan(duelReward(d, false));
      expect(climbReward(d, 'oro')).toBeGreaterThan(climbReward(d, 'argento'));
    }
  });

  it('la cronoscalata tiene il tempo migliore', () => {
    const d = DAY[0]!;
    const first = settleClimb(newSave(), d, 'tremola', d.targets.tremola[1]);
    expect([first.medal, first.previous]).toEqual(['argento', null]);
    const worse = settleClimb(first.save, d, 'tremola', d.targets.tremola[1] + 1);
    expect([worse.medal, worse.save.records['tremola:E']]).toEqual(['bronzo', d.targets.tremola[1]]);
    expect(medalFor(d, 'tremola', d.targets.tremola[2] + 0.1)).toBeNull();
    expect(parseSave(JSON.parse(JSON.stringify(worse.save)))).toEqual(worse.save);
  });

  it('gli avversari cambiano a ogni gara corsa', () => {
    const d = DAY[0]!;
    expect(todaysOpponent(d, 0)).not.toBe(todaysOpponent(d, 1));
    expect(todaysOpponent(d, d.field.length)).toBe(todaysOpponent(d, 0));
  });

  it('nel duello vince chi arriva primo, e l\'energia non conta', () => {
    const track = COURSES.tremola.short;
    const spec = carById('falena');
    const ctx = createContext(track, spec, spec, DAY[0]!.field[0]!, 'sprint');
    let s = createRace(ctx);
    while (!s.result && s.time < 200) s = stepRace(ctx, s, NO_INPUT);
    expect(s.result?.winner).toBe('bot');
    expect(s.bot.s).toBeGreaterThanOrEqual(track.finishS);
    expect([s.player.energy, s.bot.energy]).toEqual([100, 100]);
  });
});

describe('salvataggio', () => {
  it('sopravvive a esportazione e importazione', () => {
    let s = settleRace({ ...buyLook(buyCar(rich(), 'zanzara'), 2, 'wing', 'gt'), beaten: [], done: ['duel'], begun: true, read: 3 }, rivalById('turista'), true).save;
    s = setKnob(buyPart(mount(s, 2, 'tyres', 'turista'), 2, 'engine', 1), 2, 'gearing', -2);
    s = useSheet(setWear(s, 2, { ...FRESH, oil: 0.4 }), 2, 2).save;
    expect(parseSave(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });

  it('un salvataggio di un\'altra versione si riconosce', () => {
    for (const version of [1, 2, 3, 4, 5, 6, 99]) expect(() => parseSave({ ...newSave(), version })).toThrow(OtherVersion);
  });

  it('il kit di un boss non va su un modello diverso', () => {
    const bought = buyCar(rich(), 'cervo');
    const fake = { ...bought, cars: bought.cars.map((c) => ({ ...c, kit: 'postina' })) };
    expect(parseSave(fake).cars.map((c) => c.kit)).toEqual([null, null]);
  });

  it('rifiuta dati rotti con un messaggio', () => {
    const s = newSave();
    const broken: unknown[] = [
      null, [], 'x', {}, { ...s, version: 99 }, { ...s, money: -1 }, { ...s, money: 'tanti' }, { ...s, cars: [] },
      { ...s, activeId: 7 }, { ...s, cars: [{ ...s.cars[0], model: 'panda' }] },
      { ...s, cars: [{ ...s.cars[0], tuning: { ...STOCK, engine: 9 } }] }, { ...s, cars: [{ ...s.cars[0], tuning: { ...STOCK, engine: 'cantoniere' } }] },
      { ...s, spares: [0, 1].map(() => ({ slot: 'turbo', part: 'cantoniere', model: null })) }, { ...s, cars: [{ ...s.cars[0], wear: { ...FRESH, oil: 2 } }] }, { ...s, cars: [s.cars[0], s.cars[0]] },
    ];
    for (const b of broken) expect(() => parseSave(b)).toThrow('Salvataggio non valido');
  });

  it('ignora progressi impossibili ed estetica sconosciuta', () => {
    const s = newSave();
    expect(parseSave({ ...s, beaten: ['cantoniere', 'turista', 'boh'] }).beaten).toEqual(['turista']);
    const odd = { ...s, cars: [{ ...s.cars[0], look: { paint: 'fucsia', rims: 'mesh', wing: 'stock' } }] };
    expect(parseSave(odd).cars[0]!.look).toEqual({ paint: 'panda', rims: 'mesh', wing: 'stock' });
  });

  it('una vendita vale metà del listino, pezzi compresi', () => {
    expect(resaleValue(activeCar(buyPart(rich(), 1, 'engine', 1)))).toBe(4690);
  });
});

describe('difficoltà', () => {
  // Il difetto segnalato: con la Falena di serie, classe E, si batteva comodamente la classe B.
  it('un ottimo pilota con l\'auto di partenza vince in classe E e perde in classe B', () => {
    const road = COURSES.tremola.short;
    const mine = tuned(carById('falena'), STOCK);
    const line = pilotLine(road, mine);
    const wins = (id: string): number => dayClass(id).field.filter((o) => {
      const c = createContext(road, mine, tuned(carById(o.car), o.tuning), o, 'sprint');
      let s = createRace(c);
      while (!s.result) s = stepRace(c, s, botInput(mine, road, line, { pace: 0.98, mistakeRate: 0.04, seed: 8 }, s.player, s.bot));
      return s.result.winner === 'player';
    }).length;
    expect(wins('E')).toBe(3);
    expect(wins('B')).toBe(0);
  });
});

describe('sorpassi', () => {
  it('un avversario più veloce passa, anche se chi sta davanti non si sposta', () => {
    const road = COURSES.tremola.short;
    const mine = tuned(carById('falena'), STOCK);
    const line = pilotLine(road, mine);
    for (const o of dayClass('B').field) {
      const c = createContext(road, mine, tuned(carById(o.car), o.tuning), o, 'sprint');
      const grid = createRace(c);
      let s = { ...grid, player: placeCar(road, road.startS + 25, 0), bot: placeCar(road, road.startS, 0) };
      while (!s.result) s = stepRace(c, s, botInput(mine, road, line, { pace: 1, mistakeRate: 0, seed: 3 }, s.player, { ...s.bot, s: -500 }));
      expect(s.result.winner, o.name).toBe('bot');
    }
  });
});

describe('spie e stop', () => {
  it('ogni spia si accende per il suo motivo, il motore rotto lampeggia', () => {
    const off = { handbrake: false, heat: 0, wear: FRESH, condition: COLD, turbine: true };
    expect(new Set(Object.values(litLamps(off)))).toEqual(new Set(['off']));
    expect(litLamps({ ...off, condition: { ...COLD, temp: 0.95 } }).temp).toBe('on');
    expect(litLamps({ ...off, condition: { ...COLD, temp: 0.95, cut: true } }).temp).toBe('broken');
    expect([litLamps({ ...off, wear: { ...FRESH, turbo: 0.3 } }).turbo, litLamps({ ...off, turbine: false, wear: { ...FRESH, turbo: 0.3 } }).turbo]).toEqual(['on', 'off']);
    for (const [lamp, key] of [['pads', 'brakes'], ['tyres', 'tyres'], ['clutch', 'clutch']] as const) expect(litLamps({ ...off, wear: { ...FRESH, [key]: 0 } })[lamp]).toBe('broken');
    expect(litLamps({ ...off, handbrake: true }).handbrake).toBe('on');
    expect(litLamps({ ...off, heat: 1.1 }).heat).toBe('on');
    expect(litLamps({ ...off, wear: { ...FRESH, oil: 0.1 } }).oil).toBe('on');
    expect([litLamps({ ...off, wear: { ...FRESH, engine: 0.2 } }).engine, litLamps({ ...off, wear: { ...FRESH, engine: 0 } }).engine]).toEqual(['on', 'broken']);
  });

  it('gli stop si accendono col pedale, non col freno a mano né in retromarcia', () => {
    const c = createContext(buildTrack(TREMOLA), carById('falena'), carById('falena'), { pace: 0.8, mistakeRate: 0, seed: 1 });
    const rolling = { ...createRace(c), tick: 120 * 5 };
    const moving = { ...rolling, player: { ...rolling.player, vx: 15 } };
    const lit = (s: typeof moving, i: Partial<typeof NO_INPUT>): boolean => stepRace(c, s, { ...NO_INPUT, ...i }).stops[0];
    expect([lit(moving, { brake: 0.5 }), lit(moving, { handbrake: true }), lit({ ...moving, player: { ...moving.player, vx: -2 } }, { brake: 1 })]).toEqual([true, false, false]);
  });
});

describe('guasti', () => {
  const spec = tuned(carById('tarantola'), uniform(3));
  /** Una salita intera col pilota che guida di traverso, con guasti e consumi come in gara. */
  const climb = (start: Partial<Wear>, abuse: Partial<typeof NO_INPUT> = {}, seconds = 400, road = BENCH_ROAD): { wear: Wear; condition: Condition; said: string[]; time: number; hottest: number } => {
    let wear: Wear = { ...FRESH, ...start };
    let condition: Condition = COLD;
    const c = createContext(road, worn(spec, wear), spec, { pace: 0, mistakeRate: 0, seed: 1 }, 'sprint');
    const line = pilotLine(road, c.player);
    let s = createRace(c);
    const said: string[] = [];
    let hottest = 0;
    while (!s.result && s.time < seconds) {
      const asked = { ...botInput(c.player, road, line, { pace: 0.97, mistakeRate: 0, seed: 3 }, s.player, s.bot), ...abuse };
      const then = { wear, condition };
      const out = strain(asked, wear, condition, c.player, s.player, 1.3, SIM_DT);
      condition = out.condition;
      hottest = Math.max(hottest, condition.temp);
      s = stepRace(c, s, out.input);
      wear = wearStep(wear, c.player, s.player, out.input, SIM_DT, true);
      const text = news(then.wear, wear, then.condition, condition, true);
      if (text) said.push(text);
    }
    return { wear, condition, said, time: s.time, hottest };
  };

  it('un\'auto curata riceve esattamente i comandi del pilota', () => {
    const c = { ...placeCar(BENCH_ROAD, 200, 0), vx: 25, rpm: 6000 };
    const edge = { ...WARN, clean: 0 } as Wear;
    for (const wear of [{ ...FRESH }, edge]) for (const boost of [1, 1.3]) {
      const input = { ...NO_INPUT, throttle: 1, steer: 0.3 };
      const out = strain(input, wear, COLD, spec, c, boost, SIM_DT);
      expect(out.input).toBe(input);
      expect(out.condition).toEqual({ ...COLD, time: SIM_DT });
    }
  });

  it('chi parte senza spie accese non si rompe mai per strada', () => {
    const limit = Object.fromEntries(Object.entries(WARN).map(([k, v]) => [k, Math.min(1, v + 0.001)])) as Wear;
    for (const road of [BENCH_ROAD, buildTrack(TREMOLA)]) {
      const end = climb(limit, {}, 400, road);
      expect(faultsOf(end.wear)).toEqual([]);
      expect(stranded(end.wear)).toBeNull();
    }
  }, 60000);

  it('ogni guasto arriva dopo il suo avviso, e a parità di guida arriva uguale', () => {
    const turbo = climb({ oil: 0, turbo: 0.12, engine: 1 });
    expect(turbo.said.some((t) => t.includes('Turbina'))).toBe(true);
    expect(turbo.condition.spool).toBeLessThan(0.05);
    const tyres = climb({ tyres: SHAKING + 0.01 });
    expect(tyres.said[0]).toContain('trema');
    expect(tyres.said[1]).toContain('Gomma a terra');
    expect(climb({ tyres: SHAKING + 0.01 })).toEqual(tyres);
    expect(climb({ engine: 0.05 }).said[0]).toContain('bollente');
    expect(climb({ clutch: 0.1 }, { throttle: 1, handbrake: true }, 60).said[0]).toContain('Frizione');
  }, 120000);

  it('guidare normalmente non consuma la frizione in modo fastidioso', () => {
    expect(1 - climb({}).wear.clutch).toBeLessThan(0.12);
  }, 60000);

  it('chi è al verde riparte sempre, qualunque cosa sia ceduta', () => {
    for (const fault of FAULTS) {
      const base = newSave();
      const owned = { ...base, cars: base.cars.map((c) => ({ ...c, tuning: uniform(1) })), money: 0 };
      const s = setWear(owned, 1, { ...FRESH, [fault]: 0 });
      expect(canPatch(s, activeCar(s))).toBe(true);
      const after = patchCar(s, 1);
      expect(faultsOf(activeCar(after).wear)).toEqual([]);
      expect(after.calendar.day).toBe(s.calendar.day + 1);
    }
  });

  it('il Turbina parla di ciò che è rotto, e della turbina solo se c\'è', () => {
    expect(new Set(FAULTS.map((f) => greeting({ ...FRESH, [f]: 0 }, true, INTACT))).size).toBe(FAULTS.length);
    expect(greeting({ ...FRESH, turbo: 0 }, false, INTACT)).toBe(greeting(FRESH, false, INTACT));
  });
});

describe('danni alla carrozzeria', () => {
  const road = COURSES.tremola.track;
  const spec = carById('falena');
  const at = sampleTrack(road, 300);
  const pose = (lateral: number, lean: number, impact: number) => ({ ...placeCar(road, 300, lateral), yaw: at.heading + lean, impact });
  /** A filo del guardrail, dal lato e con l'inclinazione voluti. */
  const railed = (side: 1 | -1, lean: number, impact: number) =>
    pose(side * (road.halfWidth - spec.halfWidth * Math.cos(lean) - spec.halfLength * Math.abs(Math.sin(lean))) - Math.sin(lean) * (spec.bodyOffset ?? 0), lean, impact);

  it('si ammacca dove si è picchiato, da una parte e dall\'altra', () => {
    const hardest = (c: CarState) => { const d = damageStep(INTACT, spec, road, c, null); return ZONES.find((z) => d[z] === worst(d)); };
    expect(hardest(railed(1, 0.5, 5))).toBe('noseLeft');
    expect(hardest(railed(1, -0.5, 5))).toBe('tailLeft');
    expect(hardest(railed(-1, -0.5, 5))).toBe('noseRight');
    expect(hardest(railed(-1, 0, 5))).toBe('right');
    const me = pose(0, 0, 5);
    const ahead = { ...me, x: me.x + Math.sin(me.yaw) * 4, z: me.z + Math.cos(me.yaw) * 4 };
    const [front, back] = [damageStep(INTACT, spec, road, me, ahead), damageStep(INTACT, spec, road, ahead, me)];
    expect([front.nose, back.tail]).toEqual([worst(front), worst(back)]);
  });

  it('cresce con la forza: graffi, ammaccature, fari, paraurti', () => {
    const after = (impact: number, times = 1) => { let d = INTACT; for (let i = 0; i < times; i++) d = damageStep(d, spec, road, railed(1, 0.5, impact), null); return worst(d); };
    expect(damageStep(INTACT, spec, road, railed(1, 0.5, 0.5), null)).toBe(INTACT);
    expect(after(1.6)).toBeGreaterThan(0);
    // A forza di strusciate restano graffi.
    expect(after(1.6, 200)).toBeLessThan(DENTED);
    expect(after(4)).toBeGreaterThan(DENTED);
    expect(after(6)).toBeGreaterThan(SMASHED);
    expect(after(8)).toBeGreaterThan(HANGING);
    expect(after(30, 5)).toBe(1);
  });

  it('restano nel salvataggio, si riparano pagando e non toccano guida, usura e classe', () => {
    const s = newSave();
    const hit = damageStep(INTACT, spec, road, railed(1, 0.5, 8), null);
    const bent = setDamage(s, 1, hit);
    expect(parseSave(JSON.parse(JSON.stringify(bent)))).toEqual(bent);
    expect(raceSpecOf(activeCar(bent))).toEqual(raceSpecOf(activeCar(s)));
    expect(activeCar(bent).wear).toEqual(FRESH);
    const cost = bodyCost(bent, activeCar(bent));
    expect(cost).toBeGreaterThan(0);
    // Anche da buttare costa meno di un treno di gomme e un tagliando insieme.
    const wreck = setDamage(s, 1, Object.fromEntries(ZONES.map((z) => [z, 1])) as unknown as typeof INTACT);
    expect(overall(activeCar(wreck).damage)).toBe(1);
    expect(bodyCost(wreck, activeCar(wreck))).toBeLessThan(jobCost(s, activeCar(s), 'service') + jobCost(s, activeCar(s), 'tyres'));
    const fixed = fixBody(bent, 1);
    expect([activeCar(fixed).damage, s.money - fixed.money]).toEqual([INTACT, cost]);
    expect(() => fixBody({ ...bent, money: 0 }, 1)).toThrow();
  });

  it('i salvataggi di prima si aprono, con la carrozzeria intatta', () => {
    const old = JSON.parse(JSON.stringify(newSave()));
    delete old.cars[0].damage;
    expect(parseSave(old)).toEqual(newSave());
    old.cars[0].damage = { nose: 3 };
    expect(() => parseSave(old)).toThrow();
  });
});
