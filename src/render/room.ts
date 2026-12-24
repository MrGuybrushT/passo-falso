import * as THREE from 'three';
import { FONT, board, box, glow, matte, printed, speckle } from './props';
import { canvasTexture } from './textures';

export interface Room {
  group: THREE.Group;
  /** Soffitto e travi: si nascondono quando la telecamera sale a guardare l'auto dall'alto. */
  ceiling: THREE.Object3D;
  /** Neon accesi, o la sola lampadina di prima della prima rata. */
  light(on: boolean): void;
  /** Biglietti appesi alla bacheca. */
  pinned(count: number): void;
}

const NOTES = 8;

const concrete = (): THREE.Texture => canvasTexture(1024, 1024, (g) => {
  g.fillStyle = '#6c6a66';
  g.fillRect(0, 0, 1024, 1024);
  speckle(g, 12000, 4, ['rgb(120 116 108 / 22%)', 'rgb(70 68 66 / 22%)'], 5);
  for (const [x, y, r] of [[420, 560, 90], [640, 420, 46], [300, 330, 60]] as const) {
    const oil = g.createRadialGradient(x, y, 2, x, y, r);
    oil.addColorStop(0, 'rgb(20 18 18 / 38%)');
    oil.addColorStop(1, 'rgb(20 18 18 / 0%)');
    g.fillStyle = oil;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.fillStyle = 'rgb(40 40 40 / 60%)';
  for (const v of [256, 768]) {
    g.fillRect(v, 0, 3, 1024);
    g.fillRect(0, v, 1024, 3);
  }
});

const plaster = (): THREE.Texture => canvasTexture(1024, 512, (g) => {
  g.fillStyle = '#cfc6b2';
  g.fillRect(0, 0, 1024, 512);
  g.fillStyle = '#6d8074';
  g.fillRect(0, 300, 1024, 212);
  g.fillStyle = '#55665b';
  g.fillRect(0, 296, 1024, 8);
  speckle(g, 900, 5, ['rgb(60 50 40 / 9%)'], 7);
});

const cork = (): THREE.Texture => canvasTexture(700, 440, (g) => {
  g.fillStyle = '#a9774a';
  g.fillRect(0, 0, 700, 440);
  speckle(g, 5000, 5, ['rgb(120 78 44 / 45%)', 'rgb(205 158 108 / 40%)'], 31);
  g.strokeStyle = '#eee8d8';
  g.setLineDash([12, 9]);
  g.lineWidth = 3;
  for (let i = 0; i < NOTES; i++) g.strokeRect(50 + (i % 4) * 160, 55 + Math.floor(i / 4) * 190, 118, 130);
});

const screen = (): THREE.Texture => canvasTexture(640, 480, (g) => {
  g.fillStyle = '#0d2b3a';
  g.fillRect(0, 0, 640, 480);
  g.fillStyle = '#ffb238';
  g.fillRect(0, 0, 640, 62);
  g.fillStyle = '#10202b';
  g.font = `700 40px ${FONT}`;
  g.fillText('Turbina Ricambi', 20, 45);
  for (let i = 0; i < 6; i++) {
    const [x, y] = [24 + (i % 3) * 204, 92 + Math.floor(i / 3) * 186];
    g.fillStyle = '#d6e6ec';
    g.fillRect(x, y, 180, 110);
    g.fillStyle = '#7fb0c0';
    g.fillRect(x, y + 122, 130, 14);
  }
});

/** Il garage dello zio: bacheca a sinistra, scaffale in mezzo, computer a destra. L'auto sta nell'origine. */
export function buildRoom(): Room {
  const group = new THREE.Group();
  group.position.set(0.1, 0, -0.9);
  const wood = matte('#6b4a30', 0.75);
  const dark = matte('#2a2c31', 0.6, 0.2);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 16).rotateX(-Math.PI / 2), printed(concrete(), 0.65));
  floor.position.z = 2;
  group.add(floor);
  const wall = printed(plaster(), 0.95);
  board(group, 14, 5, [0, 2.5, -3.6], wall);
  board(group, 14, 5, [-7, 2.5, 3.4], wall).rotation.y = Math.PI / 2;
  board(group, 14, 5, [7, 2.5, 3.4], wall).rotation.y = -Math.PI / 2;

  const ceiling = new THREE.Group();
  group.add(ceiling);
  box(ceiling, [14, 0.2, 14], [0, 5, 3], matte('#3a342d'));
  for (const x of [-3, 0, 3]) box(ceiling, [0.18, 0.24, 12], [x, 4.8, 3], wood);
  const tube = glow('#ffffff');
  for (const x of [-3.6, 0, 3.6]) box(ceiling, [2.4, 0.07, 0.14], [x, 4.5, 0], tube);

  // Bacheca degli indizi.
  box(group, [3, 1.95, 0.08], [-4.35, 2.55, -3.55], wood);
  const corkboard = board(group, 2.8, 1.76, [-4.35, 2.55, -3.5], printed(cork(), 0.95));
  const paper = matte('#efe7d2');
  const notes = Array.from({ length: NOTES }, (_, i) => {
    const note = board(group, 0.48, 0.52, [-4.35 - 0.964 + (i % 4) * 0.64, 2.55 + 0.4 - Math.floor(i / 4) * 0.76, -3.48], paper);
    note.rotation.z = i % 2 ? -0.05 : 0.07;
    box(note, [0.05, 0.05, 0.03], [0, 0.2, 0.01], matte('#c8221b', 0.4));
    return note;
  });

  // Scrivania col computer.
  box(group, [2.9, 0.09, 0.95], [4.55, 0.95, -3], wood);
  for (const x of [3.2, 5.9]) box(group, [0.1, 0.95, 0.85], [x, 0.47, -3], wood);
  box(group, [1.15, 0.95, 0.6], [4.5, 1.52, -3.1], matte('#c9c2ae', 0.7));
  board(group, 0.94, 0.7, [4.5, 1.55, -2.79], new THREE.MeshBasicMaterial({ map: screen() }));
  box(group, [0.95, 0.05, 0.32], [4.45, 1.02, -2.62], matte('#bdb6a2', 0.7));

  // Scaffale con le consegne, gomme e cassettiera.
  for (const y of [0.35, 1.35, 2.35, 3.2]) box(group, [1.9, 0.06, 0.6], [1.55, y, -3.25], dark);
  for (const x of [0.6, 2.5]) box(group, [0.06, 3.3, 0.6], [x, 1.6, -3.25], dark);
  const carton = matte('#b58a57', 0.9);
  for (const [x, y, w, h] of [[1, 1.38, 0.5, 0.42], [1.65, 1.38, 0.6, 0.32], [2.2, 1.38, 0.36, 0.5], [1.1, 2.38, 0.7, 0.4], [2, 2.38, 0.5, 0.34]] as const) box(group, [w, h, 0.42], [x, y + h / 2, -3.2], carton);
  for (const [x, color] of [[0.8, '#a3261d'], [1.05, '#24563f'], [1.3, '#d9a514'], [1.55, '#a3261d']] as const) box(group, [0.18, 0.38, 0.26], [x, 0.57, -3.15], matte(color, 0.4));
  const rubber = matte('#17181a', 0.9);
  for (let i = 0; i < 4; i++) {
    const tyre = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.11, 10, 24).rotateX(Math.PI / 2), rubber);
    tyre.position.set(-2.1, 0.12 + i * 0.22, -3.05);
    group.add(tyre);
  }
  box(group, [1, 0.85, 0.5], [-0.9, 0.43, -3.2], matte('#a3261d', 0.45, 0.2));
  for (const y of [0.2, 0.42, 0.64]) box(group, [0.8, 0.03, 0.02], [-0.9, y, -2.94], matte('#d5d5d5', 0.3, 0.6));

  const ambient = new THREE.HemisphereLight('#c3cfe6', '#4a3a2a');
  const key = new THREE.SpotLight('#ffe2b4', 1, 22, 0.85, 0.7, 1.6);
  key.position.set(2.2, 4.6, 4.2);
  key.target.position.set(0, 0.4, 0.9);
  const rim = new THREE.SpotLight('#9fbcff', 1, 20, 0.9, 0.8, 1.6);
  rim.position.set(-5, 4, 2);
  rim.target.position.set(0, 0.5, 0.9);
  const lamp = new THREE.SpotLight('#ffdca6', 1, 6, 0.7, 0.8, 1.6);
  lamp.position.set(-4.2, 4.6, -1.4);
  lamp.target = corkboard;
  const monitor = new THREE.PointLight('#9fd4e6', 3, 4, 1.6);
  monitor.position.set(4.4, 1.6, -2.1);
  group.add(ambient, key, key.target, rim, rim.target, lamp, monitor);

  return {
    group,
    ceiling,
    light: (on) => {
      ambient.intensity = on ? 1 : 0.35;
      key.intensity = on ? 120 : 30;
      rim.intensity = on ? 60 : 40;
      lamp.intensity = on ? 22 : 4;
      tube.color.set(on ? '#ffffff' : '#4a4d55');
    },
    pinned: (count) => notes.forEach((note, i) => { note.visible = i < count; }),
  };
}
