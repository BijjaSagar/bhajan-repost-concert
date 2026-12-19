import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import {
  ChairStyle,
  FULL_ARENA_CAMERA,
  MAIN_RAMP_LOOK_TARGET,
  MAIN_RAMP_SINGER_POS,
  RAMP_SINGER_CAMERA,
  SECTION_MAP,
  SeatData,
  SectionId,
  sectionBounds,
} from '../data/venueData';
import { createAtmosphere, createSkyDome, sampleAtmosphere } from './atmosphere';
import { createSeatedPersonGeometry, disposeChairGeometries, getChairGeometry } from './builders/chairs';
import { buildNature, NatureRig } from './builders/nature';
import { buildEnvironment, EnvironmentRig } from './builders/environment';
import { AudioFrame, buildStageRig, StageRig } from './builders/stage';
import { createGlowTexture, mulberry32 } from './textures';

export type CameraMode = 'arena' | 'section' | 'seat' | 'ramp';
export type { AudioFrame };

export interface SceneCallbacks {
  onSeatClick: (seat: SeatData) => void;
  onSeatHover: (seat: SeatData | null, screenPos?: { x: number; y: number }) => void;
  onSectionClick: (sectionId: SectionId) => void;
  onCameraFlightStateChange?: (isFlying: boolean) => void;
  onReady?: () => void;
}

interface CameraFlight {
  active: boolean;
  elapsed: number;
  duration: number;
  startPos: THREE.Vector3;
  controlPos: THREE.Vector3;
  endPos: THREE.Vector3;
  startTarget: THREE.Vector3;
  endTarget: THREE.Vector3;
  mode: CameraMode;
}

interface ChairBatch {
  style: ChairStyle;
  fabric: THREE.InstancedMesh;
  frame: THREE.InstancedMesh;
  seats: SeatData[];
}

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _color = new THREE.Color();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3(1, 1, 1);
const UP = new THREE.Vector3(0, 1, 0);

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

/** Smooth, slightly soft ease for cinematic flights */
function easeInOutSine(t: number) {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}
function easeOutQuint(t: number) {
  return 1 - Math.pow(1 - t, 5);
}

export class ArenaSceneManager {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private seats: SeatData[];
  private seatById = new Map<string, SeatData>();
  private seatInstance = new Map<string, { batch: ChairBatch; index: number }>();

  private quality: 'high' | 'low';
  private isSoftwareGl: boolean;
  private prefersReducedMotion: boolean;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloom: UnrealBloomPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();

  private sky!: ReturnType<typeof createSkyDome>;
  private hemi!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private atm = createAtmosphere();
  private hour = 19.5;
  private targetHour = 19.5;

  private env!: EnvironmentRig;
  private stage!: StageRig;
  private batches: ChairBatch[] = [];
  private fabricMeshes: THREE.InstancedMesh[] = [];

  private crowdBody!: THREE.InstancedMesh;
  private crowdHeads: THREE.InstancedMesh[] = [];
  private crowdBase: Array<{ pos: THREE.Vector3; yaw: number; phase: number; energy: number; scale: number; head: number; headIdx: number }> = [];
  private phoneLights!: THREE.Points;
  private phoneIdx: number[] = [];

  private selectionBeacon!: THREE.Group;
  private beaconMat!: THREE.MeshBasicMaterial;
  private sightlineArcMesh: THREE.Mesh | null = null;
  private sightlineMat: THREE.MeshBasicMaterial | null = null;
  private sectionMaterials = new Map<SectionId, THREE.MeshStandardMaterial[]>();
  private highlightedSection: SectionId | null = null;

  private previewSeatId: string | null = null;
  private hoveredSeatId: string | null = null;
  private cartSeatIds = new Set<string>();
  private bookedSeatIds = new Set<string>();
  private currentMode: CameraMode = 'arena';

  private flight: CameraFlight = {
    active: false,
    elapsed: 0,
    duration: 1.6,
    startPos: new THREE.Vector3(),
    controlPos: new THREE.Vector3(),
    endPos: new THREE.Vector3(),
    startTarget: new THREE.Vector3(),
    endTarget: new THREE.Vector3(),
    mode: 'arena',
  };

  private audioProvider: (() => AudioFrame) | null = null;
  private lastFrame = 0;
  private elapsed = 0;
  private frameId = 0;
  private disposed = false;
  private lastHoverRaycast = 0;
  private lastInteraction = 0;
  private pointerDownPos = { x: 0, y: 0 };
  private disposables: Array<{ dispose: () => void }> = [];
  private pmrem!: THREE.PMREMGenerator;
  private roomEnv: THREE.Texture | null = null;
  private skyEnv: THREE.WebGLRenderTarget | null = null;
  private skyEnvScene = new THREE.Scene();
  private lastEnvHour = -1;
  private nature!: NatureRig;
  private gtao: GTAOPass | null = null;

  constructor(container: HTMLElement, seats: SeatData[], callbacks: SceneCallbacks) {
    this.container = container;
    this.seats = seats;
    this.callbacks = callbacks;
    seats.forEach((s) => this.seatById.set(s.id, s));

    const forced = new URLSearchParams(window.location.search).get('quality');
    this.isSoftwareGl = forced === 'high' ? false : detectSoftwareWebGL();
    const coarse = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
    this.quality = forced === 'low' || this.isSoftwareGl || (coarse && window.innerWidth < 900) ? 'low' : 'high';
    this.prefersReducedMotion =
      typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    /* Renderer */
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, this.quality === 'high' ? 1.75 : 1.5));
    this.renderer.shadowMap.enabled = this.quality === 'high' && new URLSearchParams(window.location.search).get('shadows') !== '0';
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    Object.assign(this.renderer.domElement.style, { display: 'block', width: '100%', height: '100%', touchAction: 'none' });
    container.appendChild(this.renderer.domElement);

    /* Scene */
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0x2a1a4e, 75, 320);

    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.roomEnv = envTex;

    /* Camera & controls */
    this.camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 900);
    this.camera.position.set(78, 52, 110);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 0, 0);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.applyControlLimits('arena');
    this.controls.addEventListener('start', this.handleControlsStart);

    /* Post-processing (bloom makes festoons, beams & screens glow) */
    if (!this.isSoftwareGl) {
      const qp = new URLSearchParams(window.location.search);
      const pr = this.renderer.getPixelRatio();
      const rt = new THREE.WebGLRenderTarget(width * pr, height * pr, {
        type: THREE.HalfFloatType,
        samples: qp.get('msaa') === '0' ? 0 : this.quality === 'high' ? 4 : 2,
      });
      this.composer = new EffectComposer(this.renderer, rt);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      if (this.quality === 'high' && qp.get('ao') !== '0') {
        this.gtao = new GTAOPass(this.scene, this.camera, width, height);
        this.gtao.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.4, thickness: 1.2, scale: 1.1, samples: 12, distanceFallOff: 1 });
        this.gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
        this.gtao.blendIntensity = 0.9;
        this.composer.addPass(this.gtao);
      }
      const scale = this.quality === 'high' ? 0.5 : 0.35;
      this.bloom = new UnrealBloomPass(new THREE.Vector2(width * scale, height * scale), 0.6, 0.55, 0.86);
      this.composer.addPass(this.bloom);
      this.composer.addPass(new OutputPass());
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(width, height);
    }

    /* Build the world */
    this.buildSkyAndLights();
    const aniso = this.renderer.capabilities.getMaxAnisotropy();
    this.env = buildEnvironment({ aniso, quality: this.quality });
    this.scene.add(this.env.group);
    this.env.sectionFloors.forEach((m) => {
      const id = m.userData.sectionId as SectionId;
      const mats = (Array.isArray(m.material) ? m.material : [m.material]).filter(
        (mat): mat is THREE.MeshStandardMaterial => (mat as THREE.MeshStandardMaterial).isMeshStandardMaterial && !!(mat as THREE.MeshStandardMaterial).map,
      );
      const list = this.sectionMaterials.get(id) ?? [];
      mats.forEach((mm) => {
        if (!list.includes(mm)) list.push(mm);
      });
      this.sectionMaterials.set(id, list);
    });
    this.nature = buildNature({ aniso, quality: this.quality });
    this.scene.add(this.nature.group);
    this.stage = buildStageRig({ aniso, quality: this.quality });
    this.scene.add(this.stage.group);
    this.buildChairs();
    this.buildCrowd();
    this.buildSelectionBeacon();

    this.setShowHour(this.targetHour, true);
    this.bindEvents();
    if (import.meta.env.DEV) (window as unknown as { __arena: unknown }).__arena = this;

    // Cinematic intro glide
    this.flyTo(new THREE.Vector3(...FULL_ARENA_CAMERA.position), new THREE.Vector3(...FULL_ARENA_CAMERA.target), 3.2, 10, 'arena', true);

    this.lastFrame = performance.now();
    this.tick();
    requestAnimationFrame(() => this.callbacks.onReady?.());
  }

  /* ================================================================ */
  /* Public API                                                       */
  /* ================================================================ */

  public setAudioProvider(fn: (() => AudioFrame) | null) {
    this.audioProvider = fn;
  }

  /** Show time in hours, 16 (4 PM) → 22 (10 PM). Transitions smoothly. */
  public setShowHour(hour: number, immediate = false) {
    this.targetHour = THREE.MathUtils.clamp(hour, 16, 22);
    if (immediate || this.prefersReducedMotion) this.hour = this.targetHour;
  }

  public highlightSection(id: SectionId | null) {
    this.highlightedSection = id;
    this.sectionMaterials.forEach((mats) => mats.forEach((m) => m.emissive.setRGB(0, 0, 0)));
  }

  public syncSeatStates(previewSeatId: string | null, cartSeatIds: Set<string>, bookedSeatIds: Set<string>) {
    this.previewSeatId = previewSeatId;
    this.cartSeatIds = cartSeatIds;
    this.bookedSeatIds = bookedSeatIds;
    this.refreshSeatColors();

    const previewSeat = previewSeatId ? this.seatById.get(previewSeatId) ?? null : null;
    if (previewSeat) {
      // hidden while you are sitting in the seat (the camera would be inside it)
      this.selectionBeacon.visible = this.currentMode !== 'seat';
      this.selectionBeacon.position.set(previewSeat.position[0], previewSeat.position[1], previewSeat.position[2]);
    } else {
      this.selectionBeacon.visible = false;
    }
    this.updateSightlineArc(this.currentMode === 'seat' ? null : previewSeat);
  }

  public flyToFullArena() {
    this.flyTo(new THREE.Vector3(...FULL_ARENA_CAMERA.position), new THREE.Vector3(...FULL_ARENA_CAMERA.target), 1.9, 6, 'arena');
    const previewSeat = this.previewSeatId ? this.seatById.get(this.previewSeatId) ?? null : null;
    this.updateSightlineArc(previewSeat);
  }

  public flyToRampSinger() {
    this.flyTo(new THREE.Vector3(...RAMP_SINGER_CAMERA.position), new THREE.Vector3(...RAMP_SINGER_CAMERA.target), 1.8, 3, 'ramp');
  }

  public flyToSection(sectionId: SectionId) {
    const sec = SECTION_MAP[sectionId];
    const b = sectionBounds(sec);
    const cx = (b.minX + b.maxX) / 2;
    const cz = (b.minZ + b.maxZ) / 2;
    // stand behind/outside the section looking across it toward the ramp
    const dir = new THREE.Vector3(cx - MAIN_RAMP_SINGER_POS[0], 0, cz - MAIN_RAMP_SINGER_POS[2]).normalize();
    const reach = sec.elevated ? 7 : 9;
    const pos = new THREE.Vector3(cx + dir.x * reach, (sec.elevated ? 9 : 7.5) + Math.max(0, cz) * 0.15, cz + dir.z * reach);
    const target = new THREE.Vector3(cx * 0.35, 1.2, (cz + MAIN_RAMP_SINGER_POS[2]) / 2);
    this.flyTo(pos, target, 1.7, 3.5, 'section');
    this.highlightSection(sectionId);
  }

  public flyToSeat(seat: SeatData) {
    const endPos = new THREE.Vector3(...seat.eyePosition);
    const endTarget = new THREE.Vector3(...seat.lookTarget);
    const dist = this.camera.position.distanceTo(endPos);
    const arcLift = Math.min(8, Math.max(1.6, dist * 0.22));
    const duration = Math.min(2.1, Math.max(1.15, dist * 0.04));
    this.updateSightlineArc(null);
    this.flyTo(endPos, endTarget, duration, arcLift, 'seat');
  }

  /* ================================================================ */
  /* World building                                                   */
  /* ================================================================ */

  private buildSkyAndLights() {
    this.sky = createSkyDome();
    this.scene.add(this.sky);
    this.disposables.push(this.sky.geometry, this.sky.material);

    this.hemi = new THREE.HemisphereLight(0xbfe0ff, 0x6f8a45, 1.2);
    this.scene.add(this.hemi);

    this.keyLight = new THREE.DirectionalLight(0xfff4e0, 2.5);
    this.keyLight.target.position.set(0, 0, -2);
    this.scene.add(this.keyLight.target);
    if (this.quality === 'high') {
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.set(4096, 4096);
      this.keyLight.shadow.radius = 3;
      const d = 42;
      Object.assign(this.keyLight.shadow.camera, { left: -d, right: d, top: d, bottom: -d, near: 10, far: 220 });
      this.keyLight.shadow.bias = -0.0004;
      this.keyLight.shadow.normalBias = 0.03;
    }
    this.scene.add(this.keyLight);
  }

  private buildChairs() {
    const groups = new Map<ChairStyle, SeatData[]>();
    this.seats.forEach((s) => {
      const style = SECTION_MAP[s.sectionId].chairStyle;
      const list = groups.get(style) ?? [];
      list.push(s);
      groups.set(style, list);
    });

    const frameColors: Record<ChairStyle, { color: string; rough: number; metal: number }> = {
      concert: { color: '#2a2a31', rough: 0.35, metal: 0.85 },
      premium: { color: '#c9a24a', rough: 0.25, metal: 1 },
      lounge: { color: '#6b4a2e', rough: 0.5, metal: 0.1 },
    };

    groups.forEach((list, style) => {
      const geo = getChairGeometry(style);
      const fabricMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.78,
        metalness: 0,
        sheen: 0.8,
        sheenRoughness: 0.45,
        sheenColor: new THREE.Color('#ffffff'),
      });
      const fc = frameColors[style];
      const frameMat = new THREE.MeshStandardMaterial({ color: fc.color, roughness: fc.rough, metalness: fc.metal });
      const fabric = new THREE.InstancedMesh(geo.fabric, fabricMat, list.length);
      const frame = new THREE.InstancedMesh(geo.frame, frameMat, list.length);
      const batch: ChairBatch = { style, fabric, frame, seats: list };
      list.forEach((seat, i) => {
        _quat.setFromAxisAngle(UP, seat.yaw);
        _mat4.compose(_v1.set(seat.position[0], seat.position[1], seat.position[2]), _quat, _scale);
        fabric.setMatrixAt(i, _mat4);
        frame.setMatrixAt(i, _mat4);
        this.seatInstance.set(seat.id, { batch, index: i });
      });
      fabric.castShadow = this.quality === 'high';
      fabric.receiveShadow = true;
      frame.castShadow = this.quality === 'high' && style !== 'concert';
      fabric.computeBoundingSphere();
      frame.computeBoundingSphere();
      fabric.userData.batch = batch;
      this.scene.add(fabric, frame);
      this.batches.push(batch);
      this.fabricMeshes.push(fabric);
      this.disposables.push(fabricMat, frameMat);
    });
    this.refreshSeatColors();
  }

  private buildCrowd() {
    const reserved = this.seats.filter((s) => s.isReserved);
    const geo = createSeatedPersonGeometry();
    this.disposables.push(geo.body, geo.headShort, geo.headLong);
    const bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });
    const headMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });
    this.disposables.push(bodyMat, headMat);
    const rnd = mulberry32(77);
    const heads = reserved.map(() => (rnd() < 0.45 ? 1 : 0));
    const counts = [heads.filter((h) => h === 0).length, heads.filter((h) => h === 1).length];
    this.crowdBody = new THREE.InstancedMesh(geo.body, bodyMat, reserved.length);
    this.crowdHeads = [new THREE.InstancedMesh(geo.headShort, headMat, counts[0]), new THREE.InstancedMesh(geo.headLong, headMat, counts[1])];
    const outfit = ['#f4b400', '#e0142c', '#fff3e0', '#00a69b', '#ff7b00', '#2f45ff', '#ffffff', '#ffc21a', '#c2185b', '#2ec4b6', '#f72585', '#8bc34a', '#ff8a65'];
    const skins = ['#8d5a3b', '#a8724f', '#c68b62', '#7a4b31', '#b97f58', '#d9a27a', '#9c6644'];
    const phonePositions: number[] = [];
    const idx = [0, 0];

    reserved.forEach((seat, i) => {
      const chair = getChairGeometry(SECTION_MAP[seat.sectionId].chairStyle);
      const base = new THREE.Vector3(seat.position[0], seat.position[1] + chair.seatHeight, seat.position[2]);
      base.x += Math.sin(seat.yaw) * 0.04;
      base.z += Math.cos(seat.yaw) * 0.04;
      const head = heads[i];
      this.crowdBase.push({ pos: base, yaw: seat.yaw, phase: rnd() * Math.PI * 2, energy: 0.4 + rnd() * 0.6, scale: 0.92 + rnd() * 0.16, head, headIdx: idx[head]++ });
      this.crowdBody.setColorAt(i, _color.set(outfit[Math.floor(rnd() * outfit.length)]));
      const h = this.crowdBase[i];
      this.crowdHeads[head].setColorAt(h.headIdx, _color.set(skins[Math.floor(rnd() * skins.length)]));
      if (rnd() < 0.28) {
        this.phoneIdx.push(i);
        phonePositions.push(base.x, base.y + 1.0, base.z);
      }
    });
    this.updateCrowd(0, 0, 0);
    const sh = this.quality === 'high';
    this.crowdBody.castShadow = sh;
    this.crowdBody.receiveShadow = true;
    this.scene.add(this.crowdBody);
    this.crowdHeads.forEach((m) => {
      m.castShadow = sh;
      this.scene.add(m);
    });

    const glow = createGlowTexture();
    this.disposables.push(glow);
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.Float32BufferAttribute(phonePositions, 3));
    const pm = new THREE.PointsMaterial({
      map: glow,
      color: '#eaf4ff',
      size: 0.55,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.phoneLights = new THREE.Points(pg, pm);
    this.disposables.push(pg, pm);
    this.scene.add(this.phoneLights);
  }

  private updateCrowd(t: number, beat: number, night: number) {
    const groove = 0.4 + beat * 0.6;
    for (let i = 0; i < this.crowdBase.length; i++) {
      const c = this.crowdBase[i];
      const bob = Math.abs(Math.sin(t * Math.PI * 1.6 + c.phase)) * 0.025 * c.energy * groove;
      const sway = Math.sin(t * 0.8 + c.phase) * 0.08 * c.energy;
      _euler.set(0, c.yaw + sway * 0.6, sway * 0.4);
      _quat.setFromEuler(_euler);
      _mat4.compose(_v1.set(c.pos.x, c.pos.y + bob, c.pos.z), _quat, _v2.setScalar(c.scale));
      this.crowdBody.setMatrixAt(i, _mat4);
      // heads nod a touch more than bodies
      _euler.set(Math.sin(t * Math.PI * 1.6 + c.phase) * 0.05 * groove * c.energy, c.yaw + sway * 0.9, sway * 0.4);
      _quat.setFromEuler(_euler);
      _mat4.compose(_v1, _quat, _v2);
      this.crowdHeads[c.head].setMatrixAt(c.headIdx, _mat4);
    }
    this.crowdBody.instanceMatrix.needsUpdate = true;
    this.crowdHeads.forEach((m) => (m.instanceMatrix.needsUpdate = true));

    if (this.phoneLights) {
      const mat = this.phoneLights.material as THREE.PointsMaterial;
      mat.opacity = Math.max(0, night - 0.45) * 1.8;
      if (mat.opacity > 0) {
        const arr = this.phoneLights.geometry.attributes.position as THREE.BufferAttribute;
        this.phoneIdx.forEach((ci, k) => {
          const c = this.crowdBase[ci];
          const wave = Math.sin(t * 1.4 + c.phase);
          arr.setXYZ(k, c.pos.x + Math.cos(c.yaw) * wave * 0.35, c.pos.y + 1.05 + Math.abs(wave) * 0.12, c.pos.z - Math.sin(c.yaw) * wave * 0.35);
        });
        arr.needsUpdate = true;
      }
    }
  }

  private buildSelectionBeacon() {
    this.selectionBeacon = new THREE.Group();
    this.selectionBeacon.visible = false;
    this.beaconMat = new THREE.MeshBasicMaterial({ color: '#ffd23f', toneMapped: false });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.03, 10, 48), this.beaconMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.03;
    const shaftMat = new THREE.MeshBasicMaterial({
      color: '#ffcf4d',
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 5, 32, 1, true), shaftMat);
    shaft.position.y = 2.5;
    const pinMat = new THREE.MeshStandardMaterial({ color: '#ffd23f', emissive: '#ff9f1c', emissiveIntensity: 1.2, roughness: 0.3 });
    const pin = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.4, 20), pinMat);
    pin.rotation.x = Math.PI;
    pin.position.y = 1.9;
    pin.name = 'pin';
    this.selectionBeacon.add(ring, shaft, pin);
    this.scene.add(this.selectionBeacon);
    this.disposables.push(ring.geometry, shaft.geometry, pin.geometry, this.beaconMat, shaftMat, pinMat);
  }

  private updateSightlineArc(seat: SeatData | null) {
    if (this.sightlineArcMesh) {
      this.scene.remove(this.sightlineArcMesh);
      this.sightlineArcMesh.geometry.dispose();
      this.sightlineMat?.dispose();
      this.sightlineArcMesh = null;
      this.sightlineMat = null;
    }
    if (!seat || this.currentMode === 'seat') return;
    const start = new THREE.Vector3(seat.eyePosition[0], seat.eyePosition[1] + 0.2, seat.eyePosition[2]);
    const end = new THREE.Vector3(...MAIN_RAMP_LOOK_TARGET);
    const mid = start.clone().lerp(end, 0.5);
    mid.y += 2.2;
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const tubeGeo = new THREE.TubeGeometry(curve, 48, 0.045, 8, false);
    this.sightlineMat = new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false });
    this.sightlineArcMesh = new THREE.Mesh(tubeGeo, this.sightlineMat);
    this.scene.add(this.sightlineArcMesh);
  }

  /* ================================================================ */
  /* Seat colours                                                     */
  /* ================================================================ */

  private getSeatVisualColor(seat: SeatData): THREE.Color {
    const sec = SECTION_MAP[seat.sectionId];
    if (seat.id === this.previewSeatId) return _color.set('#ffd23f');
    if (this.cartSeatIds.has(seat.id)) return _color.set('#25e6a5');
    if (this.bookedSeatIds.has(seat.id)) return _color.set('#d6b8ff');
    if (seat.isReserved) return _color.set(sec.accentHex).multiplyScalar(0.45);
    _color.set(sec.accentHex);
    if (seat.id === this.hoveredSeatId) return _color.lerp(new THREE.Color('#ffffff'), 0.45);
    return _color.multiplyScalar(0.9);
  }

  private paintSeat(seat: SeatData) {
    const ref = this.seatInstance.get(seat.id);
    if (!ref) return;
    ref.batch.fabric.setColorAt(ref.index, this.getSeatVisualColor(seat));
    if (ref.batch.fabric.instanceColor) ref.batch.fabric.instanceColor.needsUpdate = true;
  }

  private refreshSeatColors() {
    this.batches.forEach((b) => {
      b.seats.forEach((seat, i) => b.fabric.setColorAt(i, this.getSeatVisualColor(seat)));
      if (b.fabric.instanceColor) b.fabric.instanceColor.needsUpdate = true;
    });
  }

  /* ================================================================ */
  /* Camera                                                           */
  /* ================================================================ */

  private applyControlLimits(mode: CameraMode | 'flight') {
    const c = this.controls;
    if (mode === 'seat') {
      c.minDistance = 0.12;
      c.maxDistance = 0.12;
      c.enablePan = false;
      c.enableZoom = false;
      c.rotateSpeed = -0.32;
      c.minPolarAngle = Math.PI * 0.12;
      c.maxPolarAngle = Math.PI * 0.88;
    } else if (mode === 'flight') {
      c.minDistance = 0;
      c.maxDistance = Infinity;
      c.minPolarAngle = 0;
      c.maxPolarAngle = Math.PI;
    } else {
      c.minDistance = 1.5;
      c.maxDistance = 120;
      c.enablePan = true;
      c.enableZoom = true;
      c.rotateSpeed = 0.55;
      c.panSpeed = 0.7;
      c.minPolarAngle = 0.05;
      c.maxPolarAngle = Math.PI * 0.49;
    }
  }

  private flyTo(endPos: THREE.Vector3, endTarget: THREE.Vector3, duration: number, arcLift: number, mode: CameraMode, intro = false) {
    this.currentMode = mode;
    if (this.selectionBeacon) this.selectionBeacon.visible = mode !== 'seat' && !!this.previewSeatId;
    this.controls.autoRotate = false;
    this.lastInteraction = performance.now();
    if (mode !== 'section') this.highlightSection(null);

    if (this.prefersReducedMotion) {
      this.flight.active = false;
      this.applyControlLimits('flight');
      this.camera.position.copy(endPos);
      this.controls.target.copy(endTarget);
      this.finishFlight(mode);
      return;
    }

    this.applyControlLimits('flight');
    const f = this.flight;
    f.active = true;
    f.elapsed = 0;
    f.duration = duration;
    f.mode = mode;
    f.startPos.copy(this.camera.position);
    f.endPos.copy(endPos);
    f.controlPos.copy(f.startPos).lerp(f.endPos, 0.5);
    f.controlPos.y = Math.max(f.startPos.y, f.endPos.y) + arcLift;
    f.startTarget.copy(this.controls.target);
    f.endTarget.copy(endTarget);
    (f as CameraFlight & { intro?: boolean }).intro = intro;
    this.callbacks.onCameraFlightStateChange?.(true);
  }

  private finishFlight(mode: CameraMode) {
    if (mode === 'seat') {
      // turn the orbit into a "look around from your seat" control
      _v1.copy(this.controls.target).sub(this.camera.position).normalize();
      this.controls.target.copy(this.camera.position).addScaledVector(_v1, 0.12);
    }
    this.applyControlLimits(mode);
    this.controls.update();
  }

  private handleControlsStart = () => {
    this.lastInteraction = performance.now();
    this.controls.autoRotate = false;
    if (this.flight.active) {
      this.flight.active = false;
      this.finishFlight(this.flight.mode);
      this.callbacks.onCameraFlightStateChange?.(false);
    }
  };

  /* ================================================================ */
  /* Events                                                           */
  /* ================================================================ */

  private bindEvents() {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('pointerleave', this.onPointerLeave);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    window.addEventListener('resize', this.onResize);
  }

  private updatePointerNDC(event: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private pickSeat(): SeatData | null {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.fabricMeshes, false);
    if (hits.length && hits[0].instanceId !== undefined) {
      const batch = hits[0].object.userData.batch as ChairBatch;
      return batch.seats[hits[0].instanceId] ?? null;
    }
    return null;
  }

  private onPointerDown = (event: PointerEvent) => {
    this.pointerDownPos = { x: event.clientX, y: event.clientY };
    this.lastInteraction = performance.now();
  };

  private onPointerUp = (event: PointerEvent) => {
    const dx = event.clientX - this.pointerDownPos.x;
    const dy = event.clientY - this.pointerDownPos.y;
    if (dx * dx + dy * dy > 36) return;
    this.updatePointerNDC(event);
    const seat = this.pickSeat();
    if (seat) {
      this.callbacks.onSeatClick(seat);
      return;
    }
    const floorHits = this.raycaster.intersectObjects(this.env.sectionFloors, false);
    if (floorHits.length) {
      const sectionId = floorHits[0].object.userData.sectionId as SectionId | undefined;
      if (sectionId) this.callbacks.onSectionClick(sectionId);
    }
  };

  private onPointerMove = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return;
    const now = performance.now();
    if (now - this.lastHoverRaycast < 40) return;
    this.lastHoverRaycast = now;
    this.updatePointerNDC(event);
    const next = this.pickSeat();
    const nextId = next?.id ?? null;
    if (nextId !== this.hoveredSeatId) {
      const prev = this.hoveredSeatId ? this.seatById.get(this.hoveredSeatId) : null;
      this.hoveredSeatId = nextId;
      if (prev) this.paintSeat(prev);
      if (next) this.paintSeat(next);
    }
    this.renderer.domElement.style.cursor = next ? 'pointer' : 'grab';
    this.callbacks.onSeatHover(next, next ? { x: event.clientX, y: event.clientY } : undefined);
  };

  private onPointerLeave = () => {
    if (this.hoveredSeatId) {
      const prev = this.seatById.get(this.hoveredSeatId);
      this.hoveredSeatId = null;
      if (prev) this.paintSeat(prev);
    }
    this.callbacks.onSeatHover(null);
  };

  private onContextLost = (e: Event) => e.preventDefault();

  private onResize = () => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.composer?.setSize(width, height);
    this.gtao?.setSize(width, height);
  };

  /* ================================================================ */
  /* Frame loop                                                       */
  /* ================================================================ */

  private applyAtmosphere(t: number) {
    const a = sampleAtmosphere(this.hour, this.atm);
    const u = this.sky.material.uniforms;
    u.uTop.value.copy(a.skyTop);
    u.uHorizon.value.copy(a.skyHorizon);
    u.uSunColor.value.copy(a.sunColor);
    u.uNight.value = a.night;
    u.uTime.value = t;
    const elev = THREE.MathUtils.degToRad(a.sunElevation);
    const az = THREE.MathUtils.degToRad(151); // sun sets behind the stage, to the west
    const sunDir = _v1.set(Math.cos(elev) * Math.cos(az), Math.sin(elev), Math.cos(elev) * Math.sin(az) * -1).normalize();
    u.uSunDir.value.copy(sunDir);

    // key light follows sun, then hands over to the moon
    const moonDir = _v2.copy(u.uMoonDir.value as THREE.Vector3);
    const k = THREE.MathUtils.smoothstep(a.night, 0.45, 0.75);
    const lightDir = sunDir.clone().lerp(moonDir, k).normalize();
    if (lightDir.y < 0.15) lightDir.y = 0.15;
    this.keyLight.position.copy(lightDir.multiplyScalar(90));
    this.keyLight.color.copy(a.sunColor);
    this.keyLight.intensity = a.sunIntensity;

    this.hemi.color.copy(a.hemiSky);
    this.hemi.groundColor.copy(a.hemiGround);
    this.hemi.intensity = a.hemiIntensity;
    (this.scene.fog as THREE.Fog).color.copy(a.fog);
    this.renderer.toneMappingExposure = a.exposure;
    this.scene.environmentIntensity = THREE.MathUtils.lerp(0.75, 0.22, a.night);
    if (Math.abs(this.hour - this.lastEnvHour) > 0.2) this.updateSkyEnvironment();
    if (this.bloom) {
      this.bloom.strength = THREE.MathUtils.lerp(0.18, 0.95, a.night);
      this.bloom.threshold = THREE.MathUtils.lerp(0.92, 0.78, a.night);
    }
    return a;
  }

  /** Reflections & ambient lighting come from the real sky at the current show time */
  private updateSkyEnvironment() {
    this.lastEnvHour = this.hour;
    if (!this.skyEnvScene.children.length) {
      const dome = new THREE.Mesh(this.sky.geometry, this.sky.material);
      this.skyEnvScene.add(dome);
      const ground = new THREE.Mesh(new THREE.CircleGeometry(300, 32), new THREE.MeshBasicMaterial({ color: '#3d4a2a' }));
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = -2;
      this.skyEnvScene.add(ground);
      this.disposables.push(ground.geometry, ground.material as THREE.Material);
    }
    const ground = this.skyEnvScene.children[1] as THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>;
    ground.material.color.copy(this.atm.hemiGround).multiplyScalar(0.6);
    const rt = this.pmrem.fromScene(this.skyEnvScene, 0, 0.1, 1000);
    this.scene.environment = rt.texture;
    this.skyEnv?.dispose();
    this.skyEnv = rt;
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const delta = Math.min((now - this.lastFrame) / 1000, 0.1);
    this.lastFrame = now;
    this.elapsed += delta;
    const t = this.elapsed;

    // Smooth time-of-day transition
    if (Math.abs(this.hour - this.targetHour) > 0.001) {
      this.hour += (this.targetHour - this.hour) * Math.min(1, delta * 1.8);
    }
    const a = this.applyAtmosphere(t);

    // Camera flight
    const f = this.flight as CameraFlight & { intro?: boolean };
    if (f.active) {
      f.elapsed += delta;
      const rawT = Math.min(1, f.elapsed / f.duration);
      const e = f.intro ? easeOutQuint(rawT) : easeInOutSine(rawT);
      const inv = 1 - e;
      _v1.copy(f.startPos).multiplyScalar(inv * inv).addScaledVector(f.controlPos, 2 * inv * e).addScaledVector(f.endPos, e * e);
      this.camera.position.copy(_v1);
      // target eases slightly ahead so the camera "looks into" the turn
      const te = Math.min(1, e * 1.15);
      this.controls.target.lerpVectors(f.startTarget, f.endTarget, te);
      if (rawT >= 1) {
        f.active = false;
        this.finishFlight(f.mode);
        this.callbacks.onCameraFlightStateChange?.(false);
      }
    } else if (this.currentMode === 'arena' && !this.prefersReducedMotion) {
      // gentle idle orbit after a few seconds of no input
      if (performance.now() - this.lastInteraction > 7000) {
        this.controls.autoRotate = true;
        this.controls.autoRotateSpeed = 0.35;
      }
    }
    this.controls.update();

    // Music
    const audio: AudioFrame = this.audioProvider?.() ?? { level: 0, bass: 0, beat: 0, playing: false };
    const beat = audio.playing ? audio.beat : 0;

    this.stage.update(t, delta, audio, a.night);
    this.nature.update(t, a.night);
    this.env.update(t, delta, a.night, beat);
    this.updateCrowd(t, audio.playing ? Math.max(audio.beat, audio.level) : 0.3, a.night);

    // Beacon pulse
    if (this.selectionBeacon.visible) {
      const pulse = 1 + Math.sin(t * 3.2) * 0.08;
      this.selectionBeacon.scale.set(pulse, 1, pulse);
      const pin = this.selectionBeacon.getObjectByName('pin');
      if (pin) pin.position.y = 1.9 + Math.sin(t * 2.4) * 0.12;
      this.beaconMat.color.setHSL(0.13, 1, 0.55 + Math.sin(t * 3.2) * 0.08);
    }
    if (this.sightlineMat) this.sightlineMat.opacity = 0.55 + Math.sin(t * 2.6) * 0.25;

    // Selected section shimmer
    if (this.highlightedSection) {
      const mats = this.sectionMaterials.get(this.highlightedSection);
      const accent = SECTION_MAP[this.highlightedSection].accentHex;
      const k = (0.18 + Math.sin(t * 2.4) * 0.1) * (0.6 + a.night * 0.6);
      mats?.forEach((m) => m.emissive.set(accent).multiplyScalar(k));
    }

    if (this.composer) this.composer.render(delta);
    else this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) this.afterDraw(this.tick);
    else this.frameId = requestAnimationFrame(this.tick);
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('pointerleave', this.onPointerLeave);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    window.removeEventListener('resize', this.onResize);
    this.controls.removeEventListener('start', this.handleControlsStart);
    this.controls.dispose();
    this.updateSightlineArc(null);
    this.env.dispose();
    this.stage.dispose();
    this.nature.dispose();
    this.skyEnv?.dispose();
    this.roomEnv?.dispose();
    this.pmrem.dispose();
    disposeChairGeometries();
    this.disposables.forEach((d) => d.dispose());
    this.composer?.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) this.container.removeChild(dom);
  }
}
