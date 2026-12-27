import * as THREE from 'three';
import { carById } from '../game/catalog';
import { INTACT, SMASHED, type Damage } from '../game/damage';
import { paintById, type Look } from '../game/look';
import { STOCK, stageOf, trophyOf, type Part, type Tuning } from '../game/tuning';
import { clamp } from '../sim/math';
import type { CarSpec, CarState } from '../sim/car';
import { buildBodywork, hullOf } from './bodywork';
import { infoOf, piecesOf, reflectionMap } from './carAssets';
import { kitFits } from './kits';

export interface Appearance {
  spec: CarSpec;
  look: Look;
  /** I pezzi montati si vedono sull'auto. */
  tuning?: Tuning;
  /** Scatti di altezza regolati sul banco. */
  height?: number;
  /** 1 lavata, 0 coperta di polvere. */
  clean?: number;
  /** Kit unico del boss che ha ceduto l'auto. */
  kit?: string | null;
  damage?: Damage;
}

export interface CarModel {
  root: THREE.Group;
  /** Telecamera sul cofano: appena davanti al parabrezza, [quota, z]. */
  eye: [number, number];
  update(c: CarState, x: number, y: number, z: number, yaw: number, pitch: number, dt: number, braking: boolean): void;
  /** Mostra i danni alla carrozzeria. Si può chiamare a ogni urto. */
  dent(damage: Damage): void;
  dispose(): void;
}

const DROP = [0, 0.014, 0.027, 0.04];
/** Gomme più larghe a ogni livello: crescono soprattutto verso l'interno, per restare nel passaruota. */
const WIDER = [0, 0.014, 0.028, 0.042];
/** Raggio del cerchio rispetto alla ruota. */
const RIM = 0.745;
/** Cerchi dorati: il canale a catalogo e quelli di serie della Tarantola. */
const GOLD_RIMS = new Set(['deep', 'tarantola']);

export type Light = 'showroom' | 'night' | 'day';

/** Quanto l'ambiente si riflette sulla carrozzeria: al chiuso molto, di notte sulla strada appena. */
const SHINE: Record<Light, number> = { showroom: 0.42, night: 0.16, day: 0.6 };

type Materials = Record<string, THREE.Material>;

const DUST = new THREE.Color('#4a4031');

function buildMaterials(look: Look, rims: string, light: Light, clean: number): Materials {
  const indoors = light === 'showroom';
  const paint = paintById(look.paint);
  const envMap = reflectionMap();
  const envMapIntensity = SHINE[light];
  const std = (color: string, roughness: number, metalness = 0, more: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, envMap, envMapIntensity, side: THREE.DoubleSide, ...more });
  // La vernice trasparente costa: si paga solo in garage, con un'auto sola e ferma.
  const dust = 1 - clean;
  const dusty = (color: string): string => `#${new THREE.Color(color).lerp(DUST, dust * 0.88).getHexString()}`;
  const lacquer = (color: string): THREE.Material => indoors
    ? new THREE.MeshPhysicalMaterial({
      color: dusty(color), roughness: 0.42 + 0.4 * dust, metalness: 0.25 * clean, clearcoat: 1 - 0.85 * dust, clearcoatRoughness: 0.06 + 0.5 * dust,
      envMap, envMapIntensity, side: THREE.DoubleSide,
    })
    : std(dusty(color), 0.3 + 0.5 * dust, 0.2 * clean);
  const lamp = (r: number, g: number, b: number): THREE.Material => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), toneMapped: false, side: THREE.DoubleSide });
  return {
    paint: lacquer(paint.upper),
    lower: std(dusty(paint.lower), 0.5 + 0.4 * dust),
    carbon: std('#1d1f24', 0.35, 0.3),
    glass: std('#07090c', 0.05),
    // Vetri fumé: si vede dentro, ma i riflessi restano pieni (vedi `glass` in bodywork).
    window: std('#07090c', 0.05, 0, { transparent: true, opacity: 0.42, depthWrite: false, forceSinglePass: true }),
    // Dentro non arrivano ombre: colori spenti e pochi riflessi, o l'abitacolo sembrerebbe illuminato.
    lining: std('#0c0d0f', 0.95, 0, { envMapIntensity: envMapIntensity * 0.3 }),
    trim: std('#1b1c20', 0.8, 0, { envMapIntensity: envMapIntensity * 0.5 }),
    bolster: std('#17181c', 0.95, 0, { envMapIntensity: envMapIntensity * 0.4 }),
    belt: std('#a3131a', 0.8),
    cage: std('#d5d8dc', 0.45, 0.1),
    screen: std('#8fa6b0', 0.05, 0, { transparent: true, opacity: 0.2, depthWrite: false }),
    black: std('#0b0c0e', 0.35),
    dark: std('#060607', 0.9),
    grille: std('#08080a', 0.7),
    chrome: std('#8c9096', 0.2, 0.8),
    metal: std('#b0b4ba', 0.35, 0.7),
    silver: std('#aeb4bc', 0.3, 0.5),
    white: std('#e9e9e4', 0.45),
    clear: std('#c9ccd2', 0.1, 0.3),
    seat: std('#3a2a22', 0.9),
    steer: std('#141518', 0.7),
    snorkel: std('#141518', 0.6),
    plate: std('#e6e6e2', 0.5),
    accent: std('#d9a441', 0.4, 0.4),
    amber: std('#ff8a10', 0.4),
    hook: std('#ffb020', 0.4),
    red: std('#8a0509', 0.15),
    lens: indoors ? std('#cfe0f0', 0.05, 0.2) : lamp(2.0, 1.9, 1.5),
    glow: indoors ? lamp(0.95, 0.97, 1) : lamp(1.7, 1.65, 1.4),
    spot: std('#ffe9b0', 0.1, 0, { emissive: '#ffcf70', emissiveIntensity: indoors ? 0.5 : 1.1 }),
    beacon: std('#ff9a1f', 0.15, 0, { emissive: '#ff7a00', emissiveIntensity: indoors ? 0.5 : 1.4 }),
    rim: std(GOLD_RIMS.has(rims) ? '#c9973a' : '#9a9ea5', 0.3, 0.8),
    tyre: std('#101112', 0.85),
  };
}

/** Quali gruppi del modello si vedono con questi pezzi e questo aspetto. */
function visibleGroups(stage: Record<Part, number>, wing: string, kit: boolean): Set<string> {
  const groups = new Set(['base', 'hood', 'trunk', 'roof', `wing_${wing}`, `pipes${stage.exhaust}`, `turbo${stage.turbo}`]);
  if (stage.engine >= 1) groups.add('engine1');
  if (stage.engine >= 2) groups.add(`engine${stage.engine}`);
  // Al massimo dell'alleggerimento via divanetto e poltrone: gusci e gabbia.
  groups.add('cabin').add(stage.weight >= 3 ? 'cage' : 'trim');
  if (kit) groups.add('kit');
  return groups;
}

/** Su quale materiale di quale gruppo un trofeo lascia il suo colore. */
const TINTED: { slot: Part; group: RegExp; material: string }[] = [
  { slot: 'engine', group: /^engine/, material: 'paint' },
  { slot: 'engine', group: /^engine/, material: 'black' },
  { slot: 'exhaust', group: /^pipes/, material: 'chrome' },
  { slot: 'turbo', group: /^turbo/, material: 'metal' },
  { slot: 'weight', group: /^cage/, material: 'cage' },
];

/**
 * Monta un'auto dai pezzi generati con `tools/auto`. Le geometrie sono condivise, i materiali no.
 * `beams` è il numero di spot reali: ognuno pesa su tutti i materiali illuminati.
 */
export function buildCarModel({ spec, look, tuning = STOCK, kit = null, height = 0, clean = 1, damage = INTACT }: Appearance, light: Light, beams: 0 | 1 | 2 = 0): CarModel {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const info = infoOf(spec.id);
  const offset = spec.bodyOffset ?? 0;
  const design = look.rims === 'stock' ? spec.id : look.rims;
  const materials = buildMaterials(look, design, light, clean);
  const stage = Object.fromEntries(Object.entries(tuning).map(([slot, ref]) => [slot, stageOf(ref)])) as Record<Part, number>;
  const extra: THREE.Material[] = [];
  const tint = (slot: Part): string | null => trophyOf(tuning[slot])?.tint ?? null;
  const coloured = (color: string, roughness = 0.35, metalness = 0.4): THREE.Material => {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness, envMap: reflectionMap(), envMapIntensity: SHINE[light], side: THREE.DoubleSide });
    extra.push(m);
    return m;
  };
  const trophyMaterials = TINTED.flatMap((rule) => {
    const color = tint(rule.slot);
    return color ? [{ ...rule, paint: coloured(color) }] : [];
  });
  const lightTint = tint('weight');
  const panels = lightTint ? coloured(`#${new THREE.Color('#1d1f24').lerp(new THREE.Color(lightTint), 0.45).getHexString()}`) : materials['carbon']!;
  const tail = new THREE.MeshBasicMaterial({ color: '#7a0a0a', toneMapped: false, side: THREE.DoubleSide });
  materials['redglow'] = tail;

  // --- Scocca. L'alleggerimento passa al carbonio cofano, baule e tetto; le prese seguono il pannello su cui stanno.
  const special = kitFits(kit, spec.id);
  const groups = visibleGroups(stage, look.wing, special);
  const carbonFrom: Record<string, number> = { hood: 1, trunk: 2, roof: 3, engine2: carById(spec.id).engine === 'front' ? 1 : 3, engine3: carById(spec.id).engine === 'front' ? 1 : 3 };
  for (const { group, material, mesh } of piecesOf(spec.id)) {
    if (!groups.has(group)) continue;
    const lightened = material === 'paint' && stage.weight >= (carbonFrom[group] ?? 9);
    const trophy = trophyMaterials.find((x) => x.material === material && x.group.test(group));
    const part = new THREE.Mesh(mesh.geometry, trophy?.paint ?? (lightened ? panels : materials[material]));
    part.scale.copy(mesh.scale);
    part.position.z = -info.centre;
    part.userData['material'] = material;
    body.add(part);
  }
  // I cerchi usano gli stessi nomi di materiale ma non si ammaccano.
  const wheelMaterials = Object.fromEntries(rimPieces(design).map(({ material }) => [material, materials[material]!.clone()]));
  const coated: [string, THREE.Material][] = [...Object.entries(materials).filter(([name]) => name !== 'tyre'), ...extra.map((m): [string, THREE.Material] => ['paint', m])];
  const bodywork = buildBodywork(body, coated, hullOf(spec.id, piecesOf(spec.id), info.centre), info.centre);
  // Alone degli stop: un disco sfumato davanti a ogni gruppo ottico, più il riflesso sull'asfalto.
  const flare = new THREE.SpriteMaterial({ map: stopGlow(), color: '#ff2414', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false, opacity: FLARE[light] });
  const flares = new THREE.Group();
  const halos: THREE.Sprite[] = [];
  for (const side of [1, -1]) {
    const [x, y, z] = tailLamp(spec.id);
    const halo = new THREE.Sprite(flare);
    halo.position.set(side * x, y, z - info.centre - 0.12);
    halo.scale.setScalar(1.15);
    flares.add(halo);
    halos.push(halo);
  }
  const spill = new THREE.MeshBasicMaterial({ map: stopGlow(), color: '#ff2010', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, opacity: light === 'night' ? 0.4 : 0.1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const spillShape = new THREE.PlaneGeometry(3.4, 3.6).rotateX(-Math.PI / 2);
  const puddle = new THREE.Mesh(spillShape, spill);
  puddle.position.set(0, 0.02, offset - spec.halfLength - 1.1);
  flares.visible = puddle.visible = false;
  body.add(flares);
  root.add(puddle);
  // L'assetto abbassa la scocca sulle ruote.
  body.position.set(0, -DROP[stage.suspension]! + height * 0.005, offset);

  const [beamX = 0, beamY = 0, beamZ = 0] = info.beam;
  for (let i = 0; i < beams; i++) {
    const x = beams === 2 ? (i === 0 ? beamX : -beamX) : 0;
    const spot = new THREE.SpotLight('#fff0cf', beams === 2 ? 420 : 520, 95, 0.5, 0.65, 1.45);
    spot.position.set(x, beamY, beamZ + 0.25);
    spot.target.position.set(x * 2.4, 0.1, beamZ + 17);
    body.add(spot, spot.target);
  }

  // Ombra di contatto: una macchia sfumata, molto più economica delle ombre vere.
  const shade = new THREE.MeshBasicMaterial({ map: contactShadow(), transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const ground = new THREE.PlaneGeometry(2 * spec.halfWidth + 0.7, 2 * spec.halfLength + 0.7).rotateX(-Math.PI / 2);
  const shadow = new THREE.Mesh(ground, shade);
  shadow.position.set(0, 0.012, offset);
  root.add(shadow);

  // --- Ruote e freni.
  const rims = rimPieces(design);
  const level = stage.brakes;
  const disc = new THREE.CylinderGeometry(1, 1, 0.03, 32).rotateZ(Math.PI / 2);
  const discMaterial = new THREE.MeshStandardMaterial({ color: level === 0 ? '#55575b' : '#8b8f95', roughness: 0.45, metalness: 0.6 });
  const caliper = new THREE.BoxGeometry(0.05, 0.1 + 0.015 * level, 0.07 + 0.012 * level);
  const caliperMaterial = new THREE.MeshStandardMaterial({ color: tint('brakes') ?? ['#2c2d30', '#8d9299', '#c0161c', '#f0b400'][level]!, roughness: 0.5 });
  const own: THREE.BufferGeometry[] = [disc, caliper, ground, spillShape];
  const band = tint('tyres') ? coloured(tint('tyres')!, 0.7, 0) : null;
  // L'assetto vinto si riconosce dalle ruote inclinate.
  const camber = tint('suspension') ? 0.07 : 0.012 * stage.suspension;
  const steering: THREE.Group[] = [];
  const spins: { group: THREE.Group; radius: number }[] = [];
  for (const axle of [0, 1] as const) {
    const r = info.radius[axle]!;
    const width = info.tyre[axle]! + WIDER[stage.tyres]!;
    const out = info.out[axle]! + WIDER[stage.tyres]! * 0.25 + (special ? 0.03 : 0);
    const ri = r * RIM;
    const discR = ri * (0.62 + 0.07 * level);
    const tyre = tyreGeometry(r, width);
    own.push(tyre);
    const stripe = band ? new THREE.TorusGeometry(r * 0.87, 0.009, 6, 40).rotateY(Math.PI / 2).translate(width / 2 - 0.002, 0, 0) : null;
    if (stripe) own.push(stripe);
    for (const side of [1, -1]) {
      const hub = new THREE.Group();
      const spin = new THREE.Group();
      const rotor = new THREE.Mesh(disc, discMaterial);
      rotor.scale.set(1, discR, discR);
      spin.add(new THREE.Mesh(tyre, materials['tyre']), rotor);
      for (const { material, mesh } of rims) {
        const part = new THREE.Mesh(mesh.geometry, wheelMaterials[material]);
        part.scale.copy(mesh.scale).multiply(new THREE.Vector3(width, ri, ri));
        spin.add(part);
      }
      if (stripe && band) spin.add(new THREE.Mesh(stripe, band));
      const clamp3 = new THREE.Mesh(caliper, caliperMaterial);
      clamp3.position.set(width * 0.06, discR * 0.35, (axle === 0 ? -side : side) * discR * 0.82);
      hub.add(spin, clamp3);
      // La faccia del cerchio guarda sempre fuori: a sinistra il gruppo è girato di mezzo giro.
      const mount = new THREE.Group();
      hub.rotation.y = side > 0 ? 0 : Math.PI;
      mount.add(hub);
      mount.position.set(side * (out - width / 2), r, info.axles[axle]! + offset);
      mount.rotation.z = side * camber;
      root.add(mount);
      spins.push({ group: spin, radius: side * r });
      if (axle === 0) steering.push(mount);
    }
  }

  root.rotation.order = 'YXZ';
  let roll = 0;
  const [eyeY = 1.2, eyeZ = 1] = info.eye;
  const dent = (d: Damage): void => {
    bodywork.set(d);
    const [left, right] = [d.tailLeft >= SMASHED, d.tailRight >= SMASHED];
    // Uno stop resta sempre: chi segue deve sapere che si frena.
    halos[0]!.visible = !left || right;
    halos[1]!.visible = !right || left;
  };
  dent(damage);
  return {
    root,
    eye: [eyeY, eyeZ + offset],
    dent,
    update(c, x, y, z, yaw, pitch, dt, braking) {
      root.position.set(x, y, z);
      root.rotation.set(-pitch, yaw, 0);
      // Rollio e beccheggio solo visivi: la simulazione non ne dipende.
      roll += (c.vx * c.yawRate * 0.0042 - roll) * Math.min(1, dt * 8);
      body.rotation.z = clamp(roll, -0.06, 0.06);
      body.rotation.x = clamp(-c.ax * 0.0045, -0.03, 0.03);
      for (const m of steering) m.rotation.y = clamp(c.steerAngle, -0.55, 0.55);
      for (const s of spins) s.group.rotation.x += (c.vx / s.radius) * dt;
      bodywork.sway(c.vx, dt);
      flares.visible = puddle.visible = braking;
      if (braking) tail.color.setRGB(1, 0.3, 0.22);
      else tail.color.setRGB(TAIL[light], 0.01, 0.015);
    },
    dispose() {
      for (const m of [...Object.values(materials), ...Object.values(wheelMaterials), ...extra, discMaterial, caliperMaterial, shade, flare, spill]) m.dispose();
      for (const g of own) g.dispose();
      root.traverse((o) => {
        if (o instanceof THREE.SpotLight) o.dispose();
      });
      root.removeFromParent();
    },
  };
}

const rimPieces = (design: string): ReturnType<typeof piecesOf> => piecesOf('wheels').filter((p) => p.group === design);

/** Luci di posizione, e forza dell'alone in frenata: la differenza si deve vedere al volo. */
const TAIL: Record<Light, number> = { night: 0.34, day: 0.2, showroom: 0.5 };
const FLARE: Record<Light, number> = { night: 0.85, day: 0.8, showroom: 0 };

const lamps = new Map<string, readonly [number, number, number]>();

/** Centro del fanale posteriore sinistro, ricavato dalla parte luminosa del modello. */
function tailLamp(car: string): readonly [number, number, number] {
  const known = lamps.get(car);
  if (known) return known;
  let [weight, x, y, z] = [0, 0, 0, Infinity];
  for (const { material, mesh } of piecesOf(car)) {
    if (material !== 'redglow') continue;
    const at = mesh.geometry.getAttribute('position');
    for (let i = 0; i < at.count; i++) {
      const px = Math.abs(at.getX(i) * mesh.scale.x);
      if (px < 0.4) continue;
      weight++;
      x += px;
      y += at.getY(i) * mesh.scale.y;
      z = Math.min(z, at.getZ(i) * mesh.scale.z);
    }
  }
  const lamp = [x / weight, y / weight, z] as const;
  lamps.set(car, lamp);
  return lamp;
}

let glowTexture: THREE.CanvasTexture | null = null;

/** Macchia di luce dai bordi sfumati, condivisa da tutte le auto. */
function stopGlow(): THREE.Texture {
  if (glowTexture) return glowTexture;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const c = canvas.getContext('2d')!;
  const fade = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, 'rgba(255,255,255,1)');
  fade.addColorStop(0.18, 'rgba(255,255,255,.6)');
  fade.addColorStop(0.5, 'rgba(255,255,255,.14)');
  fade.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = fade;
  c.fillRect(0, 0, 64, 64);
  glowTexture = new THREE.CanvasTexture(canvas);
  return glowTexture;
}

let shadowTexture: THREE.CanvasTexture | null = null;

/** Rettangolo nero dai bordi sfumati, condiviso da tutte le auto. */
function contactShadow(): THREE.Texture {
  if (shadowTexture) return shadowTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const c = canvas.getContext('2d')!;
  const image = c.createImageData(64, 128);
  const edge = (t: number): number => { const k = clamp(Math.min(t, 1 - t) / 0.24, 0, 1); return k * k * (3 - 2 * k); };
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 64; x++) image.data[(y * 64 + x) * 4 + 3] = 255 * edge((x + 0.5) / 64) * edge((y + 0.5) / 128);
  }
  c.putImageData(image, 0, 0);
  shadowTexture = new THREE.CanvasTexture(canvas);
  return shadowTexture;
}

/** Pneumatico con spalla arrotondata e foro centrale, asse lungo x. */
function tyreGeometry(r: number, width: number): THREE.BufferGeometry {
  const inner = r * RIM;
  const h = width / 2;
  const points = [
    [inner - 0.008, -h + 0.012], [inner + 0.02, -h], [r - 0.03, -h + 0.004], [r - 0.004, -h + 0.022], [r, -h + 0.05],
    [r, h - 0.05], [r - 0.004, h - 0.022], [r - 0.03, h - 0.004], [inner + 0.02, h], [inner - 0.004, h - 0.01],
  ];
  return new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 40).rotateZ(-Math.PI / 2);
}
