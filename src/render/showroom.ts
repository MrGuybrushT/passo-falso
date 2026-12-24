import * as THREE from 'three';
import { placeholderCar } from '../sim/car';
import { carById } from '../game/catalog';
import type { Part } from '../game/tuning';
import { clamp, wrapAngle } from '../sim/math';
import { infoOf } from './carAssets';
import { buildCarModel, type Appearance, type CarModel } from './carModel';

/** `side` lascia spazio a un pannello a sinistra; `bench` è l'officina, con l'auto al centro. */
export type Framing = 'side' | 'bench';

interface Spot {
  at: THREE.Vector3;
  /** Rotazione dell'auto da cui il punto si vede bene. */
  angle: number;
}

/** Dove si trova ogni pezzo sull'auto, nelle coordinate del modello. */
function spotsOf(id: string): Record<Part, Spot> {
  const info = infoOf(id);
  const spec = carById(id);
  const offset = spec.bodyOffset ?? 0;
  const [front = 1.2, rear = -1.2] = info.axles.map((z) => z + offset);
  const [r0 = 0.3, r1 = 0.3] = info.radius;
  const [out0 = 0.85, out1 = 0.85] = info.out;
  const nose = (info.beam[2] ?? 2) + offset;
  const roof = (info.eye[0] ?? 1.1) + 0.12;
  const spot = (x: number, y: number, z: number, angle: number): Spot => ({ at: new THREE.Vector3(x, y, z), angle });
  return {
    engine: spec.engine === 'front' ? spot(0, 0.92, front - 0.1, -0.5) : spot(0, 0.98, rear + 0.05, -2.6),
    exhaust: spot(0.4, 0.3, rear - 0.75, -2.55),
    turbo: spot(0.1, 0.36, nose, -0.35),
    tyres: spot(out0, r0 * 0.45, front, -1),
    brakes: spot(out1, r1 * 1.25, rear, -1.95),
    suspension: spot(out0, r0 * 2.15, front, -1.25),
    weight: spot(0, roof, -0.15, -0.85),
  };
}

/** Il garage: l'auto selezionata su una pedana, a destra del pannello. */
export class Showroom {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
  private model: CarModel | null = null;
  private key = '';
  private angle = -0.7;
  private tilt = 0;
  private zoom = 1;
  private framing: Framing = 'side';
  private spinning = true;
  private wanted: { angle: number; zoom: number } | null = null;
  private spots: Record<Part, Spot> | null = null;
  private labels: { part: Part; element: HTMLElement }[] = [];

  constructor() {
    const back = new THREE.Color('#0c1119');
    this.scene.background = back;
    this.scene.fog = new THREE.Fog(back, 9, 20);
    this.scene.add(new THREE.HemisphereLight('#9fb2d6', '#2b2620', 0.9));
    const key = new THREE.SpotLight('#ffe6bd', 95, 20, 0.75, 0.7, 1.6);
    key.position.set(3.2, 5.2, 3.6);
    const rim = new THREE.SpotLight('#8fb0ff', 95, 20, 0.8, 0.8, 1.6);
    rim.position.set(-4, 4.2, -3.8);
    this.scene.add(key, key.target, rim, rim.target);

    const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number): void => {
      const mesh = new THREE.Mesh(g, m);
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
    };
    const concrete = new THREE.MeshStandardMaterial({ color: '#4a4b4e', roughness: 0.62 });
    const wall = new THREE.MeshStandardMaterial({ color: '#39424f', roughness: 0.9 });
    const wood = new THREE.MeshStandardMaterial({ color: '#5a4330', roughness: 0.8 });
    const rubber = new THREE.MeshStandardMaterial({ color: '#17181a', roughness: 0.9 });
    const tube = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.6, 1.8), toneMapped: false });
    add(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), concrete, 0, 0, 0);
    add(new THREE.CylinderGeometry(2.9, 2.9, 0.06, 48), new THREE.MeshStandardMaterial({ color: '#2c2e33', roughness: 0.4, metalness: 0.3 }), 0, 0.03, 0);
    add(new THREE.BoxGeometry(24, 5, 0.2), wall, 0, 2.5, -5.2);
    for (const x of [-4.5, 0, 4.5]) add(new THREE.BoxGeometry(2.4, 0.06, 0.06), tube, x, 3.5, -5.0);
    add(new THREE.BoxGeometry(4.2, 0.1, 0.8), wood, 2.4, 0.95, -4.7);
    for (const x of [0.5, 4.3]) add(new THREE.BoxGeometry(0.12, 0.95, 0.7), wood, x, 0.47, -4.7);
    // Pila di gomme e cassetta degli attrezzi: basta a dire che qui si lavora.
    for (let i = 0; i < 4; i++) add(new THREE.TorusGeometry(0.27, 0.11, 8, 18).rotateX(Math.PI / 2), rubber, -2.6, 0.12 + i * 0.22, -4.3);
    add(new THREE.BoxGeometry(0.7, 0.32, 0.36), new THREE.MeshStandardMaterial({ color: '#a3261d', roughness: 0.5 }), 2.9, 1.16, -4.7);
  }

  show(car: Appearance): void {
    const key = `${car.spec.id}/${car.look.paint}/${car.look.rims}/${car.look.wing}/${Object.values(car.tuning ?? {}).join('')}/${car.kit ?? ''}/${car.height ?? 0}/${(car.clean ?? 1).toFixed(1)}/${Object.values(car.damage ?? {}).map((v) => v.toFixed(2)).join()}`;
    if (key === this.key) return;
    this.key = key;
    this.model?.dispose();
    this.model = buildCarModel(car, 'showroom');
    this.scene.add(this.model.root);
    this.spots = spotsOf(car.spec.id);
  }

  frame(framing: Framing): void {
    if (framing === this.framing) return;
    this.framing = framing;
    this.spinning = framing === 'side';
    this.wanted = framing === 'bench' ? { angle: -0.7, zoom: 1 } : null;
    this.zoom = 1;
    this.tilt = 0;
    if (framing === 'side') this.labels = [];
  }

  /** Gira l'auto verso il pezzo scelto; null la rimette di tre quarti. */
  focus(part: Part | null): void {
    if (this.framing !== 'bench') return;
    this.wanted = part && this.spots ? { angle: this.spots[part].angle, zoom: 1.18 } : { angle: -0.7, zoom: 1 };
  }

  /** Trascinamento o levetta destra: da qui comanda il giocatore. */
  orbit(dx: number, dy: number): void {
    this.wanted = null;
    this.spinning = false;
    this.angle += dx;
    this.tilt = clamp(this.tilt + dy, -0.12, 0.7);
  }

  /** Etichette HTML da tenere agganciate ai pezzi. */
  pin(labels: { part: Part; element: HTMLElement }[]): void {
    this.labels = labels;
  }

  /** Rotazione e avvicinamento, prima di disegnare. */
  advance(dt: number): void {
    if (this.wanted) {
      const ease = 1 - Math.exp(-dt * 6);
      this.angle += wrapAngle(this.wanted.angle - this.angle) * ease;
      this.zoom += (this.wanted.zoom - this.zoom) * ease;
      this.tilt += (0 - this.tilt) * ease;
    } else if (this.spinning) {
      this.angle += dt * 0.25;
    }
  }

  render(renderer: THREE.WebGLRenderer, dt: number): void {
    this.advance(dt);
    this.model?.update(placeholderCar(), 0, 0.06, 0, this.angle, 0, dt, false);
    const w = window.innerWidth;
    const h = window.innerHeight;
    const bench = this.framing === 'bench' && w > 900;
    this.camera.aspect = w / h;
    // Fra le due colonne dell'officina l'auto deve starci intera anche su schermi stretti.
    const fits = 5.4 / (0.611 * Math.max(0.35, (w - 680) / h));
    const distance = (bench ? Math.max(6.6, fits) : w > h ? 9.2 : 13) / this.zoom;
    const height = Math.asin(1.35 / 9.2) + this.tilt;
    this.camera.position.set(0, 0.75 + Math.sin(height) * distance, Math.cos(height) * distance);
    this.camera.lookAt(0, 0.75, 0);
    // Sposta il punto di fuga per lasciare spazio ai pannelli.
    if (bench) this.camera.setViewOffset(w, h, 65, h * 0.02, w, h);
    else if (w > 900) this.camera.setViewOffset(w, h, -w * 0.21, 0, w, h);
    else this.camera.setViewOffset(w, h, 0, h * 0.24, w, h);
    this.camera.updateProjectionMatrix();
    this.placeLabels(w, h);
    renderer.render(this.scene, this.camera);
  }

  /** Il punto sta sul pezzo, il nome scostato verso l'esterno; i nomi che si coprirebbero si allontanano. */
  private placeLabels(w: number, h: number): void {
    if (!this.spots || this.labels.length === 0) return;
    this.camera.updateMatrixWorld();
    const up = new THREE.Vector3(0, 1, 0);
    const toScreen = (v: THREE.Vector3): [number, number] => {
      v.project(this.camera);
      return [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h];
    };
    const [cx, cy] = toScreen(new THREE.Vector3(0, 0.65, 0));
    const shown: { element: HTMLElement; x: number; y: number; lx: number; ly: number }[] = [];
    for (const { part, element } of this.labels) {
      const p = this.spots[part].at.clone().applyAxisAngle(up, this.angle);
      const near = p.z > -0.3 || part === 'weight' || part === 'engine';
      element.classList.toggle('far', !near);
      if (!near) continue;
      p.y += 0.06;
      const [x, y] = toScreen(p);
      const [dx, dy] = [x - cx, (y - cy) * 1.6];
      const reach = 84 / Math.max(1, Math.hypot(dx, dy));
      shown.push({ element, x, y, lx: x + dx * reach, ly: y + (dy || -1) * reach });
    }
    for (let pass = 0; pass < 12; pass++) {
      for (const a of shown) {
        for (const b of shown) {
          const over = 36 - Math.abs(a.ly - b.ly);
          if (a === b || over <= 0 || Math.abs(a.lx - b.lx) > 112) continue;
          const push = (a.ly < b.ly || (a.ly === b.ly && a.x < b.x) ? -1 : 1) * over * 0.5;
          a.ly += push;
          b.ly -= push;
        }
      }
    }
    for (const { element, x, y, lx, ly } of shown) {
      element.style.transform = `translate(${lx.toFixed(1)}px, ${ly.toFixed(1)}px) translate(-50%, -50%)`;
      element.style.setProperty('--stem', `${Math.hypot(x - lx, y - ly).toFixed(1)}px`);
      element.style.setProperty('--turn', `${Math.atan2(y - ly, x - lx).toFixed(3)}rad`);
    }
  }
}
