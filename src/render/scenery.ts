import * as THREE from 'three';
import type { Place } from '../game/courses';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, hash01, lerp } from '../sim/math';
import { isDescent } from '../sim/brakes';
import { reverseTrack, sampleTrack, type Surface, type Track } from '../sim/track';
import { asphaltTexture, chevronTexture, cloudTexture, cobbleTexture } from './textures';

/** Cosa cresce ai lati della strada. */
interface Landscape {
  grass: string;
  rock: string;
  tree: string;
  plants: number;
  /** Quota di alberi sul totale, il resto sono sassi. */
  wood: number;
}
const LANDSCAPE: Record<Place, Landscape> = {
  tremola: { grass: '#33422f', rock: '#5b5a58', tree: '#2f4a35', plants: 5200, wood: 0.8 },
  // Più largo e più alto: pascolo, sassi e larici che d'autunno ingialliscono.
  lucomagno: { grass: '#4a4a30', rock: '#6d6a63', tree: '#6b5a2c', plants: 4200, wood: 0.5 },
  // Sopra i duemila metri gli alberi si arrendono: erba magra, pietraie e qualche larice testardo.
  novena: { grass: '#4b4d38', rock: '#77756f', tree: '#5d5a34', plants: 5600, wood: 0.08 },
  // Dossi di granito levigati dai ghiacciai, brughiera e pini mughi bassi.
  sanbernardino: { grass: '#46502f', rock: '#807d78', tree: '#33472f', plants: 5200, wood: 0.35 },
  // Conca spoglia e fredda: prato corto, scisto scuro, quasi nessun albero.
  spluga: { grass: '#3f4a34', rock: '#5f6266', tree: '#3a4a38', plants: 4600, wood: 0.15 },
};

type Nearest = { d: number; road: number; ground: number };

/** Quota del terreno: media pesata delle rampe vicine, abbassata sotto la carreggiata. */
function terrainSampler(track: Track): (x: number, z: number) => Nearest {
  const stride = 2;
  const edge = track.halfWidth + 5;
  return (x, z) => {
    let d2min = Infinity;
    let road = 0;
    let sum = 0;
    let weights = 0;
    for (let i = 0; i < track.count; i += stride) {
      const dx = x - track.x[i]!;
      const dz = z - track.z[i]!;
      const d2 = dx * dx + dz * dz + 1;
      if (d2 < d2min) {
        d2min = d2;
        road = track.y[i]!;
      }
      const w = 1 / (d2 * d2);
      sum += w * track.y[i]!;
      weights += w;
    }
    const d = Math.sqrt(d2min - 1);
    const out = clamp((d - edge) / 12, 0, 1);
    const bumps = (Math.sin(x * 0.11) * Math.cos(z * 0.13) + 0.5 * Math.sin(x * 0.31 + z * 0.23)) * 1.6;
    return { d, road, ground: lerp(road - 1.1, sum / weights + bumps, out) };
  };
}

function buildTerrain(track: Track, at: (x: number, z: number) => Nearest, land: Landscape): THREE.Mesh {
  const pad = 90;
  const cell = 5;
  const bounds = (a: Float64Array): [number, number] => {
    let lo = Infinity;
    let hi = -Infinity;
    for (const v of a) {
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
    return [lo - pad, hi + pad];
  };
  const [x0, x1] = bounds(track.x);
  const [z0, z1] = bounds(track.z);
  const nx = Math.ceil((x1 - x0) / cell);
  const nz = Math.ceil((z1 - z0) / cell);
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3);
  const col = new Float32Array(pos.length);
  const index: number[] = [];
  const grass = new THREE.Color(land.grass);
  const rock = new THREE.Color(land.rock);
  const c = new THREE.Color();
  for (let j = 0; j <= nz; j++) {
    for (let i = 0; i <= nx; i++) {
      const o = j * (nx + 1) + i;
      const x = x0 + i * cell;
      const z = z0 + j * cell;
      pos.set([x, at(x, z).ground, z], o * 3);
      c.copy(grass).lerp(rock, hash01(i, j) ** 2).toArray(col, o * 3);
      if (i < nx && j < nz) index.push(o, o + nx + 1, o + 1, o + 1, o + nx + 1, o + nx + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
}

/** Nastro lungo la strada; `profile` elenca [scarto laterale, quota relativa] da sinistra a destra. */
function ribbon(track: Track, from: number, to: number, profile: [number, number][], vLength: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const m = profile.length;
  for (let i = from; i <= to; i++) {
    const h = track.heading[i]!;
    profile.forEach(([o, dy], j) => {
      pos.push(track.x[i]! + Math.cos(h) * o, track.y[i]! + dy, track.z[i]! - Math.sin(h) * o);
      uv.push(j / (m - 1), (i * track.ds) / vLength);
    });
    if (i < to) {
      const a = (i - from) * m;
      for (let j = 0; j < m - 1; j++) index.push(a + j, a + j + 1, a + m + j, a + j + 1, a + m + j + 1, a + m + j);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function buildRoad(track: Track): THREE.Group {
  const group = new THREE.Group();
  const materials: Record<Surface, THREE.Material> = {
    asphalt: new THREE.MeshStandardMaterial({ map: asphaltTexture(), roughness: 0.78, side: THREE.DoubleSide }),
    cobble: new THREE.MeshStandardMaterial({ map: cobbleTexture(), roughness: 0.7, side: THREE.DoubleSide }),
  };
  const w = track.halfWidth;
  let from = 0;
  for (let i = 1; i < track.count; i++) {
    if (i < track.count - 1 && track.surface[i] === track.surface[from]) continue;
    const kind = track.surface[from]!;
    group.add(new THREE.Mesh(ribbon(track, from, i, [[w, 0], [-w, 0]], kind === 'cobble' ? 4.5 : 8), materials[kind]));
    from = i;
  }
  // Banchina e muro di sostegno, che copre la giunzione con il terreno.
  const stone = new THREE.MeshLambertMaterial({ color: '#6a6762', side: THREE.DoubleSide, flatShading: true });
  const last = track.count - 1;
  group.add(new THREE.Mesh(ribbon(track, 0, last, [[w + 0.9, -3.5], [w + 0.6, -0.02], [w, -0.02]], 4), stone));
  group.add(new THREE.Mesh(ribbon(track, 0, last, [[-w, -0.02], [-w - 0.6, -0.02], [-w - 0.9, -3.5]], 4), stone));
  return group;
}

function instanced(
  geometry: THREE.BufferGeometry, material: THREE.Material, matrices: THREE.Matrix4[], colors?: THREE.Color[],
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
  matrices.forEach((m, i) => {
    mesh.setMatrixAt(i, m);
    if (colors) mesh.setColorAt(i, colors[i]!);
  });
  mesh.computeBoundingSphere();
  return mesh;
}

function buildRails(track: Track): THREE.Group {
  const group = new THREE.Group();
  const rails: THREE.Matrix4[] = [];
  const posts: THREE.Matrix4[] = [];
  const reflectors: THREE.Matrix4[] = [];
  const reflectorColors: THREE.Color[] = [];
  const o = new THREE.Object3D();
  const place = (list: THREE.Matrix4[]): void => {
    o.updateMatrix();
    list.push(o.matrix.clone());
  };
  const off = track.halfWidth + 0.12;
  const white = new THREE.Color(1.6, 1.6, 1.4);
  const amber = new THREE.Color(2.2, 0.75, 0.12);

  for (let i = 0; i < track.count - 1; i++) {
    for (const side of [1, -1]) {
      const edge = (k: number): THREE.Vector3 => {
        const h = track.heading[k]!;
        return new THREE.Vector3(
          track.x[k]! + Math.cos(h) * off * side, track.y[k]!, track.z[k]! - Math.sin(h) * off * side,
        );
      };
      const a = edge(i);
      const b = edge(i + 1);
      o.scale.set(1, 1, a.distanceTo(b) * 1.03);
      o.position.copy(a).lerp(b, 0.5);
      o.position.y += 0.6;
      o.lookAt(b.x, b.y + 0.6, b.z);
      place(rails);
      o.scale.set(1, 1, 1);
      if (i % 2 === 0) {
        o.position.set(a.x, a.y + 0.33, a.z);
        o.rotation.set(0, track.heading[i]!, 0);
        place(posts);
      }
      const tight = Math.abs(track.curvature[i]!) > 0.02;
      if (i % (tight ? 2 : 6) === 0) {
        o.position.set(a.x, a.y + 0.86, a.z);
        o.rotation.set(0, track.heading[i]!, 0);
        place(reflectors);
        reflectorColors.push(side === 1 ? white : amber);
      }
    }
  }

  const metal = new THREE.MeshStandardMaterial({ color: '#a8adb3', roughness: 0.45, metalness: 0.35 });
  group.add(instanced(new THREE.BoxGeometry(0.07, 0.32, 1), metal, rails));
  group.add(instanced(new THREE.BoxGeometry(0.12, 0.8, 0.12), metal, posts));
  group.add(instanced(
    new THREE.BoxGeometry(0.1, 0.13, 0.1), new THREE.MeshBasicMaterial({ toneMapped: false }), reflectors, reflectorColors,
  ));
  return group;
}

/** Frecce dei tornanti, per chi percorre la strada in questo verso. */
function buildChevrons(track: Track): THREE.InstancedMesh {
  const chevrons: THREE.Matrix4[] = [];
  const o = new THREE.Object3D();
  // Frecce sul lato esterno dei tornanti, rivolte verso chi arriva.
  for (const c of track.corners) {
    for (let s = c.from + 2; s <= c.to - 4; s += 5) {
      const p = sampleTrack(track, s);
      const out = -c.dir * (track.halfWidth + 0.55);
      o.position.set(p.x + Math.cos(p.heading) * out, p.y + 1.35, p.z - Math.sin(p.heading) * out);
      o.rotation.set(0, p.heading + Math.PI - c.dir * 0.85, 0);
      // Texture rivolta a destra: per una curva a sinistra si specchia.
      o.scale.set(c.dir === 1 ? -1 : 1, 1, 1);
      o.updateMatrix();
      chevrons.push(o.matrix.clone());
    }
  }
  return instanced(
    new THREE.PlaneGeometry(0.95, 0.95),
    new THREE.MeshBasicMaterial({ map: chevronTexture(), color: new THREE.Color(0.75, 0.75, 0.72), side: THREE.DoubleSide }),
    chevrons,
  );
}

function buildVegetation(track: Track, at: (x: number, z: number) => Nearest, land: Landscape): THREE.Group {
  const trees: THREE.Matrix4[] = [];
  const treeColors: THREE.Color[] = [];
  const rocks: THREE.Matrix4[] = [];
  const o = new THREE.Object3D();
  for (let i = 0; i < land.plants; i++) {
    const k = Math.floor(hash01(i, 41) * (track.count - 1));
    const side = hash01(i, 42) < 0.5 ? 1 : -1;
    const dist = (track.halfWidth + 4 + hash01(i, 43) ** 1.6 * 60) * side;
    const h = track.heading[k]!;
    const x = track.x[k]! + Math.cos(h) * dist;
    const z = track.z[k]! - Math.sin(h) * dist;
    const n = at(x, z);
    if (n.d < track.halfWidth + 3.4) continue;
    o.rotation.set(0, hash01(i, 44) * 6.28, 0);
    if (hash01(i, 45) < land.wood) {
      const size = 0.7 + hash01(i, 46) * 0.8;
      o.position.set(x, n.ground - 0.3, z);
      o.scale.set(size, size * (0.9 + hash01(i, 47) * 0.4), size);
      o.updateMatrix();
      trees.push(o.matrix.clone());
      treeColors.push(new THREE.Color(land.tree).multiplyScalar(0.7 + hash01(i, 48) * 0.6));
    } else {
      const size = 0.4 + hash01(i, 49) * 1.3;
      o.position.set(x, n.ground + size * 0.2, z);
      o.scale.set(size, size * 0.7, size * 1.2);
      o.updateMatrix();
      rocks.push(o.matrix.clone());
    }
  }
  const cone = (r: number, h: number, y: number): THREE.BufferGeometry => new THREE.ConeGeometry(r, h, 6).translate(0, y, 0);
  const tree = mergeGeometries([
    new THREE.CylinderGeometry(0.16, 0.2, 1.4, 5).translate(0, 0.7, 0),
    cone(1.7, 3, 2.4), cone(1.3, 2.6, 4), cone(0.8, 2.2, 5.6),
  ])!;
  const group = new THREE.Group();
  group.add(instanced(tree, new THREE.MeshLambertMaterial({ flatShading: true }), trees, treeColors));
  group.add(instanced(new THREE.DodecahedronGeometry(1), new THREE.MeshLambertMaterial({ color: '#77746e', flatShading: true }), rocks));
  return group;
}

function buildSky(): THREE.Group {
  const group = new THREE.Group();
  const pos: number[] = [];
  for (let i = 0; i < 900; i++) {
    const a = hash01(i, 71) * Math.PI * 2;
    const e = 0.06 + hash01(i, 72) * 1.4;
    pos.push(Math.cos(a) * Math.cos(e) * 700, Math.sin(e) * 700, Math.sin(a) * Math.cos(e) * 700);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  group.add(new THREE.Points(g, new THREE.PointsMaterial({ color: '#aebbd6', size: 1.6, sizeAttenuation: false, fog: false })));
  const moon = new THREE.Mesh(new THREE.SphereGeometry(16, 20, 14), new THREE.MeshBasicMaterial({ color: '#e8ecf5', fog: false }));
  moon.position.set(-320, 330, 480);
  group.add(moon);
  return group;
}

function buildGantry(track: Track, color: string): THREE.Group {
  const g = new THREE.Group();
  const w = track.halfWidth + 0.7;
  const pole = new THREE.MeshLambertMaterial({ color: '#888888' });
  for (const side of [1, -1]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 5.4, 0.2), pole);
    m.position.set(side * w, 2.7, 0);
    g.add(m);
  }
  const bar = new THREE.Mesh(new THREE.BoxGeometry(2 * w, 0.5, 0.2), new THREE.MeshBasicMaterial({ color }));
  bar.position.y = 5.2;
  g.add(bar);
  return g;
}

/** Punti fuori strada, ad almeno `clear` metri da ogni rampa. */
function* offRoad(track: Track, at: (x: number, z: number) => Nearest, tries: number, seed: number, clear: number, spread: number): Generator<{ x: number; z: number; ground: number; i: number }> {
  for (let i = 0; i < tries; i++) {
    const k = Math.floor(hash01(i, seed) * (track.count - 1));
    const dist = (track.halfWidth + clear + hash01(i, seed + 1) * spread) * (hash01(i, seed + 2) < 0.5 ? 1 : -1);
    const h = track.heading[k]!;
    const x = track.x[k]! + Math.cos(h) * dist;
    const z = track.z[k]! - Math.sin(h) * dist;
    const n = at(x, z);
    if (n.d >= track.halfWidth + clear) yield { x, z, ground: n.ground, i };
  }
}

/** Banchi di nebbia appesi al pendio, abbastanza lontani dalla strada da non attraversarli mai. */
function buildClouds(track: Track, at: (x: number, z: number) => Nearest): THREE.Group {
  const group = new THREE.Group();
  const map = cloudTexture();
  const materials = [0.34, 0.46, 0.58].map((opacity) => new THREE.SpriteMaterial({ map, color: '#e6eaec', opacity, depthWrite: false }));
  for (const { x, z, ground, i } of offRoad(track, at, 260, 81, 20, 60)) {
    const cloud = new THREE.Sprite(materials[i % materials.length]);
    const size = 26 + hash01(i, 84) * 34;
    cloud.scale.set(size, size * 0.42, 1);
    cloud.position.set(x, ground + 3 + hash01(i, 85) * 9, z);
    group.add(cloud);
  }
  return group;
}

/** Le vere padrone della strada, di giorno. Guardano. */
function buildCows(track: Track, at: (x: number, z: number) => Nearest): THREE.Group {
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: string): THREE.BufferGeometry => {
    const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z);
    const c = new THREE.Color(color);
    const count = g.getAttribute('position').count;
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [c.r, c.g, c.b]).flat(), 3));
    return g;
  };
  const coat = '#b39c84';
  const cow = mergeGeometries([
    box(0.7, 0.8, 1.7, 0, 1.15, 0, coat), box(0.42, 0.5, 0.62, 0, 1.45, 1.12, coat), box(0.32, 0.26, 0.16, 0, 1.33, 1.48, '#e9dfd0'),
    box(0.95, 0.12, 0.12, 0, 1.68, 1.0, '#e9dfd0'), box(0.36, 0.22, 0.4, 0, 0.7, -0.45, '#d9a79a'),
    ...[-0.25, 0.25].flatMap((x) => [-0.65, 0.65].map((z) => box(0.17, 0.9, 0.17, x, 0.42, z, '#84705c'))),
  ])!;
  const matrices: THREE.Matrix4[] = [];
  const o = new THREE.Object3D();
  for (const { x, z, ground, i } of offRoad(track, at, 90, 91, 3.6, 14)) {
    o.position.set(x, ground, z);
    o.rotation.set(0, hash01(i, 95) * 6.28, 0);
    o.updateMatrix();
    matrices.push(o.matrix.clone());
  }
  const group = new THREE.Group();
  group.add(instanced(cow, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), matrices));
  return group;
}

export interface Scenery {
  group: THREE.Group;
  /** Stelle e luna: seguono la telecamera. */
  sky: THREE.Group;
  /** Nuvole basse e mucche: solo di giorno. */
  day: THREE.Group;
  /** Partenza, traguardo e frecce secondo il verso di marcia. */
  setRoute(route: Track): void;
}

export function buildScenery(track: Track, place: Place): Scenery {
  const land = LANDSCAPE[place];
  const at = terrainSampler(track);
  const group = new THREE.Group();
  group.add(
    buildTerrain(track, at, land), buildRoad(track), buildRails(track), buildVegetation(track, at, land),
  );
  const start = buildGantry(track, '#e8b04a');
  const finish = buildGantry(track, '#e5484d');
  const day = new THREE.Group();
  day.add(buildClouds(track, at), buildCows(track, at));
  const up = buildChevrons(track);
  const down = buildChevrons(reverseTrack(track, track.name, 0));
  group.add(start, finish, day, up, down);
  const setRoute = (route: Track): void => {
    for (const [gantry, s] of [[start, route.startS + 4], [finish, route.finishS]] as const) {
      const p = sampleTrack(route, s);
      gantry.position.set(p.x, p.y, p.z);
      gantry.rotation.y = p.heading;
    }
    down.visible = isDescent(route);
    up.visible = !down.visible;
  };
  return { group, sky: buildSky(), day, setRoute };
}
