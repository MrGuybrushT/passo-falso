import './ui/style.css';
import { EngineAudio } from './audio/engine';
import { carById } from './game/catalog';
import { COURSES } from './game/courses';
import { INTACT, damageStep, type Damage } from './game/damage';
import { DRIFT_TARGETS, NO_DRIFT, driftStep, driftTotal, type DriftScore } from './game/drift';
import { MEDALS } from './game/medals';
import { dayOpponent, isDay, placeOf, trackOf, type RaceEvent } from './game/events';
import { Ratings } from './game/ratings';
import { canRace, activeCar, nightStake, raceSpecOf, setDamage, setWear, settleClimb, settleDrift, settleDuel, settleHeat, settleRace, type OwnedCar, type Save, spendRace } from './game/save';
import { loadSave, storeSave, useStore } from './game/storage';
import { rivalById } from './game/story';
import { activeSettings, tuned, turbineSize, turboBoost } from './game/tuning';
import { COLD, news, strain, whistle, type Condition } from './game/faults';
import { isBroken, stranded, wearStep, type Wear } from './game/wear';
import { Controls, PadNavigator } from './input/controls';
import { opponentAppearance, rivalAppearance } from './render/appearance';
import type { Appearance } from './render/carModel';
import { loadCarAssets } from './render/carAssets';
import { Showroom } from './render/showroom';
import { View, type CameraMode } from './render/view';
import { botInput, type BotProfile } from './sim/bot';
import { NO_INPUT, type CarInput, type CarState } from './sim/car';
import { isHairpin, pilotLine } from './sim/line';
import { LEAD, SIM_DT, createContext, createRace, stepRace, stepSolo, type RaceContext, type RaceState } from './sim/race';
import { DYNO, installDyno } from './dyno';
import { tremble } from './ui/lamps';
import { Hud, formatTime } from './ui/hud';
import { Menu, closeMenu, showPause } from './ui/menu';
import { goBack, moveFocus, nextTab } from './ui/navigate';
import { credits, refreshLive, root as menuRoot } from './ui/screen';

const { track } = COURSES.tremola;
const view = new View(document.getElementById('game') as HTMLCanvasElement);
const showroom = new Showroom();
const hud = new Hud();
const audio = new EngineAudio();

type Bodies = readonly [Damage, Damage];

interface Race {
  ctx: RaceContext;
  event: RaceEvent;
  /** Fine del percorso per chi gira da solo. */
  endS: number;
  carId: number;
  wear: Wear;
  /** Carrozzeria, giocatore e avversario. L'avversario parte sempre intatto. */
  damage: Bodies;
  /** Moltiplicatore di coppia della turbina, di serie o montata: 1 senza. */
  boost: number;
  condition: Condition;
  /** Ultimo guasto annunciato e quando è successo. */
  notice: { text: string; at: number } | null;
  prev: RaceState;
  state: RaceState;
  accumulator: number;
  paused: boolean;
  /** Mostra il risultato. Non è null appena la gara è stata pagata. */
  present: (() => void) | null;
  drift: DriftScore;
  /** Partita e tolta dal calendario. */
  counted: boolean;
  /** Stato iniziale e comandi di ogni passo: la simulazione è deterministica, bastano per rivederla. */
  tape: { first: RaceState; commands: CarInput[]; damage: Bodies };
}

/** null fuori dalla gara: si vede il garage. */
let race: Race | null = null;
/** L'ultima gara conclusa, finché non se ne corre un'altra. */
let finished: Race | null = null;
let replay: { race: Race; at: number; prev: RaceState; state: RaceState; accumulator: number; camera: CameraMode; damage: Bodies } | null = null;
let input: CarInput = NO_INPUT;

if (DYNO) useStore('dyno');

const splash = document.getElementById('loading')!;
const [loaded] = await Promise.all([loadSave(), loadCarAssets(view.renderer)]).catch((error: unknown) => {
  splash.textContent = 'Non riesco a caricare le auto. Ricarica la pagina.';
  throw error;
});
splash.remove();
let save: Save = loaded.save;

const ratings = new Ratings(() => { refreshLive(); menu.rated(); });

const menu = new Menu({
  getSave: () => save,
  setSave: commit,
  preview: (car) => showroom.show(car),
  frame: (framing) => showroom.frame(framing),
  focus: (part) => showroom.focus(part),
  pin: (labels) => showroom.pin(labels),
  rate: (spec) => ratings.peek(spec),
  race: start,
  replay: watch,
});
menu.warn(loaded.warning, loaded.once);
if (DYNO) installDyno(menu, { getSave: () => save, setSave: commit, race: start });

function commit(next: Save): void {
  save = next;
  void storeSave(next).then((ok) => {
    if (!ok) menu.warn('Salvataggio non riuscito: esporta i progressi prima di chiudere.');
  });
}

const controls = new Controls((action) => {
  if (replay) {
    if (action === 'camera') view.cameraMode = NEXT_CAMERA[view.cameraMode];
    if (action === 'pause') stopWatching();
    return;
  }
  if (!race) return;
  if (action === 'camera') view.cameraMode = view.cameraMode === 'chase' ? 'bonnet' : 'chase';
  // Una gara partita è già contata: ricominciare costa e lo si fa dalla pausa, che dice quanto.
  if (action === 'restart') {
    if (race.present || !race.counted) restart(race);
    else if (!race.paused) togglePause();
  }
  if (action === 'pause') togglePause();
});

/** Il giro di prova finisce poco dopo il secondo tornante. */
const TEST_END = track.corners.filter(isHairpin)[1]!.to + 45;
let lastTest: { car: number; time: number } | null = null;

const appearanceOf = (car: OwnedCar): Appearance => ({
  spec: raceSpecOf(car), look: car.look, tuning: car.tuning, kit: car.kit,
  height: activeSettings(car.tuning, car.settings).height, clean: car.wear.clean, damage: car.damage,
});

/** Prove da soli, senza nessuno che chiuda la gara al posto nostro. */
const timed = (e: RaceEvent): boolean => e.kind === 'climb' || e.kind === 'drift';

const hasRival = (e: RaceEvent): boolean => e.kind === 'night' || dayOpponent(e) !== null;

function contextFor(event: RaceEvent, mine: OwnedCar): RaceContext {
  const spec = raceSpecOf(mine);
  const road = trackOf(event);
  if (event.kind === 'night') return createContext(road, spec, tuned(carById(event.rival.car), event.rival.tuning), event.rival, event.rival.rule);
  const opponent = dayOpponent(event);
  if (opponent) return createContext(road, spec, tuned(carById(opponent.car), opponent.tuning), opponent, 'sprint');
  return createContext(road, spec, spec, { pace: 0, mistakeRate: 0, seed: 0 });
}

function start(event: RaceEvent): void {
  abandon();
  const mine = activeCar(save);
  // Il giro di prova resta aperto: serve anche a capire quanto è rotta.
  if (event.kind !== 'test' && stranded(mine.wear)) {
    leave();
    menu.workshop('care');
    return;
  }
  if (event.kind !== 'test' && !canRace(save, isDay(event))) {
    leave();
    menu.home();
    return;
  }
  const ctx = contextFor(event, mine);
  const state = { ...createRace(ctx), ...(hasRival(event) ? {} : { time: 0 }) };
  const endS = event.kind === 'test' ? TEST_END : ctx.track.finishS;
  const day = isDay(event);
  race = { ctx, event, endS, carId: mine.id, wear: mine.wear, damage: [mine.damage, INTACT], boost: turboBoost(carById(mine.model), mine.tuning), condition: COLD, notice: null, prev: state, state, accumulator: 0, paused: false, present: null, drift: NO_DRIFT, counted: false, tape: { first: state, commands: [], damage: [mine.damage, INTACT] } };
  view.setStage(day ? 'day' : 'night', placeOf(event), ctx.track);
  const opponent = dayOpponent(event);
  view.setCars(appearanceOf(mine), event.kind === 'night' ? rivalAppearance(event.rival) : opponent && opponentAppearance(opponent));
  audio.start();
  audio.fit(mine.model, ctx.player.redline, turbineSize(carById(mine.model), mine.tuning));
  controls.capture = true;
  pad.reset();
  closeMenu();
  hud.show({ energy: hasRival(event) && ctx.rule === 'energy', lead: ctx.rule === 'lead' ? LEAD : null, day, track: ctx.track, car: mine.model, redline: ctx.player.redline, turbo: turbineSize(carById(mine.model), mine.tuning) });
}

/** Ricomincia la stessa gara. Se è chiusa e non si può ripetere, si va al risultato. */
function restart(r: Race): void {
  if (r.present && r.event.kind !== 'test' && (r.event.kind === 'cup' || save.calendar.left === 0)) conclude(r);
  else start(r.event);
}

/** Quanto costa lasciare adesso la sfida notturna, o null se non c'è nulla da pagare. */
const forfeit = (r: Race): number | null =>
  (r.event.kind === 'night' && !r.present && r.state.time > 0 ? nightStake(save, r.event.rival) : null);

/** Una manche di coppa già partita non si ripete: lasciarla vuol dire perderla. */
const heatLost = (r: Race): boolean => r.event.kind === 'cup' && !r.present && r.state.time > 0;

/** L'auto torna com'è uscita dalla gara. Il giro di prova non lascia segni. */
const usedCar = (r: Race): Save => (r.event.kind === 'test' ? save : setDamage(setWear(save, r.carId, r.wear), r.carId, r.damage[0]));

/** Chi abbandona o ricomincia ha comunque consumato l'auto, e di notte paga come chi perde. */
function abandon(): void {
  if (!race || race.present || race.event.kind === 'test') return;
  const used = usedCar(race);
  if (race.event.kind === 'night' && forfeit(race) !== null) commit(settleRace(used, race.event.rival, false).save);
  else if (heatLost(race)) commit(settleHeat(used, (race.event as RaceEvent & { kind: 'cup' }).cup, false).save);
  else commit(used);
}

/** Si incassa subito, una volta sola: chi riavvia o chiude dopo il traguardo non perde nulla. */
function settle(r: Race, result: NonNullable<RaceState['result']>): () => void {
  const { event } = r;
  const again = (): void => start(event);
  const used = usedCar(r);
  const won = result.winner === 'player';
  switch (event.kind) {
    case 'night': {
      const outcome = settleRace(used, event.rival, won);
      commit(outcome.save);
      return () => {
        showroom.show(rivalAppearance(event.rival));
        menu.result(result, event.rival, outcome, again);
      };
    }
    case 'duel': {
      const outcome = settleDuel(used, event.day, won);
      commit(outcome.save);
      return () => menu.duelResult(result, event.opponent, outcome, again);
    }
    case 'cup': {
      const outcome = settleHeat(used, event.cup, won);
      commit(outcome.save);
      return () => menu.heatResult(result, event.cup, event.heat, outcome);
    }
    case 'climb': {
      const outcome = settleClimb(used, event.day, event.course, result.time);
      commit(outcome.save);
      return () => menu.climbResult(result.time, event.day, event.course, outcome, again);
    }
    case 'drift': {
      const outcome = settleDrift(used, event.day, driftTotal(r.drift));
      commit(outcome.save);
      return () => menu.driftResult(driftTotal(r.drift), outcome, again);
    }
    case 'test': {
      const before = lastTest?.car === r.carId ? result.time - lastTest.time : null;
      lastTest = { car: r.carId, time: result.time };
      const delta = before === null ? '' : Math.abs(before) < 0.05 ? ' Uguale a prima.' : ` ${Math.abs(before).toFixed(1)} s ${before < 0 ? 'in meno' : 'in più'} di prima.`;
      return () => menu.workshop(undefined, `Due tornanti in ${formatTime(result.time)}.${delta}`);
    }
  }
}

/** Riga sotto il cronometro quando si corre da soli. */
function soloNote(r: Race): string {
  if (r.event.kind === 'drift') {
    const points = driftTotal(r.drift);
    const next = [...DRIFT_TARGETS].reverse().findIndex((t) => points < t);
    return next < 0 ? `${points} punti, è oro` : `${points} punti, ${MEDALS[2 - next]} a ${DRIFT_TARGETS[2 - next]}`;
  }
  if (r.event.kind !== 'climb') return 'Giro di prova';
  const targets = r.event.day.targets[r.event.course];
  if (r.state.time === 0) return 'Il cronometro parte col gas';
  const i = targets.findIndex((t) => r.state.time <= t);
  return i < 0 ? 'Fuori dalle medaglie' : `${['Oro', 'Argento', 'Bronzo'][i]} entro ${formatTime(targets[i]!)}`;
}

/** Lascia la strada e mostra il risultato. */
function conclude(r: Race): void {
  leave();
  finished = r;
  r.present?.();
}

const stepOf = (r: Race, state: RaceState, cmd: CarInput): RaceState => (hasRival(r.event) ? stepRace(r.ctx, state, cmd) : stepSolo(r.ctx, state, cmd, r.endS));

/** Danni di entrambi dopo un passo. */
function bump(r: Race, [mine, his]: Bodies, { player, bot }: RaceState): Bodies {
  const rival = hasRival(r.event);
  return [
    damageStep(mine, r.ctx.player, r.ctx.track, player, rival ? bot : null),
    rival ? damageStep(his, r.ctx.bot, r.ctx.track, bot, player) : his,
  ];
}

const NEXT_CAMERA: Record<CameraMode, CameraMode> = { roadside: 'chase', chase: 'bonnet', bonnet: 'roadside' };
const caption = document.getElementById('replay')!;

function watch(): void {
  if (!finished) return;
  const { first, damage } = finished.tape;
  replay = { race: finished, at: 0, prev: first, state: first, accumulator: 0, camera: view.cameraMode, damage };
  view.dent(...damage);
  // Il conto alla rovescia l'hanno già visto tutti: se ne tiene solo l'ultimo secondo.
  while (replay.state.time < -1) advanceReplay(replay);
  view.cameraMode = 'roadside';
  view.reset();
  audio.start();
  controls.capture = true;
  pad.reset();
  closeMenu();
  caption.hidden = false;
}

function advanceReplay(p: NonNullable<typeof replay>): void {
  p.prev = p.state;
  p.state = stepOf(p.race, p.state, p.race.tape.commands[p.at++]!);
  p.damage = bump(p.race, p.damage, p.state);
}

function stopWatching(): void {
  if (!replay) return;
  const { race: r, camera } = replay;
  replay = null;
  view.cameraMode = camera;
  caption.hidden = true;
  pad.reset();
  conclude(r);
}

function playback(dt: number): void {
  // Letti qui solo per i tasti: chi guarda non guida.
  const fast = controls.read(dt).throttle > 0.5;
  pad.update(dt);
  if (!replay) return;
  const p = replay;
  const { commands } = p.race.tape;
  p.accumulator += dt * (fast ? 4 : 1);
  while (p.accumulator >= SIM_DT && p.at < commands.length) {
    p.accumulator -= SIM_DT;
    advanceReplay(p);
    if (p.state.player.impact > 1.2) audio.hit(p.state.player.impact);
  }
  const cmd = commands[Math.max(0, p.at - 1)]!;
  audio.update(p.state.player, cmd.throttle, !p.state.result, { spool: 1, whistle: 0, dead: p.race.wear.turbo <= 0 });
  view.dent(...p.damage);
  view.render(p.prev, p.state, Math.min(1, p.accumulator / SIM_DT), dt);
  if (p.at >= commands.length) stopWatching();
}

function leave(): void {
  race = null;
  controls.capture = false;
  hud.show(null);
  audio.silence();
}

function togglePause(): void {
  if (!race || race.state.result) return;
  race.paused = !race.paused;
  controls.capture = !race.paused;
  const { event } = race;
  const quit = (): void => {
    abandon();
    leave();
    if (event.kind === 'test') menu.workshop();
    else if (event.kind === 'cup') menu.cups(event.cup.id);
    else if (event.kind === 'drift') menu.slides();
    else if (isDay(event)) menu.day();
    else menu.home();
  };
  const cost = forfeit(race);
  const current = race;
  if (race.paused) {
    const { left } = save.calendar;
    const notes = [
      cost ? `Se abbandoni o ricominci perdi ${credits(cost)}.` : heatLost(race) ? 'Se abbandoni perdi la manche.' : '',
      race.counted && !heatLost(race) ? (left > 0 ? `Ricominciare usa un'altra gara: te ne ${left === 1 ? 'resta 1' : `restano ${left}`}.` : `Era l'ultima gara ${isDay(event) ? 'di oggi' : 'di stanotte'}: non si può ricominciare.`) : '',
    ];
    showPause(togglePause, heatLost(race) || (race.counted && left === 0) ? null : () => restart(current), quit, event.kind === 'test' ? 'Torna in officina' : 'Abbandona la gara', notes.filter(Boolean).join(' '));
  } else closeMenu();
}

function simulate(r: Race, seconds: number): void {
  // Da soli si parte quando si vuole.
  if (timed(r.event) && r.state.time === 0 && input.throttle < 0.1) return;
  r.accumulator += seconds;
  while (r.accumulator >= SIM_DT) {
    r.accumulator -= SIM_DT;
    r.prev = r.state;
    // I guasti agiscono sui comandi: un'auto curata riceve esattamente quelli del giocatore.
    const before = { wear: r.wear, condition: r.condition };
    const { input: cmd, condition } = strain(input, r.wear, r.condition, r.ctx.player, r.state.player, r.boost, SIM_DT);
    r.condition = condition;
    r.tape.commands.push(cmd);
    r.state = stepOf(r, r.state, cmd);
    const { player, result } = r.state;
    r.damage = bump(r, r.damage, r.state);
    if (!r.counted && r.event.kind !== 'test' && r.state.time > 0) {
      r.counted = true;
      commit(spendRace(save, r.event));
    }
    if (!result && r.state.time > 0) {
      // Il giro di prova mostra i guasti ma non consuma.
      if (r.event.kind !== 'test') r.wear = wearStep(r.wear, r.ctx.player, player, cmd, SIM_DT, r.boost > 1);
      const text = news(before.wear, r.wear, before.condition, condition, r.boost > 1);
      if (text) r.notice = { text, at: r.state.time };
    }
    if (r.event.kind === 'drift' && !result) r.drift = driftStep(r.drift, r.ctx.track, player, r.state.time, SIM_DT);
    if (player.impact > 1.2) {
      audio.hit(player.impact);
      view.addShake(player.impact * 0.04);
    }
    if (result && !r.present) r.present = settle(r, result);
  }
}

function frame(dt: number): void {
  if (replay) {
    playback(dt);
    return;
  }
  if (!race || race.paused) pad.update(dt);
  if (!race) {
    showroom.render(view.renderer, dt);
    return;
  }
  const r = race;
  input = controls.read(dt);
  // Il gamepad può mettere in pausa o riavviare durante la lettura.
  if (race !== r) return;
  if (!r.paused) simulate(r, dt);
  audio.update(r.state.player, isBroken(r.wear) ? 0 : input.throttle, !r.paused && !r.state.result, { spool: r.condition.spool, whistle: whistle(r.wear, r.condition, r.boost), dead: r.wear.turbo <= 0 }, r.condition.slip);
  const shaking = r.paused || r.state.result ? 0 : tremble(r.wear, r.state.player.vx);
  controls.rumble(shaking);
  if (shaking > 0) view.addShake(shaking * dt * 0.35);
  view.dent(...r.damage);
  view.render(r.prev, r.state, r.accumulator / SIM_DT, r.paused ? 0 : dt);
  const name = r.event.kind === 'night' ? r.event.rival.name : dayOpponent(r.event)?.name ?? null;
  hud.update(r.state, name, name === null ? soloNote(r) : '', r.wear, isBroken(r.wear) || r.state.result ? { ...input, throttle: 0 } : input, r.paused ? 0 : dt, r.condition, r.boost > 1);
  hud.notice(r.notice && !r.state.result && r.state.time - r.notice.at < 4 ? r.notice.text : null);
  hud.drift(r.event.kind === 'drift' ? r.drift : null, r.state.time);
  const { result, player } = r.state;
  // Da soli e col motore rotto nessuno chiude la gara al posto nostro.
  if (timed(r.event) && !result && isBroken(r.wear) && player.vx < 0.5) {
    abandon();
    leave();
    menu.workshop('care', 'Il motore ha ceduto a metà strada. Le mucche hanno visto tutto.');
    return;
  }
  if (result && r.present && r.state.time - result.time > 1) conclude(r);
}

const pad = new PadNavigator({
  move: (dx, dy) => { menuRoot.classList.add('driven'); moveFocus(dx, dy); },
  confirm: () => { if (menuRoot.contains(document.activeElement)) (document.activeElement as HTMLElement).click(); },
  back: () => { if (replay) stopWatching(); else goBack(); },
  shoulder: nextTab,
  orbit: (dx, dy) => showroom.orbit(dx, dy),
});

window.addEventListener('keydown', (e) => {
  if (replay || (race && !race.paused)) return;
  const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code];
  if (step) {
    e.preventDefault();
    menuRoot.classList.add('driven');
    moveFocus(step[0]!, step[1]!);
  } else if (e.code === 'Escape' && !race) goBack();
});
// In officina l'auto si gira trascinando lo sfondo.
let drag: { x: number; y: number } | null = null;
menuRoot.addEventListener('pointerdown', (e) => {
  menuRoot.classList.remove('driven');
  if ((e.target as HTMLElement).matches('[data-orbit]')) drag = { x: e.clientX, y: e.clientY };
});
window.addEventListener('pointermove', (e) => {
  if (!drag) return;
  showroom.orbit((e.clientX - drag.x) * 0.008, (e.clientY - drag.y) * 0.004);
  drag = { x: e.clientX, y: e.clientY };
});
window.addEventListener('pointerup', () => { drag = null; });

window.addEventListener('resize', () => view.resize());
document.addEventListener('visibilitychange', () => {
  if (document.hidden && race && !race.paused && race.state.time > 0) togglePause();
});

menu.home();

let last = performance.now();
let manual = false;
function loop(now: number): void {
  if (manual) return;
  // Oltre 100 ms si rallenta il gioco, invece di accumulare passi arretrati.
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  frame(dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// Solo in sviluppo: ferma il ciclo e avanza a comando, per prove automatiche.
if (import.meta.env.DEV) {
  Object.assign(window, {
    __passoFalso: {
      stop: () => { manual = true; },
      frame,
      /** Fa avanzare l'auto in officina senza disegnare. */
      settle: (seconds: number) => showroom.advance(seconds),
      state: () => (race ?? replay)?.state ?? null,
      save: () => save,
      setSave: (s: Save) => { commit(s); menu.home(); },
      start: (id: string) => {
        commit({ ...save, calendar: { ...save.calendar, night: true, left: 3 } });
        start({ kind: 'night', rival: rivalById(id) });
      },
      /** Come advance, ma con comandi decisi da chi chiama. */
      drive: (seconds: number, driver: (car: CarState) => CarInput) => {
        for (let t = 0; race && t < seconds; t += SIM_DT) {
          input = driver(race.state.player);
          simulate(race, SIM_DT);
        }
      },
      /** Avanza la gara con un pilota automatico al posto del giocatore. */
      advance: (seconds: number, driver: BotProfile) => {
        const r = race;
        if (!r) return;
        const line = pilotLine(r.ctx.track, r.ctx.player);
        for (let t = 0; t < seconds; t += SIM_DT) {
          input = botInput(r.ctx.player, r.ctx.track, line, driver, r.state.player, r.state.bot);
          simulate(r, SIM_DT);
        }
      },
    },
  });
}
