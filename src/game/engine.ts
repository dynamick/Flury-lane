import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CozySynthAudio } from './audio';
import { DistrictLayout, getDistrictLayout, isPointInRect } from './districts';
import {
  createCocoaPickup,
  createCozyTree,
  createParkBench,
  createPlanterBush,
  createSnowdriftCluster,
  createSnowplowTruck,
  createStormDrain,
  createStreetLamp,
  createTownhouse,
  SnowplowTruckRig,
} from './models';
import { createProceduralTextures, ProceduralTextures } from './textures';
import {
  FloatingPopup,
  GamePhase,
  HudSnapshot,
  SaveData,
  UPGRADE_DEFINITIONS,
  UpgradeId,
  getUpgradeCost,
} from './types';

const GRID_RES = 76;
const WORLD_SPAN = 32;
const HALF_SPAN = WORLD_SPAN / 2;
const CELL_SIZE = WORLD_SPAN / (GRID_RES - 1);

const MAX_SNOW_PARTICLES = 180;
const MAX_GOLD_PARTICLES = 90;
const MAX_SMOKE_PUFFS = 28;

// Pre-allocated math helpers (zero GC in animation loop)
const _projVec = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

interface SnowParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  scale: number;
}

interface SmokePuff {
  x: number;
  y: number;
  z: number;
  ox: number;
  oy: number;
  oz: number;
  age: number;
  life: number;
}

interface ActiveDrift {
  x: number;
  z: number;
  cleared: boolean;
  mesh: THREE.Group;
  shrinkT: number;
}

interface ActiveCocoa {
  x: number;
  z: number;
  collected: boolean;
  mesh: THREE.Group;
}

interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface CircleCollider {
  x: number;
  z: number;
  r: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onSaveUpdate: (save: SaveData) => void;
  onPopup: (popup: FloatingPopup) => void;
  onWebglError?: (message: string) => void;
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function computeComboMultiplier(comboCells: number): number {
  if (comboCells >= 420) return 10;
  if (comboCells >= 300) return 8;
  if (comboCells >= 210) return 6;
  if (comboCells >= 140) return 5;
  if (comboCells >= 85) return 4;
  if (comboCells >= 45) return 3;
  if (comboCells >= 16) return 2;
  return 1;
}

export class SnowPlowEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private saveData: SaveData;
  private audio: CozySynthAudio;

  private isSoftwareGl: boolean;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private textures!: ProceduralTextures;

  private worldGroup!: THREE.Group;
  private districtGroup: THREE.Group | null = null;
  private truck!: SnowplowTruckRig;

  // Snow blanket data
  private snowMesh: THREE.Mesh | null = null;
  private snowGeo: THREE.PlaneGeometry | null = null;
  private snowDepth = new Float32Array(GRID_RES * GRID_RES);
  private playableMask = new Uint8Array(GRID_RES * GRID_RES);
  private totalPlayableCells = 1;
  private clearedPlayableCells = 0;

  // Pooled instanced particles
  private snowParticleMesh!: THREE.InstancedMesh;
  private snowParticles: SnowParticle[] = [];
  private snowParticleCursor = 0;

  private goldParticleMesh!: THREE.InstancedMesh;
  private goldParticles: SnowParticle[] = [];
  private goldParticleCursor = 0;

  private smokeMesh!: THREE.InstancedMesh;
  private smokePuffs: SmokePuff[] = [];
  private chimneyTips: THREE.Vector3[] = [];

  private snowfallPoints!: THREE.Points;
  private snowfallPositions!: Float32Array;

  // Current district entities
  private district!: DistrictLayout;
  private drifts: ActiveDrift[] = [];
  private cocoas: ActiveCocoa[] = [];
  private boxColliders: BoxCollider[] = [];
  private circleColliders: CircleCollider[] = [];

  // Simulation state
  private phase: GamePhase = 'title';
  private districtIndex = 1;
  private timeRemaining = 100;
  private shiftScore = 0;
  private shiftCoinsEarned = 0;
  private comboCells = 0;
  private comboMultiplier = 1;
  private comboTimer = 0;
  private bestComboThisShift = 1;
  private goalReached = false;
  private spotlessBonusAwarded = false;
  private coinCarry = 0;
  private pluckCounter = 0;

  // Truck kinematics
  private truckX = 0;
  private truckZ = 10;
  private truckYaw = Math.PI;
  private truckVx = 0;
  private truckVz = 0;
  private truckSpeed = 0;
  private steerAngle = 0;
  private wheelSpin = 0;
  private bodyPitch = 0;
  private bodyRoll = 0;
  private bodyBounceY = 0;
  private bodyBounceVel = 0;
  private plowingIntensity = 0;
  private bumpCooldown = 0;

  // Turbo
  private turboCharge = 0.75;
  private turboActive = false;

  // Juice: hitstop & camera shake
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private camYaw = Math.PI / 4;
  private targetCamYaw = Math.PI / 4;
  private camLookAt = new THREE.Vector3(0, 0, 2);
  private titleOrbitAngle = 0;

  // Input state
  private heldKeys = new Set<string>();
  private pointerDown = false;
  private pointerWorldTarget = new THREE.Vector3();
  private pointerTargetValid = false;

  // Loop & lifecycle
  private frameId = 0;
  private disposed = false;
  private lastTimestamp = 0;
  private hudEmitTimer = 0;
  private popupIdCounter = 1;
  private clockElapsed = 0;

  constructor(container: HTMLElement, initialSave: SaveData, callbacks: EngineCallbacks) {
    this.container = container;
    this.saveData = { ...initialSave, upgrades: { ...initialSave.upgrades } };
    this.callbacks = callbacks;
    this.audio = new CozySynthAudio(initialSave.muted);
    this.isSoftwareGl = detectSoftwareWebGL();
    this.districtIndex = Math.max(1, initialSave.highestDistrict);

    this.initScene();
    this.initParticlePools();
    this.initOuterNeighborhood();
    this.initTruck();
    this.loadDistrict(this.districtIndex, false);
    this.bindEvents();
    this.emitHud();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTimestamp = performance.now();
    this.tick();
  }

  private initScene(): void {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xeae1d6);
    this.scene.fog = new THREE.Fog(0xeae1d6, 46, 98);

    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);

    // Low-FOV isometric-feel perspective camera (gives lush miniature diorama parallax!)
    this.camera = new THREE.PerspectiveCamera(31, w / h, 0.5, 160);
    this.camera.position.set(22, 23, 22);
    this.camera.lookAt(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    // Mandatory procedural RoomEnvironment IBL
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    pmrem.dispose();

    // Warm golden-hour key light + cool sky/warm terracotta bounce HemisphereLight + soft rim
    const hemi = new THREE.HemisphereLight(0xcfe2f7, 0xb9967e, 0.96);
    hemi.position.set(0, 40, 0);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff0d4, 1.82);
    sun.position.set(22, 32, 18);
    sun.castShadow = !this.isSoftwareGl;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.near = 6;
    sun.shadow.camera.far = 85;
    const d = 24;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.025;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0xd9e8fa, 0.45);
    rim.position.set(-20, 16, -22);
    this.scene.add(rim);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);
  }

  private initOuterNeighborhood(): void {
    // Seamless snowy valley floor extending into horizon fog (never a floating box in void)
    const valleyGeo = new THREE.PlaneGeometry(180, 180);
    valleyGeo.rotateX(-Math.PI / 2);
    const valleyMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.88,
      metalness: 0.0,
    });
    const valley = new THREE.Mesh(valleyGeo, valleyMat);
    valley.position.y = -0.14;
    valley.receiveShadow = true;
    this.worldGroup.add(valley);

    // Outer framing sidewalk belt around the playable 32x32 block
    const borderCobbleMat = new THREE.MeshStandardMaterial({
      map: this.textures.cobble,
      roughness: 0.82,
      metalness: 0.02,
    });
    const curbMat = new THREE.MeshStandardMaterial({
      color: 0xeee6dc,
      roughness: 0.72,
    });

    const strips: Array<[number, number, number, number]> = [
      [0, -19.2, 44, 6.4],
      [0, 19.2, 44, 6.4],
      [-19.2, 0, 6.4, 32],
      [19.2, 0, 6.4, 32],
    ];
    for (const [x, z, w, d] of strips) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, d), borderCobbleMat);
      mesh.position.set(x, -0.01, z);
      mesh.receiveShadow = true;
      this.worldGroup.add(mesh);
    }

    // Gentle snow-dusted horizon hills + outer cozy townhouses + puffy tree ring
    const hillMat = new THREE.MeshStandardMaterial({ color: 0xeef3f8, roughness: 0.88 });
    const hillGeo = new THREE.SphereGeometry(1, 18, 12);
    const hillSpecs: Array<[number, number, number, number, number]> = [
      [-34, -32, 18, 5.2, 14],
      [34, -34, 20, 5.8, 16],
      [-36, 30, 17, 4.6, 15],
      [35, 32, 19, 5.0, 15],
      [0, -40, 26, 5.5, 13],
    ];
    for (const [hx, hz, sx, sy, sz] of hillSpecs) {
      const hill = new THREE.Mesh(hillGeo, hillMat);
      hill.position.set(hx, -0.4, hz);
      hill.scale.set(sx, sy, sz);
      hill.receiveShadow = true;
      this.worldGroup.add(hill);
    }

    // Surrounding outer neighborhood houses beyond the playable curbs for diorama richness
    const outerHouses: Array<[number, number, number, number, number, number, 0 | 1 | 2]> = [
      [-23.5, -10.5, 5.6, 4.4, 4.2, Math.PI / 2, 1],
      [-23.5, 9.5, 5.4, 4.0, 4.4, Math.PI / 2, 0],
      [23.5, -9.8, 5.4, 4.5, 4.2, -Math.PI / 2, 2],
      [23.5, 10.2, 5.6, 3.9, 4.2, -Math.PI / 2, 1],
      [-9.5, -23.5, 5.8, 4.2, 4.2, 0, 2],
      [9.5, -23.5, 5.4, 4.6, 4.2, 0, 0],
      [-9.8, 23.5, 5.2, 4.1, 4.0, Math.PI, 0],
      [10.2, 23.5, 5.4, 4.3, 4.0, Math.PI, 2],
    ];
    for (const [x, z, w, h, d, rotY, variant] of outerHouses) {
      const th = createTownhouse(this.textures, w, h, d, variant, false);
      th.group.position.set(x, 0.08, z);
      th.group.rotation.y = rotY;
      this.worldGroup.add(th.group);
    }

    // Ring of puffy trees framing the neighborhood perimeter
    const outerTrees: Array<[number, number, number, number]> = [
      [-22, -18, 1.15, -0.5],
      [-18, -22, 1.0, 0.4],
      [22, -18, 1.1, 0.2],
      [18, -22, 0.95, -0.3],
      [-22, 18, 1.05, 0.6],
      [22, 18, 1.12, -0.4],
      [-25, 0, 1.18, 0.3],
      [25, 0, 1.14, -0.5],
      [0, -25, 1.2, 0.1],
      [0, 25, 1.08, -0.2],
      [-28, -24, 1.3, 0.5],
      [28, -24, 1.25, -0.6],
    ];
    for (const [tx, tz, sc, tint] of outerTrees) {
      const tree = createCozyTree(sc, tint);
      tree.position.set(tx, 0.05, tz);
      this.worldGroup.add(tree);
    }

    // Subtle cream stone bollards along the 4 street exits so boundaries read naturally
    const bollardGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.72, 10);
    const bollardMat = new THREE.MeshStandardMaterial({ color: 0x525a64, roughness: 0.5, metalness: 0.4 });
    const bollardPositions: Array<[number, number]> = [
      [-3.5, -16.2], [0, -16.2], [3.5, -16.2],
      [-3.5, 16.2], [0, 16.2], [3.5, 16.2],
      [-16.2, -3.5], [-16.2, 0], [-16.2, 3.5],
      [16.2, -3.5], [16.2, 0], [16.2, 3.5],
    ];
    for (const [bx, bz] of bollardPositions) {
      const b = new THREE.Mesh(bollardGeo, bollardMat);
      b.position.set(bx, 0.36, bz);
      b.castShadow = true;
      this.worldGroup.add(b);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), curbMat);
      cap.position.set(bx, 0.72, bz);
      this.worldGroup.add(cap);
    }
  }

  private initParticlePools(): void {
    // 1. Pooled 3D Snow Spray Puffs (InstancedMesh)
    const puffGeo = new THREE.IcosahedronGeometry(0.24, 1);
    const puffMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.0,
    });
    this.snowParticleMesh = new THREE.InstancedMesh(puffGeo, puffMat, MAX_SNOW_PARTICLES);
    this.snowParticleMesh.frustumCulled = false;
    this.snowParticleMesh.castShadow = false;
    this.scene.add(this.snowParticleMesh);

    for (let i = 0; i < MAX_SNOW_PARTICLES; i++) {
      this.snowParticles.push({
        active: false,
        x: 0, y: -10, z: 0,
        vx: 0, vy: 0, vz: 0,
        age: 1, life: 1, scale: 0,
      });
      _dummy.position.set(0, -10, 0);
      _dummy.scale.setScalar(0.0001);
      _dummy.updateMatrix();
      this.snowParticleMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.snowParticleMesh.instanceMatrix.needsUpdate = true;

    // 2. Pooled Golden Salt & Combo Sparkles (InstancedMesh)
    const goldGeo = new THREE.OctahedronGeometry(0.16, 0);
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffd260,
      emissive: 0xffaa2b,
      emissiveIntensity: 0.7,
      roughness: 0.25,
    });
    this.goldParticleMesh = new THREE.InstancedMesh(goldGeo, goldMat, MAX_GOLD_PARTICLES);
    this.goldParticleMesh.frustumCulled = false;
    this.scene.add(this.goldParticleMesh);

    for (let i = 0; i < MAX_GOLD_PARTICLES; i++) {
      this.goldParticles.push({
        active: false,
        x: 0, y: -10, z: 0,
        vx: 0, vy: 0, vz: 0,
        age: 1, life: 1, scale: 0,
      });
      _dummy.position.set(0, -10, 0);
      _dummy.scale.setScalar(0.0001);
      _dummy.updateMatrix();
      this.goldParticleMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.goldParticleMesh.instanceMatrix.needsUpdate = true;

    // 3. Cozy Chimney Smoke Puffs (InstancedMesh)
    const smokeGeo = new THREE.SphereGeometry(0.28, 8, 8);
    const smokeMat = new THREE.MeshStandardMaterial({
      color: 0xfaf7f2,
      roughness: 0.95,
      transparent: true,
      opacity: 0.62,
    });
    this.smokeMesh = new THREE.InstancedMesh(smokeGeo, smokeMat, MAX_SMOKE_PUFFS);
    this.smokeMesh.frustumCulled = false;
    this.scene.add(this.smokeMesh);

    for (let i = 0; i < MAX_SMOKE_PUFFS; i++) {
      this.smokePuffs.push({
        x: 0, y: -10, z: 0,
        ox: 0, oy: -10, oz: 0,
        age: Math.random() * 3.5,
        life: 3.0 + Math.random() * 1.2,
      });
    }

    // 4. Gentle Ambient Winter Snowfall (Points)
    const flakeCount = 300;
    this.snowfallPositions = new Float32Array(flakeCount * 3);
    for (let i = 0; i < flakeCount; i++) {
      this.snowfallPositions[i * 3] = (Math.random() - 0.5) * 48;
      this.snowfallPositions[i * 3 + 1] = Math.random() * 20;
      this.snowfallPositions[i * 3 + 2] = (Math.random() - 0.5) * 48;
    }
    const flakeGeo = new THREE.BufferGeometry();
    flakeGeo.setAttribute('position', new THREE.BufferAttribute(this.snowfallPositions, 3));
    const flakeMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.22,
      transparent: true,
      opacity: 0.78,
      sizeAttenuation: true,
      depthWrite: false,
    });
    this.snowfallPoints = new THREE.Points(flakeGeo, flakeMat);
    this.scene.add(this.snowfallPoints);
  }

  private initTruck(): void {
    this.truck = createSnowplowTruck(this.textures);
    this.truck.applyUpgrades(this.saveData.upgrades);
    this.scene.add(this.truck.root);
  }

  private clearCurrentDistrict(): void {
    if (this.districtGroup) {
      this.districtGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          // Dispose district-owned geometries (keep shared textures alive)
          m.geometry.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material.dispose();
          }
        }
      });
      this.scene.remove(this.districtGroup);
      this.districtGroup = null;
    }
    this.snowMesh = null;
    this.snowGeo = null;
    this.drifts = [];
    this.cocoas = [];
    this.boxColliders = [];
    this.circleColliders = [];
    this.chimneyTips = [];
  }

  public loadDistrict(index: number, resetToPlaying = true): void {
    this.clearCurrentDistrict();
    this.districtIndex = Math.max(1, index);
    this.district = getDistrictLayout(this.districtIndex);

    const dg = new THREE.Group();
    this.districtGroup = dg;
    this.scene.add(dg);

    // 1. Road Asphalt Surface (y = 0)
    const asphaltMat = new THREE.MeshStandardMaterial({
      map: this.textures.asphalt,
      roughness: 0.86,
      metalness: 0.03,
    });
    const baseRoad = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_SPAN, WORLD_SPAN), asphaltMat);
    baseRoad.rotation.x = -Math.PI / 2;
    baseRoad.position.y = 0.0;
    baseRoad.receiveShadow = true;
    dg.add(baseRoad);

    // Cream dashed lane stripes (offset +0.012 above asphalt with polygonOffset to avoid Z-fighting)
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xeee6d8,
      roughness: 0.82,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    for (const lm of this.district.laneMarkings) {
      const sw = lm.horizontal ? lm.len : 0.24;
      const sd = lm.horizontal ? 0.24 : lm.len;
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(sw, sd), stripeMat);
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(lm.x, 0.015, lm.z);
      stripe.receiveShadow = true;
      dg.add(stripe);
    }

    // 2. Cobblestone Sidewalks & Plowable Cobblestone Plazas
    const cobbleMat = new THREE.MeshStandardMaterial({
      map: this.textures.cobble,
      roughness: 0.8,
      metalness: 0.02,
    });
    const curbMat = new THREE.MeshStandardMaterial({
      color: 0xeee6dc,
      roughness: 0.7,
    });

    for (const cz of this.district.cobbleZones) {
      if (cz.plowable) {
        // Flush cobblestone plaza carpet (y = 0.018) so the plow drives smoothly over it!
        const tile = new THREE.Mesh(new THREE.PlaneGeometry(cz.w, cz.d), cobbleMat);
        tile.rotation.x = -Math.PI / 2;
        tile.position.set(cz.x, 0.018, cz.z);
        tile.receiveShadow = true;
        dg.add(tile);
      } else {
        // Raised sidewalk island with crisp cream stone curb (exact look from reference image!)
        const curb = new THREE.Mesh(new THREE.BoxGeometry(cz.w + 0.28, 0.16, cz.d + 0.28), curbMat);
        curb.position.set(cz.x, 0.08, cz.z);
        curb.receiveShadow = true;
        curb.castShadow = true;
        dg.add(curb);

        const top = new THREE.Mesh(new THREE.BoxGeometry(cz.w, 0.18, cz.d), cobbleMat);
        top.position.set(cz.x, 0.09, cz.z);
        top.receiveShadow = true;
        dg.add(top);

        // Collide gently with raised non-plowable sidewalk blocks
        this.boxColliders.push({
          minX: cz.x - cz.w / 2 - 0.14,
          maxX: cz.x + cz.w / 2 + 0.14,
          minZ: cz.z - cz.d / 2 - 0.14,
          maxZ: cz.z + cz.d / 2 + 0.14,
        });
      }
    }

    // 3. Cozy Winter Grass Park Strips with soft snow-dusted borders
    const grassMat = new THREE.MeshStandardMaterial({
      color: 0x8bb669,
      roughness: 0.88,
    });
    const snowEdgeMat = new THREE.MeshStandardMaterial({
      color: 0xf4f8fc,
      roughness: 0.84,
    });
    for (const gz of this.district.grassZones) {
      const grass = new THREE.Mesh(new THREE.BoxGeometry(gz.w, 0.06, gz.d), grassMat);
      grass.position.set(gz.x, 0.2, gz.z);
      grass.receiveShadow = true;
      dg.add(grass);

      // Soft decorative snow mounds resting on the grass corners
      for (const [ox, oz] of [
        [-gz.w * 0.3, -gz.d * 0.28],
        [gz.w * 0.28, gz.d * 0.26],
      ]) {
        const pillow = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8), snowEdgeMat);
        pillow.scale.set(1.2, 0.24, 0.95);
        pillow.position.set(gz.x + ox, 0.24, gz.z + oz);
        pillow.receiveShadow = true;
        dg.add(pillow);
      }
    }

    // 4. Warm Brick Townhouses & Corner Cafés
    for (const b of this.district.buildings) {
      const th = createTownhouse(this.textures, b.w, b.h, b.d, b.variant, Boolean(b.hasAwning));
      th.group.position.set(b.x, 0.16, b.z);
      th.group.rotation.y = b.rotY;
      dg.add(th.group);

      // Compute world position of chimney tip for rising smoke puffs
      th.group.updateMatrixWorld(true);
      const tipWorld = th.chimneyTipLocal.clone().applyMatrix4(th.group.matrixWorld);
      this.chimneyTips.push(tipWorld);

      // Register collider for buildings inside playable area
      const rotated = Math.abs(Math.sin(b.rotY)) > 0.7;
      const halfW = (rotated ? b.d : b.w) / 2 + 0.25;
      const halfD = (rotated ? b.w : b.d) / 2 + 0.25;
      this.boxColliders.push({
        minX: b.x - halfW,
        maxX: b.x + halfW,
        minZ: b.z - halfD,
        maxZ: b.z + halfD,
      });
    }

    // 5. Neighborhood Props (Trees, Park Benches, Street Lamps, Planters, Storm Drains)
    for (const p of this.district.props) {
      let mesh: THREE.Group;
      const baseY = p.type === 'drain' ? 0.006 : 0.16;
      if (p.type === 'tree') {
        mesh = createCozyTree(p.scale ?? 1, ((p.x + p.z) % 3) * 0.25);
      } else if (p.type === 'bench') {
        mesh = createParkBench(this.textures);
      } else if (p.type === 'lamp') {
        mesh = createStreetLamp();
      } else if (p.type === 'planter') {
        mesh = createPlanterBush();
      } else {
        mesh = createStormDrain();
      }
      mesh.position.set(p.x, baseY, p.z);
      if (p.rotY) mesh.rotation.y = p.rotY;
      dg.add(mesh);

      if (p.radius > 0) {
        this.circleColliders.push({ x: p.x, z: p.z, r: p.radius });
      }
    }

    // Assign smoke puffs to chimneys
    if (this.chimneyTips.length > 0) {
      this.smokePuffs.forEach((sp, i) => {
        const tip = this.chimneyTips[i % this.chimneyTips.length];
        sp.ox = tip.x;
        sp.oy = tip.y;
        sp.oz = tip.z;
        sp.age = (i / MAX_SMOKE_PUFFS) * sp.life;
      });
    }

    // 6. Deep Snowdrifts (destructible bonus snowbanks!)
    for (const dp of this.district.driftPositions) {
      const driftMesh = createSnowdriftCluster();
      driftMesh.position.set(dp.x, 0.02, dp.z);
      driftMesh.rotation.y = (dp.x * 1.7 + dp.z * 0.9) % (Math.PI * 2);
      dg.add(driftMesh);
      this.drifts.push({
        x: dp.x,
        z: dp.z,
        cleared: false,
        mesh: driftMesh,
        shrinkT: 1,
      });
    }

    // 7. Hot Cocoa Pickups (refills turbo + extends combo + bonus coins!)
    for (const cp of this.district.cocoaPositions) {
      const cocoaMesh = createCocoaPickup();
      cocoaMesh.position.set(cp.x, 0.02, cp.z);
      dg.add(cocoaMesh);
      this.cocoas.push({
        x: cp.x,
        z: cp.z,
        collected: false,
        mesh: cocoaMesh,
      });
    }

    // 8. Sculpted 3D Snow Blanket Mesh
    this.buildSnowBlanket(dg);

    // 9. Reset truck & shift metrics
    this.truckX = this.district.spawn.x;
    this.truckZ = this.district.spawn.z;
    this.truckYaw = this.district.spawn.rotY;
    this.truckVx = 0;
    this.truckVz = 0;
    this.truckSpeed = 0;
    this.steerAngle = 0;
    this.bodyPitch = 0;
    this.bodyRoll = 0;
    this.bodyBounceY = 0;
    this.bodyBounceVel = 0;
    this.truck.root.position.set(this.truckX, 0, this.truckZ);
    this.truck.root.rotation.y = this.truckYaw;

    this.timeRemaining = this.district.durationSec;
    this.shiftScore = 0;
    this.shiftCoinsEarned = 0;
    this.comboCells = 0;
    this.comboMultiplier = 1;
    this.comboTimer = 0;
    this.bestComboThisShift = 1;
    this.goalReached = false;
    this.spotlessBonusAwarded = false;
    this.turboCharge = 0.85;
    this.turboActive = false;
    this.coinCarry = 0;

    // Clear a tiny clean landing spot right under the truck at spawn
    this.clearSnowAroundPoint(this.truckX, this.truckZ, 1.3, false);

    if (resetToPlaying) {
      this.phase = 'playing';
    }
    this.emitHud();
  }

  private buildSnowBlanket(parent: THREE.Group): void {
    const geo = new THREE.PlaneGeometry(WORLD_SPAN, WORLD_SPAN, GRID_RES - 1, GRID_RES - 1);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);

    this.totalPlayableCells = 0;
    this.clearedPlayableCells = 0;

    for (let iz = 0; iz < GRID_RES; iz++) {
      for (let ix = 0; ix < GRID_RES; ix++) {
        const idx = iz * GRID_RES + ix;
        const wx = -HALF_SPAN + ix * CELL_SIZE;
        const wz = -HALF_SPAN + iz * CELL_SIZE;

        // Check whether this cell is on a plowable road or plowable cobblestone plaza
        let onRoad = false;
        for (const rz of this.district.roadZones) {
          if (isPointInRect(wx, wz, rz, 0.1)) {
            onRoad = true;
            break;
          }
        }
        let onPlowableCobble = false;
        let blockedBySidewalk = false;
        for (const cz of this.district.cobbleZones) {
          if (cz.plowable && isPointInRect(wx, wz, cz, 0.1)) {
            onPlowableCobble = true;
          } else if (!cz.plowable && isPointInRect(wx, wz, cz, 0.12)) {
            blockedBySidewalk = true;
          }
        }
        let blockedByProp = false;
        for (const cc of this.circleColliders) {
          const dx = wx - cc.x;
          const dz = wz - cc.z;
          if (dx * dx + dz * dz < (cc.r + 0.22) * (cc.r + 0.22)) {
            blockedByProp = true;
            break;
          }
        }

        const marginOk = Math.abs(wx) < HALF_SPAN - 0.55 && Math.abs(wz) < HALF_SPAN - 0.55;
        const plowable = marginOk && (onRoad || onPlowableCobble) && !blockedBySidewalk && !blockedByProp;

        if (plowable) {
          this.playableMask[idx] = 1;
          // Gentle organic pillowy snow variation across the street
          const ripple =
            0.88 +
            0.14 * Math.sin(wx * 0.55 + wz * 0.35) +
            0.09 * Math.cos(wx * 0.9 - wz * 0.7);
          this.snowDepth[idx] = ripple;
          this.totalPlayableCells++;
        } else {
          this.playableMask[idx] = 0;
          this.snowDepth[idx] = 0;
        }
      }
    }

    this.totalPlayableCells = Math.max(1, this.totalPlayableCells);

    // Populate initial heights and vertex colors
    for (let i = 0; i < pos.count; i++) {
      const d = this.snowDepth[i];
      const y = d > 0.04 ? 0.03 + d * 0.28 : -0.09;
      pos.setY(i, y);
      this.writeSnowVertexColor(colors, i, d);
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const snowMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughnessMap: this.textures.snowRoughness,
      roughness: 0.84,
      metalness: 0.02,
    });

    const mesh = new THREE.Mesh(geo, snowMat);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    parent.add(mesh);

    this.snowGeo = geo;
    this.snowMesh = mesh;
  }

  private writeSnowVertexColor(colors: Float32Array, idx: number, depth: number): void {
    const i3 = idx * 3;
    if (depth <= 0.04) {
      // Soft cool shadow edge where snow meets asphalt
      colors[i3] = 0.82;
      colors[i3 + 1] = 0.87;
      colors[i3 + 2] = 0.94;
    } else if (depth > 1.05) {
      // Slightly brighter sunlit snowbank crest pushed aside by blade
      colors[i3] = 1.0;
      colors[i3 + 1] = 0.99;
      colors[i3 + 2] = 0.98;
    } else {
      // Soft warm winter white with subtle cool depth shading
      const t = Math.min(1, depth);
      colors[i3] = 0.91 + t * 0.08;
      colors[i3 + 1] = 0.94 + t * 0.05;
      colors[i3 + 2] = 0.98;
    }
  }

  private clearSnowAroundPoint(wx: number, wz: number, radius: number, awardPoints: boolean): number {
    if (!this.snowGeo) return 0;

    const minIx = Math.max(1, Math.floor((wx - radius - 0.7 + HALF_SPAN) / CELL_SIZE));
    const maxIx = Math.min(GRID_RES - 2, Math.ceil((wx + radius + 0.7 + HALF_SPAN) / CELL_SIZE));
    const minIz = Math.max(1, Math.floor((wz - radius - 0.7 + HALF_SPAN) / CELL_SIZE));
    const maxIz = Math.min(GRID_RES - 2, Math.ceil((wz + radius + 0.7 + HALF_SPAN) / CELL_SIZE));

    const pos = this.snowGeo.attributes.position as THREE.BufferAttribute;
    const colAttr = this.snowGeo.attributes.color as THREE.BufferAttribute;
    const colArr = colAttr.array as Float32Array;
    const normAttr = this.snowGeo.attributes.normal as THREE.BufferAttribute;

    const rSq = radius * radius;
    const ridgeOuterSq = (radius + 0.62) * (radius + 0.62);
    let newlyCleared = 0;
    let modified = false;

    for (let iz = minIz; iz <= maxIz; iz++) {
      const cz = -HALF_SPAN + iz * CELL_SIZE;
      const dz = cz - wz;
      const dzSq = dz * dz;
      for (let ix = minIx; ix <= maxIx; ix++) {
        const idx = iz * GRID_RES + ix;
        if (this.playableMask[idx] === 0) continue;

        const cx = -HALF_SPAN + ix * CELL_SIZE;
        const dx = cx - wx;
        const distSq = dx * dx + dzSq;

        if (distSq <= rSq) {
          if (this.snowDepth[idx] > 0.05) {
            this.snowDepth[idx] = 0;
            this.clearedPlayableCells++;
            newlyCleared++;
            modified = true;
            pos.setY(idx, -0.09);
            this.writeSnowVertexColor(colArr, idx, 0);
          }
        } else if (awardPoints && distSq <= ridgeOuterSq && this.snowDepth[idx] > 0.15) {
          // Gently pile a soft sculpted snowbank ridge along the plow's outer edge
          const nextD = Math.min(1.42, this.snowDepth[idx] + 0.055);
          if (nextD !== this.snowDepth[idx]) {
            this.snowDepth[idx] = nextD;
            pos.setY(idx, 0.03 + nextD * 0.29);
            this.writeSnowVertexColor(colArr, idx, nextD);
            modified = true;
          }
        }
      }
    }

    if (modified) {
      // Fast local finite-difference normal recomputation on dirty patch only
      const nMinX = Math.max(1, minIx - 1);
      const nMaxX = Math.min(GRID_RES - 2, maxIx + 1);
      const nMinZ = Math.max(1, minIz - 1);
      const nMaxZ = Math.min(GRID_RES - 2, maxIz + 1);
      const inv2Cell = 1 / (2 * CELL_SIZE);

      for (let iz = nMinZ; iz <= nMaxZ; iz++) {
        for (let ix = nMinX; ix <= nMaxX; ix++) {
          const idx = iz * GRID_RES + ix;
          const hL = pos.getY(idx - 1);
          const hR = pos.getY(idx + 1);
          const hU = pos.getY(idx - GRID_RES);
          const hD = pos.getY(idx + GRID_RES);
          const nx = (hL - hR) * inv2Cell;
          const nz = (hU - hD) * inv2Cell;
          const ny = 1.0;
          const invLen = 1 / Math.hypot(nx, ny, nz);
          normAttr.setXYZ(idx, nx * invLen, ny * invLen, nz * invLen);
        }
      }

      pos.needsUpdate = true;
      colAttr.needsUpdate = true;
      normAttr.needsUpdate = true;
    }

    return newlyCleared;
  }

  private spawnSnowParticle(x: number, y: number, z: number, vx: number, vy: number, vz: number, scale = 1): void {
    const p = this.snowParticles[this.snowParticleCursor];
    this.snowParticleCursor = (this.snowParticleCursor + 1) % MAX_SNOW_PARTICLES;
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.age = 0;
    p.life = 0.42 + Math.random() * 0.34;
    p.scale = scale * (0.75 + Math.random() * 0.55);
  }

  private spawnGoldParticle(x: number, y: number, z: number, vx: number, vy: number, vz: number): void {
    const p = this.goldParticles[this.goldParticleCursor];
    this.goldParticleCursor = (this.goldParticleCursor + 1) % MAX_GOLD_PARTICLES;
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.age = 0;
    p.life = 0.5 + Math.random() * 0.38;
    p.scale = 0.7 + Math.random() * 0.5;
  }

  private emitWorldPopup(wx: number, wy: number, wz: number, text: string, accent: FloatingPopup['accent']): void {
    _projVec.set(wx, wy, wz);
    _projVec.project(this.camera);
    if (_projVec.z > 1) return;
    const x = (_projVec.x * 0.5 + 0.5) * this.container.clientWidth;
    const y = (-_projVec.y * 0.5 + 0.5) * this.container.clientHeight;
    this.callbacks.onPopup({
      id: this.popupIdCounter++,
      x,
      y,
      text,
      accent,
    });
  }

  private getClearedPercent(): number {
    return Math.min(100, (this.clearedPlayableCells / this.totalPlayableCells) * 100);
  }

  private awardSnowCleared(count: number, bladeX: number, bladeZ: number): void {
    if (count <= 0) return;

    const prevMult = this.comboMultiplier;
    this.comboCells += count;
    const graceDuration = 2.6 + this.saveData.upgrades.comboGrace * 0.55;
    this.comboTimer = graceDuration;

    this.comboMultiplier = computeComboMultiplier(this.comboCells);
    if (this.comboMultiplier > this.bestComboThisShift) {
      this.bestComboThisShift = this.comboMultiplier;
    }

    // Score & Coin scaling (higher districts & comboGrace give richer coin payouts)
    const districtBonus = 1 + (this.districtIndex - 1) * 0.18;
    const comboBonus = 1 + this.saveData.upgrades.comboGrace * 0.1;
    const points = Math.round(count * 3 * this.comboMultiplier * districtBonus);
    this.shiftScore += points;

    this.coinCarry += count * 0.34 * (1 + (this.comboMultiplier - 1) * 0.24) * districtBonus * comboBonus;
    const wholeCoins = Math.floor(this.coinCarry);
    if (wholeCoins > 0) {
      this.coinCarry -= wholeCoins;
      this.shiftCoinsEarned += wholeCoins;
      this.saveData.coins += wholeCoins;
    }
    this.saveData.totalClearedTiles += count;

    // Charge turbo as you plow
    const turboGainRate = 0.0042 * (1 + this.saveData.upgrades.turbo * 0.22);
    if (!this.turboActive) {
      this.turboCharge = Math.min(1, this.turboCharge + count * turboGainRate);
    }

    // Musical marimba pluck while clearing snow
    this.pluckCounter++;
    if (this.pluckCounter % 3 === 0) {
      this.audio.playSnowPluck(this.comboMultiplier, this.pluckCounter);
    }

    // Combo Tier Up celebration!
    if (this.comboMultiplier > prevMult) {
      this.audio.playComboTierUp(this.comboMultiplier);
      this.emitWorldPopup(bladeX, 2.3, bladeZ, `${this.comboMultiplier}× COMBO!`, 'gold');
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2;
        this.spawnGoldParticle(
          this.truckX,
          1.4,
          this.truckZ,
          Math.cos(ang) * 3.8,
          3.2 + Math.random() * 2.0,
          Math.sin(ang) * 3.8
        );
      }
      if (this.comboMultiplier > this.saveData.bestCombo) {
        this.saveData.bestCombo = this.comboMultiplier;
      }
    }

    // Check 85% Goal & 98% Spotless Bonus
    const pct = this.getClearedPercent();
    if (!this.goalReached && pct >= this.district.goalPercent) {
      this.goalReached = true;
      const clearBonus = 60 + this.districtIndex * 25;
      this.shiftCoinsEarned += clearBonus;
      this.saveData.coins += clearBonus;
      this.shiftScore += clearBonus * 10;
      if (this.districtIndex + 1 > this.saveData.highestDistrict) {
        this.saveData.highestDistrict = this.districtIndex + 1;
      }
      this.audio.playShiftComplete();
      this.emitWorldPopup(this.truckX, 2.8, this.truckZ, `STREET CLEAR! +${clearBonus}`, 'mint');
      this.persistSave();
    }

    if (!this.spotlessBonusAwarded && pct >= 97.5) {
      this.spotlessBonusAwarded = true;
      const spotlessCoins = 120 + this.districtIndex * 35;
      this.shiftCoinsEarned += spotlessCoins;
      this.saveData.coins += spotlessCoins;
      this.shiftScore += spotlessCoins * 12;
      this.audio.playShiftComplete();
      this.emitWorldPopup(this.truckX, 3.0, this.truckZ, `SPOTLESS! +${spotlessCoins}`, 'gold');
      this.completeShift(true);
    }
  }

  private updateSimulation(dt: number): void {
    this.clockElapsed += dt;

    // Always animate gentle ambient snowfall, chimney smoke, beacon & cocoa hover
    this.updateAmbientEffects(dt);
    this.updateParticles(dt);

    if (this.phase === 'title') {
      // Atmospheric slow isometric camera showcase on the live snowy neighborhood
      this.titleOrbitAngle += dt * 0.14;
      const radius = 28;
      const angle = Math.PI / 4 + Math.sin(this.titleOrbitAngle) * 0.34;
      this.camera.position.set(
        Math.sin(angle) * radius,
        21.5 + Math.sin(this.titleOrbitAngle * 0.7) * 1.2,
        Math.cos(angle) * radius
      );
      this.camera.lookAt(0, 0.5, 1.5);
      this.truck.beaconSpinner.rotation.y += dt * 4.5;
      this.audio.updateLoop(0, 0, false, false);
      return;
    }

    if (this.phase !== 'playing') {
      this.audio.updateLoop(0, 0, false, false);
      return;
    }

    // Brief 45ms tactile hitstop on big snowdrift smashes
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    // Shift countdown timer
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.timeRemaining <= 0) {
      this.completeShift(this.goalReached);
      return;
    }

    // Combo decay timer
    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer <= 0) {
        this.comboCells = 0;
        this.comboMultiplier = 1;
      }
    }

    if (this.bumpCooldown > 0) this.bumpCooldown -= dt;

    // 1. Gather camera-relative input vector (WASD / Arrows OR pointer drag)
    let inRight = 0;
    let inUp = 0;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) inRight += 1;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) inRight -= 1;
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) inUp += 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) inUp -= 1;

    let wantX = 0;
    let wantZ = 0;
    let hasInput = false;

    if (inRight !== 0 || inUp !== 0) {
      const len = Math.hypot(inRight, inUp);
      inRight /= len;
      inUp /= len;

      // Align directional keys to the 45°-rotated isometric street grid relative to camera view
      const gridYaw = this.camYaw - Math.PI / 4;
      const forwardX = -Math.sin(gridYaw);
      const forwardZ = -Math.cos(gridYaw);
      const rightX = Math.cos(gridYaw);
      const rightZ = -Math.sin(gridYaw);

      wantX = forwardX * inUp + rightX * inRight;
      wantZ = forwardZ * inUp + rightZ * inRight;
      hasInput = true;
    } else if (this.pointerDown && this.pointerTargetValid) {
      const dx = this.pointerWorldTarget.x - this.truckX;
      const dz = this.pointerWorldTarget.z - this.truckZ;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.75) {
        wantX = dx / dist;
        wantZ = dz / dist;
        hasInput = true;
      }
    }

    // 2. Turbo Boost Handling (Space / Shift)
    const turboKeyHeld =
      this.heldKeys.has('Space') || this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight');

    if (turboKeyHeld && this.turboCharge > (this.turboActive ? 0.02 : 0.14)) {
      if (!this.turboActive) {
        this.turboActive = true;
        this.audio.playBoostActivate();
      }
      const drainRate = 0.42 / (1 + this.saveData.upgrades.turbo * 0.18);
      this.turboCharge = Math.max(0, this.turboCharge - drainRate * dt);
    } else {
      this.turboActive = false;
      const passiveRegen = 0.045 * (1 + this.saveData.upgrades.turbo * 0.25);
      this.turboCharge = Math.min(1, this.turboCharge + passiveRegen * dt);
    }

    // 3. Truck Physics (snappy cozy handling + turning lean + spring bounce)
    const engineLvl = this.saveData.upgrades.engine;
    const turboLvl = this.saveData.upgrades.turbo;
    const baseMaxSpeed = 8.4 + engineLvl * 1.15;
    const turboMult = this.turboActive ? 1.38 + turboLvl * 0.06 : 1.0;
    const maxSpeed = baseMaxSpeed * turboMult;
    const accel = (21 + engineLvl * 3.2) * (this.turboActive ? 1.35 : 1.0);

    if (hasInput) {
      const desiredYaw = Math.atan2(wantX, wantZ);
      let angleDiff = desiredYaw - this.truckYaw;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

      const turnRate = 7.8 + engineLvl * 0.75;
      const maxTurn = turnRate * dt;
      const appliedTurn = Math.max(-maxTurn, Math.min(maxTurn, angleDiff));
      this.truckYaw += appliedTurn;

      // Visual front-wheel steer & chassis lean into turns
      const targetSteer = THREE.MathUtils.clamp(angleDiff * 0.8, -0.52, 0.52);
      this.steerAngle = THREE.MathUtils.damp(this.steerAngle, targetSteer, 12, dt);

      const alignment = Math.max(0.25, Math.cos(angleDiff));
      const fwdX = Math.sin(this.truckYaw);
      const fwdZ = Math.cos(this.truckYaw);
      this.truckVx += fwdX * accel * alignment * dt;
      this.truckVz += fwdZ * accel * alignment * dt;

      // Gentle lateral grip so the truck carves curves smoothly without icy sliding
      const curFwd = this.truckVx * fwdX + this.truckVz * fwdZ;
      const rightX = Math.cos(this.truckYaw);
      const rightZ = -Math.sin(this.truckYaw);
      const curLat = this.truckVx * rightX + this.truckVz * rightZ;
      const dampedLat = curLat * Math.exp(-9.5 * dt);
      this.truckVx = fwdX * curFwd + rightX * dampedLat;
      this.truckVz = fwdZ * curFwd + rightZ * dampedLat;

      this.bodyPitch = THREE.MathUtils.damp(this.bodyPitch, this.turboActive ? -0.07 : -0.035, 9, dt);
      this.bodyRoll = THREE.MathUtils.damp(this.bodyRoll, -targetSteer * 0.22 * (this.truckSpeed / maxSpeed), 9, dt);
    } else {
      const drag = Math.exp(-7.5 * dt);
      this.truckVx *= drag;
      this.truckVz *= drag;
      this.steerAngle = THREE.MathUtils.damp(this.steerAngle, 0, 10, dt);
      this.bodyPitch = THREE.MathUtils.damp(this.bodyPitch, 0.02 * Math.min(1, this.truckSpeed / 6), 8, dt);
      this.bodyRoll = THREE.MathUtils.damp(this.bodyRoll, 0, 8, dt);
    }

    // Cap speed
    this.truckSpeed = Math.hypot(this.truckVx, this.truckVz);
    if (this.truckSpeed > maxSpeed) {
      const s = maxSpeed / this.truckSpeed;
      this.truckVx *= s;
      this.truckVz *= s;
      this.truckSpeed = maxSpeed;
    }

    this.truckX += this.truckVx * dt;
    this.truckZ += this.truckVz * dt;

    // 4. World Bounds & Obstacle Sliding Collision
    this.resolveCollisions();

    // 5. Plow Blade Snow Clearing Sweep!
    const fwdX = Math.sin(this.truckYaw);
    const fwdZ = Math.cos(this.truckYaw);
    const rightX = Math.cos(this.truckYaw);
    const rightZ = -Math.sin(this.truckYaw);

    const bladeCenterX = this.truckX + fwdX * 1.72;
    const bladeCenterZ = this.truckZ + fwdZ * 1.72;

    const bladeHalfWidth = (0.98 + this.saveData.upgrades.bladeWidth * 0.21) * (this.turboActive ? 1.24 : 1.0);
    const sweepRadius = 0.68 + this.saveData.upgrades.bladeWidth * 0.06;

    // Sample 3–5 overlapping discs along the curved plow blade for razor-clean swath clearing
    let totalClearedThisFrame = 0;
    const samples = 5;
    for (let s = 0; s < samples; s++) {
      const frac = -1 + (s / (samples - 1)) * 2;
      const px = bladeCenterX + rightX * (frac * bladeHalfWidth);
      const pz = bladeCenterZ + rightZ * (frac * bladeHalfWidth);
      totalClearedThisFrame += this.clearSnowAroundPoint(px, pz, sweepRadius, true);
    }

    // Turbo warm salt-scatter clears an additional warm trail behind the truck!
    if (this.turboActive && this.truckSpeed > 2) {
      const saltRadius = 0.95 + this.saveData.upgrades.turbo * 0.18;
      const rearX = this.truckX - fwdX * 1.2;
      const rearZ = this.truckZ - fwdZ * 1.2;
      totalClearedThisFrame += this.clearSnowAroundPoint(rearX, rearZ, saltRadius, true);

      if (Math.random() < 0.75) {
        this.spawnGoldParticle(
          rearX + (Math.random() - 0.5) * 0.8,
          0.52,
          rearZ + (Math.random() - 0.5) * 0.8,
          -fwdX * 2.2 + (Math.random() - 0.5) * 2.4,
          1.4 + Math.random() * 1.2,
          -fwdZ * 2.2 + (Math.random() - 0.5) * 2.4
        );
      }
    }

    if (totalClearedThisFrame > 0) {
      this.awardSnowCleared(totalClearedThisFrame, bladeCenterX, bladeCenterZ);
      this.plowingIntensity = THREE.MathUtils.damp(this.plowingIntensity, 1.0, 14, dt);

      // Spray fluffy snow puffs arcing sideways off both ends of the curved blade!
      const sprayCount = Math.min(7, Math.max(1, Math.ceil(totalClearedThisFrame * 0.55)));
      for (let i = 0; i < sprayCount; i++) {
        const side = i % 2 === 0 ? 1 : -1;
        const offset = (0.35 + Math.random() * 0.65) * bladeHalfWidth * side;
        const sx = bladeCenterX + rightX * offset;
        const sz = bladeCenterZ + rightZ * offset;
        const outSpeed = 2.0 + Math.random() * 2.4 + this.truckSpeed * 0.22;
        this.spawnSnowParticle(
          sx,
          0.32 + Math.random() * 0.22,
          sz,
          rightX * side * outSpeed + fwdX * (0.8 + Math.random()),
          2.2 + Math.random() * 1.9,
          rightZ * side * outSpeed + fwdZ * (0.8 + Math.random()),
          0.85 + Math.random() * 0.5
        );
      }
    } else {
      this.plowingIntensity = THREE.MathUtils.damp(this.plowingIntensity, 0.0, 8, dt);
    }

    // 6. Deep Snowdrift Interactions
    const driftHitRad = 1.3 + this.saveData.upgrades.bladeWidth * 0.14;
    for (const dr of this.drifts) {
      if (dr.cleared) {
        if (dr.shrinkT > 0) {
          dr.shrinkT = Math.max(0, dr.shrinkT - dt * 6.5);
          dr.mesh.scale.setScalar(Math.max(0.001, dr.shrinkT));
          if (dr.shrinkT <= 0.001) dr.mesh.visible = false;
        }
        continue;
      }
      const dx = bladeCenterX - dr.x;
      const dz = bladeCenterZ - dr.z;
      if (dx * dx + dz * dz < driftHitRad * driftHitRad) {
        dr.cleared = true;
        // Clear snow cells under the drift too
        const extraCells = this.clearSnowAroundPoint(dr.x, dr.z, 1.85, true);
        if (extraCells > 0) this.awardSnowCleared(extraCells, dr.x, dr.z);

        const driftCoins = Math.round((16 + this.districtIndex * 4) * (1 + (this.comboMultiplier - 1) * 0.25));
        this.shiftCoinsEarned += driftCoins;
        this.saveData.coins += driftCoins;
        this.shiftScore += driftCoins * 12;
        this.comboCells += 18;
        this.comboTimer = 2.6 + this.saveData.upgrades.comboGrace * 0.55;
        this.turboCharge = Math.min(1, this.turboCharge + 0.2);

        // Heated blade reduces speed slowdown when plowing through deep drifts!
        const slowdown = Math.max(0.04, 0.34 - this.saveData.upgrades.heatedBlade * 0.065);
        this.truckVx *= 1 - slowdown;
        this.truckVz *= 1 - slowdown;

        // Juicy hitstop, spring bounce, camera shake, audio smash & chunky snow explosion!
        this.hitstopTimer = 0.042;
        this.shakeIntensity = Math.min(0.45, this.shakeIntensity + 0.26);
        this.bodyBounceVel = 2.6;
        this.audio.playDriftSmash(this.comboMultiplier);
        this.emitWorldPopup(dr.x, 2.0, dr.z, `DRIFT! +${driftCoins}`, 'sky');

        for (let i = 0; i < 18; i++) {
          const ang = (i / 18) * Math.PI * 2 + Math.random() * 0.3;
          const spd = 2.4 + Math.random() * 3.8;
          this.spawnSnowParticle(
            dr.x + (Math.random() - 0.5) * 0.6,
            0.45 + Math.random() * 0.4,
            dr.z + (Math.random() - 0.5) * 0.6,
            Math.cos(ang) * spd,
            3.2 + Math.random() * 2.8,
            Math.sin(ang) * spd,
            1.25
          );
        }
      }
    }

    // 7. Hot Cocoa Pickups
    for (const cc of this.cocoas) {
      if (cc.collected) continue;
      const mug = cc.mesh.getObjectByName('mugFloat');
      if (mug) {
        mug.position.y = 0.88 + Math.sin(this.clockElapsed * 3.2 + cc.x) * 0.14;
        mug.rotation.y += dt * 1.8;
      }
      const dx = this.truckX - cc.x;
      const dz = this.truckZ - cc.z;
      if (dx * dx + dz * dz < 1.95 * 1.95) {
        cc.collected = true;
        cc.mesh.visible = false;
        this.turboCharge = 1.0;
        this.comboTimer = 2.6 + this.saveData.upgrades.comboGrace * 0.55;
        const bonusCoins = 25 + this.districtIndex * 6;
        this.shiftCoinsEarned += bonusCoins;
        this.saveData.coins += bonusCoins;
        this.shiftScore += bonusCoins * 10;
        this.timeRemaining = Math.min(this.district.durationSec + 20, this.timeRemaining + 8);

        this.audio.playCocoaPickup();
        this.emitWorldPopup(cc.x, 2.1, cc.z, `COCOA! +8s · MAX TURBO`, 'coral');
        for (let i = 0; i < 14; i++) {
          const ang = (i / 14) * Math.PI * 2;
          this.spawnGoldParticle(
            cc.x,
            0.9,
            cc.z,
            Math.cos(ang) * 3.2,
            2.6 + Math.random() * 2.2,
            Math.sin(ang) * 3.2
          );
        }
      }
    }

    // 8. Truck Visual Kinematics (spring bounce, wheels, beacon, salt nozzle)
    // Second-order spring bounce
    const springF = -95 * this.bodyBounceY - 12 * this.bodyBounceVel;
    this.bodyBounceVel += springF * dt;
    this.bodyBounceY += this.bodyBounceVel * dt;

    this.truck.root.position.set(this.truckX, 0, this.truckZ);
    this.truck.root.rotation.y = this.truckYaw;
    this.truck.bodyGroup.position.y = Math.max(-0.04, this.bodyBounceY) + Math.sin(this.clockElapsed * 22) * (0.008 * Math.min(1, this.truckSpeed / 4));
    this.truck.bodyGroup.rotation.x = this.bodyPitch;
    this.truck.bodyGroup.rotation.z = this.bodyRoll;

    // Spin wheels & turn front wheels
    this.wheelSpin += (this.truckSpeed / 0.38) * dt;
    for (const w of this.truck.wheelMeshes) {
      w.rotation.x = this.wheelSpin;
    }
    for (const p of this.truck.frontWheelPivots) {
      p.rotation.y = this.steerAngle;
    }

    this.truck.beaconSpinner.rotation.y += dt * (this.turboActive ? 14 : 6);
    const nozzleMat = this.truck.saltNozzleGlow.material as THREE.MeshStandardMaterial;
    nozzleMat.emissiveIntensity = this.turboActive ? 1.5 : 0.0;

    // 9. Smooth Isometric Tracking Camera with Look-Ahead & Decaying Shake
    this.camYaw = THREE.MathUtils.damp(this.camYaw, this.targetCamYaw, 6.5, dt);
    const lookAheadX = this.truckX * 0.72 + fwdX * Math.min(2.0, this.truckSpeed * 0.18);
    const lookAheadZ = this.truckZ * 0.72 + fwdZ * Math.min(2.0, this.truckSpeed * 0.18);

    this.camLookAt.x = THREE.MathUtils.damp(this.camLookAt.x, lookAheadX, 5.5, dt);
    this.camLookAt.z = THREE.MathUtils.damp(this.camLookAt.z, lookAheadZ, 5.5, dt);

    const camDist = 27.5;
    const camHeight = 23.0;
    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeIntensity > 0.001) {
      shakeX = (Math.random() - 0.5) * this.shakeIntensity;
      shakeY = (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity *= Math.exp(-12 * dt);
    }

    this.camera.position.set(
      this.camLookAt.x + Math.sin(this.camYaw) * camDist + shakeX,
      camHeight + shakeY,
      this.camLookAt.z + Math.cos(this.camYaw) * camDist
    );
    this.camera.lookAt(this.camLookAt.x, 0.3, this.camLookAt.z);

    // 10. Audio Continuous Beds
    this.audio.updateLoop(this.truckSpeed / baseMaxSpeed, this.plowingIntensity, this.turboActive, true);

    // Throttled HUD snapshot emit (~18Hz so React stays ultra-light!)
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.055) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private resolveCollisions(): void {
    const truckR = 1.08;
    const bound = HALF_SPAN - 1.15;

    let hit = false;
    if (this.truckX < -bound) {
      this.truckX = -bound;
      if (this.truckVx < 0) this.truckVx *= -0.25;
      hit = true;
    } else if (this.truckX > bound) {
      this.truckX = bound;
      if (this.truckVx > 0) this.truckVx *= -0.25;
      hit = true;
    }
    if (this.truckZ < -bound) {
      this.truckZ = -bound;
      if (this.truckVz < 0) this.truckVz *= -0.25;
      hit = true;
    } else if (this.truckZ > bound) {
      this.truckZ = bound;
      if (this.truckVz > 0) this.truckVz *= -0.25;
      hit = true;
    }

    // Box colliders (raised sidewalks & townhouses)
    for (const b of this.boxColliders) {
      const closestX = Math.max(b.minX, Math.min(this.truckX, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(this.truckZ, b.maxZ));
      const dx = this.truckX - closestX;
      const dz = this.truckZ - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < truckR * truckR) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const nx = dx / dist;
          const nz = dz / dist;
          const overlap = truckR - dist;
          this.truckX += nx * overlap;
          this.truckZ += nz * overlap;
          const vn = this.truckVx * nx + this.truckVz * nz;
          if (vn < 0) {
            this.truckVx -= nx * vn * 1.15;
            this.truckVz -= nz * vn * 1.15;
            if (vn < -3.5) hit = true;
          }
        }
      }
    }

    // Circle colliders (trees, benches, lamps, planters)
    for (const c of this.circleColliders) {
      const dx = this.truckX - c.x;
      const dz = this.truckZ - c.z;
      const minD = truckR + c.r;
      const distSq = dx * dx + dz * dz;
      if (distSq < minD * minD && distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = minD - dist;
        this.truckX += nx * overlap;
        this.truckZ += nz * overlap;
        const vn = this.truckVx * nx + this.truckVz * nz;
        if (vn < 0) {
          this.truckVx -= nx * vn * 1.15;
          this.truckVz -= nz * vn * 1.15;
          if (vn < -3.2) hit = true;
        }
      }
    }

    if (hit && this.bumpCooldown <= 0 && this.truckSpeed > 3.2) {
      this.bumpCooldown = 0.25;
      this.shakeIntensity = Math.min(0.2, this.shakeIntensity + 0.08);
      this.audio.playSoftBump();
    }
  }

  private updateParticles(dt: number): void {
    let snowDirty = false;
    for (let i = 0; i < MAX_SNOW_PARTICLES; i++) {
      const p = this.snowParticles[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        _dummy.position.set(0, -10, 0);
        _dummy.scale.setScalar(0.0001);
        _dummy.updateMatrix();
        this.snowParticleMesh.setMatrixAt(i, _dummy.matrix);
        snowDirty = true;
        continue;
      }
      p.vy -= 9.5 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.08) {
        p.y = 0.08;
        p.vy *= -0.25;
        p.vx *= 0.7;
        p.vz *= 0.7;
      }
      const lifeRatio = 1 - p.age / p.life;
      const sc = p.scale * Math.sin(lifeRatio * Math.PI * 0.75);
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(p.age * 3, p.age * 4, 0);
      _dummy.scale.setScalar(Math.max(0.001, sc));
      _dummy.updateMatrix();
      this.snowParticleMesh.setMatrixAt(i, _dummy.matrix);
      snowDirty = true;
    }
    if (snowDirty) {
      this.snowParticleMesh.instanceMatrix.needsUpdate = true;
    }

    let goldDirty = false;
    for (let i = 0; i < MAX_GOLD_PARTICLES; i++) {
      const p = this.goldParticles[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        _dummy.position.set(0, -10, 0);
        _dummy.scale.setScalar(0.0001);
        _dummy.updateMatrix();
        this.goldParticleMesh.setMatrixAt(i, _dummy.matrix);
        goldDirty = true;
        continue;
      }
      p.vy -= 5.8 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const lifeRatio = 1 - p.age / p.life;
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(p.age * 5, p.age * 7, 0);
      _dummy.scale.setScalar(Math.max(0.001, p.scale * lifeRatio));
      _dummy.updateMatrix();
      this.goldParticleMesh.setMatrixAt(i, _dummy.matrix);
      goldDirty = true;
    }
    if (goldDirty) {
      this.goldParticleMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private updateAmbientEffects(dt: number): void {
    // 1. Gently drifting snowflakes
    const posAttr = this.snowfallPoints.geometry.attributes.position as THREE.BufferAttribute;
    const arr = this.snowfallPositions;
    const count = arr.length / 3;
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      arr[i3] += Math.sin(this.clockElapsed * 0.7 + i) * 0.55 * dt;
      arr[i3 + 1] -= (1.5 + (i % 5) * 0.2) * dt;
      arr[i3 + 2] += Math.cos(this.clockElapsed * 0.6 + i * 0.5) * 0.45 * dt;
      if (arr[i3 + 1] < 0) {
        arr[i3 + 1] = 19.5;
        arr[i3] = (Math.random() - 0.5) * 48;
        arr[i3 + 2] = (Math.random() - 0.5) * 48;
      }
    }
    posAttr.needsUpdate = true;

    // 2. Cozy rising chimney smoke puffs
    if (this.chimneyTips.length > 0) {
      for (let i = 0; i < MAX_SMOKE_PUFFS; i++) {
        const sp = this.smokePuffs[i];
        sp.age += dt;
        if (sp.age >= sp.life) {
          sp.age = 0;
        }
        const t = sp.age / sp.life;
        const sx = sp.ox + Math.sin(this.clockElapsed + i) * 0.35 * t + t * 0.8;
        const sy = sp.oy + t * 3.1;
        const sz = sp.oz + Math.cos(this.clockElapsed * 0.8 + i) * 0.25 * t;
        const scale = Math.sin(t * Math.PI) * (0.55 + t * 1.15);
        _dummy.position.set(sx, sy, sz);
        _dummy.rotation.set(0, t * 2, 0);
        _dummy.scale.setScalar(Math.max(0.001, scale));
        _dummy.updateMatrix();
        this.smokeMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.smokeMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private completeShift(clearedGoal: boolean): void {
    if (this.shiftScore > this.saveData.highScore) {
      this.saveData.highScore = this.shiftScore;
    }
    if (this.bestComboThisShift > this.saveData.bestCombo) {
      this.saveData.bestCombo = this.bestComboThisShift;
    }
    if (clearedGoal && this.districtIndex + 1 > this.saveData.highestDistrict) {
      this.saveData.highestDistrict = this.districtIndex + 1;
    }
    this.persistSave();
    this.phase = clearedGoal ? 'shiftComplete' : 'shiftEnded';
    this.heldKeys.clear();
    this.pointerDown = false;
    this.emitHud();
  }

  private persistSave(): void {
    this.callbacks.onSaveUpdate({
      ...this.saveData,
      upgrades: { ...this.saveData.upgrades },
    });
  }

  // ---- Public Game Actions ----

  public startGame(): void {
    this.audio.unlock();
    this.loadDistrict(this.districtIndex, true);
  }

  public nextDistrict(): void {
    this.audio.unlock();
    this.loadDistrict(this.districtIndex + 1, true);
  }

  public retryDistrict(): void {
    this.audio.unlock();
    this.loadDistrict(this.districtIndex, true);
  }

  public setPhase(next: GamePhase): void {
    this.audio.unlock();
    this.phase = next;
    if (next !== 'playing') {
      this.heldKeys.clear();
      this.pointerDown = false;
    }
    this.emitHud();
  }

  public toggleMute(): boolean {
    const next = !this.audio.isMuted();
    this.audio.setMuted(next);
    this.saveData.muted = next;
    this.persistSave();
    return next;
  }

  public rotateCamera(dir: 1 | -1): void {
    this.targetCamYaw += dir * (Math.PI / 2);
  }

  public setTurboFromTouch(active: boolean): void {
    this.audio.unlock();
    if (active) {
      this.heldKeys.add('Space');
    } else {
      this.heldKeys.delete('Space');
    }
  }

  public purchaseUpgrade(id: UpgradeId): boolean {
    this.audio.unlock();
    const def = UPGRADE_DEFINITIONS.find((u) => u.id === id);
    if (!def) return false;
    const current = this.saveData.upgrades[id];
    if (current >= def.maxLevel) return false;
    const cost = getUpgradeCost(def, current);
    if (this.saveData.coins < cost) return false;

    this.saveData.coins -= cost;
    this.saveData.upgrades[id] = current + 1;
    this.truck.applyUpgrades(this.saveData.upgrades);
    this.audio.playUpgradeBuy();
    this.persistSave();
    this.emitHud();
    return true;
  }

  private emitHud(): void {
    const graceDuration = 2.6 + this.saveData.upgrades.comboGrace * 0.55;
    this.callbacks.onHudUpdate({
      phase: this.phase,
      districtIndex: this.districtIndex,
      districtName: this.district.name,
      districtSubtitle: this.district.subtitle,
      clearedPercent: this.getClearedPercent(),
      goalPercent: this.district.goalPercent,
      timeRemaining: this.timeRemaining,
      shiftScore: this.shiftScore,
      shiftCoinsEarned: this.shiftCoinsEarned,
      totalCoins: this.saveData.coins,
      comboCount: this.comboCells,
      comboMultiplier: this.comboMultiplier,
      comboTimerRatio: graceDuration > 0 ? Math.min(1, this.comboTimer / graceDuration) : 0,
      turboCharge: this.turboCharge,
      turboActive: this.turboActive,
      driftsCleared: this.drifts.filter((d) => d.cleared).length,
      totalDrifts: this.drifts.length,
      goalReached: this.goalReached,
      spotlessBonusAwarded: this.spotlessBonusAwarded,
      bestComboThisShift: this.bestComboThisShift,
    });
  }

  // ---- Input & Resize Listeners ----

  private onKeyDown = (e: KeyboardEvent): void => {
    if (
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight' ||
      e.code === 'Space'
    ) {
      e.preventDefault();
    }

    if (this.phase === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
      this.startGame();
      return;
    }

    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.phase === 'playing') this.setPhase('paused');
      else if (this.phase === 'paused' || this.phase === 'shop') this.setPhase('playing');
      return;
    }

    if (e.code === 'KeyU') {
      if (this.phase === 'playing') this.setPhase('shop');
      else if (this.phase === 'shop') this.setPhase('playing');
      return;
    }

    if (e.code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (this.phase === 'playing') {
      this.audio.unlock();
      if (e.code === 'KeyQ') this.rotateCamera(-1);
      if (e.code === 'KeyE') this.rotateCamera(1);
      this.heldKeys.add(e.code);
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
  };

  private onBlur = (): void => {
    this.heldKeys.clear();
    this.pointerDown = false;
  };

  private updatePointerWorldTarget(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_ndc, this.camera);
    this.pointerTargetValid = Boolean(_raycaster.ray.intersectPlane(_groundPlane, this.pointerWorldTarget));
  }

  private onPointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'playing') return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    this.audio.unlock();
    this.pointerDown = true;
    this.updatePointerWorldTarget(e.clientX, e.clientY);
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.pointerDown || this.phase !== 'playing') return;
    this.updatePointerWorldTarget(e.clientX, e.clientY);
  };

  private onPointerUp = (): void => {
    this.pointerDown = false;
  };

  private onResize = (): void => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.callbacks.onWebglError?.('Graphics context interrupted. Reloading viewport...');
  };

  private onContextRestored = (): void => {
    this.lastTimestamp = performance.now();
    this.tick();
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('resize', this.onResize);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  // ---- Software-WebGL-Safe Paced Render Loop ----

  private afterDraw(cb: () => void): void {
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

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.updateSimulation(dt);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.audio.dispose();
    this.clearCurrentDistrict();
    this.textures.dispose();
    this.envRenderTarget?.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
