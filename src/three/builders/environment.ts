import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  LOUNGE_DECK_HEIGHT,
  SECTION_MAP,
  VENUE_SECTIONS,
  SectionId,
  getRiserRows,
} from '../../data/venueData';
import {
  createCarpetTexture,
  createGlowTexture,
  createGrassDetailTexture,
  createLabelTexture,
  createLawnMacroTexture,
  createPaverTexture,
  createSignTexture,
  createStripeTexture,
  createWoodTexture,
  mulberry32,
} from '../textures';

export interface EnvironmentRig {
  group: THREE.Group;
  /** Floor meshes that can be clicked to select a section */
  sectionFloors: THREE.Mesh[];
  update: (t: number, dt: number, night: number, beat: number) => void;
  dispose: () => void;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _e = new THREE.Euler();

export function buildEnvironment(opts: { aniso: number; quality: 'high' | 'low' }): EnvironmentRig {
  const group = new THREE.Group();
  const sectionFloors: THREE.Mesh[] = [];
  const disposables: Array<{ dispose: () => void }> = [];
  const keep = <T extends { dispose: () => void }>(d: T) => {
    disposables.push(d);
    return d;
  };
  const rnd = mulberry32(2026);
  const high = opts.quality === 'high';

  /* ---------------- Lawn ---------------- */
  const macro = keep(createLawnMacroTexture(opts.aniso));
  const detail = keep(createGrassDetailTexture(opts.aniso));
  detail.wrapS = detail.wrapT = THREE.RepeatWrapping;
  const lawnMat = keep(new THREE.MeshStandardMaterial({ map: macro, roughness: 0.95, metalness: 0 }));
  lawnMat.onBeforeCompile = (shader) => {
    shader.uniforms.detailMap = { value: detail };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D detailMap;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
         vec3 dA = texture2D(detailMap, vMapUv * 140.0).rgb;
         vec3 dB = texture2D(detailMap, vMapUv * 37.0 + 0.31).rgb;
         diffuseColor.rgb *= mix(dA, dB, 0.35) * 1.25;`,
      );
  };
  const lawn = new THREE.Mesh(keep(new THREE.PlaneGeometry(280, 280)), lawnMat);
  lawn.rotation.x = -Math.PI / 2;
  lawn.receiveShadow = true;
  group.add(lawn);

  /* ---------------- Walkways ---------------- */
  const paver = keep(createPaverTexture(opts.aniso));
  const addPath = (x: number, z: number, w: number, d: number) => {
    const tex = paver.clone();
    keep(tex);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(w / 2.2, d / 2.2);
    tex.needsUpdate = true;
    const mat = keep(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
    const mesh = new THREE.Mesh(keep(new THREE.PlaneGeometry(w, d)), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.008, z);
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  addPath(-21.2, 2, 3.2, 58); // west promenade
  addPath(21.2, 2, 3.2, 58); // east promenade
  addPath(0, 27.6, 45.6, 3.6); // rear promenade by food court
  addPath(0, 38, 7, 17); // entrance path
  addPath(-6.3, 14.6, 0.9, 21); // tier aisles
  addPath(6.3, 14.6, 0.9, 21);

  /* ---------------- Section carpets (lawn-level sections) ---------------- */
  const carpetTex = keep(createCarpetTexture(opts.aniso));
  carpetTex.wrapS = carpetTex.wrapT = THREE.RepeatWrapping;
  carpetTex.repeat.set(0.4, 0.4);
  VENUE_SECTIONS.forEach((sec) => {
    if (sec.id === 'platinum' || sec.id === 'gold' || sec.id === 'silver') return;
    const shape = new THREE.Shape();
    sec.polygon.forEach((p, i) => (i === 0 ? shape.moveTo(p.x, -p.z) : shape.lineTo(p.x, -p.z)));
    shape.closePath();
    const geo = keep(new THREE.ShapeGeometry(shape));
    geo.rotateX(-Math.PI / 2);
    const isLounge = sec.elevated;
    const col = new THREE.Color('#4a3f52').lerp(new THREE.Color(sec.accentHex), 0.16);
    const mat = keep(new THREE.MeshStandardMaterial({ color: col, map: carpetTex, roughness: 0.95 }));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = isLounge ? LOUNGE_DECK_HEIGHT + 0.012 : 0.014;
    mesh.receiveShadow = true;
    mesh.userData.sectionId = sec.id;
    sectionFloors.push(mesh);
    group.add(mesh);
  });

  /* ---------------- Tier risers (Platinum / Gold / Silver) ---------------- */
  const wood = keep(createWoodTexture(opts.aniso));
  wood.wrapS = wood.wrapT = THREE.RepeatWrapping;
  wood.repeat.set(6, 0.4);
  const pleatCanvas = document.createElement('canvas');
  pleatCanvas.width = 256;
  pleatCanvas.height = 8;
  const pctx = pleatCanvas.getContext('2d')!;
  for (let i = 0; i < 256; i++) {
    const v = 0.5 + 0.5 * Math.sin((i / 256) * Math.PI * 2 * 16);
    const c = Math.round(18 + v * 34);
    pctx.fillStyle = `rgb(${c},${c - 4},${c + 4})`;
    pctx.fillRect(i, 0, 1, 8);
  }
  const pleatTex = keep(new THREE.CanvasTexture(pleatCanvas));
  pleatTex.colorSpace = THREE.SRGBColorSpace;
  pleatTex.wrapS = pleatTex.wrapT = THREE.RepeatWrapping;
  pleatTex.repeat.set(12, 1);
  const riserSide = keep(new THREE.MeshStandardMaterial({ map: pleatTex, roughness: 0.85 }));
  const riserFront = keep(new THREE.MeshStandardMaterial({ map: wood, color: '#a87b5c', roughness: 0.6 }));
  const nosingMats = new Map<SectionId, THREE.MeshBasicMaterial>();
  const nosingGeo = keep(new THREE.BoxGeometry(37, 0.035, 0.04));
  getRiserRows().forEach((row) => {
    const sec = SECTION_MAP[row.sectionId];
    const topMat = keep(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#4a3f52').lerp(new THREE.Color(sec.accentHex), 0.18),
        map: carpetTex,
        roughness: 0.95,
      }),
    );
    const geo = keep(new THREE.BoxGeometry(37, row.height, row.depth));
    const box = new THREE.Mesh(geo, [riserSide, riserSide, topMat, riserSide, riserSide, riserFront]);
    box.position.set(0, row.height / 2, row.z);
    box.receiveShadow = true;
    box.castShadow = high;
    box.userData.sectionId = row.sectionId;
    sectionFloors.push(box);
    group.add(box);
    if (!nosingMats.has(row.sectionId)) {
      nosingMats.set(row.sectionId, keep(new THREE.MeshBasicMaterial({ color: sec.accentHex, toneMapped: false })));
    }
    const nose = new THREE.Mesh(nosingGeo, nosingMats.get(row.sectionId)!);
    nose.position.set(0, row.height - 0.02, row.z - row.depth / 2 - 0.005);
    group.add(nose);
  });

  // safety rails along the back of every tier, like real event staging
  const railMat = keep(new THREE.MeshStandardMaterial({ color: '#c9ccd4', roughness: 0.3, metalness: 0.9 }));
  const railGeo = keep(new THREE.CylinderGeometry(0.03, 0.03, 37, 8));
  const postGeoR = keep(new THREE.CylinderGeometry(0.025, 0.025, 1.0, 6));
  (['platinum', 'gold', 'silver'] as const).forEach((id) => {
    const rows = getRiserRows().filter((r) => r.sectionId === id);
    const last = rows[rows.length - 1];
    const z = last.z + last.depth / 2 - 0.06;
    [0.55, 1.0].forEach((hgt) => {
      const r = new THREE.Mesh(railGeo, railMat);
      r.rotation.z = Math.PI / 2;
      r.position.set(0, last.height + hgt, z);
      group.add(r);
    });
    for (let x = -18.3; x <= 18.31; x += 2.3) {
      const p = new THREE.Mesh(postGeoR, railMat);
      p.position.set(x, last.height + 0.5, z);
      group.add(p);
    }
  });

  /* ---------------- VIP lounge decks ---------------- */
  const deckWood = wood.clone();
  keep(deckWood);
  deckWood.repeat.set(2, 2);
  deckWood.needsUpdate = true;
  const deckTop = keep(new THREE.MeshStandardMaterial({ map: deckWood, color: '#c79a72', roughness: 0.55 }));
  const deckSide = keep(new THREE.MeshStandardMaterial({ color: '#251c2c', roughness: 0.5, metalness: 0.3 }));
  const glassMat = keep(
    new THREE.MeshPhysicalMaterial({
      color: '#bff7f2',
      roughness: 0.04,
      metalness: 0,
      transparent: true,
      opacity: 0.22,
      clearcoat: 1,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const brassMat = keep(new THREE.MeshStandardMaterial({ color: '#d9a441', roughness: 0.2, metalness: 1 }));
  const deckLed = keep(new THREE.MeshBasicMaterial({ color: '#19e6d4', toneMapped: false }));
  const tableTop = keep(new THREE.MeshStandardMaterial({ color: '#f6efe6', roughness: 0.3, metalness: 0.1 }));
  const lampMat = keep(new THREE.MeshBasicMaterial({ color: '#ffd68a', toneMapped: false }));
  [-1, 1].forEach((s) => {
    const x0 = s < 0 ? -18.5 : 11.8;
    const x1 = s < 0 ? -11.8 : 18.5;
    const z0 = -12.4;
    const z1 = -4.6;
    const w = x1 - x0;
    const d = z1 - z0;
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const deck = new THREE.Mesh(keep(new THREE.BoxGeometry(w, LOUNGE_DECK_HEIGHT, d)), [deckSide, deckSide, deckTop, deckSide, deckSide, deckSide]);
    deck.position.set(cx, LOUNGE_DECK_HEIGHT / 2, cz);
    deck.castShadow = true;
    deck.receiveShadow = true;
    deck.userData.sectionId = s < 0 ? 'lounge-left' : 'lounge-right';
    sectionFloors.push(deck);
    group.add(deck);

    // LED lip
    const lip = new THREE.Mesh(keep(new THREE.BoxGeometry(w + 0.02, 0.05, d + 0.02)), deckLed);
    lip.position.set(cx, LOUNGE_DECK_HEIGHT - 0.12, cz);
    lip.scale.set(1, 1, 1);
    group.add(lip);

    // Glass balustrade on three sides (inner, front, back)
    const railH = 1.05;
    const innerX = s < 0 ? x1 : x0;
    const panels: Array<{ x: number; z: number; len: number; rotY: number }> = [
      { x: innerX, z: cz, len: d, rotY: Math.PI / 2 },
      { x: cx, z: z0, len: w, rotY: 0 },
      { x: cx + (s < 0 ? 0.9 : -0.9), z: z1, len: w - 1.8, rotY: 0 },
    ];
    panels.forEach((p) => {
      const glass = new THREE.Mesh(keep(new THREE.PlaneGeometry(p.len, railH)), glassMat);
      glass.position.set(p.x, LOUNGE_DECK_HEIGHT + railH / 2, p.z);
      glass.rotation.y = p.rotY;
      const rail = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.035, 0.035, p.len, 10)), brassMat);
      rail.rotation.z = Math.PI / 2;
      rail.rotation.y = p.rotY;
      rail.position.set(p.x, LOUNGE_DECK_HEIGHT + railH + 0.02, p.z);
      group.add(glass, rail);
    });

    // Stair at the back outer corner
    const stairX = s < 0 ? x0 + 0.9 : x1 - 0.9;
    for (let i = 0; i < 12; i++) {
      const step = new THREE.Mesh(keep(new THREE.BoxGeometry(1.6, 0.2, 0.32)), deckTop);
      step.position.set(stairX, 0.1 + i * 0.2, z1 + 3.6 - i * 0.3);
      step.scale.y = 1;
      step.castShadow = high;
      group.add(step);
    }

    // Small cocktail tables with glowing lamps between lounge rows
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 2; c++) {
        const tz = -10.8 + r * 1.5;
        const txx = (s < 0 ? -17.0 : 12.85) + c * 2.5 + 0.62;
        const top = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 20)), tableTop);
        top.position.set(txx, LOUNGE_DECK_HEIGHT + 0.55, tz);
        const leg = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.03, 0.05, 0.55, 8)), brassMat);
        leg.position.set(txx, LOUNGE_DECK_HEIGHT + 0.27, tz);
        const lamp = new THREE.Mesh(keep(new THREE.SphereGeometry(0.06, 12, 8)), lampMat);
        lamp.position.set(txx, LOUNGE_DECK_HEIGHT + 0.62, tz);
        group.add(top, leg, lamp);
      }
    }
  });

  /* ---------------- Front barricade ---------------- */
  const barricadeMat = keep(new THREE.MeshStandardMaterial({ color: '#b9bdc6', roughness: 0.4, metalness: 0.8 }));
  [-1, 1].forEach((s) => {
    const b = new THREE.Mesh(keep(new THREE.BoxGeometry(15.5, 1.05, 0.08)), barricadeMat);
    b.position.set(s * 10.6, 0.53, -17.35);
    b.castShadow = high;
    group.add(b);
  });

  /* ---------------- Section totems (glowing signs) ---------------- */
  const totemSpots: Array<{ id: SectionId; x: number; z: number; ry: number; y?: number }> = [
    { id: 'fan-pit-left', x: -19.4, z: -15.2, ry: Math.PI / 2 },
    { id: 'fan-pit-right', x: 19.4, z: -15.2, ry: -Math.PI / 2 },
    { id: 'lounge-left', x: -19.4, z: -8.5, ry: Math.PI / 2, y: LOUNGE_DECK_HEIGHT },
    { id: 'lounge-right', x: 19.4, z: -8.5, ry: -Math.PI / 2, y: LOUNGE_DECK_HEIGHT },
    { id: 'diamond-left', x: -19.4, z: -0.4, ry: Math.PI / 2 },
    { id: 'diamond-right', x: 19.4, z: -0.4, ry: -Math.PI / 2 },
    { id: 'platinum', x: -19.4, z: 6.6, ry: Math.PI / 2 },
    { id: 'gold', x: -19.4, z: 13.4, ry: Math.PI / 2 },
    { id: 'silver', x: -19.4, z: 21.3, ry: Math.PI / 2 },
    { id: 'platinum', x: 19.4, z: 6.6, ry: -Math.PI / 2 },
    { id: 'gold', x: 19.4, z: 13.4, ry: -Math.PI / 2 },
    { id: 'silver', x: 19.4, z: 21.3, ry: -Math.PI / 2 },
  ];
  const labelCache = new Map<SectionId, THREE.MeshBasicMaterial>();
  const totemGeo = keep(new THREE.PlaneGeometry(2.6, 0.65));
  const postGeo = keep(new THREE.BoxGeometry(0.08, 1.6, 0.08));
  totemSpots.forEach((t) => {
    const sec = SECTION_MAP[t.id];
    if (!labelCache.has(t.id)) {
      const tex = keep(createLabelTexture(sec.name, sec.tierLabel, sec.accentHex, opts.aniso));
      labelCache.set(
        t.id,
        keep(new THREE.MeshBasicMaterial({ map: tex, transparent: true, color: new THREE.Color(sec.accentHex).lerp(new THREE.Color('#ffffff'), 0.65), toneMapped: false, side: THREE.DoubleSide, depthWrite: false })),
      );
    }
    const baseY = t.y ?? 0;
    const sign = new THREE.Mesh(totemGeo, labelCache.get(t.id)!);
    sign.position.set(t.x, baseY + 1.75, t.z);
    sign.rotation.y = t.ry;
    const post = new THREE.Mesh(postGeo, brassMat);
    post.position.set(t.x, baseY + 0.8, t.z);
    group.add(sign, post);
  });

  /* ---------------- Hedges & planters ---------------- */
  const hedgeGeo = keep(new RoundedBoxGeometry(2.2, 1.1, 1.0, 2, 0.35));
  const hedgeMat = keep(new THREE.MeshStandardMaterial({ color: '#3f6b2a', roughness: 0.95 }));
  const hedgeSpots: THREE.Vector3[] = [];
  const hedgeRot: number[] = [];
  for (let z = -30; z <= 33; z += 2.3) {
    hedgeSpots.push(new THREE.Vector3(-24.5, 0.5, z), new THREE.Vector3(24.5, 0.5, z));
    hedgeRot.push(Math.PI / 2, Math.PI / 2);
  }
  for (let x = -24.5; x <= 24.5; x += 2.3) {
    if (Math.abs(x) > 4.5) {
      hedgeSpots.push(new THREE.Vector3(x, 0.5, 33.5));
      hedgeRot.push(0);
    }
    hedgeSpots.push(new THREE.Vector3(x, 0.5, -30.5));
    hedgeRot.push(0);
  }
  const hedges = new THREE.InstancedMesh(hedgeGeo, hedgeMat, hedgeSpots.length);
  hedgeSpots.forEach((p, i) => {
    _q.setFromEuler(_e.set(0, hedgeRot[i], 0));
    _s.set(1, 0.85 + rnd() * 0.3, 1);
    _m.compose(p, _q, _s);
    hedges.setMatrixAt(i, _m);
    hedges.setColorAt(i, new THREE.Color().setHSL(0.27 + rnd() * 0.04, 0.45, 0.38 + rnd() * 0.08));
  });
  hedges.castShadow = high;
  hedges.receiveShadow = true;
  group.add(hedges);

  // bougainvillea blooms on the hedges
  const bloomGeo = keep(new THREE.IcosahedronGeometry(0.16, 0));
  const bloomMat = keep(new THREE.MeshStandardMaterial({ roughness: 0.9 }));
  const bloomCount = high ? 420 : 200;
  const blooms = new THREE.InstancedMesh(bloomGeo, bloomMat, bloomCount);
  const bloomCols = ['#ff3e9a', '#ff6fb5', '#ffffff', '#ffb703', '#d63384'];
  for (let i = 0; i < bloomCount; i++) {
    const h = hedgeSpots[Math.floor(rnd() * hedgeSpots.length)];
    _p.set(h.x + (rnd() - 0.5) * 2, 0.95 + rnd() * 0.25, h.z + (rnd() - 0.5) * 1.6);
    if (Math.abs(h.x) > 20) _p.set(h.x + (rnd() - 0.5) * 0.9, 0.95 + rnd() * 0.2, h.z + (rnd() - 0.5) * 2);
    _m.compose(_p, _q.identity(), _s.setScalar(0.6 + rnd() * 0.7));
    blooms.setMatrixAt(i, _m);
    blooms.setColorAt(i, new THREE.Color(bloomCols[i % bloomCols.length]));
  }
  group.add(blooms);

  /* ---------------- Festoon string lights ---------------- */
  const poleMat = keep(new THREE.MeshStandardMaterial({ color: '#2b2230', roughness: 0.5, metalness: 0.6 }));
  const poleGeo = keep(new THREE.CylinderGeometry(0.07, 0.1, 7, 8));
  poleGeo.translate(0, 3.5, 0);
  const poleZs = [-14, -7, 0, 7, 14, 21, 27];
  const poles: THREE.Vector3[] = [];
  poleZs.forEach((z) => {
    [-22.6, 22.6].forEach((x) => {
      const p = new THREE.Mesh(poleGeo, poleMat);
      p.position.set(x, 0, z);
      p.castShadow = high;
      group.add(p);
      poles.push(new THREE.Vector3(x, 6.9, z));
    });
  });
  const bulbPositions: THREE.Vector3[] = [];
  const bulbColors: THREE.Color[] = [];
  const wirePoints: number[] = [];
  const bulbPalette = ['#fff1c4', '#fff1c4', '#fff1c4', '#ffb703', '#ff3e9a', '#00d1c1', '#9b7bff'];
  const addString = (a: THREE.Vector3, b: THREE.Vector3, sag: number, spacing: number) => {
    const n = Math.max(2, Math.round(a.distanceTo(b) / spacing));
    let prev: THREE.Vector3 | null = null;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const p = a.clone().lerp(b, t);
      p.y -= Math.sin(t * Math.PI) * sag;
      if (prev) wirePoints.push(prev.x, prev.y, prev.z, p.x, p.y, p.z);
      prev = p;
      if (i > 0 && i < n) {
        bulbPositions.push(p.clone().add(new THREE.Vector3(0, -0.12, 0)));
        bulbColors.push(new THREE.Color(bulbPalette[Math.floor(rnd() * bulbPalette.length)]));
      }
    }
  };
  for (let i = 0; i < poleZs.length; i++) {
    const L = poles[i * 2];
    const R = poles[i * 2 + 1];
    addString(L, R, 1.6, high ? 0.75 : 1.1);
    if (i < poleZs.length - 1) {
      const R2 = poles[(i + 1) * 2 + 1];
      const L2 = poles[(i + 1) * 2];
      addString(L, R2, 1.9, high ? 0.9 : 1.3);
      addString(R, L2, 1.9, high ? 0.9 : 1.3);
      addString(L, L2, 0.5, 0.8);
      addString(R, R2, 0.5, 0.8);
    }
  }
  const wireGeo = keep(new THREE.BufferGeometry());
  wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wirePoints, 3));
  const wires = new THREE.LineSegments(wireGeo, keep(new THREE.LineBasicMaterial({ color: '#1b1520', transparent: true, opacity: 0.7 })));
  group.add(wires);
  const bulbGeo = keep(new THREE.SphereGeometry(0.06, 8, 6));
  const bulbMat = keep(new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }));
  const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, bulbPositions.length);
  bulbPositions.forEach((p, i) => {
    _m.makeTranslation(p.x, p.y, p.z);
    bulbs.setMatrixAt(i, _m);
    bulbs.setColorAt(i, bulbColors[i]);
  });
  group.add(bulbs);

  // Paper lanterns (kandil) on poles
  const lanternGeo = keep(new THREE.CylinderGeometry(0.22, 0.22, 0.45, 12));
  const lanternMats = ['#ff7b00', '#ff3e9a', '#ffd23f'].map((c) => keep(new THREE.MeshBasicMaterial({ color: c, toneMapped: false })));
  const lanterns: THREE.Mesh[] = [];
  poles.forEach((p, i) => {
    const l = new THREE.Mesh(lanternGeo, lanternMats[i % 3]);
    l.position.set(p.x + (p.x < 0 ? 0.45 : -0.45), p.y - 1.4, p.z);
    lanterns.push(l);
    group.add(l);
  });

  // Warm fill lights from the festoons (cheap, few)
  const fillA = new THREE.PointLight('#ffcf8a', 0, 70, 1.2);
  fillA.position.set(0, 9, 4);
  const fillB = new THREE.PointLight('#ffb0d8', 0, 60, 1.2);
  fillB.position.set(0, 9, 20);
  group.add(fillA, fillB);

  /* ---------------- Food court stalls ---------------- */
  const stallColors: Array<[string, string]> = [
    ['#ff3e9a', '#fff3e0'],
    ['#ff9f1c', '#fff3e0'],
    ['#00b8a9', '#fff3e0'],
    ['#7c5cff', '#fff3e0'],
    ['#ffd23f', '#e8542f'],
    ['#e8542f', '#fff3e0'],
  ];
  const counterMat = keep(new THREE.MeshStandardMaterial({ color: '#f1e3cf', roughness: 0.6 }));
  stallColors.forEach(([a, b], i) => {
    const x = -17.5 + i * 7;
    const z = 31.2;
    const stripe = keep(createStripeTexture(a, b));
    stripe.repeat.set(2, 1);
    const canopy = new THREE.Mesh(
      keep(new THREE.ConeGeometry(2.4, 1.3, 4, 1, true)),
      keep(new THREE.MeshStandardMaterial({ map: stripe, roughness: 0.8, side: THREE.DoubleSide })),
    );
    canopy.position.set(x, 3.15, z);
    canopy.rotation.y = Math.PI / 4;
    canopy.castShadow = high;
    const counter = new THREE.Mesh(keep(new THREE.BoxGeometry(2.8, 1.0, 1.0)), counterMat);
    counter.position.set(x, 0.5, z - 0.6);
    counter.castShadow = high;
    group.add(canopy, counter);
    [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]].forEach(([dx, dz]) => {
      const pole = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.04, 0.04, 2.5, 6)), poleMat);
      pole.position.set(x + dx, 1.25, z + dz);
      group.add(pole);
    });
    const sign = new THREE.Mesh(keep(new THREE.BoxGeometry(2.6, 0.38, 0.05)), keep(new THREE.MeshBasicMaterial({ color: a, toneMapped: false })));
    sign.position.set(x, 2.35, z - 1.62);
    group.add(sign);
  });

  /* ---------------- Entrance arch ---------------- */
  const signTex = keep(createSignTexture('Bhajan Repost', 'WELCOME · ॐ · A DEVOTIONAL MUSIC CONCERT', opts.aniso));
  const archGroup = new THREE.Group();
  const pillarMat = keep(new THREE.MeshStandardMaterial({ color: '#f3e6d2', roughness: 0.5 }));
  [-3.8, 3.8].forEach((x) => {
    const pillar = new THREE.Mesh(keep(new THREE.BoxGeometry(0.8, 6.2, 0.8)), pillarMat);
    pillar.position.set(x, 3.1, 0);
    pillar.castShadow = high;
    archGroup.add(pillar);
  });
  const signMat = keep(new THREE.MeshBasicMaterial({ map: signTex, toneMapped: false }));
  const signFront = new THREE.Mesh(keep(new THREE.PlaneGeometry(8.4, 2.1)), signMat);
  signFront.position.set(0, 6.1, 0.42);
  const signBack = signFront.clone();
  signBack.rotation.y = Math.PI;
  signBack.position.z = -0.42;
  const beam = new THREE.Mesh(keep(new THREE.BoxGeometry(8.6, 2.3, 0.8)), keep(new THREE.MeshStandardMaterial({ color: '#1a0d2e' })));
  beam.position.set(0, 6.1, 0);
  archGroup.add(beam, signFront, signBack);
  archGroup.position.set(0, 0, 34.2);
  group.add(archGroup);

  /* ---------------- Falling marigold petals ---------------- */
  const petalCount = high ? 380 : 160;
  const petalGeo = keep(new THREE.PlaneGeometry(0.09, 0.06));
  const petalMat = keep(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }));
  const petals = new THREE.InstancedMesh(petalGeo, petalMat, petalCount);
  const petalState = Array.from({ length: petalCount }, () => ({
    x: (rnd() - 0.5) * 36,
    y: rnd() * 10,
    z: -17 + rnd() * 21,
    rx: rnd() * 6,
    ry: rnd() * 6,
    spd: 0.25 + rnd() * 0.35,
    ph: rnd() * 10,
  }));
  const petalCols = ['#ff8a00', '#ffb703', '#ff3e7f', '#fff4e6', '#ff6d00'];
  petalState.forEach((_, i) => petals.setColorAt(i, new THREE.Color(petalCols[i % petalCols.length])));
  group.add(petals);

  /* ---------------- Sky lanterns + fireflies (night) ---------------- */
  const glowTex = keep(createGlowTexture());
  const skyLanternCount = 46;
  const skyPos = new Float32Array(skyLanternCount * 3);
  const skySeeds: number[] = [];
  for (let i = 0; i < skyLanternCount; i++) {
    skyPos[i * 3] = (rnd() - 0.5) * 160;
    skyPos[i * 3 + 1] = 12 + rnd() * 60;
    skyPos[i * 3 + 2] = -40 - rnd() * 90;
    skySeeds.push(rnd());
  }
  const skyGeo = keep(new THREE.BufferGeometry());
  skyGeo.setAttribute('position', new THREE.BufferAttribute(skyPos, 3));
  const skyMat = keep(
    new THREE.PointsMaterial({ map: glowTex, color: '#ffa94d', size: 3.2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, toneMapped: false, fog: false }),
  );
  group.add(new THREE.Points(skyGeo, skyMat));

  const flyCount = 120;
  const flyPos = new Float32Array(flyCount * 3);
  const flyBase: number[] = [];
  for (let i = 0; i < flyCount; i++) {
    const a = rnd() * Math.PI * 2;
    flyBase.push(Math.cos(a) * (28 + rnd() * 20), 0.6 + rnd() * 3, Math.sin(a) * (36 + rnd() * 20) + 2, rnd() * 10);
  }
  const flyGeo = keep(new THREE.BufferGeometry());
  flyGeo.setAttribute('position', new THREE.BufferAttribute(flyPos, 3));
  const flyMat = keep(
    new THREE.PointsMaterial({ map: glowTex, color: '#d9ff7a', size: 0.45, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, toneMapped: false }),
  );
  group.add(new THREE.Points(flyGeo, flyMat));

  /* ---------------- Update ---------------- */
  const update = (t: number, dt: number, night: number, beat: number) => {
    // Bulbs: soft in daylight, glowing at night, gentle chase
    bulbMat.color.setScalar(0.55 + night * (1.9 + beat * 0.5));
    lanternMats.forEach((m, i) => m.color.setScalar(0.6 + night * (1.4 + Math.sin(t * 1.5 + i) * 0.2)));
    lanterns.forEach((l, i) => (l.rotation.z = Math.sin(t * 0.9 + i) * 0.06));
    deckLed.color.setHSL((0.48 + Math.sin(t * 0.25) * 0.05) % 1, 0.9, 0.42 + night * 0.12);
    nosingMats.forEach((m) => {
      (m.userData.base ??= m.color.clone()) as THREE.Color;
      m.color.copy(m.userData.base as THREE.Color).multiplyScalar(0.7 + night * 1.6);
    });
    lampMat.color.setScalar(0.6 + night * 1.6);
    lawnMat.color.setScalar(1 - night * 0.42);
    fillA.intensity = night * 170;
    fillB.intensity = night * 130;

    // Petals
    for (let i = 0; i < petalState.length; i++) {
      const p = petalState[i];
      p.y -= p.spd * dt;
      p.x += Math.sin(t * 0.8 + p.ph) * dt * 0.25;
      p.rx += dt * 1.6;
      p.ry += dt * 1.1;
      if (p.y < 0.05) {
        p.y = 9 + rnd() * 3;
        p.x = (rnd() - 0.5) * 36;
        p.z = -17 + rnd() * 21;
      }
      _q.setFromEuler(_e.set(p.rx, p.ry, 0));
      _m.compose(_p.set(p.x, p.y, p.z), _q, _s.setScalar(1));
      petals.setMatrixAt(i, _m);
    }
    petals.instanceMatrix.needsUpdate = true;

    // Sky lanterns rise slowly at night
    skyMat.opacity = Math.max(0, night - 0.35) * 1.4;
    if (skyMat.opacity > 0) {
      for (let i = 0; i < skyLanternCount; i++) {
        skyPos[i * 3 + 1] += dt * (0.5 + skySeeds[i] * 0.6);
        skyPos[i * 3] += Math.sin(t * 0.2 + i) * dt * 0.3;
        if (skyPos[i * 3 + 1] > 80) skyPos[i * 3 + 1] = 10;
      }
      skyGeo.attributes.position.needsUpdate = true;
    }
    flyMat.opacity = Math.max(0, night - 0.5) * 2;
    if (flyMat.opacity > 0) {
      for (let i = 0; i < flyCount; i++) {
        const b = i * 4;
        flyPos[i * 3] = flyBase[b] + Math.sin(t * 0.5 + flyBase[b + 3]) * 1.2;
        flyPos[i * 3 + 1] = flyBase[b + 1] + Math.sin(t * 0.9 + flyBase[b + 3] * 2) * 0.5;
        flyPos[i * 3 + 2] = flyBase[b + 2] + Math.cos(t * 0.45 + flyBase[b + 3]) * 1.2;
      }
      flyGeo.attributes.position.needsUpdate = true;
    }
  };

  return {
    group,
    sectionFloors,
    update,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

/** A soft, lumpy tree crown made of several displaced blobs */
function makeFoliage(rnd: () => number) {
  const parts: THREE.BufferGeometry[] = [];
  const blobs = 5 + Math.floor(rnd() * 3);
  for (let i = 0; i < blobs; i++) {
    const g = new THREE.IcosahedronGeometry(0.9 + rnd() * 0.5, 3);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < pos.count; v++) {
      const x = pos.getX(v);
      const y = pos.getY(v);
      const z = pos.getZ(v);
      const n = 1 + (Math.sin(x * 4.1 + y * 2.3) * Math.cos(z * 3.7 - y) * 0.12);
      pos.setXYZ(v, x * n, y * n * 0.85, z * n);
    }
    g.translate((rnd() - 0.5) * 1.6, rnd() * 1.4, (rnd() - 0.5) * 1.6);
    g.deleteAttribute('uv');
    parts.push(g);
  }
  const merged = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  const smooth = mergeVertices(merged, 1e-3);
  merged.dispose();
  smooth.computeVertexNormals();
  return smooth;
}
