import {
  AddEquation, AdditiveBlending, BufferAttribute, BufferGeometry, CubeCamera, CustomBlending, CylinderGeometry, DoubleSide, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry,
  LinearMipmapLinearFilter, LinearSRGBColorSpace, Mesh, OneFactor, OneMinusSrcAlphaFactor, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, SphereGeometry, Texture, Vector2, Vector3, Vector4, WebGLCubeRenderTarget, WebGLRenderer, WebGLRenderTarget, type IUniform,
} from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import * as G from './shaders';
import { BEAT, LENGTH, SHOTS, type Slide } from './shots';

interface Info { nv: number; nt: number; lo: number[]; size: number[]; scale: Record<string, number>; mats: number[][]; lights: { p: number[]; t: number[]; c: string; g: string }[]; screens: Record<string, number[][]> }
const lin = (h: string) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
const smooth = (u: number) => u * u * (3 - 2 * u) * 0.5 + u * 0.5;
const PALETTE = [[1, 0.36, 0.08], [0.12, 0.72, 1], [1, 0.72, 0.35], [0.62, 0.22, 1]];

async function model(url: string, info: Info) {
  const body = (await fetch(url)).body!;
  const b = new Uint8Array(await new Response(body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  const { nv, nt } = info; let at = 0;
  const pos = new Uint16Array(nv * 3), nrm = new Int8Array(nv * 4), mi = new Uint8Array(nv), light = [0, 1, 2].map(() => new Uint8Array(nv * 4));
  for (let a = 0; a < 3; a++) { let v = 0; for (let i = 0; i < nv; i++) { v = (v + b[at + i] + b[at + nv + i] * 256) & 65535; pos[i * 3 + a] = v; } at += nv * 2; }
  for (let a = 0; a < 4; a++) { let v = 0; for (let i = 0; i < nv; i++) { v = (v + b[at + i]) & 255; if (a < 3) nrm[i * 4 + a] = v; else mi[i] = v; } at += nv; }
  for (let k = 0; k < 3; k++) for (let a = 0; a < 3; a++) { let v = 0; for (let i = 0; i < nv; i++) { v = (v + b[at + i]) & 255; light[k][i * 4 + a] = v; } at += nv; }
  const n = nt * 3, idx = new Uint32Array(n); let v = 0;
  for (let i = 0; i < n; i++) { const z = b[at + i] | (b[at + n + i] << 8) | (b[at + 2 * n + i] << 16); v += (z >>> 1) ^ -(z & 1); idx[i] = v; }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3, true)); g.setAttribute('nrm', new BufferAttribute(nrm, 4, true)); g.setAttribute('mi', new BufferAttribute(mi, 1));
  ['la', 'lb', 'lc'].forEach((nm, k) => g.setAttribute(nm, new BufferAttribute(light[k], 4, true)));
  g.setIndex(new BufferAttribute(idx, 1));
  return g;
}

export interface Show { resize(w: number, h: number, dpr: number): void; frame(t: number, dragX?: number): void; dispose(): void; quality(level: number): void }

export async function createShow(canvas: HTMLCanvasElement, base: string, phone: boolean): Promise<Show> {
  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  renderer.outputColorSpace = LinearSRGBColorSpace;
  const maxTex = renderer.capabilities.maxTextureSize, aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const tex = async (f: string, mip = true) => {
    const img = await createImageBitmap(await (await fetch(`${base}${f}.webp`)).blob(), { imageOrientation: 'flipY', ...(phone && f === 'led-rib' ? { resizeWidth: Math.min(maxTex, 4096), resizeQuality: 'high' as const } : {}) });
    const t = new Texture(img); t.flipY = false; t.anisotropy = aniso; t.generateMipmaps = mip; if (mip) t.minFilter = LinearMipmapLinearFilter; t.needsUpdate = true; renderer.initTexture(t); return t;
  };
  const info: Info = await (await fetch(`${base}stage.json`)).json();
  const slides: Slide[] = phone ? ['logo', 'py', 'ps', 'p1'] : ['logo', 'main', 'pow'];
  const [geo, leds, tYash, tSar, tPlain, tRib, floors] = await Promise.all([
    model(`${base}stage.bin`, info), Promise.all(slides.map((s) => tex(`led-${s}`))), tex('led-yash'), tex('led-sar'), tex('led-plain'), tex('led-rib'),
    Promise.all(['deck-a', 'deck-b', 'deck-c', 'lawn-a', 'lawn-b', 'lawn-c'].map((f) => tex(f, false))),
  ]);
  const led = Object.fromEntries(slides.map((s, i) => [s, leds[i]])) as Record<Slide, Texture>;
  const scene = new Scene(), cam = new PerspectiveCamera(40, 1, 0.15, 220); cam.up.set(0, 0, 1);
  const sc = info.scale, S = (k: string) => new Vector3(sc[`${k}a`], sc[`${k}b`], sc[`${k}c`]);
  const U = { mixr: { value: new Vector3(1, 0.6, 0) }, flash: { value: new Vector3() }, hazeCol: { value: new Vector3(0.055, 0.022, 0.13) }, hazeAmt: { value: 1 }, time: { value: 0 }, amt: { value: 1 }, floorZ: { value: 1.5 }, t: { value: 0 }, res: { value: new Vector2(1, 1) } };
  const add = <T extends Mesh>(m: T, order = 0) => { m.frustumCulled = false; m.renderOrder = order; scene.add(m); return m; };
  const mat = (vertexShader: string, fragmentShader: string, uniforms: Record<string, IUniform>, extra: object = {}) => new ShaderMaterial({ vertexShader, fragmentShader, uniforms, ...extra });
  const glow = { blending: AdditiveBlending, depthWrite: false, transparent: true, side: DoubleSide };

  // ---- sky, lawn, set, floor, screens
  add(new Mesh(new SphereGeometry(200, 24, 16), mat(G.lawnVert, G.skyFrag, { flash: U.flash }, { side: DoubleSide, depthWrite: false })), -2);
  const lawn = add(new Mesh(new PlaneGeometry(220, 160), mat(G.lawnVert, G.lawnFrag, { ma: { value: floors[3] }, mb: { value: floors[4] }, mc: { value: floors[5] }, S: { value: S('lawn') }, ...U }))); lawn.position.set(0, 20, 0);
  const NM = info.mats.length, env = { value: null as unknown };
  const setMat = mat(G.setVert, G.setFrag, { lo: { value: new Vector3(...info.lo) }, size: { value: new Vector3(...info.size) }, S: { value: S('v') }, env, envMip: { value: 6 }, matA: { value: info.mats.map((m) => new Vector4(m[0], m[1], m[2], m[3])) }, matB: { value: info.mats.map((m) => new Vector2(m[4], 0)) }, ...U }, { side: DoubleSide, defines: { NM } });
  const set = add(new Mesh(geo, setMat));
  const quad = (q: number[][]) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(q.flat()), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
  const screen = (n: string, t: Texture, gain: number) => { const u = { a: { value: t }, b: { value: t }, wipe: { value: 1 }, gain: { value: gain } }; add(new Mesh(quad(info.screens[n]), mat(G.ledVert, G.ledFrag, u, { side: DoubleSide }))); return u; };
  const sLed = screen('led', led.logo, 0.84), sL = screen('ul', tYash, 0.8), sR = screen('ur', tSar, 0.8); screen('rib', tRib, 0.72);

  // ---- lamps
  const L = info.lights, nL = L.length, order = ['beam', 'beam2', 'house', 'floor'];
  L.sort((a, b) => order.indexOf(a.g) - order.indexOf(b.g));
  const o = new Float32Array(L.flatMap((l) => l.p)), d = new Float32Array(nL * 3), col = new Float32Array(L.flatMap((l) => lin(l.c).map((x) => x * 1.1 + 0.02)));
  const k = new Float32Array(L.flatMap((l) => (l.g === 'beam' ? [13, 0.045, 1] : l.g === 'beam2' ? [13, 0.04, 0.9] : l.g === 'house' ? [15, 0.055, 0.5] : [14, 0.035, 0.7])));
  L.forEach((l, i) => { const v = new Vector3(l.t[0] - l.p[0], l.t[1] - l.p[1], l.t[2] - l.p[2]).normalize(); v.toArray(d, i * 3); });
  const A = { o: new InstancedBufferAttribute(o, 3), d: new InstancedBufferAttribute(d, 3), col: new InstancedBufferAttribute(col, 3), k: new InstancedBufferAttribute(k, 3) };
  const inst = (src: BufferGeometry, attrs: Record<string, InstancedBufferAttribute>, n: number) => { const g = new InstancedBufferGeometry(); g.setAttribute('position', src.getAttribute('position')); if (src.index) g.setIndex(src.index); Object.entries(attrs).forEach(([nm, a]) => g.setAttribute(nm, a)); g.instanceCount = n; return g; };
  const strip = new PlaneGeometry(2, 1, 2, 24).translate(0, 0.5, 0), card = new PlaneGeometry(2, 2);
  const can = new CylinderGeometry(0.145, 0.12, 0.44, 18).rotateX(Math.PI / 2);
  add(new Mesh(inst(can, { o: A.o, d: A.d }, nL), mat(/* glsl */`attribute vec3 o,d;varying vec3 vW,vN;void main(){vec3 s=normalize(cross(d,vec3(.01,1.,.02))),u=cross(s,d);vec3 r=s*position.x+u*position.y;vN=normalize(r);vW=o+r+d*(position.z-.2);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    /* glsl */`precision highp float;varying vec3 vW,vN;void main(){vec3 V=normalize(cameraPosition-vW);float f=pow(1.-abs(dot(normalize(vN),V)),2.);gl_FragColor=vec4(vec3(.012,.010,.018)+vec3(.10,.06,.18)*f,1.);}`, {}, { side: DoubleSide })));
  const beams = add(new Mesh(inst(strip, A, nL), mat(G.beamVert, G.beamFrag, { amt: U.amt, time: U.time, floorZ: U.floorZ }, glow)), 6);
  add(new Mesh(inst(card, { o: A.o, d: A.d, col: A.col }, nL), mat(G.lensVert, G.lensFrag, { amt: { value: 1.5 } }, glow)), 7);

  // ---- glossy floor with true mirror reflections
  const front = L.slice(0, 12), ld = front.map(() => new Vector3()), beamAmt = { value: 1 };
  const deckU = { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, ma: { value: null }, mb: { value: null }, mc: { value: null }, S: { value: S('deck') }, mixr: { value: null }, lp: { value: front.map((l) => new Vector3(...l.p)) }, ld: { value: ld }, lc: { value: front.map((l) => new Vector3(...lin(l.c))) }, beamAmt: { value: 1 }, hazeCol: { value: null }, hazeAmt: { value: 1 } };
  const R = phone ? 512 : 1024;
  const deck = add(new Reflector(new PlaneGeometry(23, 11), { textureWidth: R, textureHeight: R, multisample: phone ? 0 : 4, clipBias: 0.001, shader: { name: 'deck', uniforms: deckU, vertexShader: G.deckVert, fragmentShader: G.deckFrag } as never }));
  deck.position.set(0, 5.6, 1.506);
  { const u = (deck.material as ShaderMaterial).uniforms; u.ma.value = floors[0]; u.mb.value = floors[1]; u.mc.value = floors[2]; u.mixr = U.mixr; u.ld.value = ld; u.beamAmt = beamAmt; u.hazeCol = U.hazeCol; u.hazeAmt = U.hazeAmt; }

  // ---- smoke, sparks, fireworks
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const nS = phone ? 16 : 26, so = new Float32Array(nS * 4), ss = new Float32Array(nS);
  for (let i = 0; i < nS; i++) { so.set([(i / (nS - 1) - 0.5) * 23 + (rnd() - 0.5) * 2, 1.2 + rnd() * 8.2, 1.75 + rnd() * 0.45, 2.6 + rnd() * 2.2], i * 4); ss[i] = rnd(); }
  const smokeAmt = { value: 0.3 };
  add(new Mesh(inst(card, { o: new InstancedBufferAttribute(so, 4), sd: new InstancedBufferAttribute(ss, 1) }, nS), mat(G.smokeVert, G.smokeFrag, { time: U.time, amt: smokeAmt, colA: { value: new Vector3(0.34, 0.12, 0.62) }, colB: { value: new Vector3(0.14, 0.26, 0.62) } }, { transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor })), 5);
  const unit = new PlaneGeometry(2, 1).translate(0, 0.5, 0);
  const nP = phone ? 2200 : 4400, pr = new Float32Array(nP * 4), pr2 = new Float32Array(nP * 3);
  const gauss = () => { const g = (rnd() + rnd() + rnd() + rnd() - 2) * 0.5; return g + 0.5; };
  for (let i = 0; i < nP; i++) { pr.set([rnd(), rnd(), gauss(), gauss()], i * 4); pr2.set([rnd(), i % 4, 0], i * 3); }
  const win = Array.from({ length: 8 }, () => new Vector4());
  add(new Mesh(inst(unit, { r: new InstancedBufferAttribute(pr, 4), r2: new InstancedBufferAttribute(pr2, 3) }, nP), mat(G.sparkVert, G.sparkFrag, { t: U.t, res: U.res, win: { value: win }, base: { value: [-10.7, -6.45, 6.45, 10.7].map((x) => new Vector3(x, 0.75, 1.72)) } }, glow)), 8);
  const per = phone ? 220 : 340, nF = per * 5, fr = new Float32Array(nF * 4), fs = new Float32Array(nF);
  for (let i = 0; i < nF; i++) { const z = rnd() * 2 - 1, a = rnd() * 6.283, q = Math.sqrt(1 - z * z); fr.set([q * Math.cos(a), q * Math.sin(a), z, rnd()], i * 4); fs[i] = i % 5; }
  const sh = Array.from({ length: 5 }, () => new Vector4()), shc = Array.from({ length: 5 }, () => new Vector4());
  const shells = add(new Mesh(inst(unit, { r: new InstancedBufferAttribute(fr, 4), slot: new InstancedBufferAttribute(fs, 1) }, nF), mat(G.shellVert, G.shellFrag, { t: U.t, res: U.res, sh: { value: sh }, sc: { value: shc } }, glow)), 1);

  // ---- what the shiny things reflect: the screens and lamps, captured once from centre stage
  const cube = new WebGLCubeRenderTarget(256, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter }), cc = new CubeCamera(0.2, 220, cube);
  cc.position.set(0, 1.4, 3.6); scene.add(cc); set.visible = false; deck.visible = false; env.value = new WebGLCubeRenderTarget(1).texture; cc.update(renderer, scene); set.visible = true; deck.visible = true; env.value = cube.texture;

  const rt = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: phone ? 2 : 4 });
  const comp = new EffectComposer(renderer, rt), bloom = new UnrealBloomPass(new Vector2(4, 4), 0.3, 0.5, 1.0), last = new ShaderPass(mat(G.outVert, G.outFrag, { tDiffuse: { value: null }, fade: { value: 1 }, time: U.time }));
  comp.addPass(new RenderPass(scene, cam)); comp.addPass(bloom); comp.addPass(last);

  const look = new Vector3(), a = new Vector3(), b = new Vector3(), dir = new Vector3(), P0 = new Vector3(); let aspect = 1;
  const starts: number[] = []; SHOTS.reduce((s, x) => (starts.push(s), s + x.beats), 0);
  const frame = (time: number, drag = 0) => {
    const t = ((time % LENGTH) + LENGTH) % LENGTH, beat = t / BEAT; let i = SHOTS.length - 1; while (starts[i] > beat) i--;
    const s = SHOTS[i], lb = beat - starts[i], u = smooth(lb / s.beats), tall = Math.min(1, Math.max(0, (1.25 - aspect) / 0.4));
    // camera: a real dolly between two points, always level
    cam.position.lerpVectors(a.set(...s.from), b.set(...s.to), u); look.lerpVectors(a.set(...s.look), b.set(...s.lookTo), u);
    look.z += (s.tallZ || 0) * tall;
    const dist = cam.position.distanceTo(look); cam.position.x += drag * dist * 0.16;
    const w = s.wide[0] + (s.wide[1] - s.wide[0]) * u, wt = s.tall[0] + (s.tall[1] - s.tall[0]) * u, width = w + (wt - w) * tall;
    cam.fov = (2 * Math.atan(width / aspect / 2 / dist) * 180) / Math.PI; cam.aspect = aspect; cam.updateProjectionMatrix(); cam.lookAt(look); cam.updateMatrixWorld();
    const pulse = Math.exp(-(beat % 1) * 3.2), half = Math.exp(-((beat / 2) % 1) * 3);
    U.time.value = t; U.t.value = t; U.amt.value = s.beam * (0.62 + 0.34 * pulse); beamAmt.value = 0.6 + 0.5 * pulse; smokeAmt.value = s.pat === 2 ? 0.1 : 0.3;
    // lamps sweep together
    for (let n = 0; n < 22; n++) {
      P0.fromArray(o, n * 3); const j = n < 12 ? n : n - 9, x = P0.x;
      if (s.pat === 0) dir.set(x * (1 + 0.9 * Math.sin(t * 1.1)), -2 - 6 * Math.sin(t * 0.7 + j * 0.15), 0);
      else if (s.pat === 2) dir.set(-x * 0.6 + 7 * Math.sin(t * 1.3 + j * 0.5), 3 - 5 * Math.cos(t * 0.9 + j * 0.4), 1.5);
      else dir.set(x * 0.4 + 6 * Math.sin(t * 1.6 + j * 0.65), -9 + 3 * Math.cos(t + j), 3 + 3 * Math.sin(t * 0.8 + j));
      dir.sub(P0).normalize().toArray(d, n * 3); if (n < 12) ld[n].copy(dir);
    }
    A.d.needsUpdate = true;
    // screens
    const list = (aspect < 0.9 && s.ledTall) || s.led, has = (x: Slide) => led[x] || led.logo; let cur: Slide = 'logo', prev: Slide = 'logo', at = 0;
    list?.forEach(([q, x], n) => { if (lb >= q) { prev = n ? cur : x; cur = x; at = q; } });
    sLed.a.value = has(prev); sLed.b.value = has(cur); sLed.wipe.value = prev === cur ? 1 : Math.min(1, ((lb - at) * BEAT) / 0.45);
    sL.a.value = sL.b.value = s.plain ? tPlain : tYash; sR.a.value = sR.b.value = s.plain ? tPlain : tSar; sL.gain.value = sR.gain.value = s.plain ? 0.4 : 0.8;
    // sparks and fireworks follow the beat
    const T0 = starts[i] * BEAT; let fl = 0, F = [0, 0, 0];
    win.forEach((v, n) => { const q = s.sparks?.[n]; if (q) { v.set(T0 + q[0] * BEAT, T0 + q[1] * BEAT, q[2], q[3]); if (t > v.x && t < v.y) fl += 0.25; } else v.set(0, -1, -1, 0); });
    const live = (s.shells || []).filter((q) => { const g = (lb - q[0]) * BEAT; return g >= 0 && g < 3.2; }).slice(-5);
    shells.visible = live.length > 0;
    sh.forEach((v, n) => { const q = live[n]; if (!q) { v.w = 0; return; } const c = PALETTE[q[5]], g = (lb - q[0]) * BEAT, e = Math.exp(-g * 2.4) * (q[4] / 9); v.set(q[1], q[2], q[3], q[4]); shc[n].set(c[0], c[1], c[2], T0 + q[0] * BEAT); F = F.map((z, m) => z + c[m] * e); });
    U.flash.value.set(F[0], F[1], F[2]).multiplyScalar(0.35);
    U.mixr.value.set(0.88 + 0.12 * half, 0.4 + 0.6 * pulse, fl * (1.5 + 0.3 * Math.sin(t * 51)));
    comp.render();
  };
  return {
    resize(w, h, dpr) { aspect = w / h; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); comp.setPixelRatio(dpr); comp.setSize(w, h); U.res.value.set((w * dpr) / 2, (h * dpr) / 2); },
    frame,
    quality(l) { bloom.enabled = l < 3; beams.visible = true; },
    dispose() { comp.dispose(); rt.dispose(); cube.dispose(); deck.dispose(); renderer.dispose(); scene.traverse((m) => { const q = m as Mesh; q.geometry?.dispose(); (q.material as ShaderMaterial)?.dispose?.(); }); },
  };
}
