import * as THREE from 'three';
import { hash01 } from '../sim/math';

export function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** Asfalto: grana, linee di margine e mezzeria tratteggiata. u = larghezza, v = 8 m. */
export function asphaltTexture(): THREE.Texture {
  return canvasTexture(256, 256, (g) => {
    g.fillStyle = '#4b4d52';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5200; i++) {
      const l = 58 + Math.floor(hash01(i, 3) * 48);
      g.fillStyle = `rgb(${l},${l},${l + 4})`;
      g.fillRect(hash01(i, 1) * 256, hash01(i, 2) * 256, 2, 2);
    }
    g.fillStyle = '#d9d9d2';
    g.fillRect(8, 0, 4, 256);
    g.fillRect(244, 0, 4, 256);
    g.fillRect(126, 0, 4, 110);
  });
}

/** Pavé di granito a corsi sfalsati, con cordoli chiari. */
export function cobbleTexture(): THREE.Texture {
  return canvasTexture(512, 256, (g) => {
    g.fillStyle = '#25262a';
    g.fillRect(0, 0, 512, 256);
    const size = 16;
    for (let row = 0; row < 16; row++) {
      for (let col = -1; col < 33; col++) {
        const l = 92 + Math.floor(hash01(row * 57 + ((col + 32) % 32), 7) * 58);
        g.fillStyle = `rgb(${l},${l - 2},${l - 6})`;
        g.fillRect(col * size + (row % 2) * 8 + 1, row * size + 1, size - 2.5, size - 2.5);
      }
    }
    g.fillStyle = '#a9a69c';
    g.fillRect(0, 0, 14, 256);
    g.fillRect(498, 0, 14, 256);
  });
}

/** Freccia di curva: punta a destra. */
export function chevronTexture(): THREE.Texture {
  return canvasTexture(64, 64, (g) => {
    g.fillStyle = '#111';
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#ffffff';
    g.beginPath();
    for (const [x, y] of [[14, 6], [32, 6], [52, 32], [32, 58], [14, 58], [34, 32]] as const) g.lineTo(x, y);
    g.fill();
  });
}

/** Sbuffo di nebbia: macchie morbide sovrapposte, trasparente ai bordi. */
export function cloudTexture(): THREE.Texture {
  return canvasTexture(256, 128, (g) => {
    for (let i = 0; i < 46; i++) {
      const r = 14 + hash01(i, 21) * 24;
      const x = 128 + (hash01(i, 22) - 0.5) * 2 * (118 - r);
      const y = 64 + (hash01(i, 23) - 0.5) * 2 * (58 - r) * (1 - (Math.abs(x - 128) / 128) ** 2);
      const puff = g.createRadialGradient(x, y, 0, x, y, r);
      puff.addColorStop(0, 'rgba(255,255,255,.3)');
      puff.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = puff;
      g.fillRect(0, 0, 256, 128);
    }
  });
}
