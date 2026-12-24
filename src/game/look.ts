export interface Look {
  paint: string;
  rims: string;
  wing: string;
}

export interface Option {
  id: string;
  name: string;
  price: number;
}

export interface Paint extends Option {
  upper: string;
  lower: string;
  /** Si trova solo con la cabina di verniciatura del garage. */
  booth?: true;
}

export const PAINTS: readonly Paint[] = [
  { id: 'panda', name: 'Bianco e nero', price: 250, upper: '#e9e9e4', lower: '#1b1c20' },
  { id: 'red', name: 'Rosso stop', price: 250, upper: '#a3161d', lower: '#22140f' },
  { id: 'yellow', name: 'Giallo postale', price: 250, upper: '#e2a514', lower: '#2a2620' },
  { id: 'blue', name: 'Blu lago', price: 250, upper: '#1f4f9c', lower: '#141c2b' },
  { id: 'green', name: 'Verde pineta', price: 250, upper: '#24563f', lower: '#111d18' },
  { id: 'orange', name: 'Arancio cantiere', price: 250, upper: '#d9571b', lower: '#26201c' },
  { id: 'purple', name: 'Viola multa', price: 250, upper: '#55307d', lower: '#1a1424' },
  { id: 'silver', name: 'Grigio granito', price: 250, upper: '#8d949c', lower: '#33373d' },
  { id: 'black', name: 'Nero ghiaccio', price: 250, upper: '#17191e', lower: '#0c0d10' },
  { id: 'dawn', name: 'Alba sul passo', price: 900, upper: '#e08a6d', lower: '#3b2a4a', booth: true },
  { id: 'ice', name: 'Ghiaccio e lago', price: 900, upper: '#a9d3dc', lower: '#1d4a63', booth: true },
  { id: 'copper', name: 'Rame della malga', price: 900, upper: '#9c5a34', lower: '#e6dcc4', booth: true },
  { id: 'uncle', name: 'Bianco dello zio', price: 900, upper: '#efe9da', lower: '#7d1f1a', booth: true },
];

export const RIMS: readonly Option[] = [
  { id: 'stock', name: 'Di serie', price: 0 },
  { id: 'spokes', name: 'Cinque razze', price: 600 },
  { id: 'mesh', name: 'A raggi fitti', price: 750 },
  { id: 'deep', name: 'Canale dorato', price: 900 },
];

export const WINGS: readonly Option[] = [
  { id: 'stock', name: 'Di serie', price: 0 },
  { id: 'none', name: 'Nessuno', price: 100 },
  { id: 'duck', name: 'Coda d\'anatra', price: 500 },
  { id: 'gt', name: 'Asse da stiro', price: 1100 },
];

export const LOOK_OPTIONS: { [K in keyof Look]: readonly Option[] } = { paint: PAINTS, rims: RIMS, wing: WINGS };
export const LOOK_NAMES: Record<keyof Look, string> = { paint: 'Colore', rims: 'Cerchi', wing: 'Alettone' };

export const paintById = (id: string): Paint => PAINTS.find((p) => p.id === id) ?? PAINTS[0]!;

const FACTORY_PAINT: Record<string, string> = {
  falena: 'panda', zanzara: 'yellow', grillo: 'red', libellula: 'green',
  vedova: 'black', tarantola: 'blue', gufo: 'orange', cervo: 'silver',
};

export const factoryLook = (model: string): Look => ({ paint: FACTORY_PAINT[model] ?? 'silver', rims: 'stock', wing: 'stock' });
