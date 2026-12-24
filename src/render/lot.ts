import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { placeholderCar } from '../sim/car';
import { hash01 } from '../sim/math';
import { buildCarModel, type Appearance, type CarModel } from './carModel';
import { frameTop, frameWidth } from './framing';
import { FONT, box, glow, matte, printed, speckle } from './props';
import { canvasTexture, cloudTexture } from './textures';
import type { Hour } from './view';

/** Chi è parcheggiato. Il posto 0 è di chi gioca, gli altri cinque di chi sfida. */
export interface Parked {
  place: number;
  car: Appearance;
  /** Riquadro da tenere sopra l'auto; quella di chi gioca non ne ha. */
  element: HTMLElement | null;
}

const MOOD = {
  day: { air: '#b7c0c5', fog: 0.0125, sky: '#e4ebef', ground: '#7d8272', ambient: 2.7, lamp: '#fff6e6', direct: 1.1, exposure: 1 },
  night: { air: '#0a1020', fog: 0.009, sky: '#6d85b8', ground: '#1c2430', ambient: 1.25, lamp: '#8fa6d8', direct: 0.8, exposure: 1.2 },
} as const;

const LAMPS = [-8.2, 7.2] as const;
/** Posti a spina di pesce: tutti i musi verso chi guarda. */
const spot = (i: number): { x: number; z: number; yaw: number } => ({ x: -10.3 + i * 4.12, z: 1.2 + Math.abs(i - 2.5) * 0.25, yaw: 0.62 - i * 0.06 });

/** Quota del versante dietro il guardrail. */
function slope(x: number, z: number): number {
  const d = Math.max(0, -z - 6);
  return -2.4 + d * 0.13 + Math.sin(x * 0.045 + 1) * d * 0.085 + Math.sin(x * 0.13 + z * 0.09) * 1.4 * Math.min(1, d / 12) + Math.abs(x) * d * 0.0011;
}

function hillside(): THREE.Mesh {
  const geometry = new THREE.PlaneGeometry(260, 150, 90, 50).rotateX(-Math.PI / 2);
  const at = geometry.attributes['position']!;
  const colors = new Float32Array(at.count * 3);
  const [grass, rock, c] = [new THREE.Color('#33422f'), new THREE.Color('#5b5a58'), new THREE.Color()];
  for (let i = 0; i < at.count; i++) {
    const z = at.getZ(i) - 79;
    at.setY(i, slope(at.getX(i), z));
    at.setZ(i, z);
    c.copy(grass).lerp(rock, hash01(i, 3) ** 2).toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true }));
}

function forest(): THREE.InstancedMesh {
  const cone = (r: number, h: number, y: number): THREE.BufferGeometry => new THREE.ConeGeometry(r, h, 6).translate(0, y, 0);
  const fir = mergeGeometries([new THREE.CylinderGeometry(0.16, 0.2, 1.4, 5).translate(0, 0.7, 0), cone(1.7, 3, 2.4), cone(1.3, 2.6, 4), cone(0.8, 2.2, 5.6)]);
  const count = 420;
  const trees = new THREE.InstancedMesh(fir, new THREE.MeshLambertMaterial({ flatShading: true }), count);
  const o = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const z = -15 - hash01(i, 11) ** 1.1 * 105;
    const x = (hash01(i, 12) - 0.5) * (44 - z * 1.7);
    // Dietro il cartello non cresce niente, o non si legge.
    const size = Math.abs(x - 3) < 6 && z > -28 ? 0 : 0.6 + hash01(i, 13) * 0.7;
    o.position.set(x, slope(x, z) - 0.3, z);
    o.scale.set(size, size * 1.05, size);
    o.updateMatrix();
    trees.setMatrixAt(i, o.matrix);
    trees.setColorAt(i, new THREE.Color('#2f4a35').multiplyScalar(0.7 + hash01(i, 14) * 0.6));
  }
  return trees;
}

function roadHouse(night: boolean): THREE.Group {
  const house = new THREE.Group();
  house.position.set(-15.2, 0, -7.4);
  house.rotation.y = 0.32;
  box(house, [7.2, 4, 5], [0, 1.6, 0], matte('#a5533f'));
  box(house, [7.4, 0.7, 5.2], [0, 0, 0], matte('#6a6762'));
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 3.4, 1.9, 4, 1).rotateY(Math.PI / 4).scale(1.75, 1, 1.3), matte('#3c3a3a'));
  roof.position.y = 4.5;
  house.add(roof);
  const window = night ? glow('#ffcf7d') : matte('#2a323b', 0.2);
  for (const x of [-2, 0, 2]) {
    box(house, [1.1, 1.3, 0.1], [x, 2.2, 2.52], matte('#d8d3c4'));
    box(house, [0.85, 1.05, 0.12], [x, 2.2, 2.55], x === 2 ? matte('#232a33', 0.3) : window);
  }
  return house;
}

/** La sbarra della Tremola: giù di notte, su di giorno. */
function barrier(night: boolean): THREE.Group {
  const post = new THREE.Group();
  post.position.set(14.2, 0, -2.6);
  box(post, [0.45, 1.1, 0.45], [0, 0.55, 0], matte('#d9a514'));
  const arm = new THREE.Group();
  arm.position.y = 1.05;
  arm.rotation.z = night ? 0 : -1.25;
  post.add(arm);
  for (let i = 0; i < 9; i++) box(arm, [0.62, 0.16, 0.1], [-0.31 - i * 0.62, 0, 0.1], matte(i % 2 ? '#e8e6df' : '#c8221b', 0.5));
  return post;
}

function sign(name: string, night: boolean): THREE.Material {
  const map = canvasTexture(512, 300, (g) => {
    g.fillStyle = '#7a4a22';
    g.fillRect(0, 0, 512, 300);
    g.strokeStyle = '#fff';
    g.lineWidth = 9;
    g.strokeRect(14, 14, 484, 272);
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.font = `700 92px ${FONT}`;
    g.fillText(name, 256, 130, 450);
    g.font = `600 52px ${FONT}`;
    g.fillText(night ? 'passo chiuso' : 'passo aperto', 256, 222);
  });
  return new THREE.MeshStandardMaterial({ map, roughness: 0.8, ...(night && { emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.18 }) });
}

function fogBanks(): THREE.Group {
  const banks = new THREE.Group();
  const material = new THREE.SpriteMaterial({ map: cloudTexture(), color: '#e6eaec', opacity: 0.5, depthWrite: false });
  for (let i = 0; i < 26; i++) {
    const [x, z, size] = [(hash01(i, 22) - 0.5) * 130, -26 - hash01(i, 21) * 60, 26 + hash01(i, 23) * 30];
    const bank = new THREE.Sprite(material);
    bank.scale.set(size, size * 0.4, 1);
    bank.position.set(x, slope(x, z) + 4 + hash01(i, 24) * 8, z);
    banks.add(bank);
  }
  return banks;
}

function stars(): THREE.Points {
  const points: number[] = [];
  for (let i = 0; i < 900; i++) {
    const [around, up] = [(hash01(i, 71) - 0.5) * 1.6, 0.02 + hash01(i, 72) * 0.6];
    points.push(Math.sin(around) * Math.cos(up) * 700, Math.sin(up) * 700, -Math.cos(around) * Math.cos(up) * 700);
  }
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  return new THREE.Points(geometry, new THREE.PointsMaterial({ color: '#cdd8f0', size: 2.4, sizeAttenuation: false, fog: false }));
}

/** Il piazzale con tutto quello che non cambia mai. */
function buildPlace(hour: Hour): THREE.Scene {
  const mood = MOOD[hour];
  const night = hour === 'night';
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(mood.air);
  scene.fog = new THREE.FogExp2(mood.air, mood.fog);
  const sun = new THREE.DirectionalLight(mood.lamp, mood.direct);
  sun.position.set(-6, 9, 8);
  scene.add(new THREE.HemisphereLight(mood.sky, mood.ground, mood.ambient), sun);

  const ground = canvasTexture(512, 512, (g) => {
    g.fillStyle = '#4b4d52';
    g.fillRect(0, 0, 512, 512);
    speckle(g, 9000, 3, ['rgb(60 62 68 / 45%)', 'rgb(95 97 101 / 45%)', 'rgb(80 82 86 / 45%)'], 1);
  });
  ground.repeat.set(10, 7);
  const yard = new THREE.Mesh(new THREE.PlaneGeometry(60, 36).rotateX(-Math.PI / 2), printed(ground, 0.8));
  yard.position.z = 12;
  scene.add(yard);
  const white = matte('#d9d9d2', 0.8);
  for (let i = 0; i <= 6; i++) box(scene, [0.12, 0.01, 5.6], [-12.45 + i * 4.12, 0.012, 1], white).rotation.y = spot(Math.min(i, 5)).yaw * 0.75;

  const metal = matte('#a8adb3', 0.45, 0.35);
  box(scene, [60, 0.32, 0.07], [0, 0.62, -4.6], metal);
  for (let x = -28; x <= 28; x += 2) {
    box(scene, [0.12, 0.8, 0.12], [x, 0.35, -4.55], metal);
    if (x % 4 === 0) box(scene, [0.1, 0.13, 0.1], [x, 0.87, -4.5], glow(x < 0 ? '#ffd9a0' : '#ffffff'));
  }
  scene.add(hillside(), forest(), roadHouse(night), barrier(night), night ? stars() : fogBanks());
  for (const x of [1.9, 4.1]) box(scene, [0.1, 3.2, 0.1], [x, 1.3, -5], metal);

  const pole = matte('#5b6067', 0.5, 0.4);
  for (const x of LAMPS) {
    box(scene, [0.14, 7.4, 0.14], [x, 3.7, -4], pole);
    box(scene, [0.12, 0.1, 2.2], [x, 7.35, -3], pole);
    box(scene, [0.4, 0.1, 0.8], [x, 7.28, -1.9], glow(night ? '#ffe2ae' : '#d5d9da'));
    if (!night) continue;
    const light = new THREE.SpotLight('#ffcf8a', 400, 44, 1.15, 1, 1.5);
    light.position.set(x, 7.4, 3.6);
    light.target.position.set(x * 0.7, 0, 2.5);
    scene.add(light, light.target);
  }
  return scene;
}

/** Il parcheggio sotto il passo: chi sfida sta fermo ad aspettare, e lo si sceglie guardandolo. */
export class Lot {
  private readonly camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.1, 900);
  private readonly places = new Map<Hour, THREE.Scene>();
  private readonly marker = new THREE.Group();
  /** Il cartello dice a quale passo si è: cambia col capitolo. */
  private readonly sign = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.76));
  private readonly signs = new Map<string, THREE.Material>();
  private hour: Hour = 'day';
  private cars: { key: string; model: CarModel; place: number; box: THREE.Box3 }[] = [];
  private parked: readonly Parked[] = [];

  constructor() {
    this.camera.position.set(0, 4.6, 27.5);
    this.camera.lookAt(0.3, 0.55, 0);
    this.sign.position.set(3, 2.5, -4.9);
    // Un riquadro a terra dice chi si sta guardando, senza toccare i colori dell'auto.
    const amber = glow('#ffb238');
    for (const x of [-1.25, 1.25]) box(this.marker, [0.12, 0.02, 5.2], [x, 0.02, 0], amber);
    for (const z of [-2.6, 2.6]) box(this.marker, [2.62, 0.02, 0.12], [0, 0.02, z], amber);
  }

  /** Dispone le auto. Quelle già al loro posto non si ricostruiscono. */
  park(hour: Hour, pass: string, parked: readonly Parked[], selected: number | null): void {
    if (hour !== this.hour) this.clear();
    this.hour = hour;
    this.parked = parked;
    const scene = this.places.get(hour) ?? buildPlace(hour);
    this.places.set(hour, scene);
    const label = `${pass}/${hour}`;
    this.sign.material = this.signs.get(label) ?? sign(pass, hour === 'night');
    this.signs.set(label, this.sign.material);
    scene.add(this.sign);
    const wanted = parked.map(({ place, car }) => ({ place, car, key: `${place}/${JSON.stringify(car)}` }));
    this.cars = this.cars.filter((c) => wanted.some((w) => w.key === c.key) || (c.model.dispose(), false));
    for (const { key, place, car } of wanted) {
      if (this.cars.some((c) => c.key === key)) continue;
      const model = buildCarModel(car, hour);
      const { x, z, yaw } = spot(place);
      model.update(placeholderCar(), x, 0, z, yaw, 0, 0, false);
      // Auto spente: niente aloni degli stop.
      model.root.traverse((o) => { if (o instanceof THREE.Sprite) o.visible = false; });
      scene.add(model.root);
      this.cars.push({ key, model, place, box: new THREE.Box3().setFromObject(model.root) });
    }
    if (selected === null) this.marker.removeFromParent();
    else {
      const { x, z, yaw } = spot(selected);
      this.marker.position.set(x, 0, z);
      this.marker.rotation.y = yaw;
      scene.add(this.marker);
    }
  }

  private clear(): void {
    for (const c of this.cars) c.model.dispose();
    this.cars = [];
  }

  render(renderer: THREE.WebGLRenderer, top: number): void {
    const scene = this.places.get(this.hour);
    if (!scene) return;
    const [w, h] = [window.innerWidth, window.innerHeight];
    frameTop(this.camera, w, h, top);
    this.placeLabels(w, h, top);
    renderer.toneMappingExposure = MOOD[this.hour].exposure;
    renderer.render(scene, this.camera);
  }

  /** Ogni riquadro copre la sua auto sullo schermo: ci si clicca sopra. */
  private placeLabels(w: number, h: number, top: number): void {
    const width = frameWidth(w, h);
    this.camera.updateMatrixWorld();
    for (const { place, element } of this.parked) {
      const car = this.cars.find((c) => c.place === place);
      if (!element || !car) continue;
      const [min, max] = [new THREE.Vector2(Infinity, Infinity), new THREE.Vector2(-Infinity, -Infinity)];
      for (let i = 0; i < 8; i++) {
        const corner = new THREE.Vector3(i & 1 ? car.box.max.x : car.box.min.x, i & 2 ? car.box.max.y : car.box.min.y, i & 4 ? car.box.max.z : car.box.min.z);
        corner.applyMatrix4(this.camera.matrixWorldInverse).applyMatrix4(PLAIN);
        const at = new THREE.Vector2((w - width) / 2 + ((corner.x + 1) / 2) * width, top + ((1 - corner.y) / 2) * width * (9 / 16));
        min.min(at);
        max.max(at);
      }
      const style = `left:${min.x.toFixed(1)}px;top:${min.y.toFixed(1)}px;width:${(max.x - min.x).toFixed(1)}px;height:${(max.y - min.y).toFixed(1)}px`;
      if (element.getAttribute('style') !== style) element.setAttribute('style', style);
    }
  }
}

/** La stessa lente senza lo spostamento verso l'alto: i conti dei riquadri partono dall'inquadratura 16:9. */
const PLAIN = new THREE.PerspectiveCamera(30, 16 / 9, 0.1, 900).projectionMatrix;
