import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CARS } from '../game/catalog';
import models from '../assets/cars/models.json';

/** Misure scritte da `tools/auto` insieme al modello. Coppie [davanti, dietro]; z dal centro della carrozzeria. */
export interface ModelInfo {
  axles: number[];
  radius: number[];
  /** Larghezza delle gomme di serie e distanza del loro fianco esterno dalla mezzeria. */
  tyre: number[];
  out: number[];
  /** Centro della carrozzeria nelle coordinate del modello. */
  centre: number;
  /** Telecamera sul cofano: [quota, z]. */
  eye: number[];
  /** Faro destro: [x, quota, z]. */
  beam: number[];
}

/** Un pezzo del modello: `group` dice quando si vede, `material` di cosa è fatto. */
export interface Piece {
  group: string;
  material: string;
  mesh: THREE.Mesh<THREE.BufferGeometry>;
}

const URLS = import.meta.glob<string>('../assets/cars/*.glb', { query: '?url', import: 'default', eager: true });

const pieces = new Map<string, Piece[]>();
let reflections: THREE.Texture | null = null;

async function load(loader: GLTFLoader, name: string): Promise<void> {
  const url = URLS[`../assets/cars/${name}.glb`];
  if (!url) throw new Error(`Modello mancante: ${name}`);
  const { scene } = await loader.loadAsync(url);
  pieces.set(name, (scene.children as THREE.Mesh<THREE.BufferGeometry>[]).map((mesh) => {
    const [group = '', material = ''] = mesh.name.split('__');
    return { group, material, mesh };
  }));
}

/** Da attendere prima di costruire un'auto: poi modelli e riflessi restano in memoria, condivisi. */
export async function loadCarAssets(renderer: THREE.WebGLRenderer): Promise<void> {
  const generator = new THREE.PMREMGenerator(renderer);
  reflections = generator.fromScene(new RoomEnvironment(), 0.03).texture;
  generator.dispose();
  const loader = new GLTFLoader();
  await Promise.all(['wheels', ...CARS.map((c) => c.id)].map((name) => load(loader, name)));
}

export function piecesOf(name: string): readonly Piece[] {
  const found = pieces.get(name);
  if (!found) throw new Error(`Modello non caricato: ${name}`);
  return found;
}

export const infoOf = (car: string): ModelInfo => (models as Record<string, ModelInfo>)[car]!;
export const reflectionMap = (): THREE.Texture | null => reflections;
