/**
 * Aspetto del quadrante, auto per auto. La disposizione è la stessa per tutte: contagiri, spie al centro,
 * velocità e marcia in basso. Qui cambiano solo colori e caratteri; fondo scala e zona rossa vengono dal motore.
 */
export interface DialStyle {
  /** Corona con i numeri e disco centrale. */
  face: string;
  centre: string;
  /** Bordo esterno. */
  rim: string;
  /** Numeri e tacche. */
  ink: string;
  needle: string;
  hub: string;
  /** Cifre della velocità, e marcia inserita. */
  digits: string;
  gear: string;
  red: string;
  slant?: true;
  weight?: number;
}

const BASE: DialStyle = {
  face: '#15171b', centre: '#07080a', rim: '#6d727a', ink: '#f3efe2', needle: '#d9dce0', hub: '#b9bec5',
  digits: '#f4f2c4', gear: '#ff6a5c', red: '#f0372c',
};

const STYLES: Record<string, Partial<DialStyle>> = {
  zanzara: { face: '#1d2126', rim: '#d8dce0', needle: '#ff7a2b', hub: '#20242a', digits: '#ffffff', gear: '#ff9a4d', weight: 500 },
  falena: { face: '#16161a', rim: '#a3262a', needle: '#ff3b30', hub: '#1b1c20', digits: '#ff8a7d', gear: '#ffffff', weight: 700 },
  grillo: { face: '#17181a', centre: '#0b0b0c', rim: '#e8c51d', needle: '#ffd91f', hub: '#1c1d1f', digits: '#ffd91f', gear: '#ffffff', slant: true, weight: 700 },
  libellula: { face: '#e9e7de', centre: '#0d0f11', rim: '#9aa0a6', ink: '#17191c', needle: '#e8402f', hub: '#24272b', digits: '#ffb45a', gear: '#ffffff', weight: 500 },
  vedova: { face: '#1b1d21', rim: '#8f959d', ink: '#ffffff', needle: '#ff4a22', hub: '#121316', digits: '#ff9a3c', gear: '#ffffff', slant: true, weight: 600 },
  tarantola: { face: '#0f0f12', rim: '#50545c', ink: '#ff7a63', needle: '#ffffff', hub: '#191a1e', digits: '#ff5a45', gear: '#ffffff', weight: 700 },
  gufo: { face: '#121418', rim: '#cfd4da', ink: '#ffffff', needle: '#f0372c', hub: '#c9ced4', digits: '#ffffff', gear: '#ff5a4c', weight: 500 },
  cervo: {},
};

export const dialStyle = (car: string): DialStyle => ({ ...BASE, ...STYLES[car] });
