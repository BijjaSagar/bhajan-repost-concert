import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../textures';

export interface NatureRig {
  group: THREE.Group;
  update: (t: number, night: number) => void;
  dispose: () => void;
}

/** Areas of the ground that are covered (seating, paths, stalls) — no grass there */
const COVERED: Array<[number, number, number, number]> = [
  [-19.6, 19.6, -26.5, 25.8], // whole seating + stage block
  [-22.9, -19.5, -27.5, 31.5], // west promenade
  [19.5, 22.9, -27.5, 31.5], // east promenade
  [-22.9, 22.9, 25.7, 29.5], // rear promenade
  [-3.6, 3.6, 29, 48], // entrance path
  [-21, 21, 29, 33.4], // food stalls
];
const isCovered = (x: number, z: number) => COVERED.some(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1);

/* ------------------------------------------------------------------ */
/* Grass                                                               */
/* ------------------------------------------------------------------ */
function makeTuft(rnd: () => number, blades: number) {
  const parts: THREE.BufferGeometry[] = [];
  const root = new THREE.Color(0.16, 0.26, 0.07);
  const tip = new THREE.Color(0.56, 0.68, 0.26);
  const dry = new THREE.Color(0.66, 0.62, 0.3);
  for (let b = 0; b < blades; b++) {
    const h = 0.2 + rnd() * 0.24;
    const w = 0.035 + rnd() * 0.02;
    const g = new THREE.PlaneGeometry(w, h, 1, 3);
    g.translate(0, h / 2, 0);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const lean = (rnd() - 0.5) * 0.18;
    const tipCol = rnd() < 0.12 ? dry : tip;
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const v = THREE.MathUtils.clamp(pos.getY(i) / h, 0, 1);
      pos.setX(i, pos.getX(i) * (1 - v * 0.92));
      pos.setZ(i, v * v * lean * 2.2);
      c.copy(root).lerp(tipCol, Math.pow(v, 0.8));
      colors.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.rotateY(rnd() * Math.PI);
    g.translate((rnd() - 0.5) * 0.22, 0, (rnd() - 0.5) * 0.22);
    // light every blade as if facing the sky: soft, no dark backsides
    const n = g.attributes.normal as THREE.BufferAttribute;
    for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
    g.deleteAttribute('uv');
    parts.push(g.index ? g.toNonIndexed() : g);
  }
  const merged = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  return merged;
}

/* ------------------------------------------------------------------ */
/* Leaf cluster texture                                                */
/* ------------------------------------------------------------------ */
function leafTexture(seed: number) {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d')!;
  const rnd = mulberry32(seed);
  // twigs
  ctx.strokeStyle = 'rgba(70,52,30,0.9)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(128, 128);
    const a = rnd() * Math.PI * 2;
    ctx.quadraticCurveTo(128 + Math.cos(a + 0.4) * 50, 128 + Math.sin(a + 0.4) * 50, 128 + Math.cos(a) * 110, 128 + Math.sin(a) * 110);
    ctx.stroke();
  }
  for (let i = 0; i < 90; i++) {
    const r = Math.sqrt(rnd()) * 108;
    const a = rnd() * Math.PI * 2;
    const x = 128 + Math.cos(a) * r;
    const y = 128 + Math.sin(a) * r;
    const len = 13 + rnd() * 13;
    const wid = len * (0.38 + rnd() * 0.12);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a + (rnd() - 0.5) * 1.2);
    const g = 0.75 + rnd() * 0.25;
    const l = 26 + rnd() * 18;
    ctx.fillStyle = `hsl(${88 + rnd() * 26}, ${38 + rnd() * 18}%, ${l * g}%)`;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(wid, len * 0.45, 0, len);
    ctx.quadraticCurveTo(-wid, len * 0.45, 0, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,230,0.18)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(0, 1);
    ctx.lineTo(0, len - 2);
    ctx.stroke();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/* ------------------------------------------------------------------ */
/* Wood trunk + branches                                               */
/* ------------------------------------------------------------------ */
function makeTrunk(rnd: () => number) {
  const parts: THREE.BufferGeometry[] = [];
  const trunk = new THREE.CylinderGeometry(0.11, 0.24, 1, 9, 4);
  const p = trunk.attributes.position as THREE.BufferAttribute;
  const bend = (rnd() - 0.5) * 0.25;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) + 0.5;
    p.setX(i, p.getX(i) + Math.sin(y * 2.4) * bend * y);
  }
  trunk.translate(0, 0.5, 0);
  parts.push(trunk.toNonIndexed());
  const nb = 4 + Math.floor(rnd() * 3);
  for (let b = 0; b < nb; b++) {
    const len = 0.35 + rnd() * 0.3;
    const g = new THREE.CylinderGeometry(0.03, 0.07, len, 6);
    g.translate(0, len / 2, 0);
    g.rotateZ(0.6 + rnd() * 0.5);
    g.rotateY((b / nb) * Math.PI * 2 + rnd() * 0.6);
    g.translate(0, 0.6 + rnd() * 0.3, 0);
    parts.push(g.toNonIndexed());
  }
  parts.forEach((g) => g.deleteAttribute('uv'));
  const merged = mergeGeometries(parts)!;
  parts.forEach((g) => g.dispose());
  merged.computeVertexNormals();
  return merged;
}

export function buildNature(opts: { aniso: number; quality: 'high' | 'low' }): NatureRig {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const keep = <T extends { dispose: () => void }>(d: T) => {
    disposables.push(d);
    return d;
  };
  const rnd = mulberry32(4242);
  const high = opts.quality === 'high';
  const shaders: Array<{ uniforms: Record<string, THREE.IUniform> }> = [];

  /* ---------------- grass ---------------- */
  const tuftGeo = keep(makeTuft(rnd, high ? 8 : 5));
  const grassMat = keep(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  grassMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = { value: 0 };
    shaders.push(sh);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec4 ip = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
         float hh = clamp(position.y / 0.42, 0.0, 1.0);
         float gust = sin(uTime * 0.6 + ip.x * 0.08 + ip.z * 0.05);
         float w = sin(uTime * 1.7 + ip.x * 0.45 + ip.z * 0.31) * 0.6 + sin(uTime * 2.9 + ip.x * 1.3) * 0.25 + gust * 0.5;
         transformed.x += w * 0.06 * hh * hh;
         transformed.z += w * 0.035 * hh * hh;`,
      );
  };
  const tuftCount = high ? 22000 : 6000;
  const grass = new THREE.InstancedMesh(tuftGeo, grassMat, tuftCount);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const col = new THREE.Color();
  let placed = 0;
  let guard = 0;
  while (placed < tuftCount && guard++ < tuftCount * 12) {
    // denser close to the arena, thinning out with distance
    const r = 20 + Math.pow(rnd(), 1.6) * 34;
    const a = rnd() * Math.PI * 2;
    const x = Math.cos(a) * r * 1.05;
    const z = Math.sin(a) * r * 1.15 + 2;
    const inner = (rnd() - 0.5) * 2;
    const xx = rnd() < 0.35 ? inner * 24 : x;
    const zz = rnd() < 0.35 ? -30 + rnd() * 64 : z;
    if (isCovered(xx, zz)) continue;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * Math.PI * 2);
    const s = 0.8 + rnd() * 0.6;
    m.compose(pos.set(xx, 0, zz), q, sc.set(s, 0.75 + rnd() * 0.6, s));
    grass.setMatrixAt(placed, m);
    col.setHSL(0.23 + rnd() * 0.05, 0.25 + rnd() * 0.2, 0.75 + rnd() * 0.25);
    grass.setColorAt(placed, col);
    placed++;
  }
  grass.count = placed;
  grass.receiveShadow = true;
  grass.frustumCulled = false;
  group.add(grass);

  /* ---------------- trees ---------------- */
  const leafTex = keep(leafTexture(9));
  const leafMat = keep(new THREE.MeshStandardMaterial({ map: leafTex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.8 }));
  leafMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = { value: 0 };
    shaders.push(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       vec4 lp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
       float sway = sin(uTime * 1.3 + lp.x * 0.7 + lp.y * 1.1) * 0.05 + sin(uTime * 2.3 + lp.z) * 0.02;
       transformed.x += sway; transformed.y += sway * 0.4;`,
    );
  };
  const leafDepth = keep(new THREE.MeshDepthMaterial({ map: leafTex, alphaTest: 0.45, depthPacking: THREE.RGBADepthPacking }));
  const barkMat = keep(new THREE.MeshStandardMaterial({ color: '#4a3527', roughness: 0.95 }));

  type Tree = { x: number; z: number; s: number; h: number; k: number; cards: number; far: boolean };
  const trees: Tree[] = [];
  const nearCount = high ? 64 : 34;
  while (trees.length < nearCount) {
    const a = rnd() * Math.PI * 2;
    const x = Math.cos(a) * (29 + rnd() * 30);
    const z = Math.sin(a) * (38 + rnd() * 26) + 2;
    if (Math.abs(x) < 26.5 && z > -33 && z < 36) continue;
    if (Math.abs(x) < 7 && z > 33) continue;
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 4.2)) continue;
    const s = 0.85 + rnd() * 0.65;
    trees.push({ x, z, s, h: (3.4 + rnd() * 1.6) * s, k: Math.floor(rnd() * 3), cards: high ? 150 : 80, far: false });
  }
  const farCount = high ? 110 : 60;
  for (let i = 0; i < farCount; i++) {
    const a = (i / farCount) * Math.PI * 2 + rnd() * 0.05;
    const r = 90 + rnd() * 35;
    const s = 2 + rnd() * 1.6;
    trees.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, s, h: 3.6 * s, k: Math.floor(rnd() * 3), cards: high ? 46 : 26, far: true });
  }

  const trunkGeos = [0, 1, 2].map(() => keep(makeTrunk(rnd)));
  const trunkMeshes = trunkGeos.map((g, k) => new THREE.InstancedMesh(g, barkMat, trees.filter((t) => t.k === k).length));
  const tIdx = [0, 0, 0];
  const totalCards = trees.reduce((a, t) => a + t.cards, 0);
  const cardGeo = keep(new THREE.PlaneGeometry(1, 1));
  const leaves = new THREE.InstancedMesh(cardGeo, leafMat, totalCards);
  leaves.customDepthMaterial = leafDepth;
  let ci = 0;
  const dir = new THREE.Vector3();
  const look = new THREE.Matrix4();
  const up = new THREE.Vector3(0, 1, 0);
  trees.forEach((t) => {
    // trunk
    q.setFromAxisAngle(up, rnd() * Math.PI * 2);
    m.compose(pos.set(t.x, 0, t.z), q, sc.set(t.s, t.h * 0.78, t.s));
    trunkMeshes[t.k].setMatrixAt(tIdx[t.k]++, m);
    // crown: several overlapping lobes for an irregular silhouette
    const lobes = Array.from({ length: 3 + Math.floor(rnd() * 3) }, () => ({
      x: (rnd() - 0.5) * 1.6 * t.s,
      y: t.h * (0.78 + rnd() * 0.25),
      z: (rnd() - 0.5) * 1.6 * t.s,
      r: (1.15 + rnd() * 0.6) * t.s,
    }));
    const hueBase = 0.22 + rnd() * 0.07;
    for (let c = 0; c < t.cards; c++) {
      const L = lobes[c % lobes.length];
      dir.set(rnd() * 2 - 1, rnd() * 1.6 - 0.6, rnd() * 2 - 1).normalize();
      const depth = 0.35 + Math.pow(rnd(), 0.6) * 0.65; // 1 = outer shell
      pos.set(t.x + L.x + dir.x * L.r * depth, L.y + dir.y * L.r * depth * 0.8, t.z + L.z + dir.z * L.r * depth);
      look.lookAt(pos, pos.clone().add(dir).add(new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5)), up);
      q.setFromRotationMatrix(look);
      const size = (t.far ? 2.6 : 1.25) * t.s * (0.8 + rnd() * 0.45);
      m.compose(pos, q, sc.set(size, size, size));
      leaves.setMatrixAt(ci, m);
      // inner leaves darker = soft self-shadowing; top leaves catch more sky
      const light = (0.42 + depth * 0.55) * (0.85 + Math.max(0, dir.y) * 0.3);
      col.setHSL(hueBase + (rnd() - 0.5) * 0.03, 0.55, 0.5 * light + 0.12);
      leaves.setColorAt(ci, col);
      ci++;
    }
  });
  leaves.count = ci;
  leaves.castShadow = high;
  leaves.receiveShadow = true;
  leaves.frustumCulled = false;
  trunkMeshes.forEach((tm) => {
    tm.castShadow = high;
    group.add(tm);
  });
  group.add(leaves);

  const update = (t: number, night: number) => {
    shaders.forEach((sh) => (sh.uniforms.uTime.value = t));
    grassMat.color.setScalar(1 - night * 0.45);
    leafMat.color.setScalar(1 - night * 0.35);
  };

  return {
    group,
    update,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}
