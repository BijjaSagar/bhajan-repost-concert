import * as THREE from 'three';

/**
 * Show-time atmosphere. Hour runs 16 (4 PM gates open) → 22 (10 PM finale).
 * Every visual that depends on daylight reads from this one table so the lawn,
 * sky, lights and UI theme all move together.
 */
export interface Atmosphere {
  skyTop: THREE.Color;
  skyHorizon: THREE.Color;
  sunColor: THREE.Color;
  sunIntensity: number;
  sunElevation: number; // degrees
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  fog: THREE.Color;
  night: number; // 0 day → 1 full night
  exposure: number;
}

interface Key {
  h: number;
  top: string;
  horizon: string;
  sun: string;
  sunI: number;
  elev: number;
  hemiSky: string;
  hemiGround: string;
  hemiI: number;
  fog: string;
  night: number;
  exposure: number;
}

const KEYS: Key[] = [
  { h: 16, top: '#3f8fe8', horizon: '#cfe8ff', sun: '#fff4e0', sunI: 2.6, elev: 32, hemiSky: '#bfe0ff', hemiGround: '#6f8a45', hemiI: 1.25, fog: '#d8ecff', night: 0, exposure: 1.0 },
  { h: 17.25, top: '#4d86e6', horizon: '#ffe0b0', sun: '#ffd9a0', sunI: 2.2, elev: 18, hemiSky: '#d6dcff', hemiGround: '#6f7e40', hemiI: 1.1, fog: '#ffe6c8', night: 0.02, exposure: 1.02 },
  { h: 18.25, top: '#5a58c8', horizon: '#ff9a6b', sun: '#ff9c5a', sunI: 1.5, elev: 5, hemiSky: '#e0a8d8', hemiGround: '#5a5a38', hemiI: 0.9, fog: '#f7a688', night: 0.22, exposure: 1.05 },
  { h: 18.9, top: '#3a2c8f', horizon: '#ff5e8a', sun: '#ff6a5a', sunI: 0.7, elev: -1, hemiSky: '#a070c8', hemiGround: '#3a3040', hemiI: 0.6, fog: '#8a4a8a', night: 0.55, exposure: 1.08 },
  { h: 19.75, top: '#16123f', horizon: '#5b2a7a', sun: '#8a7bff', sunI: 0.32, elev: -8, hemiSky: '#7a6ac8', hemiGround: '#3a2a30', hemiI: 0.62, fog: '#2c1c4a', night: 0.88, exposure: 1.12 },
  { h: 22, top: '#070822', horizon: '#2a1a4e', sun: '#9fb2ff', sunI: 0.24, elev: -14, hemiSky: '#6a64b8', hemiGround: '#2e2228', hemiI: 0.55, fog: '#1a1236', night: 1, exposure: 1.14 },
];

const _a = new THREE.Color();
const _b = new THREE.Color();

function lerpHex(out: THREE.Color, a: string, b: string, t: number) {
  _a.set(a);
  _b.set(b);
  return out.copy(_a).lerp(_b, t);
}

export function createAtmosphere(): Atmosphere {
  return {
    skyTop: new THREE.Color(),
    skyHorizon: new THREE.Color(),
    sunColor: new THREE.Color(),
    sunIntensity: 1,
    sunElevation: 30,
    hemiSky: new THREE.Color(),
    hemiGround: new THREE.Color(),
    hemiIntensity: 1,
    fog: new THREE.Color(),
    night: 0,
    exposure: 1,
  };
}

export function sampleAtmosphere(hour: number, out: Atmosphere): Atmosphere {
  const h = THREE.MathUtils.clamp(hour, KEYS[0].h, KEYS[KEYS.length - 1].h);
  let i = 0;
  while (i < KEYS.length - 2 && h > KEYS[i + 1].h) i++;
  const k0 = KEYS[i];
  const k1 = KEYS[i + 1];
  const raw = (h - k0.h) / (k1.h - k0.h);
  const t = raw * raw * (3 - 2 * raw);
  lerpHex(out.skyTop, k0.top, k1.top, t);
  lerpHex(out.skyHorizon, k0.horizon, k1.horizon, t);
  lerpHex(out.sunColor, k0.sun, k1.sun, t);
  lerpHex(out.hemiSky, k0.hemiSky, k1.hemiSky, t);
  lerpHex(out.hemiGround, k0.hemiGround, k1.hemiGround, t);
  lerpHex(out.fog, k0.fog, k1.fog, t);
  out.sunIntensity = THREE.MathUtils.lerp(k0.sunI, k1.sunI, t);
  out.sunElevation = THREE.MathUtils.lerp(k0.elev, k1.elev, t);
  out.hemiIntensity = THREE.MathUtils.lerp(k0.hemiI, k1.hemiI, t);
  out.night = THREE.MathUtils.lerp(k0.night, k1.night, t);
  out.exposure = THREE.MathUtils.lerp(k0.exposure, k1.exposure, t);
  return out;
}

/** Gradient sky dome with sun disc, stars and a moon */
export function createSkyDome(): THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial> {
  const geo = new THREE.SphereGeometry(420, 48, 24);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color('#3f8fe8') },
      uHorizon: { value: new THREE.Color('#cfe8ff') },
      uGround: { value: new THREE.Color('#2b3a1c') },
      uSunDir: { value: new THREE.Vector3(0, 0.5, 0.5).normalize() },
      uSunColor: { value: new THREE.Color('#fff4e0') },
      uMoonDir: { value: new THREE.Vector3(0.4, 0.55, -0.7).normalize() },
      uNight: { value: 0 },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uGround;
      uniform vec3 uSunDir; uniform vec3 uSunColor; uniform vec3 uMoonDir;
      uniform float uNight; uniform float uTime;
      varying vec3 vDir;
      float hash(vec3 p){ p = fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      void main(){
        vec3 d = normalize(vDir);
        float h = d.y;
        float t = pow(clamp(h, 0.0, 1.0), 0.55);
        vec3 col = mix(uHorizon, uTop, t);
        // below horizon: fade into dusky ground haze
        col = mix(col, mix(uHorizon, uGround, 0.6), smoothstep(0.0, -0.18, h));
        // sun disc + glow
        float sd = max(dot(d, uSunDir), 0.0);
        float sunVis = smoothstep(-0.06, 0.02, uSunDir.y);
        col += uSunColor * (pow(sd, 900.0) * 6.0 + pow(sd, 18.0) * 0.35 + pow(sd, 4.0) * 0.12) * sunVis;
        // stars
        vec3 cell = floor(d * 260.0);
        float s = hash(cell);
        float twinkle = 0.6 + 0.4 * sin(uTime * 2.0 + s * 40.0);
        float star = step(0.9965, s) * twinkle * smoothstep(0.02, 0.25, h);
        col += vec3(1.0, 0.96, 0.9) * star * uNight * 1.4;
        // moon
        float md = dot(d, uMoonDir);
        float moon = smoothstep(0.99955, 0.9997, md);
        col += vec3(1.0, 0.97, 0.88) * (moon * 2.2 + pow(max(md,0.0), 260.0) * 0.5) * uNight;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}
