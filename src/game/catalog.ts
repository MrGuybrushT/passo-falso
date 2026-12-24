import data from '../data/cars.json';
import type { CarSpec } from '../sim/car';

export interface CatalogCar extends CarSpec {
  price: number;
  note: string;
  cylinders: number;
  /** Quota di coppia dovuta alla turbina di serie, già compresa in `peakTorque`. Assente sulle aspirate. */
  factoryTurbo?: number;
  engine: 'front' | 'mid' | 'rear';
}

export const CARS: readonly CatalogCar[] = data as CatalogCar[];
export const CATEGORIES = ['Citycar', 'Compatte', 'Sportive leggere', 'Coupé', 'Berline integrali', 'Mostri'] as const;
export const STARTER_CAR = 'falena';

export function carById(id: string): CatalogCar {
  const car = CARS.find((c) => c.id === id);
  if (!car) throw new Error(`Auto sconosciuta: ${id}`);
  return car;
}

export const engineLabel = (car: CatalogCar): string => ({ front: 'Anteriore', mid: 'Centrale', rear: 'Posteriore' })[car.engine];

export function driveLabel(spec: CarSpec): string {
  if (spec.driveFront === 0) return 'Posteriore';
  return spec.driveFront === 1 ? 'Anteriore' : 'Integrale';
}
