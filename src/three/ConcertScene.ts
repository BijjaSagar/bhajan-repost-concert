import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AISLE, chairs, FIRST_SOFA_Z, GOLD_END, SIDE, SILVER_END, SILVER_START, sofas } from './plan';
import { setDetail, audience, chairGeo, performer, rod, sofaGeo, type Instrument } from './people';
import { createLed, drawPattern } from './led';

export type View = 'lawn' | 'gold' | 'silver' | 'plan';
export interface Audio { level: number; beat: number; playing: boolean }

const DECK = 1.5;
const TRUSS_W = 9.6;
const TRUSS_H = 7.6;
const rng = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export class ConcertScene {
  private r: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(40, 1, 0.1, 400);
  private led = createLed();
  private clock = 0;
  private last = 0;
  private raf = 0;
  private visible = true;
  private still: boolean;
  private low: boolean;
  private view: View = 'lawn';
  private pos = new THREE.Vector3();
  private look = new THREE.Vector3();
  private goalPos = new THREE.Vector3();
  private goalLook = new THREE.Vector3();
  private yaw = 0; private pitch = 0; private yawGoal = 0; private pitchGoal = 0;
  private beams: { pivot: THREE.Object3D; mat: THREE.MeshBasicMaterial; ph: number }[] = [];
  private band: { m: THREE.Mesh; y: number; ph: number }[] = [];
  private crowdTime = { value: 0 };
  private zoneMats: Record<'gold' | 'silver', THREE.MeshBasicMaterial>;
  private lights: THREE.PointLight[] = [];
  private stop: (() => void)[] = [];
  private lastLed = -1;
  private hide = 0;
  private back: THREE.InstancedMesh[] = [];
  audio: (() => Audio) | null = null;
  onFrame: (() => void) | null = null;

  constructor(private host: HTMLElement) {
    const coarse = matchMedia('(pointer: coarse)').matches;
    this.low = coarse || innerWidth < 800;
    this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: location.search.includes('shot') });
    this.r.toneMapping = THREE.ACESFilmicToneMapping;
    this.r.toneMappingExposure = 1.15;
    this.r.setPixelRatio(Math.min(devicePixelRatio, this.low ? 1.6 : 2));
    host.appendChild(this.r.domElement);
    this.zoneMats = { gold: this.zoneMat('#ffce39'), silver: this.zoneMat('#23c8e4') };
    this.sky(); this.ground(); this.stage(); this.musicians(); this.seating(); this.trees(); this.festoon();
    this.resize();
    this.setView('lawn', true);
    this.events();
    this.frame(performance.now());
  }

  /* ---------------------------------------------------------------- */
  private zoneMat(color: string) { return new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }); }

  private sky() {
    this.scene.fog = new THREE.Fog('#2a1650', 70, 190);
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww; }',
      fragmentShader: `varying vec3 d;
        float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);} 
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        void main(){ vec3 v=normalize(d); float y=max(v.y,0.);
          vec3 navy=vec3(.012,.022,.115), pur=vec3(.105,.035,.24), vio=vec3(.42,.13,.42), org=vec3(1.,.33,.1);
          vec3 c=mix(org,vio,smoothstep(0.,.1,y)); c=mix(c,pur,smoothstep(.07,.26,y)); c=mix(c,navy,smoothstep(.22,.62,y));
          vec2 q=v.xz/(y+.12); float cl=n(q*vec2(.8,2.6))*.6+n(q*vec2(1.9,6.))*.4;
          c+=vec3(.75,.24,.26)*smoothstep(.5,.85,cl)*smoothstep(.02,.1,y)*(1.-smoothstep(.14,.36,y))*.6;
          float s=step(.9972,h(floor(v.xy*vec2(330.,330.)+v.z*90.)))*smoothstep(.28,.5,y); c+=s*.75;
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), m);
    dome.frustumCulled = false; dome.renderOrder = -1;
    this.scene.add(dome, new THREE.HemisphereLight('#a88be8', '#3a2b3c', 1.35));
    const dusk = new THREE.DirectionalLight('#ff9a63', 0.9); dusk.position.set(-30, 14, -30);
    const fill = new THREE.DirectionalLight('#8f9bff', 0.75); fill.position.set(20, 30, 40);
    this.scene.add(dusk, fill);
  }

  private ground() {
    const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d')!; const R = rng(3);
    x.fillStyle = '#4d6b3a'; x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) { x.strokeStyle = `hsla(${80 + R() * 40},${25 + R() * 25}%,${22 + R() * 26}%,.7)`; const a = R() * 512, b = R() * 512; x.beginPath(); x.moveTo(a, b); x.lineTo(a + R() * 4 - 2, b - 4 - R() * 6); x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(70, 70); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshStandardMaterial({ map: t, roughness: 1 }));
    lawn.rotation.x = -Math.PI / 2; lawn.position.z = 20; this.scene.add(lawn);
    const flat = (w: number, d: number, z: number, y: number, m: THREE.Material, px = 0) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); p.rotation.x = -Math.PI / 2; p.position.set(px, y, z); this.scene.add(p); return p; };
    flat(AISLE * 2 - 0.3, SILVER_END - 1.5, (SILVER_END + 1.5) / 2, 0.02, new THREE.MeshStandardMaterial({ color: '#431c5e', roughness: 1 }));
    for (const [k, a, b] of [['gold', FIRST_SOFA_Z - 0.8, GOLD_END + 0.1], ['silver', SILVER_START, SILVER_END]] as const)
      for (const s of [-1, 1]) {
        flat(SIDE - AISLE, b - a, (a + b) / 2, 0.015, new THREE.MeshStandardMaterial({ color: k === 'gold' ? '#4a3340' : '#33405c', roughness: 1 }), s * (AISLE + SIDE) / 2);
        const m = this.zoneMats[k];
        const e = (w: number, d: number, x: number, z: number) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d), m); q.position.set(x, 0.05, z); this.scene.add(q); };
        const mid = s * (AISLE + SIDE) / 2, wd = SIDE - AISLE;
        e(wd, 0.09, mid, a); e(wd, 0.09, mid, b); e(0.09, b - a, s * AISLE, (a + b) / 2); e(0.09, b - a, s * SIDE, (a + b) / 2);
      }
  }

  private stage() {
    const g = new THREE.Group(); this.scene.add(g);
    const std = (color: string, rough = 0.6, metal = 0.1) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
    const box = (w: number, h: number, d: number, m: THREE.Material | THREE.Material[], x: number, y: number, z: number) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; };
    // deck with the event's own pattern along the front
    const c = document.createElement('canvas'); c.width = 2048; c.height = 128; const x = c.getContext('2d')!; x.fillStyle = '#0a1147'; x.fillRect(0, 0, 2048, 128);
    for (let i = 0; i < 16; i++) drawPattern(x, i * 128, 0, 128, i);
    const strip = new THREE.CanvasTexture(c); strip.colorSpace = THREE.SRGBColorSpace; strip.anisotropy = 8;
    box(17.4, DECK, 9, std('#141026', 0.45), 0, DECK / 2, -4.5);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(17.4, 1.09), new THREE.MeshBasicMaterial({ map: strip, color: '#d9d9e6' })); f.position.set(0, DECK - 0.62, 0.02); g.add(f);
    box(9, 0.35, 2.4, std('#231440', 0.5), 0, DECK + 0.175, -5.4);
    for (let i = 0; i < 3; i++) box(2.2, 0.36, 0.4, std('#1b1433'), 0, 0.18 + i * 0.36, 1.1 - i * 0.4);

    // truss
    const bars: THREE.BufferGeometry[] = [];
    const truss = (a: [number, number, number], b: [number, number, number], s = 0.2) => {
      const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), dir = B.clone().sub(A), L = dir.length(); dir.normalize();
      const u = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 0, 1)).normalize().multiplyScalar(s), v = new THREE.Vector3(0, 0, s);
      const k = [u.clone().add(v), u.clone().sub(v), u.clone().negate().sub(v), u.clone().negate().add(v)];
      const arr = (p: THREE.Vector3) => p.toArray() as [number, number, number];
      k.forEach((o) => bars.push(rod(arr(A.clone().add(o)), arr(B.clone().add(o)), 0.032, '#c9cfe4', 0.032, 5)));
      const n = Math.round(L / 0.62);
      for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) {
        const p = A.clone().addScaledVector(dir, (i / n) * L).add(k[(j + (i % 2)) % 4]), q = A.clone().addScaledVector(dir, ((i + 1) / n) * L).add(k[(j + 1 - (i % 2)) % 4]);
        bars.push(rod(arr(p), arr(q), 0.018, '#aeb6d2', 0.018, 4));
      }
    };
    for (const z of [0.1, -8.6]) {
      for (const s of [-1, 1]) { truss([s * TRUSS_W, 0, z], [s * TRUSS_W, TRUSS_H, z], 0.24); truss([s * TRUSS_W, TRUSS_H, z], [0, TRUSS_H + 2.1, z]); }
      truss([-TRUSS_W, TRUSS_H, z], [TRUSS_W, TRUSS_H, z]);
    }
    truss([0, TRUSS_H, 0.1], [0, TRUSS_H + 2.1, 0.1], 0.13);
    for (const s of [-1, 1]) truss([s * 4.8, TRUSS_H, 0.1], [s * 4.8, TRUSS_H + 1.05, 0.1], 0.13);
    g.add(new THREE.Mesh(mergeGeometries(bars)!, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.4 })));
    const roof = std('#1d1640', 0.9); roof.side = THREE.DoubleSide;
    const W = TRUSS_W + 0.6, e = TRUSS_H + 0.2, t2 = TRUSS_H + 2.45, zf = 0.7, zb = -9.2, rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.Float32BufferAttribute([-W, e, zf, 0, t2, zf, 0, t2, zb, -W, e, zf, 0, t2, zb, -W, e, zb, W, e, zf, 0, t2, zb, 0, t2, zf, W, e, zf, W, e, zb, 0, t2, zb], 3));
    rg.computeVertexNormals(); g.add(new THREE.Mesh(rg, roof));
    box(TRUSS_W * 2, TRUSS_H, 0.1, std('#0b0a1e', 1), 0, TRUSS_H / 2, -8.8);

    // LED wall: 20x10 ft centre, 4x4 ft wings, 10x20 ft uprights (scaled to read on a phone)
    const frame = std('#0a0818', 0.6), screen = (t: THREE.Texture) => new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
    const put = (w: number, h: number, m: THREE.Material, px: number, py: number, pz: number, ry = 0) => { const q = new THREE.Group(); q.add(new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, h + 0.16, 0.18), frame)); const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.z = 0.1; q.add(p); q.position.set(px, py, pz); q.rotation.y = ry; g.add(q); };
    put(8.4, 4.2, screen(this.led.main), 0, DECK + 3.35, -8);
    const tile = screen(this.led.tile), tall = screen(this.led.tall);
    for (const s of [-1, 1]) { put(1.45, 1.45, tile, s * 5.25, DECK + 4.55, -7.7, -s * 0.2); put(1.45, 1.45, tile, s * 5.25, DECK + 2.55, -7.7, -s * 0.2); put(2.4, 4.9, tall, s * 7.6, DECK + 3.1, -6.9, -s * 0.34); }

    // speakers
    const sp: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const b = new THREE.BoxGeometry(1, 0.33, 0.6); b.rotateX(i * 0.04); b.translate(s * (TRUSS_W + 1.1), TRUSS_H - 0.7 - i * 0.35, 0.5 - i * 0.012 * i); sp.push(b); }
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const b = new THREE.BoxGeometry(1.1, 0.8, 0.9); b.translate(s * (7.4 - i * 1.3), 0.4, 0.8); sp.push(b); }
    g.add(new THREE.Mesh(mergeGeometries(sp)!, std('#17152b', 0.7)));
    for (const s of [-1, 1]) truss([s * (TRUSS_W + 1.1), 0, -0.1], [s * (TRUSS_W + 1.1), TRUSS_H, -0.1], 0.14);

    // lamps + beams
    const glow = this.glow(); const cols = ['#ffce39', '#8c51ad', '#ff863f', '#23c8e4'];
    const beamGeo = new THREE.CylinderGeometry(0.07, 1.15, 13, 20, 1, true); beamGeo.translate(0, -6.5, 0);
    const bc = document.createElement('canvas'); bc.width = 1; bc.height = 128; const bx = bc.getContext('2d')!; const bg = bx.createLinearGradient(0, 0, 0, 128); bg.addColorStop(0, '#fff'); bg.addColorStop(0.35, '#555'); bg.addColorStop(1, '#000'); bx.fillStyle = bg; bx.fillRect(0, 0, 1, 128);
    const alpha = new THREE.CanvasTexture(bc);
    const N = this.low ? 8 : 12;
    for (let i = 0; i < N; i++) {
      const px = -8.4 + (16.8 * i) / (N - 1), col = cols[i % 4];
      const mat = new THREE.MeshBasicMaterial({ color: col === '#8c51ad' ? '#a35cff' : col, alphaMap: alpha, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false });
      const pivot = new THREE.Object3D(); pivot.position.set(px, TRUSS_H - 0.3, 0); pivot.add(new THREE.Mesh(beamGeo, mat));
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: '#ffe2a6', blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); s.scale.setScalar(1.5); s.position.set(px, TRUSS_H - 0.35, 0.35);
      g.add(pivot, s); this.beams.push({ pivot, mat, ph: i * 1.7 });
    }
    for (const [px, py, pz, col, i] of [[0, 6, 1.5, '#ffcf8a', 90], [-6, 5, -3, '#a35cff', 70], [6, 5, -3, '#ff863f', 70], [0, 4.5, 8, '#c48bff', 60]] as const) { const l = new THREE.PointLight(col, i, 30, 1.6); l.position.set(px, py, pz); l.userData.i = i; this.lights.push(l); g.add(l); }
  }

  private glow() {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!; const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, '#fff'); g.addColorStop(0.22, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }

  private musicians() {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
    const R = DECK + 0.35;
    const list: [Instrument, number, number, number, string][] = [
      ['vocal', 0, DECK, -1.6, '#ff863f'], ['harmonium', -1.7, DECK, -2.4, '#8c51ad'], ['pakhawaj', 1.7, DECK, -2.4, '#ffce39'],
      ['taal', -3.3, DECK, -2.9, '#23c8e4'], ['taal', 3.3, DECK, -2.9, '#ff863f'], ['guitar', -5.2, DECK, -2.6, '#ffce39'], ['keys', 5.3, DECK, -3, '#8c51ad'],
      ['taal', -2.6, R, -5.2, '#ff863f'], ['pakhawaj', -0.9, R, -5.2, '#23c8e4'], ['taal', 0.9, R, -5.2, '#ffce39'], ['harmonium', 2.6, R, -5.2, '#ff863f'],
    ];
    list.forEach(([i, x, y, z, sash], k) => {
      const m = new THREE.Mesh(performer(i, sash), mat); m.position.set(x, y, z); m.rotation.y = -x * 0.05; m.scale.setScalar(1.12);
      this.scene.add(m); this.band.push({ m, y, ph: k * 1.3 });
    });
  }

  private seating() {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), V = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), C = new THREE.Color();
    // Rows behind every seated viewpoint are drawn only in the aerial view.
    const FAR = 29;
    const add = (m: THREE.InstancedMesh, far: boolean) => { m.frustumCulled = false; if (far) { m.visible = false; this.back.push(m); } this.scene.add(m); };
    const inst = (g: THREE.BufferGeometry, at: { x: number; z: number }[], far = false) => { const m = new THREE.InstancedMesh(g, mat, at.length); at.forEach((p, i) => m.setMatrixAt(i, M.makeTranslation(p.x, 0, p.z))); add(m, far); };
    const cg = chairGeo();
    inst(sofaGeo(), sofas); inst(cg, chairs.filter((c) => c.z < FAR)); inst(cg, chairs.filter((c) => c.z >= FAR), true);
    setDetail(this.low ? 0.6 : 0.8);

    const R = rng(2027);
    const tint = ['#fff6e6', '#ffce39', '#ff863f', '#8c51ad', '#23c8e4', '#fff6e6', '#5b3a8c', '#f4d9b0', '#2c3f8f'];
    type Who = { x: number; y: number; z: number; s: number; r: number; c: string };
    const groups = new Map<string, Who[]>();
    const seat = (x: number, z: number, h: number, fill: number, back: number) => {
      if (R() > fill) return;
      const k = R(), hat = k < 0.36 ? 'topi' : k < 0.72 ? 'short' : 'bun';
      const up2 = R() < back, kind = up2 ? 'cheer' : R() < 0.5 ? 'clap' : 'sit';
      const key = `${kind}|${hat}|${z >= FAR}`; if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push({ x: x + (R() - 0.5) * 0.08, y: up2 ? 0 : h, z: z - (up2 ? 0.42 : 0.02), s: 0.93 + R() * 0.14, r: (R() - 0.5) * 0.5, c: tint[(R() * tint.length) | 0] });
    };
    sofas.forEach((s) => { seat(s.x - 0.33, s.z, 0.5, 0.88, 0.12); seat(s.x + 0.33, s.z, 0.5, 0.88, 0.12); });
    chairs.forEach((c) => seat(c.x, c.z, 0.49, this.low ? 0.72 : 0.86, 0.3));

    const crowd = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    crowd.onBeforeCompile = (sh) => {
      sh.uniforms.uT = this.crowdTime;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
        float ph=instanceMatrix[3].x*1.7+instanceMatrix[3].z*2.3; float k=max(transformed.y,0.);
        transformed.x+=sin(uT*2.1+ph)*.035*k; transformed.y+=abs(sin(uT*3.3+ph))*.03*step(.0,transformed.y);`)
        // only white (clothing) parts take the person's colour; skin, hair and topi keep their own
        .replace('#include <color_vertex>', 'vColor.rgb = mix(color.rgb, instanceColor.rgb, step(2.995, color.r + color.g + color.b));');
    };
    groups.forEach((list, key) => {
      const [kind, hat, far] = key.split('|') as ['sit', 'topi', string];
      const m = new THREE.InstancedMesh(audience(kind, hat), crowd, list.length);
      list.forEach((p, i) => { Q.setFromAxisAngle(up, p.r); m.setMatrixAt(i, M.compose(V.set(p.x, p.y, p.z), Q, S.setScalar(p.s))); m.setColorAt(i, C.set(p.c)); });
      add(m, far === 'true');
    });
  }

  private trees() {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!; const R = rng(8);
    for (let i = 0; i < 80; i++) { const a = R() * 6.3, d = Math.sqrt(R()) * 52; x.save(); x.translate(64 + Math.cos(a) * d, 64 + Math.sin(a) * d); x.rotate(R() * 6.3); x.fillStyle = `hsl(${95 + R() * 30},${26 + R() * 14}%,${20 + R() * 20}%)`; x.beginPath(); x.ellipse(0, 0, 4, 9, 0, 0, 7); x.fill(); x.restore(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const leaf = new THREE.MeshLambertMaterial({ map: t, alphaTest: 0.4, side: THREE.DoubleSide });
    const spots: [number, number, number][] = [];
    for (let i = 0; i < 46; i++) { const a = (i / 46) * Math.PI * 2; spots.push([Math.cos(a) * (27 + R() * 9), 20 + Math.sin(a) * (45 + R() * 8), 1.7 + R() * 1.1]); }
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) spots.push([s * (16 + i * 4 + R() * 2), -13 - R() * 7, 2 + R() * 1.1]);
    const per = this.low ? 34 : 60, m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), leaf, spots.length * per);
    const trunks: THREE.BufferGeometry[] = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(); let n = 0;
    spots.forEach(([px, pz, s]) => {
      trunks.push(rod([px, 0, pz], [px + 0.2, 2.6 * s, pz], 0.14 * s, '#2c1f1c', 0.08 * s));
      for (let i = 0; i < per; i++) { const a = R() * 6.3, h = R() * 2 - 1, k = Math.sqrt(1 - h * h) * (0.55 + R() * 0.45); P.set(px + Math.cos(a) * k * 1.75 * s, (3.1 + h * 1.15) * s, pz + Math.sin(a) * k * 1.75 * s); m.setMatrixAt(n, M.compose(P, Q.setFromEuler(E.set(R() * 3, R() * 6, R() * 3)), S.setScalar((1.35 + R() * 0.7) * s))); m.setColorAt(n++, C.setHSL(0.75, 0.12, 0.45 + (h + 1) * 0.25)); }
    });
    m.frustumCulled = false; this.scene.add(m, new THREE.Mesh(mergeGeometries(trunks)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })));
  }

  private festoon() {
    const bulbs: number[] = [], wires: number[] = [], poles: THREE.BufferGeometry[] = []; const X = SIDE + 2.4;
    const zs = [6, 15, 24, 33, 42, 50];
    zs.forEach((z) => { for (const s of [-1, 1]) poles.push(rod([s * X, 0, z], [s * X, 5.6, z], 0.06, '#1b1433')); });
    const run = (a: THREE.Vector3, b: THREE.Vector3, sag: number) => { const n = Math.round(a.distanceTo(b) / 0.9); let p0: THREE.Vector3 | null = null; for (let i = 0; i <= n; i++) { const p = a.clone().lerp(b, i / n); p.y -= Math.sin((i / n) * Math.PI) * sag; if (p0) wires.push(...p0.toArray(), ...p.toArray()); p0 = p; bulbs.push(p.x, p.y - 0.08, p.z); } };
    zs.forEach((z, i) => { for (const s of [-1, 1]) if (zs[i + 1]) run(new THREE.Vector3(s * X, 5.6, z), new THREE.Vector3(s * X, 5.6, zs[i + 1]), 0.7); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(bulbs, 3));
    const w = new THREE.BufferGeometry(); w.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
    this.scene.add(new THREE.Points(g, new THREE.PointsMaterial({ map: this.glow(), color: '#ffd079', size: 0.75, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })), new THREE.LineSegments(w, new THREE.LineBasicMaterial({ color: '#140f2a' })), new THREE.Mesh(mergeGeometries(poles)!, new THREE.MeshStandardMaterial({ vertexColors: true })));
  }

  /* ---------------------------------------------------------------- */
  setView(v: View, now = false) {
    this.view = v;
    const tall = this.cam.aspect < 0.9;
    const p: Record<View, [number, number, number, number, number, number]> = tall
      ? { lawn: [0, 7.4, 27, 0, 1.6, -4], gold: [-1.2, 2.9, 13.4, 0, 2.9, -5], silver: [1.2, 3.9, 25, 0, 2.6, -5], plan: [0, 58, 62, 0, 0, 17] }
      : { lawn: [-1.4, 7.2, 27.5, -1.4, 2.8, -4], gold: [-4.2, 2.7, 14.4, -2.6, 2.75, -5], silver: [2.2, 3.5, 25.5, -1.6, 2.5, -5], plan: [0, 47, 66, 0, 0, 19] };
    this.goalPos.set(p[v][0], p[v][1], p[v][2]); this.goalLook.set(p[v][3], p[v][4], p[v][5]);
    this.yawGoal = this.pitchGoal = 0;
    clearTimeout(this.hide);
    const far = v === 'plan', setFar = () => this.back.forEach((m) => { m.visible = far; });
    if (far || now) setFar(); else this.hide = window.setTimeout(setFar, 1400);
    if (now || this.still) { this.pos.copy(this.goalPos); this.look.copy(this.goalLook); }
    if (this.still) this.render();
  }

  private events() {
    const el = this.r.domElement; let sx = 0, sy = 0, down = false, y0 = 0, p0 = 0;
    el.style.touchAction = 'pan-y';
    const on = <K extends keyof HTMLElementEventMap>(t: EventTarget, k: K | string, f: (e: any) => void) => { t.addEventListener(k, f, { passive: true }); this.stop.push(() => t.removeEventListener(k, f)); };
    on(el, 'pointerdown', (e: PointerEvent) => { down = true; sx = e.clientX; sy = e.clientY; y0 = this.yawGoal; p0 = this.pitchGoal; });
    on(window, 'pointermove', (e: PointerEvent) => { if (!down) return; this.yawGoal = THREE.MathUtils.clamp(y0 + (e.clientX - sx) * 0.0022, -0.75, 0.75); if (e.pointerType === 'mouse') this.pitchGoal = THREE.MathUtils.clamp(p0 + (e.clientY - sy) * 0.0015, -0.12, 0.3); });
    for (const k of ['pointerup', 'pointercancel']) on(window, k, () => { down = false; });
    const ro = new ResizeObserver(() => this.resize()); ro.observe(this.host); this.stop.push(() => ro.disconnect());
    const io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; if (this.visible && !this.raf) this.frame(performance.now()); }); io.observe(this.host); this.stop.push(() => io.disconnect());
  }

  private resize() {
    const w = this.host.clientWidth || 1, h = this.host.clientHeight || 1, was = this.cam.aspect < 0.9;
    this.cam.aspect = w / h; this.cam.fov = this.cam.aspect < 0.9 ? 52 : this.cam.aspect > 1.9 ? 34 : 38; this.cam.updateProjectionMatrix(); this.r.setSize(w, h);
    if (was !== this.cam.aspect < 0.9) this.setView(this.view, true);
  }

  private frame = (now: number) => {
    this.raf = 0;
    if (!this.visible || document.hidden && this.last) { this.raf = this.visible ? requestAnimationFrame(this.frame) : 0; return; }
    const dt = Math.min(0.05, (now - this.last) / 1000 || 0.016); this.last = now; this.step(dt); this.render(); this.onFrame?.();
    if (!this.still) this.raf = requestAnimationFrame(this.frame);
  };

  private step(dt: number) {
    const t = (this.clock += dt), a = this.audio?.(), on = a?.playing, level = on ? a!.level : 0.35, beat = on ? a!.beat : Math.max(0, Math.sin(t * 5.2)) ** 6 * 0.6;
    const k = 1 - Math.exp(-dt * 2.2);
    this.pos.lerp(this.goalPos, k); this.look.lerp(this.goalLook, k); this.yaw += (this.yawGoal - this.yaw) * k * 2; this.pitch += (this.pitchGoal - this.pitch) * k * 2;
    if (t - this.lastLed > 1 / 20) { this.lastLed = t; this.led.draw(t, level, beat); }
    this.crowdTime.value = t;
    this.beams.forEach((b, i) => { b.pivot.rotation.set(-0.35 + Math.sin(t * 0.5 + b.ph) * 0.4, 0, Math.sin(t * 0.42 + b.ph * 1.3) * 0.55); b.mat.opacity = 0.13 + beat * 0.13 + (i % 2) * 0.03; });
    this.lights.forEach((l) => { l.intensity = l.userData.i * (0.85 + beat * 0.35); });
    this.band.forEach((b, i) => { b.m.position.y = b.y + Math.abs(Math.sin(t * 2.6 + b.ph)) * 0.025; b.m.rotation.z = Math.sin(t * 1.3 + b.ph) * 0.03; if (i === 0) b.m.rotation.y = Math.sin(t * 0.6) * 0.35; });
    this.r.toneMappingExposure += ((this.view === 'plan' ? 2.3 : 1.15) - this.r.toneMappingExposure) * k;
    for (const z of ['gold', 'silver'] as const) { const m = this.zoneMats[z]; m.opacity += ((this.view === z || this.view === 'plan' ? 0.95 : 0) - m.opacity) * k; }
  }

  private render() {
    const d = this.still ? 0 : Math.sin(this.clock * 0.13) * 0.035, q = new THREE.Vector3().subVectors(this.pos, this.look), sph = new THREE.Spherical().setFromVector3(q);
    sph.theta -= this.yaw + d; sph.phi = THREE.MathUtils.clamp(sph.phi - this.pitch, 0.5, 1.53);
    this.cam.position.copy(this.look).add(q.setFromSpherical(sph)); this.cam.lookAt(this.look); this.r.render(this.scene, this.cam);
  }

  /** Used by the screenshot script: jump to a moment and draw one frame. */
  shot(t: number) { this.clock = t; for (let i = 0; i < 40; i++) this.step(0.04); this.render(); return this.r.info.render; }
  dispose() { cancelAnimationFrame(this.raf); this.visible = false; this.stop.forEach((f) => f()); this.r.dispose(); this.r.domElement.remove(); }
}
