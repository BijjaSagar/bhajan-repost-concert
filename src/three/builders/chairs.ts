import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ChairStyle } from '../../data/venueData';

/**
 * Real chair models built from parts. Every chair is split in two merged
 * geometries so they can be drawn with InstancedMesh:
 *  - fabric: upholstery, coloured per seat (section colour / state)
 *  - frame:  legs, rails, armrests (one material for all)
 * Chairs face -Z (the sitter looks toward -Z). Origin is at floor level.
 */

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();

function place(
  geo: THREE.BufferGeometry,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
) {
  _e.set(rx, ry, rz);
  _q.setFromEuler(_e);
  _m.compose(new THREE.Vector3(x, y, z), _q, new THREE.Vector3(1, 1, 1));
  geo.applyMatrix4(_m);
  return geo;
}

function strip(geo: THREE.BufferGeometry) {
  // keep only position/normal/uv so all parts merge cleanly
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  Object.keys(g.attributes).forEach((k) => {
    if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
  });
  return g;
}

function tube(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r: number, seg = 6) {
  const a = new THREE.Vector3(x0, y0, z0);
  const b = new THREE.Vector3(x1, y1, z1);
  const len = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1, false);
  const mid = a.clone().add(b).multiplyScalar(0.5);
  const dir = b.clone().sub(a).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  _m.compose(mid, q, new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(_m);
  return strip(g);
}

function cushion(w: number, h: number, d: number, r: number) {
  return new RoundedBoxGeometry(w, h, d, 2, r);
}

export interface ChairGeometry {
  fabric: THREE.BufferGeometry;
  frame: THREE.BufferGeometry;
  /** Height of the sitting surface, used to place seated people */
  seatHeight: number;
}

/** Padded folding concert chair (Platinum / Gold / Silver) */
function concertChair(): ChairGeometry {
  const fabric = mergeGeometries([
    strip(place(cushion(0.46, 0.075, 0.44, 0.03), 0, 0.47, -0.01)),
    strip(place(cushion(0.44, 0.34, 0.06, 0.025), 0, 0.76, 0.215, -0.12)),
  ])!;
  const r = 0.013;
  const frameParts = [
    // rear posts (run up into backrest)
    tube(-0.215, 0, 0.22, -0.225, 0.92, 0.27, r),
    tube(0.215, 0, 0.22, 0.225, 0.92, 0.27, r),
    // front legs
    tube(-0.205, 0, -0.2, -0.205, 0.45, -0.18, r),
    tube(0.205, 0, -0.2, 0.205, 0.45, -0.18, r),
    // seat side rails
    tube(-0.215, 0.43, -0.2, -0.215, 0.43, 0.23, r * 0.9),
    tube(0.215, 0.43, -0.2, 0.215, 0.43, 0.23, r * 0.9),
    // cross bars
    tube(-0.205, 0.12, -0.2, 0.205, 0.12, -0.2, r * 0.8),
    tube(-0.215, 0.12, 0.22, 0.215, 0.12, 0.22, r * 0.8),
    // floor glides
    tube(-0.215, 0.006, -0.22, -0.215, 0.006, 0.24, r * 0.9),
    tube(0.215, 0.006, -0.22, 0.215, 0.006, 0.24, r * 0.9),
  ];
  const frame = mergeGeometries(frameParts)!;
  return { fabric, frame, seatHeight: 0.5 };
}

/** Padded premium chair with armrests (Fan Pit / Diamond) */
function premiumChair(): ChairGeometry {
  const fabric = mergeGeometries([
    strip(place(cushion(0.5, 0.1, 0.48, 0.04), 0, 0.47, -0.01)),
    strip(place(cushion(0.5, 0.46, 0.08, 0.035), 0, 0.82, 0.235, -0.14)),
    // padded arm tops
    strip(place(cushion(0.07, 0.045, 0.4, 0.02), -0.29, 0.66, -0.01)),
    strip(place(cushion(0.07, 0.045, 0.4, 0.02), 0.29, 0.66, -0.01)),
  ])!;
  const r = 0.016;
  const frameParts = [
    tube(-0.24, 0, 0.24, -0.25, 1.02, 0.31, r),
    tube(0.24, 0, 0.24, 0.25, 1.02, 0.31, r),
    tube(-0.24, 0, -0.22, -0.24, 0.42, -0.2, r),
    tube(0.24, 0, -0.22, 0.24, 0.42, -0.2, r),
    // arm supports
    tube(-0.29, 0.42, -0.18, -0.29, 0.64, -0.18, r * 0.9),
    tube(0.29, 0.42, -0.18, 0.29, 0.64, -0.18, r * 0.9),
    tube(-0.29, 0.42, -0.18, -0.24, 0.42, -0.18, r * 0.9),
    tube(0.29, 0.42, -0.18, 0.24, 0.42, -0.18, r * 0.9),
    tube(-0.24, 0.41, -0.22, -0.24, 0.41, 0.24, r),
    tube(0.24, 0.41, -0.22, 0.24, 0.41, 0.24, r),
    tube(-0.24, 0.14, -0.21, 0.24, 0.14, -0.21, r * 0.8),
    tube(-0.24, 0.14, 0.24, 0.24, 0.14, 0.24, r * 0.8),
  ];
  const frame = mergeGeometries(frameParts)!;
  return { fabric, frame, seatHeight: 0.52 };
}

/** Plush club armchair (VIP Lounge) */
function loungeChair(): ChairGeometry {
  const fabric = mergeGeometries([
    // base
    strip(place(cushion(0.86, 0.24, 0.8, 0.06), 0, 0.27, 0)),
    // seat cushion
    strip(place(cushion(0.62, 0.12, 0.62, 0.05), 0, 0.44, -0.05)),
    // back
    strip(place(cushion(0.86, 0.5, 0.18, 0.07), 0, 0.6, 0.32, -0.1)),
    // arms
    strip(place(cushion(0.14, 0.3, 0.78, 0.06), -0.37, 0.48, 0.0)),
    strip(place(cushion(0.14, 0.3, 0.78, 0.06), 0.37, 0.48, 0.0)),
    // throw pillow
    strip(place(cushion(0.34, 0.26, 0.09, 0.04), 0.0, 0.66, 0.18, -0.25)),
  ])!;
  const r = 0.028;
  const frameParts = [
    tube(-0.36, 0, -0.33, -0.36, 0.15, -0.33, r, 8),
    tube(0.36, 0, -0.33, 0.36, 0.15, -0.33, r, 8),
    tube(-0.36, 0, 0.33, -0.36, 0.15, 0.33, r, 8),
    tube(0.36, 0, 0.33, 0.36, 0.15, 0.33, r, 8),
  ];
  const frame = mergeGeometries(frameParts)!;
  return { fabric, frame, seatHeight: 0.5 };
}

const cache = new Map<ChairStyle, ChairGeometry>();
export function getChairGeometry(style: ChairStyle): ChairGeometry {
  if (!cache.has(style)) {
    const g = style === 'lounge' ? loungeChair() : style === 'premium' ? premiumChair() : concertChair();
    cache.set(style, g);
  }
  return cache.get(style)!;
}

export function disposeChairGeometries() {
  cache.forEach((g) => {
    g.fabric.dispose();
    g.frame.dispose();
  });
  cache.clear();
}

/* ------------------------------------------------------------------ */
/* Seated audience figure                                              */
/* ------------------------------------------------------------------ */

function withColor(geo: THREE.BufferGeometry, c: THREE.Color) {
  const g = strip(geo);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

export interface PersonGeometry {
  /** Clothes: torso + arms (white → tinted by instance colour), legs (dark) and shoes */
  body: THREE.BufferGeometry;
  /** Skin + hair, short-hair variant */
  headShort: THREE.BufferGeometry;
  /** Skin + hair, long hair with bun */
  headLong: THREE.BufferGeometry;
}

function limb(a: THREE.Vector3, b: THREE.Vector3, r: number, color: THREE.Color) {
  const len = a.distanceTo(b);
  const g = new THREE.CapsuleGeometry(r, Math.max(0.01, len), 4, 10);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  _m.compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(_m);
  return withColor(g, color);
}

function scaled(geo: THREE.BufferGeometry, sx: number, sy: number, sz: number, x: number, y: number, z: number, color: THREE.Color, rx = 0) {
  geo.scale(sx, sy, sz);
  if (rx) geo.rotateX(rx);
  geo.translate(x, y, z);
  return withColor(geo, color);
}

/** Seated person, origin at the seat surface, facing -Z */
export function createSeatedPersonGeometry(): PersonGeometry {
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const white = new THREE.Color(1, 1, 1);
  const legs = new THREE.Color(0.2, 0.22, 0.3);
  const shoe = new THREE.Color(0.08, 0.07, 0.07);

  // torso from a lathe profile (hips → waist → chest → shoulders), flattened front-to-back
  const profile = [
    [0.0, 0.0],
    [0.14, 0.0],
    [0.155, 0.07],
    [0.135, 0.19],
    [0.15, 0.3],
    [0.165, 0.39],
    [0.15, 0.45],
    [0.09, 0.49],
    [0.0, 0.5],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const torso = new THREE.LatheGeometry(profile, 18);
  torso.scale(1, 1, 0.72);
  torso.rotateX(-0.07);
  torso.translate(0, 0.04, 0.06);

  const body = mergeGeometries([
    withColor(torso, white),
    // upper arms + forearms resting on the lap
    limb(V(-0.19, 0.42, 0.06), V(-0.215, 0.18, 0.0), 0.048, white),
    limb(V(0.19, 0.42, 0.06), V(0.215, 0.18, 0.0), 0.048, white),
    limb(V(-0.215, 0.18, 0.0), V(-0.11, 0.12, -0.2), 0.04, white),
    limb(V(0.215, 0.18, 0.0), V(0.11, 0.12, -0.2), 0.04, white),
    // hips
    scaled(new THREE.SphereGeometry(1, 14, 10), 0.165, 0.09, 0.15, 0, 0.06, 0.02, legs),
    // thighs, shins
    limb(V(-0.09, 0.06, -0.02), V(-0.1, 0.07, -0.38), 0.072, legs),
    limb(V(0.09, 0.06, -0.02), V(0.1, 0.07, -0.38), 0.072, legs),
    limb(V(-0.1, 0.04, -0.41), V(-0.1, -0.38, -0.44), 0.055, legs),
    limb(V(0.1, 0.04, -0.41), V(0.1, -0.38, -0.44), 0.055, legs),
    // shoes
    scaled(new RoundedBoxGeometry(1, 1, 1, 2, 0.3), 0.095, 0.07, 0.21, -0.1, -0.44, -0.49, shoe),
    scaled(new RoundedBoxGeometry(1, 1, 1, 2, 0.3), 0.095, 0.07, 0.21, 0.1, -0.44, -0.49, shoe),
  ])!;

  const hair = new THREE.Color(0.05, 0.035, 0.03);
  const skinParts = () => [
    // neck
    withColor(place(new THREE.CylinderGeometry(0.045, 0.055, 0.12, 10), 0, 0.55, 0.05), white),
    // head (slightly oval) + nose + ears
    scaled(new THREE.SphereGeometry(1, 20, 16), 0.092, 0.112, 0.102, 0, 0.665, 0.04, white),
    scaled(new THREE.SphereGeometry(1, 8, 6), 0.016, 0.022, 0.02, 0, 0.655, -0.058, white),
    scaled(new THREE.SphereGeometry(1, 8, 6), 0.014, 0.026, 0.02, -0.09, 0.665, 0.045, white),
    scaled(new THREE.SphereGeometry(1, 8, 6), 0.014, 0.026, 0.02, 0.09, 0.665, 0.045, white),
    // hands on the lap
    scaled(new THREE.SphereGeometry(1, 10, 8), 0.04, 0.03, 0.055, -0.1, 0.115, -0.24, white),
    scaled(new THREE.SphereGeometry(1, 10, 8), 0.04, 0.03, 0.055, 0.1, 0.115, -0.24, white),
  ];
  const headShort = mergeGeometries([
    ...skinParts(),
    withColor(place(new THREE.SphereGeometry(0.103, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), 0, 0.69, 0.055, -0.38), hair),
  ])!;
  const headLong = mergeGeometries([
    ...skinParts(),
    withColor(place(new THREE.SphereGeometry(0.106, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), 0, 0.685, 0.06, -0.3), hair),
    // long hair falling down the back
    scaled(new THREE.SphereGeometry(1, 14, 10), 0.105, 0.17, 0.05, 0, 0.56, 0.12, hair),
    // bun
    scaled(new THREE.SphereGeometry(1, 12, 10), 0.05, 0.05, 0.05, 0, 0.75, 0.13, hair),
  ])!;
  return { body, headShort, headLong };
}

/** Standing performer figure (singer / band), origin at feet, facing +Z (audience) */
export function createStandingPerformer(colors: {
  kurta: string;
  accent: string;
  skin: string;
}): THREE.Group {
  const g = new THREE.Group();
  const kurtaMat = new THREE.MeshStandardMaterial({ color: colors.kurta, roughness: 0.55, metalness: 0.05 });
  const accentMat = new THREE.MeshStandardMaterial({ color: colors.accent, roughness: 0.4, metalness: 0.35 });
  const skinMat = new THREE.MeshStandardMaterial({ color: colors.skin, roughness: 0.6 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1c1720', roughness: 0.7 });

  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.85, 12), darkMat);
  legs.position.y = 0.43;
  const kurta = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.32, 0.95, 16), kurtaMat);
  kurta.position.y = 1.15;
  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.3, 4, 12), kurtaMat);
  chest.position.y = 1.4;
  const stole = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 8, 20, Math.PI * 1.3), accentMat);
  stole.position.set(0, 1.55, 0.02);
  stole.rotation.set(Math.PI / 2.4, 0, Math.PI * 0.85);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.12, 10), skinMat);
  neck.position.y = 1.72;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 14), skinMat);
  head.position.y = 1.88;
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.138, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), darkMat);
  hair.position.y = 1.9;
  hair.rotation.x = -0.25;
  const leftArm = new THREE.Group();
  const la = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.5, 4, 8), kurtaMat);
  la.position.y = -0.3;
  leftArm.add(la);
  leftArm.position.set(-0.27, 1.58, 0);
  leftArm.rotation.z = 0.25;
  const rightArm = new THREE.Group();
  const ra = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.42, 4, 8), kurtaMat);
  ra.position.y = -0.25;
  rightArm.add(ra);
  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), skinMat);
  hand.position.y = -0.52;
  rightArm.add(hand);
  const mic = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.016, 0.2, 10), accentMat);
  mic.position.set(0, -0.56, 0.06);
  mic.rotation.x = 1.2;
  rightArm.add(mic);
  rightArm.position.set(0.27, 1.58, 0);
  rightArm.rotation.set(-1.9, 0, -0.25);

  [legs, kurta, chest, stole, neck, head, hair, la, ra, hand, mic].forEach((m) => {
    m.castShadow = true;
  });
  g.add(legs, kurta, chest, stole, neck, head, hair, leftArm, rightArm);
  g.userData.leftArm = leftArm;
  g.userData.rightArm = rightArm;
  return g;
}
