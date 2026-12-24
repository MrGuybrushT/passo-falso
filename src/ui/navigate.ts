import { root } from './screen';

/** Sposta il fuoco verso il pulsante più vicino nella direzione data: vale per frecce e gamepad. */
export function moveFocus(dx: number, dy: number): void {
  const buttons = [...root.querySelectorAll<HTMLButtonElement>('button:enabled')].filter((b) => b.offsetParent !== null);
  const from = document.activeElement;
  if (!(from instanceof HTMLElement) || !root.contains(from)) {
    buttons[0]?.focus();
    return;
  }
  const a = from.getBoundingClientRect();
  let best: HTMLButtonElement | null = null;
  let bestScore = Infinity;
  for (const b of buttons) {
    if (b === from) continue;
    const r = b.getBoundingClientRect();
    // Distanza lungo la direzione fra i bordi, e di lato solo per quanto non si sovrappongono.
    const ahead = dx ? (dx > 0 ? r.left - a.right : a.left - r.right) : dy > 0 ? r.top - a.bottom : a.top - r.bottom;
    const side = dx ? Math.max(0, r.top - a.bottom, a.top - r.bottom) : Math.max(0, r.left - a.right, a.left - r.right);
    if (ahead < -4) continue;
    const centre = dx ? Math.abs(r.top + r.height / 2 - a.top - a.height / 2) : Math.abs(r.left + r.width / 2 - a.left - a.width / 2);
    const score = Math.max(0, ahead) + side * 3 + centre * 0.3;
    if (score < bestScore) [best, bestScore] = [b, score];
  }
  best?.focus();
}

const visible = (selector: string): HTMLButtonElement | null => root.querySelector<HTMLButtonElement>(selector);

/** Il pulsante che riporta indietro, dal più vicino al più lontano. */
export const goBack = (): void => (visible('[data-act="back"]') ?? visible('[data-act="undress"]') ?? visible('[data-act="cancel"]') ?? visible('[data-act="resume"]') ?? visible('.bar [data-act="home"], .bench-top [data-act="home"]'))?.click();

/** In officina i dorsali cambiano scheda di assetto. */
export function nextTab(step: 1 | -1): void {
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('.tab')];
  const i = tabs.findIndex((t) => t.getAttribute('aria-pressed') === 'true');
  if (i >= 0) tabs[(i + step + tabs.length) % tabs.length]!.click();
}
