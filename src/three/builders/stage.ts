import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAIN_RAMP_SINGER_POS, RAMP_HEIGHT, STAGE_HEIGHT } from '../../data/venueData';
import { createBeamTexture, createGlowTexture, mulberry32 } from '../textures';
import { createStandingPerformer } from './chairs';

export interface AudioFrame {
  level: number; // 0..1 overall loudness
  bass: number; // 0..1 low end
  beat: number; // 0..1 decays after each kick
  playing: boolean;
}

export interface StageRig {
  group: THREE.Group;
  update: (t: number, dt: number, audio: AudioFrame, night: number) => void;
  dispose: () => void;
}

/** T-shaped ramp outline (world x, z) matching the official floorplan */
export const RAMP_OUTLINE: Array<[number, number]> = [
  [-1.75, -18.7],
  [1.75, -18.7],
  [1.75, -11.4],
  [3.2, -10.2],
  [3.2, -6.2],
  [1.75, -5.0],
  [1.75, 2.8],
  [-1.75, 2.8],
  [-1.75, -5.0],
  [-3.2, -6.2],
  [-3.2, -10.2],
  [-1.75, -11.4],
];

const PALETTE = ['#ff9f1c', '#ff3e9a', '#00d1c1', '#7c5cff', '#ffd23f', '#ff5e3a'];

export function buildStageRig(opts: { aniso: number; quality: 'high' | 'low' }): StageRig {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const keep = <T extends { dispose: () => void }>(d: T) => {
    disposables.push(d);
    return d;
  };
  const rnd = mulberry32(99);
  const glowTex = keep(createGlowTexture());

  /* ---------------- Materials ---------------- */
  const blackGloss = keep(
    new THREE.MeshPhysicalMaterial({ color: '#141018', roughness: 0.22, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.15 }),
  );
  const deckSide = keep(new THREE.MeshStandardMaterial({ color: '#1d1622', roughness: 0.75 }));
  const trussMat = keep(new THREE.MeshStandardMaterial({ color: '#c9ccd4', roughness: 0.35, metalness: 0.85 }));
  const speakerMat = keep(new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.6, metalness: 0.2 }));
  const ledStripMat = keep(new THREE.MeshBasicMaterial({ color: '#ff7a3a', toneMapped: false }));
  const rampEdgeMat = keep(new THREE.MeshBasicMaterial({ color: '#ffb02e', toneMapped: false }));

  /* ---------------- Stage deck ---------------- */
  const deck = new THREE.Mesh(keep(new THREE.BoxGeometry(25, STAGE_HEIGHT, 7)), [
    deckSide,
    deckSide,
    blackGloss,
    deckSide,
    deckSide,
    deckSide,
  ]);
  deck.position.set(0, STAGE_HEIGHT / 2, -21.5);
  deck.receiveShadow = true;
  deck.castShadow = true;
  group.add(deck);

  // Glowing fascia strips along stage front
  const fascia = new THREE.Mesh(keep(new THREE.BoxGeometry(25.05, 0.07, 0.04)), ledStripMat);
  fascia.position.set(0, STAGE_HEIGHT - 0.08, -17.99);
  const fascia2 = fascia.clone();
  fascia2.position.y = 0.12;
  group.add(fascia, fascia2);

  /* ---------------- Truss rig ---------------- */
  const trussH = 11.2;
  const trussTransforms: THREE.Matrix4[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const addMember = (a: THREE.Vector3, b: THREE.Vector3) => {
    const len = a.distanceTo(b);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(up, b.clone().sub(a).normalize());
    trussTransforms.push(new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, len, 1)));
  };
  /** Box truss between two points: 4 chords + zig-zag lacing */
  const addTruss = (from: THREE.Vector3, to: THREE.Vector3, size = 0.42) => {
    const dir = to.clone().sub(from);
    const len = dir.length();
    dir.normalize();
    const side = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const u = new THREE.Vector3().crossVectors(dir, side).normalize().multiplyScalar(size / 2);
    const v = new THREE.Vector3().crossVectors(dir, u).normalize().multiplyScalar(size / 2);
    const corners = [u.clone().add(v), u.clone().sub(v), u.clone().negate().sub(v), u.clone().negate().add(v)];
    corners.forEach((c) => addMember(from.clone().add(c), to.clone().add(c)));
    const steps = Math.max(2, Math.round(len / size));
    for (let i = 0; i < steps; i++) {
      const p0 = from.clone().addScaledVector(dir, (i / steps) * len);
      const p1 = from.clone().addScaledVector(dir, ((i + 1) / steps) * len);
      for (let k = 0; k < 4; k++) {
        const ca = corners[k];
        const cb = corners[(k + 1) % 4];
        addMember(p0.clone().add(i % 2 ? ca : cb), p1.clone().add(i % 2 ? cb : ca));
      }
    }
  };
  const tx = 13.4;
  const zf = -18.3;
  const zb = -25.3;
  [[-tx, zf], [tx, zf], [-tx, zb], [tx, zb]].forEach(([x, z]) =>
    addTruss(new THREE.Vector3(x, 0, z), new THREE.Vector3(x, trussH, z)),
  );
  addTruss(new THREE.Vector3(-tx, trussH, zf), new THREE.Vector3(tx, trussH, zf));
  addTruss(new THREE.Vector3(-tx, trussH, zb), new THREE.Vector3(tx, trussH, zb));
  addTruss(new THREE.Vector3(-tx, trussH, zf), new THREE.Vector3(-tx, trussH, zb));
  addTruss(new THREE.Vector3(tx, trussH, zf), new THREE.Vector3(tx, trussH, zb));
  // mid lighting bar
  addTruss(new THREE.Vector3(-tx, trussH - 0.2, -21.8), new THREE.Vector3(tx, trussH - 0.2, -21.8), 0.32);

  const memberGeo = keep(new THREE.CylinderGeometry(0.022, 0.022, 1, 5, 1));
  const truss = new THREE.InstancedMesh(memberGeo, trussMat, trussTransforms.length);
  trussTransforms.forEach((m, i) => truss.setMatrixAt(i, m));
  truss.castShadow = opts.quality === 'high';
  group.add(truss);

  // Tower bases
  const baseGeo = keep(new THREE.BoxGeometry(1.1, 0.08, 1.1));
  [[-tx, zf], [tx, zf], [-tx, zb], [tx, zb]].forEach(([x, z]) => {
    const b = new THREE.Mesh(baseGeo, trussMat);
    b.position.set(x, 0.04, z);
    group.add(b);
  });

  // Curved fabric roof
  const roofGeo = keep(new THREE.PlaneGeometry(29, 8.4, 24, 6));
  const rp = roofGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < rp.count; i++) {
    const x = rp.getX(i);
    rp.setZ(i, Math.cos((x / 14.5) * Math.PI * 0.5) * 1.3);
  }
  roofGeo.computeVertexNormals();
  const roofMat = keep(new THREE.MeshStandardMaterial({ color: '#f4efe8', roughness: 0.85, side: THREE.DoubleSide }));
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.rotation.x = -Math.PI / 2;
  roof.position.set(0, trussH + 0.35, -21.8);
  roof.castShadow = true;
  group.add(roof);

  /* ---------------- LED screens ---------------- */
  const led = createLedCanvas();
  keep(led.texture);
  const screenMat = keep(new THREE.MeshBasicMaterial({ map: led.texture, toneMapped: false }));
  const frameMat = keep(new THREE.MeshStandardMaterial({ color: '#0c0b10', roughness: 0.5, metalness: 0.4 }));
  const mainScreen = new THREE.Mesh(keep(new THREE.PlaneGeometry(13.4, 5.86)), screenMat);
  mainScreen.position.set(0, STAGE_HEIGHT + 4.1, -24.75);
  const mainFrame = new THREE.Mesh(keep(new THREE.BoxGeometry(13.9, 6.3, 0.25)), frameMat);
  mainFrame.position.set(0, STAGE_HEIGHT + 4.1, -24.92);
  group.add(mainFrame, mainScreen);

  const sideGeo = keep(new THREE.PlaneGeometry(3.3, 5.4));
  const sideFrameGeo = keep(new THREE.BoxGeometry(3.6, 5.7, 0.2));
  [-1, 1].forEach((s) => {
    const sideMat = keep(new THREE.MeshBasicMaterial({ map: led.sideTexture, toneMapped: false }));
    const scr = new THREE.Mesh(sideGeo, sideMat);
    scr.position.set(s * 9.55, STAGE_HEIGHT + 4.2, -24.0);
    scr.rotation.y = -s * 0.32;
    const fr = new THREE.Mesh(sideFrameGeo, frameMat);
    fr.position.copy(scr.position);
    fr.rotation.y = scr.rotation.y;
    fr.translateZ(-0.12);
    group.add(fr, scr);
  });
  keep(led.sideTexture);

  /* ---------------- Speakers ---------------- */
  const cabGeo = keep(new THREE.BoxGeometry(1.15, 0.36, 0.75));
  [-1, 1].forEach((s) => {
    const array = new THREE.Group();
    for (let i = 0; i < 9; i++) {
      const cab = new THREE.Mesh(cabGeo, speakerMat);
      cab.position.y = -i * 0.38;
      cab.rotation.x = i * 0.035;
      cab.castShadow = true;
      array.add(cab);
    }
    array.position.set(s * 12.1, trussH - 0.6, -17.6);
    array.rotation.y = -s * 0.22;
    group.add(array);
    // ground subs
    for (let k = 0; k < 2; k++) {
      const sub = new THREE.Mesh(keep(new THREE.BoxGeometry(1.2, 0.75, 0.9)), speakerMat);
      sub.position.set(s * (11.5 - k * 1.3), 0.375, -17.3);
      sub.castShadow = true;
      group.add(sub);
    }
  });

  /* ---------------- Moving head beams ---------------- */
  const beamTex = keep(createBeamTexture());
  const beamGeo = keep(new THREE.CylinderGeometry(0.09, 1.3, 14, 28, 1, true));
  beamGeo.translate(0, -7, 0);
  const fixtureGeo = keep(new THREE.BoxGeometry(0.32, 0.42, 0.32));
  const beams: Array<{ pivot: THREE.Group; mat: THREE.MeshBasicMaterial; glow: THREE.Sprite; phase: number; side: number; color: THREE.Color }> = [];
  const beamCount = opts.quality === 'high' ? 10 : 6;
  for (let i = 0; i < beamCount; i++) {
    const x = -11 + (22 * i) / (beamCount - 1);
    const pivot = new THREE.Group();
    pivot.position.set(x, trussH - 0.5, zf);
    const fixture = new THREE.Mesh(fixtureGeo, speakerMat);
    fixture.position.y = 0.15;
    pivot.add(fixture);
    const color = new THREE.Color(PALETTE[i % PALETTE.length]);
    const mat = keep(
      new THREE.MeshBasicMaterial({
        color,
        alphaMap: beamTex,
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
        toneMapped: false,
        fog: false,
      }),
    );
    const beam = new THREE.Mesh(beamGeo, mat);
    pivot.add(beam);
    const spriteMat = keep(
      new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
    );
    const glow = new THREE.Sprite(spriteMat);
    glow.scale.setScalar(1.1);
    glow.position.y = -0.1;
    pivot.add(glow);
    group.add(pivot);
    beams.push({ pivot, mat, glow, phase: rnd() * Math.PI * 2, side: x < 0 ? -1 : 1, color });
  }

  /* ---------------- Marigold garlands ---------------- */
  const flowerPositions: THREE.Vector3[] = [];
  const flowerColors: THREE.Color[] = [];
  const marigold = [new THREE.Color('#ff8a00'), new THREE.Color('#ffb703'), new THREE.Color('#ff6d00')];
  const addSwag = (a: THREE.Vector3, b: THREE.Vector3, sag: number, spacing = 0.13) => {
    const n = Math.max(2, Math.round(a.distanceTo(b) / spacing));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const p = a.clone().lerp(b, t);
      p.y -= Math.sin(t * Math.PI) * sag;
      flowerPositions.push(p);
      flowerColors.push(i % 9 === 0 ? new THREE.Color('#fff4e6') : i % 7 === 0 ? new THREE.Color('#ff3e7f') : marigold[i % 3]);
    }
  };
  const addStrand = (top: THREE.Vector3, len: number) => {
    const n = Math.round(len / 0.12);
    for (let i = 0; i < n; i++) {
      flowerPositions.push(top.clone().add(new THREE.Vector3(0, -i * 0.12, 0)));
      flowerColors.push(i % 5 === 4 ? new THREE.Color('#ff3e7f') : marigold[i % 2]);
    }
  };
  // Swags along the front truss
  for (let i = 0; i < 6; i++) {
    const x0 = -13.2 + i * 4.4;
    addSwag(new THREE.Vector3(x0, trussH - 0.35, zf + 0.3), new THREE.Vector3(x0 + 4.4, trussH - 0.35, zf + 0.3), 0.9);
  }
  // Hanging toran strands in front of screen
  for (let x = -6.4; x <= 6.41; x += 0.8) {
    addStrand(new THREE.Vector3(x, trussH - 0.4, -24.3), 1.4 + Math.abs(Math.sin(x * 1.3)) * 0.9);
  }
  // Stage lip swags
  for (let i = 0; i < 5; i++) {
    const x0 = -12.5 + i * 5;
    addSwag(new THREE.Vector3(x0, STAGE_HEIGHT - 0.02, -17.93), new THREE.Vector3(x0 + 5, STAGE_HEIGHT - 0.02, -17.93), 0.42);
  }
  const flowerGeo = keep(new THREE.IcosahedronGeometry(0.075, 1));
  const flowerMat = keep(new THREE.MeshStandardMaterial({ roughness: 0.85, emissive: '#331100', emissiveIntensity: 0.4 }));
  const flowers = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerPositions.length);
  const _mm = new THREE.Matrix4();
  flowerPositions.forEach((p, i) => {
    _mm.makeTranslation(p.x, p.y, p.z);
    flowers.setMatrixAt(i, _mm);
    flowers.setColorAt(i, flowerColors[i]);
  });
  group.add(flowers);

  /* ---------------- Main Ramp ---------------- */
  const shape = new THREE.Shape();
  RAMP_OUTLINE.forEach(([x, z], i) => (i === 0 ? shape.moveTo(x, -z) : shape.lineTo(x, -z)));
  shape.closePath();
  const rampGeo = keep(new THREE.ExtrudeGeometry(shape, { depth: RAMP_HEIGHT, bevelEnabled: false }));
  rampGeo.rotateX(-Math.PI / 2);
  const ramp = new THREE.Mesh(rampGeo, [blackGloss, deckSide]);
  ramp.receiveShadow = true;
  ramp.castShadow = true;
  group.add(ramp);

  // LED edge strip around the ramp top + base
  const edgeParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < RAMP_OUTLINE.length; i++) {
    const [x0, z0] = RAMP_OUTLINE[i];
    const [x1, z1] = RAMP_OUTLINE[(i + 1) % RAMP_OUTLINE.length];
    if (i === 0) continue; // edge against the stage
    const len = Math.hypot(x1 - x0, z1 - z0);
    [RAMP_HEIGHT + 0.01, 0.06].forEach((y) => {
      const g = new THREE.BoxGeometry(len, 0.035, 0.035);
      g.rotateY(-Math.atan2(z1 - z0, x1 - x0));
      g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
      edgeParts.push(g);
    });
  }
  const edgeGeo = keep(mergeGeometries(edgeParts)!);
  edgeParts.forEach((g) => g.dispose());
  group.add(new THREE.Mesh(edgeGeo, rampEdgeMat));

  // Performer platform ring
  const ringMat = keep(new THREE.MeshBasicMaterial({ color: '#ffcc4d', toneMapped: false }));
  const ring = new THREE.Mesh(keep(new THREE.TorusGeometry(1.35, 0.035, 8, 64)), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, RAMP_HEIGHT + 0.02, MAIN_RAMP_SINGER_POS[2]);
  group.add(ring);
  // Rangoli disc
  const rangoli = new THREE.Mesh(
    keep(new THREE.CircleGeometry(1.3, 64)),
    keep(new THREE.MeshBasicMaterial({ map: keep(createRangoliTexture()), transparent: true, toneMapped: false, opacity: 0.85 })),
  );
  rangoli.rotation.x = -Math.PI / 2;
  rangoli.position.set(0, RAMP_HEIGHT + 0.012, MAIN_RAMP_SINGER_POS[2]);
  group.add(rangoli);

  /* ---------------- Diyas along ramp ---------------- */
  const diyaPos: THREE.Vector3[] = [];
  for (let z = -17.6; z <= 2.2; z += 1.1) {
    if (z > -11.6 && z < -4.8) continue;
    diyaPos.push(new THREE.Vector3(-1.52, RAMP_HEIGHT, z), new THREE.Vector3(1.52, RAMP_HEIGHT, z));
  }
  for (let z = -9.8; z <= -6.6; z += 1.0) {
    diyaPos.push(new THREE.Vector3(-2.95, RAMP_HEIGHT, z), new THREE.Vector3(2.95, RAMP_HEIGHT, z));
  }
  const bowlGeo = keep(new THREE.SphereGeometry(0.09, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2));
  const bowlMat = keep(new THREE.MeshStandardMaterial({ color: '#b5582a', roughness: 0.8 }));
  const flameGeo = keep(new THREE.ConeGeometry(0.035, 0.12, 8));
  const flameMat = keep(new THREE.MeshBasicMaterial({ color: '#ffb347', toneMapped: false }));
  const bowls = new THREE.InstancedMesh(bowlGeo, bowlMat, diyaPos.length);
  const flames = new THREE.InstancedMesh(flameGeo, flameMat, diyaPos.length);
  diyaPos.forEach((p, i) => {
    _mm.makeTranslation(p.x, p.y + 0.09, p.z);
    bowls.setMatrixAt(i, _mm);
    _mm.makeTranslation(p.x, p.y + 0.16, p.z);
    flames.setMatrixAt(i, _mm);
  });
  group.add(bowls, flames);

  /* ---------------- Singer & band ---------------- */
  const singer = createStandingPerformer({ kurta: '#fff3e0', accent: '#ff3e9a', skin: '#b5815c' });
  singer.position.set(MAIN_RAMP_SINGER_POS[0], RAMP_HEIGHT, MAIN_RAMP_SINGER_POS[2]);
  group.add(singer);
  const micStand = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.015, 0.015, 1.5, 8)), trussMat);
  micStand.position.set(0, RAMP_HEIGHT + 0.75, MAIN_RAMP_SINGER_POS[2] + 0.45);
  group.add(micStand);

  const band = [
    { x: -4.2, kurta: '#ffb703', accent: '#7c5cff' },
    { x: 4.2, kurta: '#00b8a9', accent: '#ff9f1c' },
    { x: -7.0, kurta: '#ff3e9a', accent: '#ffd23f' },
  ].map((b) => {
    const p = createStandingPerformer({ kurta: b.kurta, accent: b.accent, skin: '#a8724f' });
    p.position.set(b.x, STAGE_HEIGHT + 0.35, -22.6);
    group.add(p);
    return p;
  });
  const bandRiser = new THREE.Mesh(keep(new THREE.BoxGeometry(18, 0.35, 3.2)), blackGloss);
  bandRiser.position.set(0, STAGE_HEIGHT + 0.175, -22.8);
  bandRiser.receiveShadow = true;
  group.add(bandRiser);

  // Drum kit (Gen Z bhajan rock!)
  const drumShell = keep(new THREE.MeshStandardMaterial({ color: '#c2185b', roughness: 0.3, metalness: 0.5 }));
  const chrome = keep(new THREE.MeshStandardMaterial({ color: '#e5e5e5', roughness: 0.15, metalness: 1 }));
  const brass = keep(new THREE.MeshStandardMaterial({ color: '#d4a017', roughness: 0.25, metalness: 1 }));
  const kit = new THREE.Group();
  const kick = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.42, 0.42, 0.45, 24)), drumShell);
  kick.rotation.x = Math.PI / 2;
  kick.position.y = 0.42;
  kit.add(kick);
  [[-0.35, 0.95, 0.1], [0.35, 0.95, 0.1], [0.65, 0.55, -0.2]].forEach(([x, y, z]) => {
    const tom = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.2, 0.2, 0.22, 20)), drumShell);
    tom.position.set(x, y, z);
    tom.rotation.x = 0.3;
    kit.add(tom);
  });
  const cymGeo = keep(new THREE.CylinderGeometry(0.32, 0.32, 0.01, 24));
  [[-0.8, 1.45], [0.9, 1.55]].forEach(([x, y]) => {
    const c = new THREE.Mesh(cymGeo, brass);
    c.position.set(x, y, 0);
    c.rotation.z = x < 0 ? 0.2 : -0.2;
    const stand = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.012, 0.012, y, 6)), chrome);
    stand.position.set(x, y / 2, 0);
    kit.add(c, stand);
  });
  kit.position.set(0, STAGE_HEIGHT + 0.35, -23.4);
  group.add(kit);
  // Harmonium for the keys player
  const harmonium = new THREE.Mesh(keep(new THREE.BoxGeometry(0.75, 0.3, 0.45)), keep(new THREE.MeshStandardMaterial({ color: '#6b3a1f', roughness: 0.5 })));
  harmonium.position.set(4.2, STAGE_HEIGHT + 1.25, -22.15);
  group.add(harmonium);

  /* ---------------- Stage lighting ---------------- */
  const singerSpot = new THREE.SpotLight('#ffd27a', 60, 30, Math.PI / 9, 0.5, 1.2);
  singerSpot.position.set(0, trussH, -15);
  singerSpot.target.position.set(...MAIN_RAMP_SINGER_POS);
  if (opts.quality === 'high') {
    singerSpot.castShadow = true;
    singerSpot.shadow.mapSize.set(1024, 1024);
    singerSpot.shadow.bias = -0.0004;
  }
  group.add(singerSpot, singerSpot.target);

  const stageWash = new THREE.SpotLight('#ff7a59', 80, 34, Math.PI / 4.5, 0.6, 1.1);
  stageWash.position.set(0, trussH - 0.5, -14);
  stageWash.target.position.set(0, STAGE_HEIGHT, -22);
  group.add(stageWash, stageWash.target);

  const washL = new THREE.PointLight('#7c5cff', 30, 22, 1.4);
  washL.position.set(-9, 7, -19);
  const washR = new THREE.PointLight('#00d1c1', 30, 22, 1.4);
  washR.position.set(9, 7, -19);
  group.add(washL, washR);

  /* ---------------- Update loop ---------------- */
  const _c = new THREE.Color();
  let lastLed = 0;
  const update = (t: number, dt: number, audio: AudioFrame, night: number) => {
    const energy = audio.playing ? audio.level : 0.35 + Math.sin(t * 1.3) * 0.1;
    const beat = audio.playing ? audio.beat : Math.max(0, Math.sin(t * Math.PI * 1.6)) ** 8 * 0.6;

    // LED screens ~24fps
    if (t - lastLed > 1 / 24) {
      lastLed = t;
      led.draw(t, energy, beat, audio.bass, night);
    }
    const screenBoost = 0.55 + night * 0.5 + beat * 0.15;
    screenMat.color.setScalar(screenBoost);

    // Beams sweep; visible mostly after sunset
    const beamBase = 0.03 + night * 0.16;
    beams.forEach((b, i) => {
      const sweep = Math.sin(t * 0.55 + b.phase) * 0.55;
      const tilt = 0.45 + Math.sin(t * 0.38 + b.phase * 1.7) * 0.28;
      b.pivot.rotation.set(-tilt, 0, sweep * b.side * -1 + (i % 2 ? 0.15 : -0.15));
      const hueShift = (t * 0.05 + i * 0.13) % 1;
      _c.copy(b.color).offsetHSL(hueShift * 0.15, 0, 0);
      b.mat.color.copy(_c);
      b.mat.opacity = beamBase * (0.75 + beat * 0.9);
      (b.glow.material as THREE.SpriteMaterial).opacity = 0.35 + night * 0.6;
    });

    // Fascia + ramp edges colour cycle
    const hue = (t * 0.04) % 1;
    ledStripMat.color.setHSL(hue, 0.95, 0.45 + beat * 0.15);
    rampEdgeMat.color.setHSL((0.1 + Math.sin(t * 0.3) * 0.06 + 1) % 1, 1, 0.45 + night * 0.12 + beat * 0.12);
    ringMat.color.setHSL(0.12, 1, 0.48 + beat * 0.2);

    // Singer & band groove
    singer.rotation.y = Math.sin(t * 0.7) * 0.5;
    singer.position.y = RAMP_HEIGHT + Math.abs(Math.sin(t * Math.PI * 1.6)) * 0.02 * (0.5 + energy);
    const la = singer.userData.leftArm as THREE.Group;
    la.rotation.z = 0.25 + Math.max(0, Math.sin(t * 0.9)) * 1.6;
    band.forEach((p, i) => {
      p.rotation.y = Math.sin(t * 1.1 + i) * 0.18;
      p.position.y = STAGE_HEIGHT + 0.35 + Math.abs(Math.sin(t * Math.PI * 1.6 + i)) * 0.03;
    });

    // Diya flicker
    for (let i = 0; i < diyaPos.length; i++) {
      const p = diyaPos[i];
      const f = 0.85 + Math.sin(t * 13 + i * 2.1) * 0.12 + Math.sin(t * 7.3 + i) * 0.08;
      _mm.makeScale(1, f, 1).setPosition(p.x, p.y + 0.16, p.z);
      flames.setMatrixAt(i, _mm);
    }
    flames.instanceMatrix.needsUpdate = true;

    // Lights
    singerSpot.intensity = 30 + night * 70 + beat * 25;
    stageWash.intensity = 20 + night * 90;
    stageWash.color.setHSL((0.03 + t * 0.02) % 1, 0.9, 0.6);
    washL.intensity = 8 + night * 40 * (0.7 + beat * 0.6);
    washR.intensity = 8 + night * 40 * (0.7 + beat * 0.6);
    flowerMat.emissiveIntensity = 0.25 + night * 0.35;
    void dt;
  };

  return {
    group,
    update,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

/* ------------------------------------------------------------------ */
/* LED screen content                                                  */
/* ------------------------------------------------------------------ */
function createLedCanvas() {
  const W = 1024;
  const H = 448;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;

  const sc = document.createElement('canvas');
  sc.width = 256;
  sc.height = 420;
  const sctx = sc.getContext('2d')!;
  const sideTexture = new THREE.CanvasTexture(sc);
  sideTexture.colorSpace = THREE.SRGBColorSpace;

  const bars = new Array(48).fill(0);

  const draw = (t: number, energy: number, beat: number, bass: number, night: number) => {
    // Background: flowing saffron → rani pink → indigo
    const g = ctx.createLinearGradient(0, 0, W, H);
    const hA = (20 + Math.sin(t * 0.2) * 20 + 360) % 360;
    const hB = (330 + Math.sin(t * 0.17) * 25 + 360) % 360;
    g.addColorStop(0, `hsl(${hA}, 95%, ${42 + beat * 8}%)`);
    g.addColorStop(0.55, `hsl(${hB}, 90%, ${38 + beat * 6}%)`);
    g.addColorStop(1, `hsl(${(hB + 60) % 360}, 80%, ${18 + night * 6}%)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // Rotating mandala
    ctx.save();
    ctx.translate(W / 2, H / 2);
    const rings = [
      { n: 16, r: 190, len: 70, w: 22, a: 0.18 },
      { n: 12, r: 135, len: 60, w: 26, a: 0.26 },
      { n: 8, r: 85, len: 48, w: 28, a: 0.34 },
    ];
    rings.forEach((ring, ri) => {
      ctx.save();
      ctx.rotate(t * (ri % 2 ? -0.18 : 0.12) + beat * 0.05);
      for (let i = 0; i < ring.n; i++) {
        ctx.rotate((Math.PI * 2) / ring.n);
        ctx.beginPath();
        ctx.ellipse(0, -ring.r * (1 + beat * 0.04), ring.w, ring.len, 0, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, ${220 - ri * 30}, ${120 + ri * 40}, ${ring.a})`;
        ctx.fill();
      }
      ctx.restore();
    });
    ctx.beginPath();
    ctx.arc(0, 0, 46 + bass * 14, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,240,200,0.35)';
    ctx.fill();
    ctx.restore();

    // Title
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 18;
    ctx.font = 'italic 700 92px "Fraunces", Georgia, serif';
    ctx.fillStyle = '#fff6e0';
    ctx.fillText('Bhajan', W / 2, H / 2 - 40);
    ctx.font = '800 84px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#ffd23f';
    ctx.fillText('REPOST', W / 2, H / 2 + 46);
    ctx.shadowBlur = 0;

    // Equaliser bars
    const n = bars.length;
    const bw = W / n;
    for (let i = 0; i < n; i++) {
      const target =
        (0.15 + energy * 0.85) *
        (0.4 + 0.6 * Math.abs(Math.sin(t * (2 + (i % 7) * 0.6) + i * 0.7))) *
        (1 - Math.abs(i - n / 2) / n);
      bars[i] += (target - bars[i]) * 0.35;
      const h = bars[i] * 120;
      ctx.fillStyle = `hsla(${(i * 8 + t * 40) % 360}, 100%, 70%, 0.85)`;
      ctx.fillRect(i * bw + 2, H - h, bw - 4, h);
    }
    texture.needsUpdate = true;

    // Side screens: vertical light ribbons + "LIVE"
    const sg = sctx.createLinearGradient(0, 0, 0, 420);
    sg.addColorStop(0, `hsl(${(hB + 40) % 360}, 90%, 30%)`);
    sg.addColorStop(1, `hsl(${hA}, 95%, 48%)`);
    sctx.fillStyle = sg;
    sctx.fillRect(0, 0, 256, 420);
    for (let i = 0; i < 6; i++) {
      const y = ((t * 90 + i * 70) % 490) - 70;
      sctx.fillStyle = `rgba(255,255,255,${0.08 + beat * 0.1})`;
      sctx.fillRect(0, y, 256, 18);
    }
    sctx.textAlign = 'center';
    sctx.font = '800 46px "Plus Jakarta Sans", system-ui, sans-serif';
    sctx.fillStyle = '#fff';
    sctx.fillText('LIVE', 128, 200);
    sctx.font = '600 22px "Plus Jakarta Sans", system-ui, sans-serif';
    sctx.fillStyle = 'rgba(255,255,255,0.8)';
    sctx.fillText('KIRTAN · ROCK', 128, 240);
    sideTexture.needsUpdate = true;
  };

  draw(0, 0.4, 0, 0, 0);
  return { texture, sideTexture, draw };
}

function createRangoliTexture() {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.translate(s / 2, s / 2);
  const cols = ['#ff3e9a', '#ff9f1c', '#ffd23f', '#00d1c1', '#7c5cff'];
  for (let ring = 5; ring >= 1; ring--) {
    const n = ring * 6;
    for (let i = 0; i < n; i++) {
      ctx.save();
      ctx.rotate((i / n) * Math.PI * 2);
      ctx.beginPath();
      ctx.ellipse(0, -ring * 42, 14 + ring * 2, 30, 0, 0, Math.PI * 2);
      ctx.fillStyle = cols[ring % cols.length];
      ctx.globalAlpha = 0.85;
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fillStyle = '#fff3d6';
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
