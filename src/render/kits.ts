/** Kit unici delle auto cedute dai boss: solo estetica, non si comprano. Ognuno è modellato su una sola auto. */
const KITS: Record<string, string> = {
  postina: 'grillo',
  frontaliere: 'libellula',
  notaia: 'vedova',
  spalaneve: 'tarantola',
  cantoniere: 'cervo',
  astronoma: 'gufo',
  nonna: 'zanzara',
  zio: 'falena',
};

export const hasKit = (id: string): boolean => id in KITS;
export const kitFits = (kit: string | null, car: string): boolean => kit !== null && KITS[kit] === car;
