import * as THREE from 'three';
import { placeholderCar } from '../sim/car';
import { carById } from '../game/catalog';
import type { Part } from '../game/tuning';
import { clamp, wrapAngle } from '../sim/math';
import { infoOf } from './carAssets';
import { buildCarModel, type Appearance, type CarModel } from './carModel';
import { frameTop } from './framing';
import { buildRoom } from './room';

/** `room` mostra tutto il garage; `side` lascia spazio a un pannello a sinistra; `bench` è il lavoro sull'auto, al centro. */
export type Framing = 'room' | 'side' | 'bench';

/** Da qui si vedono insieme bacheca, auto e computer. */
const ROOM = { fov: 36, aspect: 16 / 9, eye: new THREE.Vector3(0.3, 2.35, 8.3), target: new THREE.Vector3(0.1, 1.2, -1.9), angle: -0.72 };

const EXPOSURE = 1.05;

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

/** Il garage: una stanza sola, con l'auto in mezzo. */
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

  private readonly room = buildRoom();
  private lit = false;

  constructor() {
    const back = new THREE.Color('#12100e');
    this.scene.background = back;
    this.scene.add(this.room.group);
    this.furnish(false, 0);
  }

  /** Come si presenta il garage: neon pagati e indizi appesi. */
  furnish(lit: boolean, clues: number): void {
    this.lit = lit;
    this.room.pinned(clues);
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
    this.wanted = framing === 'side' ? null : { angle: framing === 'room' ? ROOM.angle : -0.7, zoom: 1 };
    this.zoom = 1;
    this.tilt = 0;
    if (framing !== 'bench') this.labels = [];
  }

  /** Gira l'auto verso il pezzo scelto; null la rimette di tre quarti. */
  focus(part: Part | null): void {
    if (this.framing !== 'bench') return;
    this.wanted = part && this.spots ? { angle: this.spots[part].angle, zoom: 1.18 } : { angle: -0.7, zoom: 1 };
  }

  /** Trascinamento o levetta destra: da qui comanda il giocatore. */
  orbit(dx: number, dy: number): void {
    if (this.framing === 'room') return;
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

  private readonly photos = new Map<string, string>();

  /** Un'auto fotografata in garage, di tre quarti, per gli annunci. Si scatta una volta sola. */
  photo(renderer: THREE.WebGLRenderer, car: Appearance): string {
    const key = JSON.stringify([car.spec.id, car.look]);
    const known = this.photos.get(key);
    if (known) return known;
    const [w, h] = [360, 180];
    const model = buildCarModel(car, 'showroom');
    model.update(placeholderCar(), 0, 0, 0, -0.85, 0, 0, false);
    const owned = this.model?.root;
    if (owned) owned.visible = false;
    this.scene.add(model.root);
    this.room.light(true);
    const camera = new THREE.PerspectiveCamera(17, w / h, 0.1, 60);
    camera.position.set(0, 1.5, 10.2);
    camera.lookAt(0, 0.62, 0);
    const target = new THREE.WebGLRenderTarget(w, h, { samples: 4, colorSpace: THREE.SRGBColorSpace });
    renderer.setRenderTarget(target);
    renderer.toneMappingExposure = EXPOSURE;
    renderer.render(this.scene, camera);
    const pixels = new Uint8ClampedArray(w * h * 4);
    renderer.readRenderTargetPixels(target, 0, 0, w, h, pixels);
    renderer.setRenderTarget(null);
    target.dispose();
    model.dispose();
    if (owned) owned.visible = true;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const g = canvas.getContext('2d')!;
    // WebGL legge dal basso: la foto va ribaltata.
    const image = g.createImageData(w, h);
    for (let y = 0; y < h; y++) image.data.set(pixels.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    g.putImageData(image, 0, 0);
    const url = canvas.toDataURL('image/webp', 0.85);
    this.photos.set(key, url);
    return url;
  }

  render(renderer: THREE.WebGLRenderer, dt: number): void {
    this.advance(dt);
    this.model?.update(placeholderCar(), 0, 0.06, 0, this.angle, 0, dt, false);
    const w = window.innerWidth;
    const h = window.innerHeight;
    // Sul banco c'è sempre la lampada: si lavora bene anche prima di pagare la luce.
    this.room.light(this.lit || this.framing === 'bench');
    if (this.framing === 'room') {
      this.room.ceiling.visible = true;
      this.camera.fov = ROOM.fov;
      this.camera.position.copy(ROOM.eye);
      this.camera.lookAt(ROOM.target);
      frameTop(this.camera, w, h);
      renderer.toneMappingExposure = EXPOSURE;
      renderer.render(this.scene, this.camera);
      return;
    }
    const bench = this.framing === 'bench' && w > 900;
    this.camera.fov = 34;
    this.camera.aspect = w / h;
    // Fra le due colonne del banco l'auto deve starci intera anche su schermi stretti.
    const fits = 5.4 / (0.611 * Math.max(0.35, (w - 680) / h));
    const distance = (bench ? Math.max(6.6, fits) : w > h ? 9.2 : 13) / this.zoom;
    const height = Math.asin(1.35 / 9.2) + this.tilt;
    this.camera.position.set(0, 0.75 + Math.sin(height) * distance, Math.cos(height) * distance);
    this.camera.lookAt(0, 0.75, 0);
    this.room.ceiling.visible = this.camera.position.y < 4.2;
    // Sposta il punto di fuga per lasciare spazio ai pannelli.
    if (bench) this.camera.setViewOffset(w, h, 65, h * 0.02, w, h);
    else if (w > 900) this.camera.setViewOffset(w, h, -w * 0.21, 0, w, h);
    else this.camera.setViewOffset(w, h, 0, h * 0.24, w, h);
    this.camera.updateProjectionMatrix();
    this.placeLabels(w, h);
    renderer.toneMappingExposure = EXPOSURE;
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
