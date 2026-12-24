import type { CarInput } from '../sim/car';
import { clamp } from '../sim/math';

const DEAD_ZONE = 0.12;

const standardPad = (): Gamepad | undefined => [...(navigator.getGamepads?.() ?? [])].find((p): p is Gamepad => Boolean(p?.connected && p.mapping === 'standard'));

/** Nome del controller rilevato, senza i codici del produttore, o null. */
export function padName(): string | null {
  const pad = standardPad() ?? [...(navigator.getGamepads?.() ?? [])].find((p) => p?.connected);
  if (!pad) return null;
  const name = pad.id.replace(/\s*\(.*$/, '').trim() || 'senza nome';
  return pad.mapping === 'standard' ? name : `${name}, non supportato`;
}

/** Tastiera e gamepad. La tastiera viene smussata qui: la simulazione riceve solo valori. */
export class Controls {
  private readonly down = new Set<string>();
  private steer = 0;
  private padButtons: boolean[] = [];

  /** Fuori dalla gara i tasti restano al browser: servono per usare i menu. */
  capture = false;

  constructor(private readonly onAction: (action: 'pause' | 'restart' | 'camera') => void) {
    window.addEventListener('keydown', (e) => {
      if (this.capture && /^(Arrow|Space)/.test(e.code)) e.preventDefault();
      if (!e.repeat) {
        if (e.code === 'Escape' || e.code === 'KeyP') this.onAction('pause');
        if (e.code === 'KeyR') this.onAction('restart');
        if (e.code === 'KeyC') this.onAction('camera');
      }
      this.down.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('blur', () => this.down.clear());
  }

  private buzzing = 0;

  /** Vibrazione del controller, se la sa fare. Forza da 0 a 1. */
  rumble(strength: number): void {
    const now = performance.now();
    if (strength <= 0 || now < this.buzzing) return;
    this.buzzing = now + 180;
    void standardPad()?.vibrationActuator?.playEffect?.('dual-rumble', { duration: 200, strongMagnitude: strength * 0.5, weakMagnitude: strength }).catch(() => undefined);
  }

  private any(...codes: string[]): boolean {
    return codes.some((c) => this.down.has(c));
  }

  read(dt: number): CarInput {
    const target = (this.any('ArrowLeft', 'KeyA') ? 1 : 0) - (this.any('ArrowRight', 'KeyD') ? 1 : 0);
    // Il ritorno al centro è più rapido dell'inserimento; col freno a mano si sterza di colpo.
    const back = target === 0 || Math.sign(target) !== Math.sign(this.steer);
    const rate = this.any('Space') ? 9 : back ? 7 : 3.6;
    this.steer += clamp(target - this.steer, -rate * dt, rate * dt);
    const input: CarInput = {
      steer: this.steer,
      throttle: this.any('ArrowUp', 'KeyW') ? 1 : 0,
      brake: this.any('ArrowDown', 'KeyS') ? 0.85 : 0,
      handbrake: this.any('Space'),
    };

    const pad = standardPad();
    if (!pad) return input;
    const axis = pad.axes[0] ?? 0;
    const pressed = pad.buttons.map((b) => b.pressed);
    const hit = (i: number): boolean => Boolean(pressed[i]) && !this.padButtons[i];
    if (hit(9)) this.onAction('pause');
    if (hit(8)) this.onAction('restart');
    if (hit(3)) this.onAction('camera');
    this.padButtons = pressed;
    if (Math.abs(axis) > DEAD_ZONE) {
      const v = (Math.abs(axis) - DEAD_ZONE) / (1 - DEAD_ZONE);
      input.steer = -Math.sign(axis) * v ** 1.4;
    }
    input.throttle = Math.max(input.throttle, pad.buttons[7]?.value ?? 0);
    input.brake = Math.max(input.brake, pad.buttons[6]?.value ?? 0);
    input.handbrake ||= Boolean(pressed[0] || pressed[5]);
    return input;
  }
}

export interface MenuPad {
  move(dx: number, dy: number): void;
  confirm(): void;
  back(): void;
  /** Y: manda avanti la giornata. */
  forward(): void;
  /** Dorsali: scheda precedente o successiva. */
  shoulder(step: 1 | -1): void;
  orbit(dx: number, dy: number): void;
}

/** Il gamepad nei menu: croce o levetta sinistra per muoversi, A conferma, B torna indietro, Y manda avanti, levetta destra gira l'auto. */
export class PadNavigator {
  /** Tutto premuto all'inizio: un tasto ancora giù dalla gara non deve confermare nulla. */
  private before: boolean[] = Array.from({ length: 17 }, () => true);
  private hold = 0;
  private last = '';

  constructor(private readonly menu: MenuPad) {}

  /** Da chiamare quando il menu si chiude: alla riapertura si ricomincia dai tasti rilasciati. */
  reset(): void {
    this.before = this.before.map(() => true);
  }

  update(dt: number): void {
    const pad = standardPad();
    if (!pad) return;
    const now = pad.buttons.map((b) => b.pressed);
    const hit = (i: number): boolean => Boolean(now[i]) && !this.before[i];
    const push = (i: number): number => (Math.abs(pad.axes[i] ?? 0) > 0.55 ? Math.sign(pad.axes[i]!) : 0);
    const dx = (now[15] ? 1 : 0) - (now[14] ? 1 : 0) || push(0);
    const dy = (now[13] ? 1 : 0) - (now[12] ? 1 : 0) || push(1);
    const direction = `${dx},${dy}`;
    this.hold = direction === this.last ? this.hold - dt : 0;
    if ((dx || dy) && this.hold <= 0) {
      this.menu.move(dx, dx ? 0 : dy);
      // Prima ripetizione lenta, poi svelta.
      this.hold = direction === this.last ? 0.11 : 0.38;
    }
    this.last = direction;
    const [rx = 0, ry = 0] = [pad.axes[2], pad.axes[3]];
    if (Math.hypot(rx, ry) > 0.2) this.menu.orbit(rx * dt * 2.6, ry * dt * 1.2);
    const [a, b, y, lb, rb] = [hit(0), hit(1), hit(3), hit(4), hit(5)];
    this.before = now;
    if (a) this.menu.confirm();
    else if (b) this.menu.back();
    else if (y) this.menu.forward();
    else if (lb) this.menu.shoulder(-1);
    else if (rb) this.menu.shoulder(1);
  }
}
