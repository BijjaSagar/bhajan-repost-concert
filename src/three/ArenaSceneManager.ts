import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  FULL_ARENA_CAMERA,
  MAIN_RAMP_LOOK_TARGET,
  MAIN_RAMP_SINGER_POS,
  RAMP_SINGER_CAMERA,
  SECTION_MAP,
  SeatData,
  SectionId,
  VENUE_SECTIONS,
  VenueSection,
} from '../data/venueData';
import {
  createContactShadowTexture,
  createFloorGridTexture,
  createRampSurfaceTexture,
  createSectionLabelTexture,
  createStageBackdropTexture,
} from './proceduralTextures';

export type CameraMode = 'arena' | 'section' | 'seat' | 'ramp';

export interface SceneCallbacks {
  onSeatClick: (seat: SeatData) => void;
  onSeatHover: (seat: SeatData | null, screenPos?: { x: number; y: number }) => void;
  onSectionClick: (sectionId: SectionId) => void;
  onCameraFlightStateChange?: (isFlying: boolean) => void;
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
}

// Reusable scratch math objects (zero GC in render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _color = new THREE.Color();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3(1, 1, 1);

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

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export class ArenaSceneManager {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private seats: SeatData[];
  private seatIndexMap = new Map<string, number>();

  private isSoftwareGl: boolean;
  private prefersReducedMotion: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();

  private seatInstancedMesh!: THREE.InstancedMesh;
  private loungeChairInstancedMesh!: THREE.InstancedMesh;
  private seatLookupByInstance: SeatData[] = [];
  private loungeLookupByInstance: SeatData[] = [];

  private sectionFloorMeshes: THREE.Mesh[] = [];
  private selectionBeacon!: THREE.Group;
  private sightlineArcMesh: THREE.Mesh | null = null;
  private singerGroup!: THREE.Group;
  private singerRightArm!: THREE.Group;
  private templeFlagMesh!: THREE.Mesh;
  private spotBeamMesh!: THREE.Mesh;

  private previewSeatId: string | null = null;
  private hoveredSeatId: string | null = null;
  private cartSeatIds = new Set<string>();
  private bookedSeatIds = new Set<string>();
  private currentMode: CameraMode = 'arena';

  private flight: CameraFlight = {
    active: false,
    elapsed: 0,
    duration: 1.35,
    startPos: new THREE.Vector3(),
    controlPos: new THREE.Vector3(),
    endPos: new THREE.Vector3(),
    startTarget: new THREE.Vector3(),
    endTarget: new THREE.Vector3(),
  };

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private lastHoverRaycast = 0;
  private pointerDownPos = { x: 0, y: 0 };

  private disposables: Array<{ dispose: () => void }> = [];

  constructor(
    container: HTMLElement,
    seats: SeatData[],
    callbacks: SceneCallbacks,
  ) {
    this.container = container;
    this.seats = seats;
    this.callbacks = callbacks;
    seats.forEach((s, idx) => this.seatIndexMap.set(s.id, idx));

    this.isSoftwareGl = detectSoftwareWebGL();
    this.prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    // 1. Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // 2. Scene & Fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0f0607);
    this.scene.fog = new THREE.FogExp2(0x0f0607, 0.0082);

    // 3. Studio Environment Reflection (RoomEnvironment)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.disposables.push(envTex);
    pmrem.dispose();

    // 4. Camera & OrbitControls
    this.camera = new THREE.PerspectiveCamera(48, width / height, 0.2, 220);
    this.camera.position.set(...FULL_ARENA_CAMERA.position);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...FULL_ARENA_CAMERA.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.minDistance = 0.8;
    this.controls.maxDistance = 78;
    this.controls.panSpeed = 0.75;
    this.controls.rotateSpeed = 0.65;
    this.controls.update();

    // Cancel automated camera shuttle if user takes manual control
    this.controls.addEventListener('start', this.handleControlsStart);

    // 5. Build Scene Architecture
    this.setupLighting();
    this.buildCourtyardEnvironment();
    this.buildStageComplex();
    this.buildMainRampAndSinger();
    this.buildArenaSections();
    this.buildInteractiveSeats();
    this.buildSelectionBeacon();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // 6. Bind Events
    this.bindEvents();

    // 7. Start Paced Render Loop
    this.clock.start();
    this.tick();
  }

  private handleControlsStart = () => {
    if (this.flight.active) {
      this.flight.active = false;
      this.callbacks.onCameraFlightStateChange?.(false);
    }
  };

  private setupLighting() {
    // Cool/Warm Hemisphere fill
    const hemi = new THREE.HemisphereLight(0x4b3b68, 0x220c0e, 0.9);
    hemi.position.set(0, 40, 0);
    this.scene.add(hemi);

    // Primary Warm Key Directional Light (Shadow Caster #1)
    const keyLight = new THREE.DirectionalLight(0xffe6bd, 1.55);
    keyLight.position.set(20, 38, 22);
    keyLight.target.position.set(0, 0, -4);
    this.scene.add(keyLight.target);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.near = 5;
      keyLight.shadow.camera.far = 95;
      const d = 34;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(keyLight);

    // Rim Backlight separating stage temple silhouette
    const rimLight = new THREE.DirectionalLight(0xff8c42, 0.85);
    rimLight.position.set(-18, 24, -36);
    this.scene.add(rimLight);

    // Dedicated Golden SpotLight on the Main Ramp Singer (Shadow Caster #2)
    const rampSpot = new THREE.SpotLight(0xffcf6b, 42, 42, Math.PI / 7, 0.45, 1.4);
    rampSpot.position.set(0, 15.5, -5.5);
    rampSpot.target.position.set(...MAIN_RAMP_SINGER_POS);
    this.scene.add(rampSpot.target);
    if (!this.isSoftwareGl) {
      rampSpot.castShadow = true;
      rampSpot.shadow.mapSize.set(1024, 1024);
      rampSpot.shadow.bias = -0.0003;
    }
    this.scene.add(rampSpot);

    // Crimson & Cobalt atmospheric wash on main stage
    const stageWarmWash = new THREE.PointLight(0xff5a2a, 18, 26, 1.5);
    stageWarmWash.position.set(0, 7.5, -20.5);
    this.scene.add(stageWarmWash);

    const cobaltAccentLeft = new THREE.PointLight(0x2b59ff, 12, 22, 1.6);
    cobaltAccentLeft.position.set(-10, 5.5, -18.5);
    this.scene.add(cobaltAccentLeft);

    const cobaltAccentRight = new THREE.PointLight(0x2b59ff, 12, 22, 1.6);
    cobaltAccentRight.position.set(10, 5.5, -18.5);
    this.scene.add(cobaltAccentRight);
  }

  private buildCourtyardEnvironment() {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const floorTex = createFloorGridTexture(maxAniso);
    this.disposables.push(floorTex);

    // Expansive courtyard ground (never floating in an empty void)
    const groundGeo = new THREE.CircleGeometry(110, 64);
    const groundMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.88,
      metalness: 0.08,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    ground.receiveShadow = true;
    this.scene.add(ground);
    this.disposables.push(groundGeo, groundMat);

    // Arena boundary plinth perimeter with warm saffron rim lighting
    const arenaPadGeo = new THREE.BoxGeometry(42, 0.14, 56);
    const arenaPadMat = new THREE.MeshStandardMaterial({
      color: 0x1a1011,
      roughness: 0.82,
      metalness: 0.15,
    });
    const arenaPad = new THREE.Mesh(arenaPadGeo, arenaPadMat);
    arenaPad.position.set(0, -0.04, 0.5);
    arenaPad.receiveShadow = true;
    this.scene.add(arenaPad);
    this.disposables.push(arenaPadGeo, arenaPadMat);

    // Perimeter festive torana light pillars (InstancedMesh > 16 pillars)
    const pillarGeo = new THREE.CylinderGeometry(0.18, 0.24, 6.2, 10);
    const pillarMat = new THREE.MeshStandardMaterial({
      color: 0x451215,
      roughness: 0.45,
      metalness: 0.55,
    });
    const lanternGeo = new THREE.SphereGeometry(0.32, 12, 12);
    const lanternMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });

    const pillarPositions: Array<[number, number]> = [];
    for (let z = -22; z <= 26; z += 8) {
      pillarPositions.push([-22.5, z], [22.5, z]);
    }
    for (let x = -16; x <= 16; x += 8) {
      pillarPositions.push([x, 28.5]);
    }

    const pillarInst = new THREE.InstancedMesh(pillarGeo, pillarMat, pillarPositions.length);
    const lanternInst = new THREE.InstancedMesh(lanternGeo, lanternMat, pillarPositions.length);
    const dummy = new THREE.Object3D();

    pillarPositions.forEach(([px, pz], idx) => {
      dummy.position.set(px, 3.1, pz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pillarInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(px, 6.45, pz);
      dummy.updateMatrix();
      lanternInst.setMatrixAt(idx, dummy.matrix);
    });
    pillarInst.computeBoundingSphere();
    lanternInst.computeBoundingSphere();
    this.scene.add(pillarInst, lanternInst);
    this.disposables.push(pillarGeo, pillarMat, lanternGeo, lanternMat);
  }

  private buildStageComplex() {
    const stageGroup = new THREE.Group();
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // 1. Primary Stage Deck (X: -12.5..12.5, Z: -25..-18, y = 1.8)
    const deckGeo = new THREE.BoxGeometry(25, 1.8, 7.2);
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0x261a1b,
      roughness: 0.55,
      metalness: 0.25,
    });
    const deck = new THREE.Mesh(deckGeo, deckMat);
    deck.position.set(0, 0.9, -21.6);
    deck.castShadow = true;
    deck.receiveShadow = true;
    stageGroup.add(deck);

    // Crimson & Gold Front Fascia Trim
    const fasciaGeo = new THREE.BoxGeometry(25.2, 0.35, 7.4);
    const fasciaMat = new THREE.MeshStandardMaterial({
      color: 0x8c0b0e,
      roughness: 0.4,
      metalness: 0.45,
    });
    const fascia = new THREE.Mesh(fasciaGeo, fasciaMat);
    fascia.position.set(0, 1.65, -21.6);
    stageGroup.add(fascia);

    const goldTrimGeo = new THREE.BoxGeometry(25.3, 0.1, 7.5);
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.55,
      metalness: 0.85,
      roughness: 0.2,
    });
    const goldTrim = new THREE.Mesh(goldTrimGeo, goldMat);
    goldTrim.position.set(0, 1.82, -21.6);
    stageGroup.add(goldTrim);

    // 2. Luminous Bhajan Repost LED Backdrop Screen
    const backdropTex = createStageBackdropTexture(maxAniso);
    const screenGeo = new THREE.PlaneGeometry(18.5, 9.2);
    const screenMat = new THREE.MeshStandardMaterial({
      map: backdropTex,
      emissiveMap: backdropTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.72,
      roughness: 0.35,
      metalness: 0.1,
    });
    const screen = new THREE.Mesh(screenGeo, screenMat);
    screen.position.set(0, 6.45, -24.7);
    stageGroup.add(screen);

    // Screen metallic truss frame
    const frameGeo = new THREE.BoxGeometry(19.2, 9.8, 0.45);
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x181416,
      metalness: 0.8,
      roughness: 0.28,
    });
    const frame = new THREE.Mesh(frameGeo, frameMat);
    frame.position.set(0, 6.45, -24.98);
    stageGroup.add(frame);

    // 3. Temple Mandap Arch & Golden Kalash Finials over Stage
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-11.5, 1.8, -23.4),
      new THREE.Vector3(-10.2, 9.8, -23.4),
      new THREE.Vector3(0, 12.6, -23.4),
      new THREE.Vector3(10.2, 9.8, -23.4),
      new THREE.Vector3(11.5, 1.8, -23.4),
    ]);
    const archGeo = new THREE.TubeGeometry(archCurve, 40, 0.28, 12, false);
    const brassMat = new THREE.MeshPhysicalMaterial({
      color: 0xf59e0b,
      metalness: 0.92,
      roughness: 0.18,
      clearcoat: 0.6,
    });
    const archMesh = new THREE.Mesh(archGeo, brassMat);
    stageGroup.add(archMesh);

    // Golden Kalash Finial at Peak of Stage Arch (LatheGeometry)
    const kalashPts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.45, 0.15),
      new THREE.Vector2(0.55, 0.55),
      new THREE.Vector2(0.28, 0.95),
      new THREE.Vector2(0.36, 1.15),
      new THREE.Vector2(0.08, 1.65),
      new THREE.Vector2(0, 1.85),
    ];
    const kalashGeo = new THREE.LatheGeometry(kalashPts, 24);
    const kalash = new THREE.Mesh(kalashGeo, brassMat);
    kalash.position.set(0, 12.55, -23.4);
    stageGroup.add(kalash);

    // Fluttering Saffron Flag above Kalash
    const flagGeo = new THREE.PlaneGeometry(1.9, 0.85, 8, 2);
    const flagMat = new THREE.MeshStandardMaterial({
      color: 0xff8c00,
      emissive: 0xd97706,
      emissiveIntensity: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.5,
    });
    this.templeFlagMesh = new THREE.Mesh(flagGeo, flagMat);
    this.templeFlagMesh.position.set(0.95, 14.1, -23.4);
    stageGroup.add(this.templeFlagMesh);

    // 4. Twin Flanking Line-Array Speaker Towers (Composite Groups)
    const spkCabGeo = new THREE.BoxGeometry(1.4, 0.55, 0.95);
    const spkMat = new THREE.MeshStandardMaterial({
      color: 0x16161a,
      roughness: 0.55,
      metalness: 0.35,
    });
    const trussColGeo = new THREE.BoxGeometry(0.45, 8.8, 0.45);
    [-11.4, 11.4].forEach((sx) => {
      const tower = new THREE.Group();
      tower.position.set(sx, 1.8, -19.2);

      const trussCol = new THREE.Mesh(trussColGeo, frameMat);
      trussCol.position.set(0, 4.4, -0.5);
      tower.add(trussCol);

      for (let i = 0; i < 5; i++) {
        const cab = new THREE.Mesh(spkCabGeo, spkMat);
        cab.position.set(0, 4.6 + i * 0.65, 0.35);
        cab.rotation.x = 0.08 * (4 - i);
        tower.add(cab);
      }
      stageGroup.add(tower);
    });

    // 5. Devotional Ensemble Instruments on Stage Risers (Tanpura & Dholak)
    const riserGeo = new THREE.BoxGeometry(3.6, 0.35, 2.6);
    const riserMat = new THREE.MeshStandardMaterial({
      color: 0x5c0a0d,
      roughness: 0.6,
    });
    [-5.2, 5.2].forEach((rx) => {
      const riser = new THREE.Mesh(riserGeo, riserMat);
      riser.position.set(rx, 1.98, -21.2);
      stageGroup.add(riser);
    });

    // Composite Tanpura on left riser
    const tanpura = new THREE.Group();
    tanpura.position.set(-5.2, 2.16, -21.0);
    const gourdGeo = new THREE.SphereGeometry(0.38, 18, 14);
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x8b4513,
      roughness: 0.35,
      metalness: 0.12,
    });
    const gourd = new THREE.Mesh(gourdGeo, woodMat);
    gourd.scale.set(1, 0.72, 1.15);
    gourd.position.y = 0.28;
    const neckGeo = new THREE.CylinderGeometry(0.055, 0.075, 1.35, 10);
    const neck = new THREE.Mesh(neckGeo, woodMat);
    neck.position.set(0, 0.92, -0.15);
    neck.rotation.x = -0.25;
    tanpura.add(gourd, neck);
    stageGroup.add(tanpura);

    // Composite Dholak on right riser
    const dholak = new THREE.Group();
    dholak.position.set(5.2, 2.42, -21.0);
    const drumGeo = new THREE.CylinderGeometry(0.24, 0.26, 0.85, 18);
    const drum = new THREE.Mesh(drumGeo, woodMat);
    drum.rotation.z = Math.PI / 2;
    const headGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.06, 18);
    const parchmentMat = new THREE.MeshStandardMaterial({
      color: 0xf5e8d0,
      roughness: 0.7,
    });
    const headL = new THREE.Mesh(headGeo, parchmentMat);
    headL.rotation.z = Math.PI / 2;
    headL.position.x = -0.44;
    const headR = new THREE.Mesh(headGeo, parchmentMat);
    headR.rotation.z = Math.PI / 2;
    headR.position.x = 0.44;
    dholak.add(drum, headL, headR);
    stageGroup.add(dholak);

    // Stage floor label
    const stageLabelTex = createSectionLabelTexture('MAIN STAGE', 'ENSEMBLE & MANDAP', maxAniso, true);
    const stageLabelMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(8.5, 2.6),
      new THREE.MeshBasicMaterial({ map: stageLabelTex, transparent: true, depthWrite: false }),
    );
    stageLabelMesh.rotation.x = -Math.PI / 2;
    stageLabelMesh.position.set(0, 1.85, -20.2);
    stageGroup.add(stageLabelMesh);

    this.scene.add(stageGroup);
    this.disposables.push(
      backdropTex,
      deckGeo,
      deckMat,
      fasciaGeo,
      fasciaMat,
      goldTrimGeo,
      goldMat,
      screenGeo,
      screenMat,
      frameGeo,
      frameMat,
      archGeo,
      brassMat,
      kalashGeo,
      flagGeo,
      flagMat,
      spkCabGeo,
      spkMat,
      trussColGeo,
      riserGeo,
      riserMat,
      gourdGeo,
      woodMat,
      neckGeo,
      drumGeo,
      headGeo,
      parchmentMat,
      stageLabelTex,
    );
  }

  private buildMainRampAndSinger() {
    const rampGroup = new THREE.Group();
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // T-shaped Ramp + Central Octagonal Bulge matching the floorplan exactly
    const rampShape = new THREE.Shape();
    rampShape.moveTo(-1.75, 18.0); // Z = -18.0
    rampShape.lineTo(1.75, 18.0);
    rampShape.lineTo(1.75, 11.4); // Z = -11.4
    rampShape.lineTo(3.2, 10.2); // Bulge out for central RAMP
    rampShape.lineTo(3.2, 6.2); // Z = -6.2
    rampShape.lineTo(1.75, 5.0);
    rampShape.lineTo(1.75, -2.8); // Z = +2.8
    rampShape.lineTo(-1.75, -2.8);
    rampShape.lineTo(-1.75, 5.0);
    rampShape.lineTo(-3.2, 6.2);
    rampShape.lineTo(-3.2, 10.2);
    rampShape.lineTo(-1.75, 11.4);
    rampShape.closePath();

    const rampGeo = new THREE.ExtrudeGeometry(rampShape, {
      depth: 1.55,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.08,
      bevelSegments: 2,
    });

    const rampTex = createRampSurfaceTexture(maxAniso);
    const rampMat = new THREE.MeshStandardMaterial({
      color: 0x3b2a2d,
      roughness: 0.48,
      metalness: 0.25,
    });
    const rampMesh = new THREE.Mesh(rampGeo, rampMat);
    rampMesh.rotation.x = -Math.PI / 2;
    rampMesh.position.y = 0.02;
    rampMesh.castShadow = true;
    rampMesh.receiveShadow = true;
    rampGroup.add(rampMesh);

    // Central Octagonal Performer Platform Mat
    const centerMatGeo = new THREE.CylinderGeometry(2.6, 2.75, 0.08, 8);
    const centerMatMat = new THREE.MeshStandardMaterial({
      map: rampTex,
      roughness: 0.45,
      metalness: 0.2,
    });
    const centerPad = new THREE.Mesh(centerMatGeo, centerMatMat);
    centerPad.position.set(0, 1.66, -8.2);
    centerPad.receiveShadow = true;
    rampGroup.add(centerPad);

    // Glowing Golden Perimeter Ring on Central Ramp
    const ringGeo = new THREE.TorusGeometry(2.68, 0.06, 10, 32);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.4,
      roughness: 0.2,
      metalness: 0.85,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 1.71, -8.2);
    rampGroup.add(ring);

    // Ramp Floor Label ("RAMP · LEAD VOCALIST")
    const rampLabelTex = createSectionLabelTexture('RAMP', 'LEAD PERFORMER', maxAniso, true);
    const rampLabel = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 1.4),
      new THREE.MeshBasicMaterial({ map: rampLabelTex, transparent: true, depthWrite: false }),
    );
    rampLabel.rotation.x = -Math.PI / 2;
    rampLabel.position.set(0, 1.68, -2.5);
    rampGroup.add(rampLabel);

    // Composite 3D Lead Singer / Bhajan Vocalist standing on the Main Ramp
    this.singerGroup = new THREE.Group();
    this.singerGroup.position.set(...MAIN_RAMP_SINGER_POS);

    // Contact shadow beneath singer
    const shadowTex = createContactShadowTexture();
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 1.6),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.06;
    this.singerGroup.add(contactShadow);

    // Kurta/Dhoti lower drape
    const dhotiGeo = new THREE.CylinderGeometry(0.24, 0.34, 0.92, 16);
    const creamClothMat = new THREE.MeshStandardMaterial({
      color: 0xf5e8d0,
      roughness: 0.78,
      metalness: 0.05,
    });
    const dhoti = new THREE.Mesh(dhotiGeo, creamClothMat);
    dhoti.position.y = 0.48;
    dhoti.castShadow = true;
    this.singerGroup.add(dhoti);

    // Royal Crimson & Gold Bandi Jacket Torso
    const torsoGeo = new THREE.CylinderGeometry(0.23, 0.25, 0.66, 16);
    const crimsonJacketMat = new THREE.MeshStandardMaterial({
      color: 0x9b0e11,
      roughness: 0.55,
      metalness: 0.12,
    });
    const torso = new THREE.Mesh(torsoGeo, crimsonJacketMat);
    torso.position.y = 1.24;
    torso.castShadow = true;
    this.singerGroup.add(torso);

    // Saffron Silk Shawl Draped Over Shoulder
    const shawlCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.26, 0.95, 0.16),
      new THREE.Vector3(-0.24, 1.52, 0.14),
      new THREE.Vector3(0.08, 1.54, -0.18),
      new THREE.Vector3(0.26, 1.15, -0.2),
    ]);
    const shawlGeo = new THREE.TubeGeometry(shawlCurve, 20, 0.075, 8, false);
    const saffronMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xb45309,
      emissiveIntensity: 0.25,
      roughness: 0.45,
    });
    const shawl = new THREE.Mesh(shawlGeo, saffronMat);
    this.singerGroup.add(shawl);

    // Head + Tilak Accent
    const headGeo = new THREE.SphereGeometry(0.17, 18, 18);
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xc68b59,
      roughness: 0.62,
    });
    const head = new THREE.Mesh(headGeo, skinMat);
    head.position.y = 1.74;
    head.castShadow = true;
    this.singerGroup.add(head);

    const hairGeo = new THREE.SphereGeometry(0.176, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x1a1414, roughness: 0.8 });
    const hair = new THREE.Mesh(hairGeo, hairMat);
    hair.position.y = 1.76;
    hair.rotation.x = -0.25;
    this.singerGroup.add(hair);

    // Raised Singing Right Arm (Animated gently in loop)
    this.singerRightArm = new THREE.Group();
    this.singerRightArm.position.set(0.25, 1.48, 0.05);
    const armGeo = new THREE.CylinderGeometry(0.055, 0.048, 0.52, 10);
    const armMesh = new THREE.Mesh(armGeo, creamClothMat);
    armMesh.position.set(0.08, 0.14, 0.18);
    armMesh.rotation.set(0.95, 0, -0.35);
    this.singerRightArm.add(armMesh);
    this.singerGroup.add(this.singerRightArm);

    // Brass Microphone Stand in Front of Singer
    const micStandMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      metalness: 0.9,
      roughness: 0.2,
    });
    const micBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.05, 16), micStandMat);
    micBase.position.set(0, 0.05, 0.55);
    const micPole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 1.42, 10), micStandMat);
    micPole.position.set(0, 0.76, 0.55);
    const micHead = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 12), micStandMat);
    micHead.position.set(0, 1.49, 0.48);
    this.singerGroup.add(micBase, micPole, micHead);

    rampGroup.add(this.singerGroup);

    // Translucent Golden Spotlight Cone over Singer
    const beamGeo = new THREE.CylinderGeometry(0.4, 3.1, 13.5, 24, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0.075,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.spotBeamMesh = new THREE.Mesh(beamGeo, beamMat);
    this.spotBeamMesh.position.set(0, 8.4, -8.2);
    rampGroup.add(this.spotBeamMesh);

    this.scene.add(rampGroup);
    this.disposables.push(
      rampGeo,
      rampTex,
      rampMat,
      centerMatGeo,
      centerMatMat,
      ringGeo,
      ringMat,
      rampLabelTex,
      shadowTex,
      dhotiGeo,
      creamClothMat,
      torsoGeo,
      crimsonJacketMat,
      shawlGeo,
      saffronMat,
      headGeo,
      skinMat,
      hairGeo,
      hairMat,
      armGeo,
      micStandMat,
      beamGeo,
      beamMat,
    );
  }

  private buildArenaSections() {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x9df4ee,
      metalness: 0.05,
      roughness: 0.12,
      transparent: true,
      opacity: this.isSoftwareGl ? 0.35 : 0.28,
      transmission: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const brassRailMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      metalness: 0.88,
      roughness: 0.22,
    });
    const supportPillarMat = new THREE.MeshStandardMaterial({
      color: 0x261a1c,
      metalness: 0.65,
      roughness: 0.4,
    });
    this.disposables.push(glassMat, brassRailMat, supportPillarMat);

    VENUE_SECTIONS.forEach((sec) => {
      const shape = new THREE.Shape();
      sec.polygon.forEach((pt, idx) => {
        if (idx === 0) shape.moveTo(pt.x, -pt.z);
        else shape.lineTo(pt.x, -pt.z);
      });
      shape.closePath();

      const extrudeDepth = Math.max(0.12, sec.deckHeight);
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: extrudeDepth,
        bevelEnabled: true,
        bevelThickness: 0.05,
        bevelSize: 0.06,
        bevelSegments: 2,
      });

      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(sec.color),
        roughness: sec.elevated ? 0.35 : 0.62,
        metalness: sec.elevated ? 0.18 : 0.08,
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.01;
      mesh.receiveShadow = true;
      mesh.castShadow = sec.elevated;
      mesh.userData = { sectionId: sec.id };
      this.scene.add(mesh);
      this.sectionFloorMeshes.push(mesh);
      this.disposables.push(geo, mat);

      // Add stepped risers visually for Platinum / Gold / Silver
      if (sec.id === 'platinum' || sec.id === 'gold' || sec.id === 'silver') {
        const minZ = Math.min(...sec.polygon.map((p) => p.z));
        const maxZ = Math.max(...sec.polygon.map((p) => p.z));
        const rows = sec.id === 'silver' ? 4 : 3;
        const stepH = sec.id === 'silver' ? 0.22 : sec.id === 'gold' ? 0.18 : 0.14;
        const rowDepth = (maxZ - minZ) / rows;

        for (let r = 1; r < rows; r++) {
          const riserGeo = new THREE.BoxGeometry(36.8, stepH * r, maxZ - (minZ + r * rowDepth));
          const riserMat = new THREE.MeshStandardMaterial({
            color: new THREE.Color(sec.color).multiplyScalar(0.94),
            roughness: 0.6,
          });
          const riser = new THREE.Mesh(riserGeo, riserMat);
          const zStart = minZ + r * rowDepth;
          riser.position.set(0, sec.deckHeight + (stepH * r) / 2, (zStart + maxZ) / 2);
          riser.receiveShadow = true;
          this.scene.add(riser);
          this.disposables.push(riserGeo, riserMat);
        }
      }

      // Elevated VIP Lounge Glass & Brass Balustrades + Pillars
      if (sec.elevated) {
        const minX = Math.min(...sec.polygon.map((p) => p.x));
        const maxX = Math.max(...sec.polygon.map((p) => p.x));
        const minZ = Math.min(...sec.polygon.map((p) => p.z));
        const maxZ = Math.max(...sec.polygon.map((p) => p.z));
        const innerX = sec.id === 'lounge-left' ? maxX - 0.12 : minX + 0.12;
        const depthZ = maxZ - minZ;
        const centerZ = (minZ + maxZ) / 2;

        // Glass safety balustrade facing the ramp
        const glassGeo = new THREE.PlaneGeometry(depthZ - 0.2, 0.95);
        const glass = new THREE.Mesh(glassGeo, glassMat);
        glass.rotation.y = Math.PI / 2;
        glass.position.set(innerX, sec.deckHeight + 0.55, centerZ);
        this.scene.add(glass);

        // Top brass handrail
        const railGeo = new THREE.BoxGeometry(0.1, 0.08, depthZ);
        const rail = new THREE.Mesh(railGeo, brassRailMat);
        rail.position.set(innerX, sec.deckHeight + 1.04, centerZ);
        this.scene.add(rail);

        // Front & back end rails
        const endRailGeo = new THREE.BoxGeometry(maxX - minX, 0.08, 0.1);
        const frontRail = new THREE.Mesh(endRailGeo, brassRailMat);
        frontRail.position.set((minX + maxX) / 2, sec.deckHeight + 1.04, minZ + 0.12);
        const backRail = new THREE.Mesh(endRailGeo, brassRailMat);
        backRail.position.set((minX + maxX) / 2, sec.deckHeight + 1.04, maxZ - 0.12);
        this.scene.add(frontRail, backRail);

        this.disposables.push(glassGeo, railGeo, endRailGeo);
      }

      // Section Floor Decal Label
      const labelPos = this.getSectionLabelPosition(sec);
      const labelTex = createSectionLabelTexture(
        sec.name,
        sec.elevated ? 'ELEVATED VIP · ₹' + sec.price : '₹' + sec.price,
        maxAniso,
        false,
      );
      const labelGeo = new THREE.PlaneGeometry(
        sec.id === 'platinum' || sec.id === 'gold' || sec.id === 'silver' ? 9.5 : 5.6,
        sec.id === 'platinum' || sec.id === 'gold' || sec.id === 'silver' ? 2.8 : 1.75,
      );
      const labelMat = new THREE.MeshBasicMaterial({
        map: labelTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const labelMesh = new THREE.Mesh(labelGeo, labelMat);
      labelMesh.rotation.x = -Math.PI / 2;
      labelMesh.position.set(labelPos.x, labelPos.y, labelPos.z);
      this.scene.add(labelMesh);
      this.disposables.push(labelTex, labelGeo, labelMat);
    });
  }

  private getSectionLabelPosition(sec: VenueSection): { x: number; y: number; z: number } {
    switch (sec.id) {
      case 'fan-pit-left':
        return { x: -7.2, y: sec.deckHeight + 0.08, z: -12.4 };
      case 'fan-pit-right':
        return { x: 7.2, y: sec.deckHeight + 0.08, z: -12.4 };
      case 'lounge-left':
        return { x: -15.2, y: sec.deckHeight + 0.08, z: -8.5 };
      case 'lounge-right':
        return { x: 15.2, y: sec.deckHeight + 0.08, z: -8.5 };
      case 'diamond-left':
        return { x: -10.5, y: sec.deckHeight + 0.08, z: -1.4 };
      case 'diamond-right':
        return { x: 10.5, y: sec.deckHeight + 0.08, z: -1.4 };
      case 'platinum':
        return { x: 0, y: sec.deckHeight + 0.45, z: 6.6 };
      case 'gold':
        return { x: 0, y: sec.deckHeight + 0.55, z: 13.4 };
      case 'silver':
        return { x: 0, y: sec.deckHeight + 0.9, z: 21.4 };
    }
  }

  private buildInteractiveSeats() {
    const standardSeats: SeatData[] = [];
    const loungeSeats: SeatData[] = [];

    this.seats.forEach((s) => {
      if (s.sectionId === 'lounge-left' || s.sectionId === 'lounge-right') {
        loungeSeats.push(s);
      } else {
        standardSeats.push(s);
      }
    });

    this.seatLookupByInstance = standardSeats;
    this.loungeLookupByInstance = loungeSeats;

    // Standard Pod / Seat Geometry (beveled standing/seat marker)
    const seatGeo = new THREE.CylinderGeometry(0.46, 0.52, 0.24, 14);
    const seatMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.38,
      metalness: 0.22,
    });
    this.seatInstancedMesh = new THREE.InstancedMesh(seatGeo, seatMat, standardSeats.length);
    this.seatInstancedMesh.castShadow = !this.isSoftwareGl;
    this.seatInstancedMesh.receiveShadow = true;

    standardSeats.forEach((seat, idx) => {
      _v1.set(seat.position[0], seat.position[1] + 0.16, seat.position[2]);
      _mat4.compose(_v1, _quat, _scale);
      this.seatInstancedMesh.setMatrixAt(idx, _mat4);
    });
    this.seatInstancedMesh.instanceMatrix.needsUpdate = true;
    this.seatInstancedMesh.computeBoundingSphere();
    this.scene.add(this.seatInstancedMesh);

    // Lounge VIP Plush Pod Geometry
    const loungeGeo = new THREE.CylinderGeometry(0.56, 0.58, 0.42, 16);
    const loungeMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.28,
      metalness: 0.25,
      clearcoat: 0.4,
    });
    this.loungeChairInstancedMesh = new THREE.InstancedMesh(
      loungeGeo,
      loungeMat,
      loungeSeats.length,
    );
    this.loungeChairInstancedMesh.castShadow = !this.isSoftwareGl;

    loungeSeats.forEach((seat, idx) => {
      _v1.set(seat.position[0], seat.position[1] + 0.24, seat.position[2]);
      _mat4.compose(_v1, _quat, _scale);
      this.loungeChairInstancedMesh.setMatrixAt(idx, _mat4);
    });
    this.loungeChairInstancedMesh.instanceMatrix.needsUpdate = true;
    this.loungeChairInstancedMesh.computeBoundingSphere();
    this.scene.add(this.loungeChairInstancedMesh);

    this.disposables.push(seatGeo, seatMat, loungeGeo, loungeMat);
    this.refreshSeatColors();
  }

  private buildSelectionBeacon() {
    this.selectionBeacon = new THREE.Group();
    this.selectionBeacon.visible = false;

    const ringGeo = new THREE.TorusGeometry(0.72, 0.075, 12, 32);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: 0xf59e0b,
      emissiveIntensity: 2.0,
      roughness: 0.2,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;

    const shaftGeo = new THREE.CylinderGeometry(0.08, 0.52, 4.2, 16, 1, true);
    const shaftMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const shaft = new THREE.Mesh(shaftGeo, shaftMat);
    shaft.position.y = 2.15;

    this.selectionBeacon.add(ring, shaft);
    this.scene.add(this.selectionBeacon);
    this.disposables.push(ringGeo, ringMat, shaftGeo, shaftMat);
  }

  private updateSightlineArc(seat: SeatData | null) {
    if (this.sightlineArcMesh) {
      this.scene.remove(this.sightlineArcMesh);
      this.sightlineArcMesh.geometry.dispose();
      (this.sightlineArcMesh.material as THREE.Material).dispose();
      this.sightlineArcMesh = null;
    }

    if (!seat || this.currentMode === 'seat') return;

    const start = new THREE.Vector3(seat.eyePosition[0], seat.eyePosition[1] + 0.1, seat.eyePosition[2]);
    const end = new THREE.Vector3(...MAIN_RAMP_LOOK_TARGET);
    const mid = start.clone().lerp(end, 0.5);
    mid.y += 1.4;

    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const tubeGeo = new THREE.TubeGeometry(curve, 32, 0.055, 8, false);
    const tubeMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.sightlineArcMesh = new THREE.Mesh(tubeGeo, tubeMat);
    this.scene.add(this.sightlineArcMesh);
  }

  public syncSeatStates(
    previewSeatId: string | null,
    cartSeatIds: Set<string>,
    bookedSeatIds: Set<string>,
  ) {
    this.previewSeatId = previewSeatId;
    this.cartSeatIds = cartSeatIds;
    this.bookedSeatIds = bookedSeatIds;
    this.refreshSeatColors();

    const previewSeat = previewSeatId
      ? this.seats[this.seatIndexMap.get(previewSeatId) ?? -1] ?? null
      : null;

    if (previewSeat) {
      this.selectionBeacon.visible = true;
      this.selectionBeacon.position.set(
        previewSeat.position[0],
        previewSeat.position[1] + 0.35,
        previewSeat.position[2],
      );
    } else {
      this.selectionBeacon.visible = false;
    }

    this.updateSightlineArc(previewSeat);
  }

  private getSeatVisualColor(seat: SeatData): THREE.Color {
    const isBooked = seat.isReserved || this.bookedSeatIds.has(seat.id);
    if (seat.id === this.previewSeatId) {
      return _color.setHex(0xffc107); // Saffron Gold highlight
    }
    if (this.cartSeatIds.has(seat.id)) {
      return _color.setHex(0x10b981); // Selected in Cart (Emerald)
    }
    if (seat.id === this.hoveredSeatId && !isBooked) {
      return _color.setHex(0xffffff); // Crisp hover flash
    }
    if (isBooked) {
      return _color.setHex(0x373032); // Muted reserved charcoal
    }
    const sec = SECTION_MAP[seat.sectionId];
    return _color.set(sec.color).multiplyScalar(0.84);
  }

  private refreshSeatColors() {
    this.seatLookupByInstance.forEach((seat, idx) => {
      this.seatInstancedMesh.setColorAt(idx, this.getSeatVisualColor(seat));
    });
    if (this.seatInstancedMesh.instanceColor) {
      this.seatInstancedMesh.instanceColor.needsUpdate = true;
    }

    this.loungeLookupByInstance.forEach((seat, idx) => {
      this.loungeChairInstancedMesh.setColorAt(idx, this.getSeatVisualColor(seat));
    });
    if (this.loungeChairInstancedMesh.instanceColor) {
      this.loungeChairInstancedMesh.instanceColor.needsUpdate = true;
    }
  }

  public flyToFullArena() {
    this.currentMode = 'arena';
    this.startCameraShuttle(
      new THREE.Vector3(...FULL_ARENA_CAMERA.position),
      new THREE.Vector3(...FULL_ARENA_CAMERA.target),
      1.25,
      4.5,
    );
    const previewSeat = this.previewSeatId
      ? this.seats[this.seatIndexMap.get(this.previewSeatId) ?? -1] ?? null
      : null;
    this.updateSightlineArc(previewSeat);
  }

  public flyToRampSinger() {
    this.currentMode = 'ramp';
    this.startCameraShuttle(
      new THREE.Vector3(...RAMP_SINGER_CAMERA.position),
      new THREE.Vector3(...RAMP_SINGER_CAMERA.target),
      1.15,
      2.0,
    );
  }

  public flyToSection(sectionId: SectionId) {
    this.currentMode = 'section';
    const sec = SECTION_MAP[sectionId];
    this.startCameraShuttle(
      new THREE.Vector3(...sec.sectionCameraPos),
      new THREE.Vector3(...MAIN_RAMP_LOOK_TARGET),
      1.2,
      3.0,
    );
  }

  public flyToSeat(seat: SeatData) {
    this.currentMode = 'seat';
    const endPos = new THREE.Vector3(...seat.eyePosition);
    const endTarget = new THREE.Vector3(...seat.lookTarget);

    const dist = this.camera.position.distanceTo(endPos);
    const arcLift = Math.min(7.5, Math.max(1.4, dist * 0.22));
    const duration = Math.min(1.55, Math.max(0.85, dist * 0.032));

    this.startCameraShuttle(endPos, endTarget, duration, arcLift);
    this.updateSightlineArc(null);
  }

  private startCameraShuttle(
    endPos: THREE.Vector3,
    endTarget: THREE.Vector3,
    duration: number,
    arcLift: number,
  ) {
    if (this.prefersReducedMotion) {
      this.flight.active = false;
      this.camera.position.copy(endPos);
      this.controls.target.copy(endTarget);
      this.controls.update();
      return;
    }

    this.flight.active = true;
    this.flight.elapsed = 0;
    this.flight.duration = duration;
    this.flight.startPos.copy(this.camera.position);
    this.flight.endPos.copy(endPos);

    // Compute smooth parabolic shuttle midpoint
    this.flight.controlPos
      .copy(this.flight.startPos)
      .lerp(this.flight.endPos, 0.5);
    this.flight.controlPos.y =
      Math.max(this.flight.startPos.y, this.flight.endPos.y) + arcLift;

    this.flight.startTarget.copy(this.controls.target);
    this.flight.endTarget.copy(endTarget);

    this.callbacks.onCameraFlightStateChange?.(true);
  }

  private bindEvents() {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    window.addEventListener('resize', this.onResize);
  }

  private updatePointerNDC(event: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private onPointerDown = (event: PointerEvent) => {
    this.pointerDownPos = { x: event.clientX, y: event.clientY };
  };

  private onPointerUp = (event: PointerEvent) => {
    const dx = event.clientX - this.pointerDownPos.x;
    const dy = event.clientY - this.pointerDownPos.y;
    if (dx * dx + dy * dy > 36) return; // Dragged camera, not a click

    this.updatePointerNDC(event);
    this.raycaster.setFromCamera(this.pointer, this.camera);

    const seatHits = this.raycaster.intersectObjects(
      [this.loungeChairInstancedMesh, this.seatInstancedMesh],
      false,
    );

    if (seatHits.length > 0) {
      const hit = seatHits[0];
      const idx = hit.instanceId;
      if (idx !== undefined) {
        const seat =
          hit.object === this.loungeChairInstancedMesh
            ? this.loungeLookupByInstance[idx]
            : this.seatLookupByInstance[idx];
        if (seat) {
          this.callbacks.onSeatClick(seat);
          return;
        }
      }
    }

    // Fallback: click a section floor to glide to that section
    const floorHits = this.raycaster.intersectObjects(this.sectionFloorMeshes, false);
    if (floorHits.length > 0) {
      const sectionId = floorHits[0].object.userData.sectionId as SectionId | undefined;
      if (sectionId) {
        this.callbacks.onSectionClick(sectionId);
      }
    }
  };

  private onPointerMove = (event: PointerEvent) => {
    const now = performance.now();
    if (now - this.lastHoverRaycast < 45) return;
    this.lastHoverRaycast = now;

    this.updatePointerNDC(event);
    this.raycaster.setFromCamera(this.pointer, this.camera);

    const seatHits = this.raycaster.intersectObjects(
      [this.loungeChairInstancedMesh, this.seatInstancedMesh],
      false,
    );

    let nextHover: SeatData | null = null;
    if (seatHits.length > 0 && seatHits[0].instanceId !== undefined) {
      const hit = seatHits[0];
      nextHover =
        hit.object === this.loungeChairInstancedMesh
          ? this.loungeLookupByInstance[hit.instanceId!]
          : this.seatLookupByInstance[hit.instanceId!];
    }

    const nextId = nextHover?.id ?? null;
    if (nextId !== this.hoveredSeatId) {
      this.hoveredSeatId = nextId;
      this.refreshSeatColors();
    }

    this.renderer.domElement.style.cursor = nextHover ? 'pointer' : 'grab';
    this.callbacks.onSeatHover(
      nextHover,
      nextHover ? { x: event.clientX, y: event.clientY } : undefined,
    );
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
  };

  private onResize = () => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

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

    const delta = Math.min(this.clock.getDelta(), 0.1);
    const elapsed = this.clock.getElapsedTime();

    // 1. Update Shuttle Camera Flight (Quadratic Bezier + Quintic Ease)
    if (this.flight.active) {
      this.flight.elapsed += delta;
      const rawT = Math.min(1, this.flight.elapsed / this.flight.duration);
      const t = easeInOutCubic(rawT);

      // Evaluate Quadratic Bezier: B(t) = (1-t)^2 P0 + 2(1-t)t P1 + t^2 P2
      const inv = 1 - t;
      _v1
        .copy(this.flight.startPos)
        .multiplyScalar(inv * inv)
        .addScaledVector(this.flight.controlPos, 2 * inv * t)
        .addScaledVector(this.flight.endPos, t * t);

      this.camera.position.copy(_v1);

      _v2.lerpVectors(this.flight.startTarget, this.flight.endTarget, t);
      this.controls.target.copy(_v2);

      if (rawT >= 1) {
        this.flight.active = false;
        this.callbacks.onCameraFlightStateChange?.(false);
      }
    }

    this.controls.update();

    // 2. Subtle Live Stage & Singer Motion
    if (this.singerGroup) {
      this.singerGroup.rotation.y = Math.sin(elapsed * 0.9) * 0.08;
      if (this.singerRightArm) {
        this.singerRightArm.rotation.x = Math.sin(elapsed * 2.2) * 0.14;
      }
    }
    if (this.templeFlagMesh) {
      this.templeFlagMesh.rotation.y = Math.sin(elapsed * 2.8) * 0.18;
    }
    if (this.selectionBeacon && this.selectionBeacon.visible) {
      const pulse = 1 + Math.sin(elapsed * 3.5) * 0.08;
      this.selectionBeacon.scale.set(pulse, 1, pulse);
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    window.removeEventListener('resize', this.onResize);
    this.controls.removeEventListener('start', this.handleControlsStart);
    this.controls.dispose();

    this.disposables.forEach((d) => d.dispose());
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
