import { CARS, carById } from '../game/catalog';
import { BANKER, RATES, mailbox, receipt, unlocked } from '../game/home';
import { factoryLook } from '../game/look';
import { MECHANIC } from '../game/mechanic';
import { activeCar, buyCar, locate, orderPart, payRate, stageOnSale, stageSeller, type Save } from '../game/save';
import { rivalById } from '../game/story';
import { PARTS, PART_INFO, partName, partPrice, type Part } from '../game/tuning';
import { beginScreen, button, classTag, credits, inline, render, root, stats, topBar, type MenuHost } from './screen';

export type Page = 'parts' | 'cars' | 'bank' | 'mail';

export const unread = (s: Save): number => Math.max(0, mailbox(s).length - s.read);

/** Il computer del garage: pezzi, auto usate, banca e messaggi. Quello che si ordina è già lì. */
export class Computer {
  private page: Page = 'parts';
  private said = '';
  private model = CARS[1]!.id;

  constructor(private readonly host: MenuHost, private readonly home: () => void, private readonly fit: (slot: Part, stage: number) => void) {}

  /** Senza una pagina precisa si apre dove c'è qualcosa di nuovo. */
  open(page: Page = unread(this.host.getSave()) > 0 ? 'mail' : 'parts', focus?: string): void {
    this.page = page;
    this.said = '';
    this.draw(focus ?? '.tab[aria-pressed="true"]');
  }

  private draw(focus: string): void {
    const s = this.host.getSave();
    if (this.page === 'mail' && unread(s) > 0) this.host.setSave({ ...s, read: mailbox(s).length });
    this.host.frame('room');
    beginScreen();
    const news = unread(this.host.getSave());
    const tab = (id: Page, label: string): string => button('page', label, { value: id, kind: 'tab', pressed: id === this.page });
    const body = { parts: () => this.parts(s), cars: () => this.cars(s), bank: () => this.bank(s), mail: () => this.mail(s) }[this.page]();
    render(`pc-${this.page}`, `${topBar(s, 'Il computer')}
      <div class="pc"><nav>${tab('parts', 'Pezzi')}${tab('cars', 'Auto usate')}${tab('bank', 'Banca')}${tab('mail', news ? `Messaggi, ${news} nuovi` : 'Messaggi')}${button('home', 'Spegni', { kind: 'back' })}</nav>
      <section class="pc-page">${this.said ? `<p class="said" role="status">${this.said}</p>` : ''}${body}</section></div>`, {
      home: this.home,
      page: (id) => this.open(id as Page),
      order: (v) => this.order(s, v),
      fit: (v) => { const [slot, stage] = v.split(':') as [Part, string]; this.fit(slot, Number(stage)); },
      model: (id) => { this.model = id; this.draw(`[data-act="model"][data-value="${id}"]`); },
      buy: () => this.buy(s),
      pay: () => { this.host.setSave(payRate(s)); this.said = `<b>${BANKER}:</b> «${receipt(s.rates + 1)}»`; this.draw('[data-act="pay"]:enabled, [data-act="home"]'); },
    }, focus, 'stage soft');
    // Quello che si è appena sentito dire sta in cima: chi compra in fondo alla pagina deve vederlo.
    if (this.said) root.querySelector('.pc-page')!.scrollTop = 0;
  }

  private order(s: Save, value: string): void {
    const [slot, step] = value.split(':') as [Part, string];
    const stage = Number(step);
    const car = activeCar(s);
    const name = partName(slot, stage);
    const missing = partPrice(carById(car.model).price, slot, stage) - s.money;
    if (missing > 0) {
      this.said = `<b>${MECHANIC}:</b> «${name}? Ti mancano ${credits(missing)}. Non faccio credito, ho conosciuto tuo zio.»`;
      this.draw(`[data-act="order"][data-value="${value}"]`);
      return;
    }
    this.host.setSave(orderPart(s, car.model, slot, stage));
    this.said = `<span><b>${MECHANIC}:</b> «${name}, già in garage. Il campanello non funziona, quindi non ho suonato.»</span>${button('fit', 'Montalo', { value, kind: 'primary' })}`;
    this.draw('.said button');
  }

  private parts(s: Save): string {
    const car = activeCar(s);
    const { name, price } = carById(car.model);
    const rows = PARTS.map((slot) => {
      const stages = [1, 2, 3].map((stage) => {
        const place = locate(s, car, slot, stage);
        const [note, off] = place === 'fitted' ? ['Montato', true] : place === 'stored' ? ['Sullo scaffale', true]
          : stageOnSale(s, stage) ? [credits(partPrice(price, slot, stage)), false] : [`Dopo ${inline(rivalById(stageSeller(stage)!).name)}`, true];
        return button('order', `${partName(slot, stage)}<small>${note}</small>`, { value: `${slot}:${stage}`, disabled: off as boolean });
      }).join('');
      return `<div class="offer"><h4>${PART_INFO[slot].name}<small>${PART_INFO[slot].effect}</small></h4>${stages}</div>`;
    }).join('');
    return `<h3>Turbina Ricambi</h3><p>Per la tua ${name}. Ordini, e ${inline(MECHANIC)} lascia tutto in garage prima che tu abbia chiuso la pagina.</p>${rows}
      <p class="dim">Olio e ricambi di consumo non si ordinano: sono sempre sullo scaffale.</p>`;
  }

  private buy(s: Save): void {
    const car = carById(this.model);
    this.host.setSave(buyCar(s, car.id));
    this.said = `<b>${MECHANIC}:</b> «${car.name}, consegnata. L'ho messa in mezzo al garage: di lato c'è la mia roba.»`;
    this.draw('[data-act="home"]');
  }

  private cars(s: Save): string {
    if (!unlocked(s, 'light')) {
      return `<h3>Auto usate</h3><p>La pagina non si carica: con la corrente che c'è, il computer regge solo i ricambi. Si apre con la prima rata del garage.</p>${button('page', 'Vai in banca', { value: 'bank', kind: 'primary' })}`;
    }
    const car = carById(this.model);
    const short = car.price - s.money;
    const list = CARS.map((c) => button('model', `<img src="${this.host.photo({ spec: c, look: factoryLook(c.id) })}" alt=""><span>${c.name} ${classTag(this.host, c)}</span><small>${s.cars.some((o) => o.model === c.id) ? 'Già tua, ' : ''}${credits(c.price)}</small>`, { value: c.id, pressed: c.id === car.id })).join('');
    return `<h3>Auto usate</h3><p>Tutte tenute benissimo, a sentire chi le vende.</p><div class="ads">${list}</div>
      <div class="deal"><p><b>${car.name}.</b> ${car.note}</p>${stats(car)}${button('buy', short > 0 ? `Ti mancano ${credits(short)}` : `Compra per ${credits(car.price)}`, { kind: 'primary', disabled: short > 0 })}</div>`;
  }

  private bank(s: Save): string {
    const rows = RATES.map((r, i) => {
      const state = i < s.rates ? '<span>Pagata</span>' : i > s.rates ? `<span class="dim">${credits(r.price)}</span>`
        : button('pay', s.money < r.price ? `Ti mancano ${credits(r.price - s.money)}` : `Paga ${credits(r.price)}`, { disabled: s.money < r.price, kind: s.money < r.price ? '' : 'primary' });
      return `<li class="${i < s.rates ? 'paid' : ''}"><b>${i + 1}</b><p><b>${r.name}</b><br>${r.text}</p>${state}</li>`;
    }).join('');
    const words = unlocked(s, 'deed') ? 'Il garage è tuo. L\'atto è appeso in bagno, l\'unico chiodo libero era lì.' : `Nessuna scadenza e nessun interesse. ${BANKER} dice che gli basta aspettare.`;
    return `<h3>Il garage, a rate</h3><p>${words}</p><ol class="rates">${rows}</ol>`;
  }

  private mail(s: Save): string {
    return `<h3>Messaggi</h3>${mailbox(s).reverse().map((m) => `<article class="mail"><b>${m.from}</b><p>${m.text}</p></article>`).join('')}`;
  }
}
