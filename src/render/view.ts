import * as THREE from 'three';
import { COURSES, type Place } from '../game/courses';
import type { Damage } from '../game/damage';
import type { CarState } from '../sim/car';
import { clamp, lerp, wrapAngle } from '../sim/math';
import type { RaceState } from '../sim/race';
import { sampleTrack, type Track } from '../sim/track';
import { buildCarModel, type Appearance, type CarModel, type Light } from './carModel';
import { buildScenery, type Scenery } from './scenery';

/** `roadside`: telecamere fisse a bordo strada, solo per i replay. */
export type CameraMode = 'chase' | 'bonnet' | 'roadside';
export type Hour = Exclude<Light, 'showroom'>;

/** Di giorno niente sole: cielo chiuso e nebbia, che nasconde la distanza e costa pochissimo. */
const MOOD = {
  night: { air: '#0a1020', fog: 0.0085, sky: '#6d85b8', ground: '#1c2430', ambient: 1.3, lamp: '#8fa6d8', direct: 0.75, exposure: 1.15 },
  day: { air: '#b7c0c5', fog: 0.0105, sky: '#e4ebef', ground: '#7d8272', ambient: 2.9, lamp: '#fff6e6', direct: 0.9, exposure: 1 },
} as const;

const SMOKE_COUNT = 60;
const POST_EVERY = 70;

/** Unico punto che conosce three.js: legge lo stato e non lo modifica mai. */
export class View {
  readonly renderer: THREE.WebGLRenderer;
  cameraMode: CameraMode = 'chase';
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(62, 1, 0.1, 1200);
  private readonly sceneries = new Map<Place, Scenery>();
  private scenery!: Scenery;
  private readonly fog = new THREE.FogExp2(MOOD.night.air, MOOD.night.fog);
  private readonly ambient = new THREE.HemisphereLight();
  private readonly direct = new THREE.DirectionalLight();
  private hour: Hour = 'night';
  private models: { player: CarModel; bot: CarModel | null } | null = null;
  private readonly smoke: THREE.InstancedMesh;
  private readonly puffs = Array.from({ length: SMOKE_COUNT }, () => ({ x: 0, y: 0, z: 0, age: 9 }));
  private nextPuff = 0;
  private smokeClock = 0;
  private camYaw = 0;
  private shake = 0;
  private snap = true;

  /** La strada che si sta percorrendo: in discesa è la stessa, letta al contrario. */
  private track!: Track;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;

    this.scene.fog = this.fog;
    this.direct.position.set(-320, 330, 480);
    this.scene.add(this.ambient, this.direct);
    this.setStage('night', 'tremola', COURSES.tremola.track);

    this.smoke = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(1, 0),
      new THREE.MeshLambertMaterial({ color: '#b9bdc6', transparent: true, opacity: 0.16, depthWrite: false }),
      SMOKE_COUNT,
    );
    this.smoke.frustumCulled = false;
    this.scene.add(this.smoke);
    this.resize();
  }

  resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** Strada, luce e aria. Da chiamare prima di `setCars`: di giorno i fari non illuminano la strada. */
  setStage(hour: Hour, place: Place, track: Track): void {
    if (this.scenery) this.scene.remove(this.scenery.group, this.scenery.sky);
    // Costruire un passo costa: si fa la prima volta che ci si va.
    this.scenery = this.sceneries.get(place) ?? buildScenery(COURSES[place].track, place);
    this.sceneries.set(place, this.scenery);
    this.scene.add(this.scenery.group, this.scenery.sky);
    this.track = track;
    this.hour = hour;
    const mood = MOOD[hour];
    this.scene.background = new THREE.Color(mood.air);
    this.fog.color.set(mood.air);
    this.fog.density = mood.fog;
    this.ambient.color.set(mood.sky);
    this.ambient.groundColor.set(mood.ground);
    this.ambient.intensity = mood.ambient;
    this.direct.color.set(mood.lamp);
    this.direct.intensity = mood.direct;
    this.scenery.sky.visible = hour === 'night';
    this.scenery.day.visible = hour === 'day';
    this.scenery.setRoute(track);
  }

  /** Senza avversario si gira da soli. */
  setCars(player: Appearance, bot: Appearance | null): void {
    this.models?.player.dispose();
    this.models?.bot?.dispose();
    const night = this.hour === 'night';
    this.models = { player: buildCarModel(player, this.hour, night ? 2 : 0), bot: bot && buildCarModel(bot, this.hour, night ? 1 : 0) };
    this.scene.add(this.models.player.root);
    if (this.models.bot) this.scene.add(this.models.bot.root);
    this.reset();
  }

  /** Dopo un riavvio la telecamera salta al posto giusto invece di attraversare la montagna. */
  reset(): void {
    this.snap = true;
    this.shake = 0;
    for (const p of this.puffs) p.age = 9;
  }

  /** Danni visibili, giocatore e avversario. */
  dent(player: Damage, bot: Damage): void {
    this.models?.player.dent(player);
    this.models?.bot?.dent(bot);
  }

  addShake(amount: number): void {
    this.shake = Math.min(0.5, this.shake + amount);
  }

  /** Interpola fra due passi di simulazione: 120 Hz fissi, fotogrammi liberi. */
  render(prev: RaceState, next: RaceState, alpha: number, dt: number): void {
    if (!this.models) return;
    const player = this.updateCar(this.models.player, prev.player, next.player, alpha, dt, next.stops[0]);
    if (this.models.bot) this.updateCar(this.models.bot, prev.bot, next.bot, alpha, dt, next.stops[1]);
    this.updateSmoke(next, this.models, dt);
    this.updateCamera(next.player, player, this.models.player.root.userData['yaw'] as number, dt);
    // Il renderer è condiviso con garage e parcheggio: l'esposizione va rimessa a ogni fotogramma.
    this.renderer.toneMappingExposure = MOOD[this.hour].exposure;
    this.renderer.render(this.scene, this.camera);
  }

  private updateCar(m: CarModel, a: CarState, b: CarState, t: number, dt: number, braking: boolean): THREE.Vector3 {
    const s = lerp(a.s, b.s, t);
    const p = sampleTrack(this.track, s);
    const yaw = a.yaw + wrapAngle(b.yaw - a.yaw) * t;
    const pitch = Math.atan(p.grade * Math.cos(yaw - p.heading));
    m.update(b, lerp(a.x, b.x, t), p.y, lerp(a.z, b.z, t), yaw, pitch, dt, braking);
    m.root.userData['yaw'] = yaw;
    return m.root.position;
  }

  private updateSmoke(state: RaceState, models: { player: CarModel; bot: CarModel | null }, dt: number): void {
    this.smokeClock += dt;
    if (this.smokeClock > 0.035) {
      this.smokeClock = 0;
      for (const [car, model] of [[state.player, models.player], [state.bot, models.bot]] as const) {
        if (!model || car.slide < 0.35) continue;
        const p = this.puffs[this.nextPuff]!;
        this.nextPuff = (this.nextPuff + 1) % SMOKE_COUNT;
        p.x = model.root.position.x - Math.sin(car.yaw) * 1.4;
        p.y = model.root.position.y + 0.25;
        p.z = model.root.position.z - Math.cos(car.yaw) * 1.4;
        p.age = 0;
      }
    }
    const m = new THREE.Matrix4();
    this.puffs.forEach((p, i) => {
      p.age += dt;
      const size = p.age > 1.1 ? 0 : 0.35 + p.age * 1.3;
      m.makeScale(size, size, size).setPosition(p.x, p.y + p.age * 0.9, p.z);
      this.smoke.setMatrixAt(i, m);
    });
    this.smoke.instanceMatrix.needsUpdate = true;
  }

  /** Una telecamera ogni tanti metri, sul lato interno delle curve; stringe quando l'auto è lontana. */
  private watchFromRoadside(s: number, pos: THREE.Vector3): void {
    const post = Math.round(s / POST_EVERY);
    const p = sampleTrack(this.track, clamp(post * POST_EVERY, 8, this.track.length - 8));
    const side = Math.abs(p.curvature) > 0.008 ? Math.sign(p.curvature) : post % 2 === 0 ? 1 : -1;
    const out = side * (this.track.halfWidth + 1.7);
    this.camera.position.set(p.x + Math.cos(p.heading) * out, p.y + 2, p.z - Math.sin(p.heading) * out);
    this.camera.lookAt(pos.x, pos.y + 0.7, pos.z);
    const distance = this.camera.position.distanceTo(pos);
    this.camera.fov = clamp(THREE.MathUtils.radToDeg(2 * Math.atan(4.2 / distance)), 16, 62);
    this.camera.updateProjectionMatrix();
    this.snap = true;
  }

  private updateCamera(c: CarState, pos: THREE.Vector3, yaw: number, dt: number): void {
    // Guarda un po' verso la direzione di marcia: in derapata si vede l'uscita.
    if (this.cameraMode === 'roadside') {
      this.watchFromRoadside(c.s, pos);
      return;
    }
    const drift = c.vx > 5 ? Math.atan2(c.vy, c.vx) : 0;
    const wanted = yaw + drift * 0.55;
    const ease = 1 - Math.exp(-dt * 7);
    this.camYaw = this.snap ? wanted : this.camYaw + wrapAngle(wanted - this.camYaw) * ease;
    this.snap = false;

    const view = this.cameraMode === 'bonnet' ? yaw : this.camYaw;
    const sin = Math.sin(view);
    const cos = Math.cos(view);
    const speed = clamp(c.vx / 40, 0, 1);
    const grade = sampleTrack(this.track, c.s).grade * Math.cos(view - sampleTrack(this.track, c.s).heading);
    this.shake *= Math.exp(-dt * 7);
    const jitter = Math.sin(performance.now() * 0.09) * this.shake;
    if (this.cameraMode === 'bonnet') {
      const [height, ahead] = this.models!.player.eye;
      this.camera.position.set(pos.x + sin * ahead, pos.y + height + jitter * 0.3, pos.z + cos * ahead);
      this.camera.lookAt(pos.x + sin * 12, pos.y + 0.75 + grade * 12, pos.z + cos * 12);
    } else {
      const back = 5.6 + speed * 0.9;
      this.camera.position.set(pos.x - sin * back, pos.y + 2.25 - grade * back + jitter, pos.z - cos * back);
      this.camera.lookAt(pos.x + sin * 6, pos.y + 0.85 + grade * 6, pos.z + cos * 6);
    }
    const fov = lerp(60, 74, speed);
    if (Math.abs(fov - this.camera.fov) > 0.05) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    this.scenery.sky.position.copy(this.camera.position);
  }
}
