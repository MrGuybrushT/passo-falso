import * as THREE from 'three';
import { hash01 } from '../sim/math';

/** Mattoncini comuni a garage e parcheggio. */
export const matte = (color: string, roughness = 0.85, metalness = 0): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness, metalness });
export const glow = (color: string): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color });
export const printed = (map: THREE.Texture, roughness = 0.9): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ map, roughness });

export function box(parent: THREE.Object3D, size: readonly [number, number, number], at: readonly [number, number, number], material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...at);
  parent.add(mesh);
  return mesh;
}

export function board(parent: THREE.Object3D, w: number, h: number, at: readonly [number, number, number], material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  mesh.position.set(...at);
  parent.add(mesh);
  return mesh;
}

/** Punteggia una tela di macchioline: cemento, asfalto, sughero. */
export function speckle(g: CanvasRenderingContext2D, count: number, size: number, colors: readonly string[], seed: number): void {
  const { width, height } = g.canvas;
  for (let i = 0; i < count; i++) {
    g.fillStyle = colors[i % colors.length]!;
    g.fillRect(hash01(i, seed) * width, hash01(i, seed + 1) * height, size, size);
  }
}

export const FONT = '"Avenir Next Condensed", "Roboto Condensed", "Arial Narrow", sans-serif';
