import * as THREE from 'three';
import { DENTED, HANGING, SMASHED, ZONES, ZONE_AT, worst, type Damage, type Zone } from '../game/damage';
import { clamp } from '../sim/math';
import type { Piece } from './carAssets';

/** Come reagisce un materiale: la lamiera si graffia, i fari si spengono, il resto si deforma e basta. */
type Skin = 'panel' | 'lamp' | 'glass' | 'plain';
const PANELS = new Set(['paint', 'lower', 'carbon', 'black', 'accent']);
const LAMPS = new Set(['lens', 'glow', 'red', 'redglow', 'clear']);
const skinOf = (material: string): Skin => (PANELS.has(material) ? 'panel' : LAMPS.has(material) ? 'lamp' : material === 'window' ? 'glass' : 'plain');

/** Ingombro della carrozzeria di serie, in metri dal centro. */
export interface Hull {
  halfWidth: number;
  front: number;
  rear: number;
}

const hulls = new Map<string, Hull>();

export function hullOf(car: string, pieces: readonly Piece[], centre: number): Hull {
  const known = hulls.get(car);
  if (known) return known;
  const box = new THREE.Box3();
  for (const { group, material, mesh } of pieces) {
    if (group !== 'base' || (material !== 'paint' && material !== 'lower')) continue;
    mesh.geometry.computeBoundingBox();
    const part = mesh.geometry.boundingBox!.clone();
    part.min.multiply(mesh.scale);
    part.max.multiply(mesh.scale);
    box.union(part);
  }
  const hull = { halfWidth: box.max.x, front: box.max.z - centre, rear: box.min.z - centre };
  hulls.set(car, hull);
  return hull;
}

const COMMON = /* glsl */`
uniform float uHurt;
uniform vec3 uDents[8];
uniform float uForce[8];
varying vec3 vBody;
`;

const FOLD = 'float fold(float t) { return abs(fract(t) * 2. - 1.); }\n';

/** La posizione sull'auto si ricava dalla geometria, così un pezzo staccato resta deformato come prima. */
const VERTEX = /* glsl */`
#include <begin_vertex>
{
  vec3 unit = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));
  vBody = position * unit - vec3(0., 0., uCentre);
  if (uHurt > 0.) {
    vec3 push = vec3(0.);
    float bent = 0.;
    for (int i = 0; i < 8; i++) {
      float near = 1. - smoothstep(0.15, 0.95, distance(vBody, uDents[i]));
      // Sale in fretta e poi rallenta: un'ammaccatura si deve distinguere da un graffio.
      float k = near * 0.85 * pow(max(0., uForce[i] - ${(DENTED * 0.7).toFixed(3)}) / ${(1 - DENTED * 0.7).toFixed(3)}, 0.55);
      push += normalize(vec3(-uDents[i].x, 0., -uDents[i].z)) * k * 0.3;
      bent += k;
    }
    // Pieghe a spigolo, non onde: la lamiera non si scioglie.
    float crease = fold(vBody.x * 2.1 + vBody.y * 2.9 + vBody.z * 1.3) + fold(vBody.z * 2.7 - vBody.y * 1.9 + vBody.x * 1.1) + 0.5 * fold(vBody.x * 5.3 - vBody.y * 4.1 - vBody.z * 4.7) - 1.25;
    push += vec3(-sign(vBody.x) * 0.6, 0.12, -sign(vBody.z)) * crease * min(bent, 1.) * 0.055;
    transformed += push / unit;
  }
}
`;

/** Danno in questo punto: pieno fino a `from` metri dal centro della zona, nullo oltre `to`. Con `slack` sotto 1 altezza e arretramento contano meno: un faro si rompe tutto insieme, anche se sta alto o indietro. */
const localForce = (from: number, to: number, slack = 1): string => /* glsl */`
float hurtHere = 0.;
if (uHurt > 0.) for (int i = 0; i < 8; i++) hurtHere = max(hurtHere, uForce[i] * (1. - smoothstep(${from.toFixed(2)}, ${to.toFixed(2)}, length((vBody - uDents[i]) * vec3(1., ${slack.toFixed(2)}, ${slack.toFixed(2)})))));
`;

const NOISE = /* glsl */`
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash2(i), hash2(i + vec2(1., 0.)), f.x), mix(hash2(i + vec2(0., 1.)), hash2(i + vec2(1., 1.)), f.x), f.y);
}
`;

/** Graffi: strisce orizzontali lungo la fiancata, vernice via dove il colpo è più forte. */
const SCRATCHES = /* glsl */`
if (hurtHere > 0.) {
  float along = vBody.z + vBody.x;
  float streak = noise2(vec2(along * 1.7, vBody.y * 95. + along * 2.)) * 0.6 + noise2(vec2(along * 6., vBody.y * 210. - along * 5.)) * 0.4;
  float patchy = noise2(vec2(along * 3.1 + 7., vBody.y * 4.));
  float band = 1. - smoothstep(0.5, 0.85, vBody.y);
  float bare = smoothstep(0.76, 0.92, streak * 0.62 + patchy * 0.38 + (0.12 + 0.26 * min(hurtHere, 0.8)) * band * min(1., hurtHere * 6.));
  vec3 metal = mix(vec3(0.27, 0.275, 0.29), vec3(0.035, 0.033, 0.03), smoothstep(0.4, 0.6, noise2(vec2(along * 4., vBody.y * 34.))));
  diffuseColor.rgb = mix(diffuseColor.rgb, metal, bare * 0.9);
}
`;

/** Lamiera accartocciata: dove il colpo è forte la luce segue le facce e non la curva originale. */
const CREASED = /* glsl */`
#include <normal_fragment_begin>
if (hurtHere > ${DENTED.toFixed(2)}) {
  vec3 facet = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
  if (dot(facet, normal) < 0.) facet = -facet;
  normal = normalize(mix(normal, facet, 0.8 * smoothstep(${DENTED.toFixed(2)}, 0.5, hurtHere)));
}
`;

const DEAD_LAMP = /* glsl */`
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.018, 0.018, 0.022), step(${SMASHED.toFixed(2)}, hurtHere));
`;

/** Un vetro lascia passare quello che c'è dietro, non il proprio riflesso: dove riflette diventa opaco. */
const REFLECTIVE = /* glsl */`
diffuseColor.a = min(1., diffuseColor.a + dot(outgoingLight, vec3(0.6)));
#include <opaque_fragment>
`;

interface Uniforms {
  [name: string]: THREE.IUniform;
  uHurt: THREE.IUniform<number>;
  uCentre: THREE.IUniform<number>;
  uDents: THREE.IUniform<THREE.Vector3[]>;
  uForce: THREE.IUniform<number[]>;
}

function wrap(material: THREE.Material, skin: Skin, uniforms: Uniforms): void {
  material.customProgramCacheKey = () => `danni-${skin}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = `${COMMON}uniform float uCentre;\n${FOLD}${shader.vertexShader.replace('#include <begin_vertex>', VERTEX)}`;
    if (skin === 'glass') shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', REFLECTIVE);
    if (skin === 'plain' || skin === 'glass') return;
    const detail = skin === 'panel' ? localForce(0.35, 1.05) + SCRATCHES : localForce(0.7, 1.2, 0.4) + DEAD_LAMP;
    let fragment = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${detail}`);
    if (skin === 'panel') fragment = fragment.replace('#include <normal_fragment_begin>', CREASED);
    // Un vetro rotto non riflette: col riflesso il faro sembrerebbe acceso.
    else fragment = fragment.replace('#include <opaque_fragment>', `outgoingLight *= 1. - 0.85 * step(${SMASHED.toFixed(2)}, hurtHere);\n#include <opaque_fragment>`);
    shader.fragmentShader = `${COMMON}${NOISE}${fragment}`;
  };
}

/** Fin dove arriva il paraurti dal muso o dalla coda, e fino a che altezza. */
const BUMPER_DEPTH = 0.3;
const BUMPER_TOP = 0.44;
const BUMPER_PARTS = new Set(['paint', 'lower', 'black', 'grille', 'chrome', 'plate', 'dark']);

type End = 'front' | 'rear';
interface Split {
  /** Quello che resta sull'auto quando il paraurti si stacca. */
  rest: THREE.BufferGeometry;
  bumper: THREE.BufferGeometry;
}

const splits = new WeakMap<THREE.BufferGeometry, Partial<Record<End, Split | null>>>();

/** Divide i triangoli di un pezzo fra paraurti e resto. Si fa una volta per modello, e solo se serve. */
function split(mesh: THREE.Mesh<THREE.BufferGeometry>, end: End, hull: Hull, centre: number): Split | null {
  const { geometry, scale } = mesh;
  const known = splits.get(geometry) ?? {};
  if (known[end] !== undefined) return known[end];
  const at = geometry.getAttribute('position');
  const index = geometry.getIndex()!;
  const inside = (i: number): boolean => {
    const z = at.getZ(i) * scale.z - centre;
    return at.getY(i) * scale.y < BUMPER_TOP && (end === 'front' ? z > hull.front - BUMPER_DEPTH : z < hull.rear + BUMPER_DEPTH);
  };
  const [mine, others]: [number[], number[]] = [[], []];
  for (let i = 0; i < index.count; i += 3) {
    const t = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    (t.every(inside) ? mine : others).push(...t);
  }
  const part = (list: number[]): THREE.BufferGeometry => {
    const g = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(geometry.attributes)) g.setAttribute(name, attribute);
    return g.setIndex(list);
  };
  known[end] = mine.length === 0 ? null : { rest: part(others), bumper: part(mine) };
  splits.set(geometry, known);
  return known[end];
}

/** Zone che possono staccare il paraurti davanti o dietro, dalla parte x positiva e da quella negativa. */
const ENDS: Record<End, readonly [Zone, Zone, Zone]> = { front: ['nose', 'noseLeft', 'noseRight'], rear: ['tail', 'tailLeft', 'tailRight'] };

export interface Bodywork {
  set(damage: Damage): void;
  /** Il paraurti staccato balla con la velocità. */
  sway(speed: number, dt: number): void;
}

/** Applica i danni a una carrozzeria già montata. `body` contiene i pezzi, uno per mesh, col nome del materiale in `userData`. */
export function buildBodywork(body: THREE.Group, materials: Iterable<[string, THREE.Material]>, hull: Hull, centre: number): Bodywork {
  const uniforms: Uniforms = {
    uHurt: { value: 0 }, uCentre: { value: centre }, uForce: { value: ZONES.map(() => 0) },
    uDents: { value: ZONES.map((zone) => {
      const [x, z] = ZONE_AT[zone];
      return new THREE.Vector3(x * hull.halfWidth, 0.5, z > 0 ? hull.front : z < 0 ? hull.rear : (hull.front + hull.rear) / 2);
    }) },
  };
  for (const [name, material] of materials) wrap(material, skinOf(name), uniforms);

  const parts = body.children.filter((o): o is THREE.Mesh<THREE.BufferGeometry> => o instanceof THREE.Mesh && BUMPER_PARTS.has(o.userData['material'] as string));
  const whole = new Map(parts.map((m) => [m, m.geometry]));
  const loose: Record<End, { pivot: THREE.Group; angle: number } | null> = { front: null, rear: null };
  let hanging = '';
  let clock = 0;

  const detach = (end: End, side: 1 | -1): void => {
    const pivot = new THREE.Group();
    // Resta appeso dalla parte sana e tocca quasi terra dall'altra.
    pivot.position.set(-side * hull.halfWidth * 0.85, 0.4, end === 'front' ? hull.front - 0.2 : hull.rear + 0.2);
    let low = Infinity;
    for (const m of parts) {
      // Con tutti e due i paraurti giù, il secondo taglio parte da ciò che ha lasciato il primo.
      const cut = split(m, end, hull, centre);
      if (!cut) continue;
      m.geometry = cut.rest;
      const piece = new THREE.Mesh(cut.bumper, m.material);
      piece.scale.copy(m.scale);
      piece.position.set(0, 0, -centre).sub(pivot.position);
      pivot.add(piece);
      const at = cut.bumper.getAttribute('position');
      const index = cut.bumper.getIndex()!;
      for (let i = 0; i < index.count; i++) low = Math.min(low, at.getY(index.getX(i)) * m.scale.y);
    }
    if (pivot.children.length === 0) return;
    const angle = -side * Math.asin(clamp((low - 0.03) / (1.85 * hull.halfWidth), 0.05, 0.16));
    // Dietro il paraurti c'è il buio, non l'interno della carrozzeria.
    const hole = new THREE.Mesh(holeShape, holeMaterial);
    hole.scale.set(hull.halfWidth * 1.2, 0.24, 0.1);
    hole.position.set(0, 0.32, end === 'front' ? hull.front - 0.5 : hull.rear + 0.5);
    hole.userData['hole'] = true;
    body.add(pivot, hole);
    // L'angolo libero sporge anche in fuori, così il distacco si vede da lontano.
    pivot.rotation.y = -side * (end === 'front' ? 1 : -1) * 0.09;
    loose[end] = { pivot, angle };
  };

  const reattach = (): void => {
    for (const [mesh, geometry] of whole) mesh.geometry = geometry;
    for (const end of ['front', 'rear'] as const) loose[end]?.pivot.removeFromParent();
    for (const o of [...body.children]) if (o.userData['hole']) o.removeFromParent();
    loose.front = loose.rear = null;
  };

  const work: Bodywork = {
    set(damage) {
      ZONES.forEach((zone, i) => { uniforms.uForce.value[i] = damage[zone]; });
      uniforms.uHurt.value = worst(damage);
      const down = (['front', 'rear'] as const).map((end) => {
        const [middle, left, right] = ENDS[end].map((k) => damage[k]) as [number, number, number];
        return Math.max(middle, left, right) < HANGING ? 0 : left >= right ? 1 : -1;
      });
      if (down.join() === hanging) return;
      hanging = down.join();
      reattach();
      if (down[0]) detach('front', down[0] as 1 | -1);
      if (down[1]) detach('rear', down[1] as 1 | -1);
      work.sway(0, 0);
    },
    sway(speed, dt) {
      clock += dt * Math.min(Math.abs(speed), 30);
      const shake = clamp(Math.abs(speed) / 25, 0, 1);
      for (const [end, phase] of [['front', 0], ['rear', 1.7]] as const) {
        const l = loose[end];
        if (l) l.pivot.rotation.z = l.angle * (1 - shake * (0.16 + 0.14 * Math.sin(clock * 1.3 + phase) + 0.08 * Math.sin(clock * 3.1)));
      }
    },
  };
  return work;
}

const holeShape = new THREE.BoxGeometry(1, 1, 1);
const holeMaterial = new THREE.MeshBasicMaterial({ color: '#050506' });
