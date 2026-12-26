import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type P = [number, number, number];
const WHITE = '#ffffff';
let D = 1;
/** 1 = full detail (performers, desktop crowd), 0.6 = phone crowd. */
export const setDetail = (d: number) => { D = d; };

/** Paint a part with a flat vertex colour so whole figures draw in one call. White parts take the instance colour. */
export function part(g: THREE.BufferGeometry, color: string, pos: P = [0, 0, 0], rot: P = [0, 0, 0], scale: P = [1, 1, 1]) {
  const geo = g.index ? g.toNonIndexed() : g;
  geo.deleteAttribute('uv');
  geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scale)));
  const c = new THREE.Color(color);
  const n = geo.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}

export function rod(a: P, b: P, r: number, color: string, r2 = r, seg = Math.round(9 * D)) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const g = new THREE.CylinderGeometry(r2, r, A.distanceTo(B), seg);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  const e = new THREE.Euler().setFromQuaternion(q);
  const m = A.add(B).multiplyScalar(0.5);
  return part(g, color, [m.x, m.y, m.z], [e.x, e.y, e.z]);
}
const ball = (r: number, color: string, p: P, s: P = [1, 1, 1], d = Math.round(12 * D)) => part(new THREE.SphereGeometry(r, d, Math.ceil(d * 0.7)), color, p, [0, 0, 0], s);

const SKIN = '#9a6544', SKIN2 = '#7d4d33', HAIR = '#15100f', DARK = '#1d2140';

/** The white Gandhi topi: a boat shape, higher at the front and back. */
const topi = (y: number, z = 0) => part(new THREE.CylinderGeometry(0.1, 0.112, 0.085, 12), '#fffdf6', [0, y, z], [0.08, 0, 0], [0.82, 1, 1.16]);

function head(y: number, style: 'topi' | 'short' | 'bun', skin: string) {
  const g = [rod([0, y - 0.17, 0], [0, y - 0.06, 0], 0.045, skin), ball(0.105, skin, [0, y, 0], [0.88, 1.12, 1])];
  if (style === 'topi') g.push(ball(0.108, HAIR, [0, y + 0.012, 0.022], [0.9, 1, 0.98]), topi(y + 0.105));
  else {
    g.push(ball(0.115, HAIR, [0, y + 0.028, 0.026], [0.93, 1.05, 0.98]));
    if (style === 'bun') g.push(ball(0.06, HAIR, [0, y - 0.02, 0.135]));
  }
  return g;
}
const torso = (y0: number, y1: number, color: string) => {
  const h = y1 - y0;
  const pts = [[0.001, 0], [0.15, 0], [0.155, 0.12], [0.145, 0.35], [0.165, 0.62], [0.19, 0.85], [0.185, 0.95], [0.13, 1.06], [0.06, 1.13], [0.001, 1.15]].map(([r, t]) => new THREE.Vector2(r, t * h));
  return [part(new THREE.LatheGeometry(pts, Math.round(16 * D)), color, [0, y0, 0], [0, 0, 0], [1.08, 1, 0.68])];
};

/** Audience member. Faces -z (the stage). Seated origin is the seat surface; standing origin is the floor. */
export function audience(kind: 'sit' | 'clap' | 'cheer', hat: 'topi' | 'short' | 'bun') {
  const skin = hat === 'short' ? SKIN2 : SKIN;
  const g: THREE.BufferGeometry[] = [];
  const base = kind === 'cheer' ? 0.88 : 0.02;
  g.push(...torso(base, base + 0.46, WHITE), ...head(base + 0.72, hat, skin));
  const sh = base + 0.45;
  if (kind === 'cheer') {
    g.push(rod([-0.08, 0, 0], [-0.09, 0.9, 0], 0.06, DARK, 0.085), rod([0.08, 0, 0], [0.09, 0.9, 0], 0.06, DARK, 0.085));
    g.push(rod([-0.2, sh, 0], [-0.29, sh + 0.26, -0.06], 0.045, WHITE), rod([-0.29, sh + 0.26, -0.06], [-0.2, sh + 0.55, -0.1], 0.036, skin), ball(0.05, skin, [-0.2, sh + 0.59, -0.1]));
    g.push(rod([0.2, sh, 0], [0.31, sh + 0.22, -0.08], 0.045, WHITE), rod([0.31, sh + 0.22, -0.08], [0.24, sh + 0.5, -0.12], 0.036, skin), ball(0.05, skin, [0.24, sh + 0.54, -0.12]));
  } else {
    g.push(rod([-0.09, 0.05, 0], [-0.1, 0.05, -0.4], 0.075, DARK), rod([0.09, 0.05, 0], [0.1, 0.05, -0.4], 0.075, DARK));
    g.push(rod([-0.1, 0.05, -0.4], [-0.1, -0.4, -0.42], 0.055, DARK), rod([0.1, 0.05, -0.4], [0.1, -0.4, -0.42], 0.055, DARK));
    const hy = kind === 'clap' ? sh + 0.02 : 0.14, hz = kind === 'clap' ? -0.32 : -0.26;
    for (const s of [-1, 1]) g.push(rod([s * 0.2, sh, 0], [s * 0.25, sh - 0.24, -0.08], 0.046, WHITE), rod([s * 0.25, sh - 0.24, -0.08], [s * 0.04, hy, hz], 0.037, skin), ball(0.045, skin, [s * 0.03, hy, hz]));
  }
  const m = mergeGeometries(g)!;
  g.forEach((x) => x.dispose());
  return m;
}

export type Instrument = 'vocal' | 'harmonium' | 'pakhawaj' | 'taal' | 'guitar' | 'keys';

/** Performer. Faces +z (the audience). Seated ones sit cross-legged, the way a bhajan mandali does. */
export function performer(inst: Instrument, sash: string) {
  const g: THREE.BufferGeometry[] = [];
  const K = '#fff6e6';
  const stand = inst === 'vocal' || inst === 'guitar' || inst === 'keys';
  const y = stand ? 0.88 : 0.12;
  g.push(...torso(y, y + 0.48, K));
  g.push(part(new THREE.LatheGeometry((stand ? [[0.225, -0.45], [0.235, -0.44], [0.2, -0.25], [0.165, -0.05], [0.155, 0.08]] : [[0.24, -0.1], [0.19, -0.02], [0.155, 0.08]]).map(([r, t]) => new THREE.Vector2(r, t)), 20), K, [0, y, 0], [Math.PI * 0, 0, 0], [1, 1, 0.78]));
  const h = head(y + 0.76, 'topi', SKIN);
  h.forEach((x) => x.rotateY(Math.PI));
  g.push(...h, ball(0.05, HAIR, [0, y + 0.715, 0.088], [1.1, 0.28, 0.5]), ball(0.018, SKIN, [0, y + 0.75, 0.108]));
  // uparna across the shoulders
  for (const s of [-1, 1]) g.push(rod([s * 0.09, y + 0.53, -0.02], [s * 0.12, y + 0.08, 0.13], 0.038, sash));
  g.push(rod([-0.11, y + 0.53, -0.06], [0.11, y + 0.53, -0.06], 0.045, sash));
  if (stand) for (const s of [-1, 1]) g.push(rod([s * 0.08, 0, 0], [s * 0.08, 0.7, 0], 0.055, K, 0.08), part(new THREE.BoxGeometry(0.1, 0.07, 0.24), '#3a2417', [s * 0.08, 0.035, 0.05]));
  else for (const s of [-1, 1]) g.push(rod([s * 0.1, 0.08, 0], [s * 0.36, 0.09, 0.2], 0.09, K), ball(0.085, K, [s * 0.36, 0.09, 0.2]), rod([s * 0.36, 0.09, 0.2], [-s * 0.02, 0.06, 0.32], 0.07, K, 0.05), ball(0.055, SKIN, [-s * 0.06, 0.05, 0.33], [1.5, 0.7, 0.9]));
  const sh = y + 0.46;
  const arm = (s: number, elbow: P, hand: P) => g.push(ball(0.062, K, [s * 0.19, sh, 0]), rod([s * 0.19, sh, 0], elbow, 0.05, K, 0.056), ball(0.054, K, elbow), rod(elbow, hand, 0.042, K, 0.05), ball(0.045, SKIN, hand));
  const WOOD = '#6e3516', BRASS = '#f4b53a';
  if (inst === 'vocal') {
    arm(1, [0.28, sh - 0.22, 0.08], [0.07, sh + 0.13, 0.2]);
    arm(-1, [-0.42, sh + 0.04, 0.08], [-0.62, sh + 0.3, 0.12]);
    g.push(rod([0.07, sh + 0.09, 0.2], [0.03, sh + 0.23, 0.15], 0.018, '#111111'), ball(0.032, '#c8ccd8', [0.03, sh + 0.24, 0.14]));
  } else if (inst === 'harmonium') {
    arm(1, [0.3, sh - 0.22, 0.16], [0.13, 0.4, 0.42]);
    arm(-1, [-0.3, sh - 0.2, 0.18], [-0.2, 0.46, 0.5]);
    g.push(part(new THREE.BoxGeometry(0.66, 0.24, 0.32), WOOD, [0, 0.22, 0.5]), part(new THREE.BoxGeometry(0.58, 0.02, 0.12), '#fffdf6', [0, 0.35, 0.44]), part(new THREE.BoxGeometry(0.64, 0.3, 0.05), '#8a4a20', [0, 0.32, 0.67], [0.25, 0, 0]));
  } else if (inst === 'pakhawaj') {
    arm(1, [0.4, sh - 0.2, 0.12], [0.42, 0.34, 0.3]);
    arm(-1, [-0.4, sh - 0.2, 0.12], [-0.42, 0.34, 0.3]);
    for (const s of [-1, 1]) g.push(part(new THREE.CylinderGeometry(s > 0 ? 0.11 : 0.18, s > 0 ? 0.18 : 0.13, 0.32, 14), WOOD, [s * 0.16, 0.26, 0.36], [0, 0, Math.PI / 2]), part(new THREE.CylinderGeometry(0.115, 0.115, 0.02, 14), '#f3e2c4', [s * 0.325, 0.26, 0.36], [0, 0, Math.PI / 2]));
    g.push(part(new THREE.TorusGeometry(0.175, 0.018, 6, 16), '#ff863f', [0, 0.26, 0.36], [0, Math.PI / 2, 0]));
  } else if (inst === 'taal') {
    arm(1, [0.34, sh - 0.12, 0.14], [0.09, sh + 0.05, 0.32]);
    arm(-1, [-0.34, sh - 0.12, 0.14], [-0.09, sh + 0.05, 0.32]);
    for (const s of [-1, 1]) g.push(part(new THREE.ConeGeometry(0.11, 0.05, 16), BRASS, [s * 0.05, sh + 0.05, 0.35], [0, 0, -s * Math.PI / 2]));
  } else if (inst === 'guitar') {
    arm(1, [0.36, sh - 0.22, 0.02], [0.08, y + 0.14, 0.22]);
    arm(-1, [-0.4, sh - 0.2, 0.12], [-0.52, y + 0.36, 0.26]);
    g.push(part(new THREE.CylinderGeometry(0.17, 0.17, 0.07, 16), '#ff863f', [0.1, y + 0.12, 0.18], [Math.PI / 2, 0, 0], [1.15, 1, 1]), part(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 12), '#2b0f45', [0.08, y + 0.13, 0.19], [Math.PI / 2, 0, 0]), rod([0, y + 0.16, 0.2], [-0.68, y + 0.44, 0.24], 0.024, '#2b1a10'));
  } else {
    arm(1, [0.32, sh - 0.22, 0.14], [0.18, 1.06, 0.42]);
    arm(-1, [-0.32, sh - 0.22, 0.14], [-0.18, 1.06, 0.42]);
    g.push(part(new THREE.BoxGeometry(1.2, 0.09, 0.34), '#12142c', [0, 0.98, 0.48]), part(new THREE.BoxGeometry(1.1, 0.015, 0.16), '#fffdf6', [0, 1.03, 0.42]));
    for (const s of [-1, 1]) g.push(rod([s * 0.45, 0, 0.36], [-s * 0.45, 0.94, 0.5], 0.018, '#3b3f5c'));
  }
  const m = mergeGeometries(g)!;
  g.forEach((x) => x.dispose());
  return m;
}

/** Two-seat sofa and banquet chair, both facing -z. */
export function sofaGeo() {
  const C = '#fff3dc', T = '#ffc531';
  const b = (w: number, h: number, d: number, c: string, p: P, r: P = [0, 0, 0]) => part(new THREE.BoxGeometry(w, h, d), c, p, r);
  return mergeGeometries([
    b(1.4, 0.3, 0.72, '#f1dfc0', [0, 0.23, 0]), b(0.6, 0.12, 0.6, '#fffaf0', [-0.31, 0.43, -0.04]), b(0.6, 0.12, 0.6, '#fffaf0', [0.31, 0.43, -0.04]),
    b(1.4, 0.52, 0.17, C, [0, 0.62, 0.32], [0.12, 0, 0]), b(0.13, 0.34, 0.72, C, [-0.66, 0.46, 0]), b(0.13, 0.34, 0.72, C, [0.66, 0.46, 0]),
    b(0.34, 0.54, 0.19, T, [0, 0.62, 0.325], [0.12, 0, 0]), b(1.38, 0.08, 0.7, '#3a1f12', [0, 0.05, 0]),
  ])!;
}
export function chairGeo() {
  const C = '#e9edf8', S = '#23c8e4', L = '#9aa3c2';
  const b = (w: number, h: number, d: number, c: string, p: P, r: P = [0, 0, 0]) => part(new THREE.BoxGeometry(w, h, d), c, p, r);
  return mergeGeometries([
    b(0.42, 0.07, 0.42, C, [0, 0.45, 0]), b(0.42, 0.46, 0.05, C, [0, 0.72, 0.2], [0.12, 0, 0]), b(0.435, 0.09, 0.065, S, [0, 0.72, 0.2], [0.12, 0, 0]),
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => b(0.03, 0.44, 0.03, L, [x * 0.18, 0.22, z * 0.18]))),
  ])!;
}
