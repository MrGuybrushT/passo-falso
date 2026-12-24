import { NO_INPUT, placeCar, stepCar, type CarInput, type CarSpec, type CarState } from './car';
import { botInput, type BotProfile } from './bot';
import { fade, heatStep, isDescent } from './brakes';
import { resolveCars, resolveRail } from './collision';
import { buildRacingLine, type RacingLine } from './line';
import { clamp } from './math';
import { cornerAt, type Track } from './track';

export const SIM_DT = 1 / 120;
export const COUNTDOWN = 3;

export type Side = 'player' | 'bot';
export type EndReason = 'energy' | 'finish' | 'lead';

/** `energy`: vince chi conserva energia. `sprint`: vince chi arriva primo. `lead`: come sprint, ma chi stacca l'altro chiude prima. */
export type Rule = 'energy' | 'sprint' | 'lead';

/** Metri di vantaggio che chiudono una gara a distacco. */
export const LEAD = 80;

export interface RaceContext {
  track: Track;
  player: CarSpec;
  bot: CarSpec;
  botLine: RacingLine;
  profile: BotProfile;
  rule: Rule;
  /** In discesa i freni si scaldano. */
  descent: boolean;
}

export interface RaceState {
  tick: number;
  /** Negativo durante il conto alla rovescia. */
  time: number;
  player: CarState;
  bot: CarState;
  /** Temperatura dei freni, giocatore e avversario: da 1 in su cedono. */
  heat: readonly [number, number];
  /** Stop accesi, giocatore e avversario: solo col pedale, mai col freno a mano o in retromarcia. */
  stops: readonly [boolean, boolean];
  result: { winner: Side; reason: EndReason; corner: string | null; time: number } | null;
}

export function createContext(track: Track, player: CarSpec, bot: CarSpec, profile: BotProfile, rule: Rule = 'energy'): RaceContext {
  return { track, player, bot, profile, rule, descent: isDescent(track), botLine: buildRacingLine(track, bot) };
}

export function createRace(ctx: RaceContext): RaceState {
  return {
    tick: 0,
    time: -COUNTDOWN,
    player: placeCar(ctx.track, ctx.track.startS, 2),
    bot: placeCar(ctx.track, ctx.track.startS, -2),
    heat: [0, 0],
    stops: [false, false],
    result: null,
  };
}

const FREE_GAP = 1.1;
const FULL_GAP = 4;
const MAX_DRAIN = 6;

/**
 * Energia persa al secondo da chi insegue, in funzione del distacco in secondi.
 * In metri il distacco si allunga sui dritti e si accorcia nei tornanti anche a parità
 * di ritmo: misurarlo in tempo evita di punire chi sta incollato.
 */
export function drainRate(gap: number): number {
  return MAX_DRAIN * clamp((gap - FREE_GAP) / (FULL_GAP - FREE_GAP), 0, 1);
}

/** Distacco in secondi: positivo se `me` insegue. */
export function timeGap(me: CarState, other: CarState): number {
  return (other.s - me.s) / Math.max(8, Math.hypot(me.vx, me.vy));
}

/** Energia persa in un urto, data la velocità normale in m/s. */
export function impactDamage(impact: number): number {
  return clamp((impact - 1.2) * 1.5, 0, 18);
}

function drained(c: CarState, gap: number, dt: number): CarState {
  return { ...c, energy: Math.max(0, c.energy - drainRate(gap) * dt - impactDamage(c.impact)) };
}

const faded = (i: CarInput, heat: number): CarInput => (heat > 1 ? { ...i, brake: i.brake * fade(heat) } : i);

const stopLight = (i: CarInput, c: CarState): boolean => i.brake > 0.03 && c.vx > 0.6;

/** Avanza la gara di un passo. Funzione pura e deterministica: `step(stato, input, dt)`. */
export function stepRace(ctx: RaceContext, state: RaceState, input: CarInput, dt: number = SIM_DT): RaceState {
  const tick = state.tick + 1;
  // Il tempo deriva dal contatore: sommare dt accumulerebbe errore.
  const time = tick * dt - COUNTDOWN;
  if (time < 0) return { ...state, tick, time };

  const over = state.result !== null;
  const stop: CarInput = { ...NO_INPUT, brake: 0.5 };
  const halt = (c: CarState, i: CarInput): CarInput => (over ? (c.vx > 0.7 ? stop : NO_INPUT) : i);
  const botCmd = botInput(ctx.bot, ctx.track, ctx.botLine, ctx.profile, state.bot, state.player, state.heat[1]);

  const [mine, his] = [halt(state.player, input), halt(state.bot, { ...botCmd })];
  const heat: RaceState['heat'] = ctx.descent
    ? [heatStep(state.heat[0], ctx.player, state.player, mine, dt), heatStep(state.heat[1], ctx.bot, state.bot, his, dt)] : state.heat;
  let player = stepCar(ctx.player, ctx.track, state.player, faded(mine, heat[0]), dt);
  let bot = stepCar(ctx.bot, ctx.track, state.bot, faded(his, heat[1]), dt);
  [player, bot] = resolveCars(player, bot, ctx.player.mass, ctx.bot.mass);
  player = resolveRail(ctx.player, ctx.track, player);
  bot = resolveRail(ctx.bot, ctx.track, bot);
  const stops: RaceState['stops'] = [stopLight(mine, state.player), stopLight(his, state.bot)];
  if (over) return { ...state, tick, time, player, bot, heat, stops };

  if (ctx.rule !== 'energy') {
    const finished = player.s >= ctx.track.finishS || bot.s >= ctx.track.finishS;
    const away = ctx.rule === 'lead' && Math.abs(player.s - bot.s) >= LEAD;
    if (!finished && !away) return { tick, time, player, bot, heat, stops, result: null };
    const ahead = player.s >= bot.s;
    const corner = finished ? null : ctx.track.corners[cornerAt(ctx.track, (ahead ? bot : player).s, 25)]?.name ?? null;
    return { tick, time, player, bot, heat, stops, result: { winner: ahead ? 'player' : 'bot', reason: finished ? 'finish' : 'lead', corner, time } };
  }

  const gap: [number, number] = [timeGap(player, bot), timeGap(bot, player)];
  player = drained(player, gap[0], dt);
  bot = drained(bot, gap[1], dt);

  let winner: Side | null = null;
  let reason: EndReason = 'energy';
  if (player.energy <= 0 || bot.energy <= 0) {
    winner = player.energy === bot.energy
      ? (player.s >= bot.s ? 'player' : 'bot')
      : player.energy > bot.energy ? 'player' : 'bot';
  } else if (player.s >= ctx.track.finishS || bot.s >= ctx.track.finishS) {
    // In cima al passo decide l'energia rimasta; a parità, chi è davanti.
    reason = 'finish';
    winner = player.energy === bot.energy
      ? (player.s >= bot.s ? 'player' : 'bot')
      : player.energy > bot.energy ? 'player' : 'bot';
  }
  if (!winner) return { tick, time, player, bot, heat, stops, result: null };

  const loser = winner === 'player' ? bot : player;
  const corner = ctx.track.corners[cornerAt(ctx.track, loser.s, 25)]?.name ?? null;
  return { tick, time, player, bot, heat, stops, result: { winner, reason, corner, time } };
}

/** Avanza un'auto sola fino a `endS`: giro di prova e cronometro. Il tempo parte da zero, senza conto alla rovescia. */
export function stepSolo(ctx: RaceContext, state: RaceState, input: CarInput, endS: number, dt: number = SIM_DT): RaceState {
  const tick = state.tick + 1;
  const time = tick * dt;
  const over = state.result !== null;
  const cmd = over ? { ...NO_INPUT, brake: state.player.vx > 0.7 ? 0.7 : 0 } : input;
  const heat = ctx.descent ? heatStep(state.heat[0], ctx.player, state.player, cmd, dt) : 0;
  const player = resolveRail(ctx.player, ctx.track, stepCar(ctx.player, ctx.track, state.player, faded(cmd, heat), dt));
  const result = state.result ?? (player.s >= endS ? { winner: 'player' as const, reason: 'finish' as const, corner: null, time } : null);
  return { ...state, tick, time, player, heat: [heat, 0], stops: [stopLight(cmd, state.player), false], result };
}
