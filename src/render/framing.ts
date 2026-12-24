import type * as THREE from 'three';

const ASPECT = 16 / 9;

/** Larghezza in pixel dell'inquadratura 16:9 attaccata al bordo alto della finestra: sotto restano i comandi. */
export const frameWidth = (w: number, h: number): number => Math.min(w, h * ASPECT);

/** Compone la scena sempre in 16:9 e la aggancia in alto: su finestre più alte si vede altro pavimento, non un'auto più piccola in mezzo. */
export function frameTop(camera: THREE.PerspectiveCamera, w: number, h: number, top = 0): void {
  const width = frameWidth(w, h);
  camera.aspect = ASPECT;
  camera.setViewOffset(width, width / ASPECT, -(w - width) / 2, -top, w, h);
  camera.updateProjectionMatrix();
}
