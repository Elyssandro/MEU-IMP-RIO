/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RestorationActionId, PropertyStageId, EnterpriseId } from '../types/game';
import {
  CameraPreset,
  ConcreteGraphicsQuality,
  GraphicsCapabilities,
  ISceneRenderer,
  RendererSyncState,
  SceneRendererCallbacks,
} from '../types/graphics';
import {
  computeScaledPixelRatio,
  detectGraphicsCapabilities,
  disposeObject3D,
  getQualityProfile,
  WebGLInitError,
} from './graphics/compatibility';
import { GraphicsResourcePool } from './graphics/materialPool';

interface CarEntity {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  lane: 'east' | 'west';
  speed: number;
}

interface PedestrianEntity {
  group: THREE.Group;
  legs: THREE.Mesh[];
  path: 'sidewalk_front' | 'sidewalk_cross';
  direction: number;
  speed: number;
}

interface CelebrationParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

const ENTERPRISE_THEME: Record<EnterpriseId, { hex: number; css: string; awningCss: string }> = {
  grafica: { hex: 0x38bdf8, css: '#38bdf8', awningCss: '#0284c7' },
  assistencia: { hex: 0x3b82f6, css: '#3b82f6', awningCss: '#1d4ed8' },
  roupas: { hex: 0x818cf8, css: '#818cf8', awningCss: '#4f46e5' },
  eletronicos: { hex: 0x06b6d4, css: '#06b6d4', awningCss: '#0e7490' },
  padaria: { hex: 0xf59e0b, css: '#f59e0b', awningCss: '#b45309' },
  oficina: { hex: 0xef4444, css: '#ef4444', awningCss: '#b91c1c' },
  estudio: { hex: 0x14b8a6, css: '#14b8a6', awningCss: '#0f766e' },
  brinquedos: { hex: 0xa855f7, css: '#a855f7', awningCss: '#7e22ce' },
  marcenaria: { hex: 0xd97706, css: '#d97706', awningCss: '#92400e' },
  publicidade: { hex: 0x10b981, css: '#10b981', awningCss: '#047857' },
};

const DAY_MOODS = [
  { bg: 0x132238, fog: 0x132238, sunColor: 0xfff3d6, sunIntensity: 1.5, hemiSky: 0x93c5fd, hemiIntensity: 0.9, sunPos: [26, 36, 22] as const },
  { bg: 0x182b47, fog: 0x182b47, sunColor: 0xffffff, sunIntensity: 1.65, hemiSky: 0xbae6fd, hemiIntensity: 1.0, sunPos: [15, 44, 18] as const },
  { bg: 0x221b33, fog: 0x221b33, sunColor: 0xfdba74, sunIntensity: 1.4, hemiSky: 0xfecdd3, hemiIntensity: 0.8, sunPos: [-24, 24, 24] as const },
  { bg: 0x0f172a, fog: 0x0f172a, sunColor: 0xc7d2fe, sunIntensity: 1.1, hemiSky: 0x60a5fa, hemiIntensity: 0.65, sunPos: [22, 30, 18] as const },
];

export interface CityRenderer3DOptions {
  quality?: ConcreteGraphicsQuality;
  dynamicResolution?: boolean;
  capabilities?: GraphicsCapabilities;
  callbacks?: SceneRendererCallbacks;
}

// Helpers reutilizáveis fora do loop de animação (Zero GC)
const _vecRight = new THREE.Vector3();
const _vecForward = new THREE.Vector3();
const _vecDir = new THREE.Vector3();
const _instMatrix = new THREE.Matrix4();
const _instPos = new THREE.Vector3();
const _instQuat = new THREE.Quaternion();
const _instScale = new THREE.Vector3(1, 1, 1);

export class CityRenderer3D implements ISceneRenderer {
  public readonly mode = '3d' as const;

  private canvas: HTMLCanvasElement;
  private capabilities: GraphicsCapabilities;
  private quality: ConcreteGraphicsQuality;
  private dynamicResolution: boolean;
  private resolutionScale = 1.0;
  private callbacks: SceneRendererCallbacks;

  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;
  private pool: GraphicsResourcePool;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;

  private animationFrameId: number | null = null;
  private softwareTimerId: number | null = null;
  private clock: THREE.Clock;
  private isDisposed = false;
  private isContextLost = false;
  private isRunning = false;

  // Estado do jogo sincronizado
  public completedActions: RestorationActionId[] = [];
  public specializedActionsCompleted: string[] = [];
  public chosenEnterpriseId: EnterpriseId = 'grafica';
  public currentStage: PropertyStageId = 1;
  public businessName: string = 'MEU IMPÉRIO';
  public day: number = 1;
  public businessLevel: 1 | 2 | 3 | 4 | 5 = 1;
  public purchasedUpgrades: string[] = [];
  public reputation: number = 50;
  private lastPropertySignature = '';
  private lastMilestoneScore = -1;

  // Callback de clique no imóvel
  public onPropertyClick?: () => void;

  // Grupos hierárquicos 3D
  private cityGroup: THREE.Group;
  private propertyGroup: THREE.Group;
  private specializedPropsGroup: THREE.Group;
  private debrisGroup: THREE.Group;
  private particlesGroup: THREE.Group;
  private carsGroup: THREE.Group;
  private pedestriansGroup: THREE.Group;
  private lightsGroup: THREE.Group;
  private hemiLight: THREE.HemisphereLight | null = null;
  private sunLight: THREE.DirectionalLight | null = null;
  private sparkLight: THREE.PointLight | null = null;
  private interiorLight: THREE.PointLight | null = null;
  private hoverOutlineMesh: THREE.LineSegments | null = null;

  // Entidades dinâmicas
  private cars: CarEntity[] = [];
  private pedestrians: PedestrianEntity[] = [];
  private particles: CelebrationParticle[] = [];

  // Raycasting & Hover (com throttle)
  private raycaster: THREE.Raycaster;
  private mouse: THREE.Vector2;
  private propertyHitMesh: THREE.Mesh | null = null;
  private isHoveredOnProperty = false;
  private lastHoverCheckAt = 0;

  // Câmera e transições suaves
  private cameraTarget = new THREE.Vector3(0, 2, 0);
  private desiredCameraPos = new THREE.Vector3(22, 18, 24);
  private isTransitioningCamera = false;

  // Monitoramento de desempenho para resolução dinâmica
  private emaFrameMs = 16.6;
  private lastPerfReportAt = 0;
  private lastResAdjustAt = 0;

  constructor(canvas: HTMLCanvasElement, options: CityRenderer3DOptions = {}) {
    this.canvas = canvas;
    this.capabilities = options.capabilities ?? detectGraphicsCapabilities();
    this.quality = options.quality ?? this.capabilities.recommendedQuality;
    this.dynamicResolution = options.dynamicResolution ?? true;
    this.callbacks = options.callbacks ?? {};
    this.onPropertyClick = this.callbacks.onPropertyClick;
    this.clock = new THREE.Clock();
    this.pool = new GraphicsResourcePool();

    if (!this.capabilities.hasWebGL) {
      throw new WebGLInitError('WebGL não está disponível neste dispositivo.');
    }

    const profile = getQualityProfile(this.quality, this.capabilities);

    // 1. Cena
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0f172a);
    this.scene.fog = new THREE.FogExp2(0x0f172a, 0.0115);

    // 2. Câmera
    const width = Math.max(1, canvas.clientWidth || window.innerWidth || 800);
    const height = Math.max(1, canvas.clientHeight || window.innerHeight || 600);
    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.5, 280);
    this.camera.position.set(22, 18, 24);
    this.camera.lookAt(0, 2, 0);

    // 3. Inicialização resiliente do WebGLRenderer (com tentativa segura em modo conservador)
    this.renderer = this.createResilientRenderer(profile.antialias);
    this.renderer.setSize(width, height, false);
    this.renderer.setPixelRatio(
      computeScaledPixelRatio(this.quality, this.capabilities, this.resolutionScale)
    );
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = profile.shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // 4. Studio Environment Reflection (RoomEnvironment)
    this.setupEnvironmentMap();

    // 5. OrbitControls (Mouse + Toque Android/iOS)
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = profile.dampingEnabled;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.05;
    this.controls.minDistance = 6;
    this.controls.maxDistance = 75;
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    this.controls.target.copy(this.cameraTarget);
    this.controls.addEventListener('start', this.handleControlsStart);

    // 6. Raycasting
    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();

    // 7. Grupos Hierárquicos
    this.cityGroup = new THREE.Group();
    this.propertyGroup = new THREE.Group();
    this.specializedPropsGroup = new THREE.Group();
    this.debrisGroup = new THREE.Group();
    this.particlesGroup = new THREE.Group();
    this.carsGroup = new THREE.Group();
    this.pedestriansGroup = new THREE.Group();
    this.lightsGroup = new THREE.Group();

    this.scene.add(this.cityGroup);
    this.scene.add(this.propertyGroup);
    this.propertyGroup.add(this.specializedPropsGroup);
    this.propertyGroup.add(this.debrisGroup);
    this.scene.add(this.particlesGroup);
    this.scene.add(this.carsGroup);
    this.scene.add(this.pedestriansGroup);
    this.scene.add(this.lightsGroup);

    // 8. Construção inicial do mundo
    this.setupLighting(profile);
    this.applyDayMood(this.day);
    this.buildCityEnvironment(profile.shadowsEnabled);
    this.buildProperty();
    this.initCars(profile.shadowsEnabled);
    this.initPedestrians();

    // Pré-compilar shaders em GPU dedicada para evitar travadinha no primeiro frame
    if (!this.capabilities.isSoftwareGl) {
      try {
        this.renderer.compile(this.scene, this.camera);
      } catch {
        // Ignorar falha de pré-compilação não-fatal
      }
    }

    // 9. Listeners de ponteiro e recuperação de contexto WebGL
    this.canvas.addEventListener('pointermove', this.handlePointerMove, { passive: true });
    this.canvas.addEventListener('webglcontextlost', this.handleContextLost, false);
    this.canvas.addEventListener('webglcontextrestored', this.handleContextRestored, false);
  }

  private createResilientRenderer(antialias: boolean): THREE.WebGLRenderer {
    try {
      return new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias,
        powerPreference: this.capabilities.isSoftwareGl ? 'default' : 'high-performance',
        alpha: false,
        stencil: false,
      });
    } catch (primaryError) {
      try {
        return new THREE.WebGLRenderer({
          canvas: this.canvas,
          antialias: false,
          powerPreference: 'default',
          alpha: false,
          stencil: false,
          failIfMajorPerformanceCaveat: false,
        });
      } catch (fallbackError) {
        throw new WebGLInitError(
          'Falha ao inicializar THREE.WebGLRenderer. Alternando para modo 2D.',
          fallbackError ?? primaryError
        );
      }
    }
  }

  private setupEnvironmentMap() {
    try {
      if (this.envRenderTarget) {
        this.envRenderTarget.dispose();
        this.envRenderTarget = null;
      }
      const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
      const roomEnv = new RoomEnvironment();
      this.envRenderTarget = pmremGenerator.fromScene(roomEnv, 0.04);
      this.scene.environment = this.envRenderTarget.texture;
      roomEnv.dispose();
      pmremGenerator.dispose();
    } catch (e) {
      console.warn('RoomEnvironment fallback:', e);
    }
  }

  private handleControlsStart = () => {
    this.isTransitioningCamera = false;
  };

  private handleContextLost = (event: Event) => {
    event.preventDefault();
    this.isContextLost = true;
    this.stopLoopOnly();
    this.callbacks.onContextLost?.();
  };

  private handleContextRestored = () => {
    if (this.isDisposed) return;
    this.isContextLost = false;
    try {
      this.setupEnvironmentMap();
      this.lastPropertySignature = '';
      this.buildProperty();
      this.callbacks.onContextRestored?.();
      if (this.isRunning) {
        this.scheduleNextTick();
      }
    } catch (err) {
      this.callbacks.onFatalError?.(
        err instanceof Error ? err : new Error('Erro ao restaurar contexto WebGL.')
      );
    }
  };

  // --- Atmosfera Dinâmica por Dia ---
  private applyDayMood(day: number) {
    const mood = DAY_MOODS[(Math.max(1, day) - 1) % DAY_MOODS.length];
    this.scene.background = new THREE.Color(mood.bg);
    this.scene.fog = new THREE.FogExp2(mood.fog, 0.0105);
    if (this.sunLight) {
      this.sunLight.color.setHex(mood.sunColor);
      this.sunLight.intensity = mood.sunIntensity;
      this.sunLight.position.set(mood.sunPos[0], mood.sunPos[1], mood.sunPos[2]);
    }
    if (this.hemiLight) {
      this.hemiLight.color.setHex(mood.hemiSky);
      this.hemiLight.intensity = mood.hemiIntensity;
    }
  }

  private emitCelebrationBurst() {
    if (this.isDisposed || this.capabilities.isSoftwareGl) return;
    const colors = [0x10b981, 0x38bdf8, 0xfacc15, 0xf472b6];
    const geo = this.pool.getGeometry('party_particle_geo', () => new THREE.OctahedronGeometry(0.22, 0));

    for (let i = 0; i < 24; i++) {
      const color = colors[i % colors.length];
      const mat = this.pool.getBasicMaterial(`party_mat_${color}`, { color });
      const mesh = new THREE.Mesh(geo, mat);
      const angle = (Math.PI * 2 * i) / 24 + Math.random() * 0.3;
      const speed = 2.5 + Math.random() * 4.5;
      mesh.position.set((Math.random() - 0.5) * 8, 4.5 + Math.random() * 2, (Math.random() - 0.5) * 6);
      this.particlesGroup.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.cos(angle) * speed,
        vy: 5.5 + Math.random() * 4.5,
        vz: Math.sin(angle) * speed,
        life: 0,
        maxLife: 1.4 + Math.random() * 0.7,
      });
    }
  }

  // --- Sincronização de Estado do Jogo ---
  public syncGameState(state: RendererSyncState): void {
    const prevDay = this.day;
    this.completedActions = state.completedActions;
    this.specializedActionsCompleted = state.specializedActionsCompleted;
    this.chosenEnterpriseId = state.chosenEnterpriseId;
    this.currentStage = state.currentStage;
    this.businessName = state.businessName;
    this.day = state.day;
    this.businessLevel = state.businessLevel ?? 1;
    this.purchasedUpgrades = state.purchasedUpgrades ?? [];
    this.reputation = state.reputation ?? 50;

    if (prevDay !== this.day) {
      this.applyDayMood(this.day);
    }

    const milestoneScore =
      this.completedActions.length +
      this.specializedActionsCompleted.length +
      this.purchasedUpgrades.length +
      this.businessLevel * 2;
    if (this.lastMilestoneScore >= 0 && milestoneScore > this.lastMilestoneScore) {
      this.emitCelebrationBurst();
    }
    this.lastMilestoneScore = milestoneScore;

    this.buildProperty();
  }

  // --- Qualidade Gráfica & Resolução Dinâmica ---
  public setQuality(quality: ConcreteGraphicsQuality, dynamicResolution: boolean): void {
    this.quality = quality;
    this.dynamicResolution = dynamicResolution;
    if (!dynamicResolution) {
      this.resolutionScale = 1.0;
    }

    const profile = getQualityProfile(this.quality, this.capabilities);
    this.renderer.setPixelRatio(
      computeScaledPixelRatio(this.quality, this.capabilities, this.resolutionScale)
    );
    this.renderer.shadowMap.enabled = profile.shadowsEnabled;
    this.renderer.shadowMap.needsUpdate = true;
    this.controls.enableDamping = profile.dampingEnabled;

    if (this.sunLight) {
      this.sunLight.castShadow = profile.shadowsEnabled;
      if (
        this.sunLight.shadow.mapSize.width !== profile.shadowMapSize ||
        this.sunLight.shadow.mapSize.height !== profile.shadowMapSize
      ) {
        this.sunLight.shadow.mapSize.set(profile.shadowMapSize, profile.shadowMapSize);
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
      }
    }

    // Reconstruir imóvel apenas se a transparência do vidro mudar
    this.lastPropertySignature = '';
    this.buildProperty();
  }

  // --- Iluminação de Estúdio & Cenário ---
  private setupLighting(profile: ReturnType<typeof getQualityProfile>) {
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.85);
    hemiLight.position.set(0, 50, 0);
    this.hemiLight = hemiLight;
    this.lightsGroup.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff7ed, 1.35);
    sunLight.position.set(25, 38, 20);
    sunLight.castShadow = profile.shadowsEnabled;
    sunLight.shadow.mapSize.width = profile.shadowMapSize;
    sunLight.shadow.mapSize.height = profile.shadowMapSize;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 100;
    sunLight.shadow.camera.left = -25;
    sunLight.shadow.camera.right = 25;
    sunLight.shadow.camera.top = 25;
    sunLight.shadow.camera.bottom = -25;
    sunLight.shadow.bias = -0.0006;
    sunLight.shadow.normalBias = 0.02;
    this.sunLight = sunLight;
    this.lightsGroup.add(sunLight);

    const streetLamp = new THREE.PointLight(0xfef08a, 1.2, 18, 1.2);
    streetLamp.position.set(8, 6.5, 9);
    streetLamp.castShadow = false;
    this.lightsGroup.add(streetLamp);

    this.interiorLight = new THREE.PointLight(0xffedd5, 0, 14, 1.5);
    this.interiorLight.position.set(0, 3.2, 0);
    this.propertyGroup.add(this.interiorLight);

    this.sparkLight = new THREE.PointLight(0x38bdf8, 0, 8, 2);
    this.sparkLight.position.set(-2, 2.8, 3.5);
    this.propertyGroup.add(this.sparkLight);
  }

  // --- Construção da Cidade ao Redor (com InstancedMesh e Material Pool) ---
  private buildCityEnvironment(shadowsEnabled: boolean) {
    const terrainGeo = this.pool.getGeometry('terrain', () => new THREE.PlaneGeometry(180, 180));
    const terrainMat = this.pool.getStandardMaterial('terrain', {
      color: 0x090d16,
      roughness: 0.95,
      metalness: 0.05,
    });
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.rotation.x = -Math.PI / 2;
    terrain.position.y = -0.04;
    terrain.receiveShadow = shadowsEnabled;
    this.cityGroup.add(terrain);

    this.createRoads(shadowsEnabled);
    this.createSidewalks(shadowsEnabled);
    this.createNeighboringBuildings(shadowsEnabled);
    this.createStreetFurniture(shadowsEnabled);
  }

  private createRoads(shadowsEnabled: boolean) {
    const roadMat = this.pool.getStandardMaterial('asphalt', {
      color: 0x1e293b,
      roughness: 0.85,
      metalness: 0.1,
    });

    const mainAvenue = new THREE.Mesh(
      this.pool.getGeometry('road_main', () => new THREE.PlaneGeometry(120, 12)),
      roadMat
    );
    mainAvenue.rotation.x = -Math.PI / 2;
    mainAvenue.position.set(0, 0.01, 14);
    mainAvenue.receiveShadow = shadowsEnabled;
    this.cityGroup.add(mainAvenue);

    const sideStreet = new THREE.Mesh(
      this.pool.getGeometry('road_side', () => new THREE.PlaneGeometry(10, 90)),
      roadMat
    );
    sideStreet.rotation.x = -Math.PI / 2;
    sideStreet.position.set(20, 0.01, 5);
    sideStreet.receiveShadow = shadowsEnabled;
    this.cityGroup.add(sideStreet);

    // Faixas centrais amarelas via InstancedMesh (1 draw call)
    const dashPositions: number[] = [];
    for (let x = -55; x <= 55; x += 6) {
      if (Math.abs(x - 20) < 7) continue;
      dashPositions.push(x);
    }
    const dashGeo = this.pool.getGeometry('lane_dash', () => new THREE.PlaneGeometry(3, 0.25));
    const dashMat = this.pool.getBasicMaterial('lane_dash', {
      color: 0xfacc15,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const dashInstances = new THREE.InstancedMesh(dashGeo, dashMat, dashPositions.length);
    _instQuat.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
    dashPositions.forEach((x, idx) => {
      _instPos.set(x, 0.03, 14);
      _instMatrix.compose(_instPos, _instQuat, _instScale);
      dashInstances.setMatrixAt(idx, _instMatrix);
    });
    dashInstances.instanceMatrix.needsUpdate = true;
    dashInstances.computeBoundingSphere();
    this.cityGroup.add(dashInstances);

    // Faixa de pedestres via InstancedMesh (1 draw call)
    const zebraZ: number[] = [];
    for (let z = 9; z <= 19; z += 1.3) {
      zebraZ.push(z);
    }
    const zebraGeo = this.pool.getGeometry('zebra_stripe', () => new THREE.PlaneGeometry(4, 0.75));
    const zebraMat = this.pool.getBasicMaterial('zebra_stripe', {
      color: 0xf8fafc,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const zebraInstances = new THREE.InstancedMesh(zebraGeo, zebraMat, zebraZ.length);
    zebraZ.forEach((z, idx) => {
      _instPos.set(13.5, 0.035, z);
      _instMatrix.compose(_instPos, _instQuat, _instScale);
      zebraInstances.setMatrixAt(idx, _instMatrix);
    });
    zebraInstances.instanceMatrix.needsUpdate = true;
    zebraInstances.computeBoundingSphere();
    this.cityGroup.add(zebraInstances);
  }

  private createSidewalks(shadowsEnabled: boolean) {
    const sidewalkMat = this.pool.getStandardMaterial('sidewalk', {
      color: 0x475569,
      roughness: 0.9,
      metalness: 0.05,
    });

    const playerSidewalk = new THREE.Mesh(
      this.pool.getGeometry('sidewalk_player', () => new THREE.BoxGeometry(26, 0.2, 5)),
      sidewalkMat
    );
    playerSidewalk.position.set(0, 0.1, 5.5);
    playerSidewalk.receiveShadow = shadowsEnabled;
    this.cityGroup.add(playerSidewalk);

    const oppositeSidewalk = new THREE.Mesh(
      this.pool.getGeometry('sidewalk_opposite', () => new THREE.BoxGeometry(100, 0.2, 18)),
      sidewalkMat
    );
    oppositeSidewalk.position.set(0, 0.1, 30);
    oppositeSidewalk.receiveShadow = shadowsEnabled;
    this.cityGroup.add(oppositeSidewalk);
  }

  private createNeighboringBuildings(shadowsEnabled: boolean) {
    const specs: Array<[number, number, number, number, number, number, number, number]> = [
      // [w, h, d, wallColor, winColor, px, py, pz]
      [14, 18, 12, 0x1e3a8a, 0x38bdf8, -18, 0, -1],
      [18, 12, 15, 0x334155, 0x94a3b8, 36, 0, 5],
      [20, 24, 12, 0x475569, 0xfde047, -15, 0, 32],
      [16, 16, 12, 0x3f3f46, 0x67e8f9, 12, 0, 32],
    ];

    for (const [w, h, d, wallColor, winColor, px, py, pz] of specs) {
      const b = this.createBuildingBlock(w, h, d, wallColor, winColor, shadowsEnabled);
      b.position.set(px, py, pz);
      this.cityGroup.add(b);
    }
  }

  private createBuildingBlock(
    w: number,
    h: number,
    d: number,
    wallColor: number,
    windowColor: number,
    shadowsEnabled: boolean
  ): THREE.Group {
    const group = new THREE.Group();

    const wallMat = this.pool.getStandardMaterial(`bldg_wall_${wallColor}`, {
      color: wallColor,
      roughness: 0.7,
      metalness: 0.15,
    });
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    wall.position.y = h / 2;
    wall.castShadow = shadowsEnabled;
    wall.receiveShadow = shadowsEnabled;
    group.add(wall);

    // Janelas instanciadas (1 draw call por prédio em vez de 30+)
    const rows = Math.max(1, Math.floor(h / 3) - 1);
    const cols = Math.max(1, Math.floor(w / 3));
    const count = rows * cols;
    const winGeo = this.pool.getGeometry('bldg_window', () => new THREE.BoxGeometry(1.2, 1.6, 0.1));
    const winMat = this.pool.getStandardMaterial(`bldg_win_${windowColor}`, {
      color: windowColor,
      roughness: 0.2,
      metalness: 0.8,
      emissive: windowColor,
      emissiveIntensity: 0.25,
    });
    const winInst = new THREE.InstancedMesh(winGeo, winMat, count);
    _instQuat.identity();
    let idx = 0;
    for (let r = 1; r <= rows; r++) {
      for (let c = 0; c < cols; c++) {
        _instPos.set((c - (cols - 1) / 2) * 2.8, r * 2.8 + 1, d / 2 + 0.06);
        _instMatrix.compose(_instPos, _instQuat, _instScale);
        winInst.setMatrixAt(idx++, _instMatrix);
      }
    }
    winInst.instanceMatrix.needsUpdate = true;
    winInst.computeBoundingSphere();
    group.add(winInst);

    const parapetMat = this.pool.getStandardMaterial('parapet_dark', {
      color: 0x18181b,
      roughness: 0.9,
    });
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.6, d + 0.4), parapetMat);
    parapet.position.y = h + 0.3;
    group.add(parapet);

    return group;
  }

  private createStreetFurniture(shadowsEnabled: boolean) {
    const treePositions = [
      [-10, 0, 7.2],
      [10, 0, 7.2],
      [-28, 0, 7.2],
      [28, 0, 7.2],
      [-5, 0, 22],
      [22, 0, 22],
    ];
    for (const [x, y, z] of treePositions) {
      const tree = this.createTree(shadowsEnabled);
      tree.position.set(x, y, z);
      this.cityGroup.add(tree);
    }

    const poleMat = this.pool.getStandardMaterial('lamp_pole', {
      color: 0x334155,
      metalness: 0.8,
      roughness: 0.3,
    });
    const lampHeadMat = this.pool.getBasicMaterial('lamp_head', { color: 0xfef08a });
    const poleGeo = this.pool.getGeometry('lamp_pole_geo', () => new THREE.CylinderGeometry(0.12, 0.16, 6, 8));
    const armGeo = this.pool.getGeometry('lamp_arm_geo', () => new THREE.CylinderGeometry(0.08, 0.08, 1.8, 8));
    const headGeo = this.pool.getGeometry('lamp_head_geo', () => new THREE.ConeGeometry(0.35, 0.4, 8));

    const lampPositions = [
      [8, 0, 7.2],
      [-16, 0, 7.2],
      [26, 0, 7.2],
    ];

    for (const [lx, ly, lz] of lampPositions) {
      const lampGroup = new THREE.Group();
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.y = 3;
      lampGroup.add(pole);

      const arm = new THREE.Mesh(armGeo, poleMat);
      arm.rotation.z = Math.PI / 2;
      arm.position.set(0.7, 5.8, 0);
      lampGroup.add(arm);

      const head = new THREE.Mesh(headGeo, lampHeadMat);
      head.position.set(1.5, 5.6, 0);
      lampGroup.add(head);

      lampGroup.position.set(lx, ly, lz);
      this.cityGroup.add(lampGroup);
    }

    const hydrantGroup = new THREE.Group();
    const hydrantMat = this.pool.getStandardMaterial('hydrant', {
      color: 0xdc2626,
      metalness: 0.6,
      roughness: 0.4,
    });
    const hydrantBody = new THREE.Mesh(
      this.pool.getGeometry('hydrant_body', () => new THREE.CylinderGeometry(0.2, 0.25, 0.9, 8)),
      hydrantMat
    );
    hydrantBody.position.y = 0.45;
    hydrantGroup.add(hydrantBody);
    const hydrantTop = new THREE.Mesh(
      this.pool.getGeometry('hydrant_top', () => new THREE.SphereGeometry(0.22, 8, 8)),
      hydrantMat
    );
    hydrantTop.position.y = 0.9;
    hydrantGroup.add(hydrantTop);
    hydrantGroup.position.set(4, 0.1, 7.3);
    this.cityGroup.add(hydrantGroup);
  }

  private createTree(shadowsEnabled: boolean): THREE.Group {
    const group = new THREE.Group();
    const trunkMat = this.pool.getStandardMaterial('tree_trunk', { color: 0x451a03, roughness: 0.9 });
    const leavesMat = this.pool.getStandardMaterial('tree_leaves', {
      color: 0x166534,
      roughness: 0.85,
      metalness: 0.05,
    });

    const trunk = new THREE.Mesh(
      this.pool.getGeometry('tree_trunk_geo', () => new THREE.CylinderGeometry(0.22, 0.35, 3.2, 7)),
      trunkMat
    );
    trunk.position.y = 1.6;
    trunk.castShadow = shadowsEnabled;
    group.add(trunk);

    const canopy1 = new THREE.Mesh(
      this.pool.getGeometry('tree_canopy1_geo', () => new THREE.DodecahedronGeometry(1.6, 1)),
      leavesMat
    );
    canopy1.position.y = 3.6;
    canopy1.castShadow = shadowsEnabled;
    group.add(canopy1);

    const canopy2 = new THREE.Mesh(
      this.pool.getGeometry('tree_canopy2_geo', () => new THREE.DodecahedronGeometry(1.2, 1)),
      leavesMat
    );
    canopy2.position.set(0.3, 4.5, -0.2);
    canopy2.castShadow = shadowsEnabled;
    group.add(canopy2);

    return group;
  }

  // --- Construção e Atualização 3D do Imóvel do Jogador (com descarte limpo) ---
  public buildProperty() {
    const signature = JSON.stringify({
      c: this.completedActions,
      s: this.specializedActionsCompleted,
      e: this.chosenEnterpriseId,
      st: this.currentStage,
      n: this.businessName,
      q: this.quality,
      lvl: this.businessLevel,
      upg: this.purchasedUpgrades,
    });
    if (signature === this.lastPropertySignature) return;
    this.lastPropertySignature = signature;

    const profile = getQualityProfile(this.quality, this.capabilities);
    const theme = ENTERPRISE_THEME[this.chosenEnterpriseId] ?? ENTERPRISE_THEME.grafica;

    // Descartar geometrias/materiais/texturas dinâmicos antigos antes de reconstruir
    for (const child of [...this.propertyGroup.children]) {
      if (
        child === this.interiorLight ||
        child === this.sparkLight ||
        child === this.specializedPropsGroup ||
        child === this.debrisGroup
      ) {
        continue;
      }
      disposeObject3D(child, this.pool.sharedGeometrySet, this.pool.sharedMaterialSet);
      this.propertyGroup.remove(child);
    }

    const hasCleaning = this.completedActions.includes('fazer_limpeza');
    const hasRubbleCleared = this.completedActions.includes('retirar_entulho');
    const hasWallsRepaired = this.completedActions.includes('reparar_paredes');
    const hasFloorRestored = this.completedActions.includes('restaurar_piso');
    const hasElectricity = this.completedActions.includes('consertar_eletricidade');
    const hasDoorsWindows = this.completedActions.includes('trocar_portas_janelas');
    const hasPaint = this.completedActions.includes('pintar_imovel');
    const hasFacade = this.completedActions.includes('restaurar_fachada');

    const ownedUpgrades = new Set(this.purchasedUpgrades);
    const w = 14;
    const h = 5.2;
    const d = 10;

    // 1. Piso Interior
    const floorMat = this.pool.getStandardMaterial(
      `prop_floor_${hasFloorRestored ? 'new' : hasCleaning ? 'clean' : 'dirty'}`,
      {
        color: hasFloorRestored ? 0xe2e8f0 : hasCleaning ? 0x64748b : 0x334155,
        roughness: hasFloorRestored ? 0.2 : 0.85,
        metalness: hasFloorRestored ? 0.3 : 0.1,
      }
    );
    const floor = new THREE.Mesh(
      this.pool.getGeometry('prop_floor_geo', () => new THREE.BoxGeometry(w - 0.4, 0.2, d - 0.4)),
      floorMat
    );
    floor.position.set(0, 0.1, 0);
    floor.receiveShadow = profile.shadowsEnabled;
    this.propertyGroup.add(floor);

    // 2. Paredes do Imóvel
    const wallKey = hasPaint ? 'paint' : hasWallsRepaired ? 'repaired' : 'raw';
    const wallColor = hasPaint ? 0xf8fafc : hasWallsRepaired ? 0x94a3b8 : 0x78350f;
    const wallMat = this.pool.getStandardMaterial(`prop_wall_${wallKey}`, {
      color: wallColor,
      roughness: hasPaint ? 0.5 : 0.9,
      metalness: hasPaint ? 0.1 : 0.05,
    });

    const backWall = new THREE.Mesh(
      this.pool.getGeometry('prop_back_wall', () => new THREE.BoxGeometry(w, h, 0.4)),
      wallMat
    );
    backWall.position.set(0, h / 2, -d / 2);
    backWall.castShadow = profile.shadowsEnabled;
    backWall.receiveShadow = profile.shadowsEnabled;
    this.propertyGroup.add(backWall);

    const sideWallGeo = this.pool.getGeometry('prop_side_wall', () => new THREE.BoxGeometry(0.4, h, d));
    const leftWall = new THREE.Mesh(sideWallGeo, wallMat);
    leftWall.position.set(-w / 2, h / 2, 0);
    leftWall.castShadow = profile.shadowsEnabled;
    leftWall.receiveShadow = profile.shadowsEnabled;
    this.propertyGroup.add(leftWall);

    const rightWall = new THREE.Mesh(sideWallGeo, wallMat);
    rightWall.position.set(w / 2, h / 2, 0);
    rightWall.castShadow = profile.shadowsEnabled;
    rightWall.receiveShadow = profile.shadowsEnabled;
    this.propertyGroup.add(rightWall);

    const roofMat = this.pool.getStandardMaterial(`prop_roof_${hasWallsRepaired ? 'new' : 'old'}`, {
      color: hasWallsRepaired ? 0x1e293b : 0x451a03,
      roughness: 0.8,
    });
    const roof = new THREE.Mesh(
      this.pool.getGeometry('prop_roof_geo', () => new THREE.BoxGeometry(w + 0.6, 0.4, d + 0.6)),
      roofMat
    );
    roof.position.set(0, h + 0.2, 0);
    roof.castShadow = profile.shadowsEnabled;
    this.propertyGroup.add(roof);

    if (hasWallsRepaired || hasFacade) {
      const parapet = new THREE.Mesh(
        this.pool.getGeometry('prop_parapet', () => new THREE.BoxGeometry(w + 0.8, 0.8, d + 0.8)),
        this.pool.getStandardMaterial('prop_parapet_mat', { color: 0x0f172a, roughness: 0.7 })
      );
      parapet.position.set(0, h + 0.6, 0);
      this.propertyGroup.add(parapet);

      const hvac = new THREE.Mesh(
        this.pool.getGeometry('prop_hvac', () => new THREE.BoxGeometry(2.2, 1.2, 2.2)),
        this.pool.getStandardMaterial('prop_hvac_mat', { color: 0x64748b, metalness: 0.7, roughness: 0.4 })
      );
      hvac.position.set(-3, h + 1.2, -1.5);
      this.propertyGroup.add(hvac);
    }

    // 3. Fachada Frontal
    if (hasDoorsWindows) {
      const pillarGeo = this.pool.getGeometry('prop_pillar', () => new THREE.BoxGeometry(2.5, h, 0.4));
      const pLeft = new THREE.Mesh(pillarGeo, wallMat);
      pLeft.position.set(-w / 2 + 1.25, h / 2, d / 2);
      this.propertyGroup.add(pLeft);

      const pRight = new THREE.Mesh(pillarGeo, wallMat);
      pRight.position.set(w / 2 - 1.25, h / 2, d / 2);
      this.propertyGroup.add(pRight);

      const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0x93c5fd,
        metalness: 0.1,
        roughness: 0.06,
        transmission: profile.enableTransmission ? 0.75 : 0,
        transparent: true,
        opacity: profile.enableTransmission ? 0.85 : 0.42,
        ior: 1.5,
        depthWrite: false,
      });

      const winGeo = this.pool.getGeometry('prop_front_win', () => new THREE.BoxGeometry(3.5, 3.2, 0.1));
      const windowLeft = new THREE.Mesh(winGeo, glassMat);
      windowLeft.position.set(-3.2, 2.2, d / 2);
      windowLeft.renderOrder = 2;
      this.propertyGroup.add(windowLeft);

      const windowRight = new THREE.Mesh(winGeo, glassMat);
      windowRight.position.set(3.2, 2.2, d / 2);
      windowRight.renderOrder = 2;
      this.propertyGroup.add(windowRight);

      const doorFrame = new THREE.Mesh(
        this.pool.getGeometry('prop_door_frame', () => new THREE.BoxGeometry(2.2, 3.4, 0.15)),
        this.pool.getStandardMaterial('door_aluminum', { color: 0x0f172a, metalness: 0.8, roughness: 0.3 })
      );
      doorFrame.position.set(0, 1.8, d / 2);
      this.propertyGroup.add(doorFrame);
    } else {
      const woodPlankMat = this.pool.getStandardMaterial('wood_plank', { color: 0x78350f, roughness: 0.9 });
      const plankGeo = this.pool.getGeometry('wood_plank_geo', () => new THREE.BoxGeometry(11, 0.45, 0.1));
      for (let i = 0; i < 7; i++) {
        const plank = new THREE.Mesh(plankGeo, woodPlankMat);
        // Deslocamento determinístico (sem saltos visuais entre reconstruções)
        const jitter = ((i * 37) % 10 - 5) * 0.008;
        plank.position.set(0, 0.8 + i * 0.6, d / 2 + jitter);
        plank.rotation.z = jitter * 0.8;
        this.propertyGroup.add(plank);
      }
    }

    // 4. Fachada Comercial, Letreiro Neon e Toldo (Temático por Segmento + Nível)
    if (hasFacade || this.currentStage >= 5) {
      const awning = this.createAwning(w - 1, 2.2, profile.maxAnisotropy);
      awning.position.set(0, 4.1, d / 2 + 1.1);
      this.propertyGroup.add(awning);

      const sign = this.createSignboard(w - 2, 1.4, d / 2 + 0.3, h + 0.3, profile.maxAnisotropy);
      this.propertyGroup.add(sign);

      const planterMat = this.pool.getStandardMaterial('planter', { color: 0x334155, roughness: 0.7 });
      const foliageMat = this.pool.getStandardMaterial('foliage', { color: 0x15803d, roughness: 0.9 });
      const planterGeo = this.pool.getGeometry('planter_geo', () => new THREE.BoxGeometry(0.8, 0.7, 0.8));
      const shrubGeo = this.pool.getGeometry('shrub_geo', () => new THREE.SphereGeometry(0.5, 8, 8));

      for (const px of [-4.5, 4.5]) {
        const planter = new THREE.Mesh(planterGeo, planterMat);
        planter.position.set(px, 0.45, d / 2 + 0.6);
        this.propertyGroup.add(planter);

        const shrub = new THREE.Mesh(shrubGeo, foliageMat);
        shrub.position.set(px, 1.0, d / 2 + 0.6);
        this.propertyGroup.add(shrub);
      }

      // Faixa LED no topo a partir do Nível 2
      if (this.businessLevel >= 2) {
        const ledMat = this.pool.getBasicMaterial(`led_strip_${theme.hex}`, { color: theme.hex });
        const ledBar = new THREE.Mesh(
          this.pool.getGeometry('prop_led_bar', () => new THREE.BoxGeometry(w + 0.85, 0.14, 0.16)),
          ledMat
        );
        ledBar.position.set(0, h + 1.05, d / 2 + 0.42);
        this.propertyGroup.add(ledBar);
      }

      // Pilares iluminados premium a partir do Nível 4
      if (this.businessLevel >= 4) {
        const goldMat = this.pool.getStandardMaterial('prop_gold_accent', {
          color: 0xfacc15,
          metalness: 0.85,
          roughness: 0.2,
          emissive: 0xf59e0b,
          emissiveIntensity: 0.25,
        });
        const trimGeo = this.pool.getGeometry('prop_gold_trim', () => new THREE.BoxGeometry(0.25, h, 0.25));
        for (const gx of [-w / 2 + 0.1, w / 2 - 0.1]) {
          const trim = new THREE.Mesh(trimGeo, goldMat);
          trim.position.set(gx, h / 2, d / 2 + 0.22);
          this.propertyGroup.add(trim);
        }
      }
    }

    // 4B. Estruturas 3D Visíveis das Melhorias Compradas
    if (ownedUpgrades.has('upg_est_climatizacao')) {
      const acMat = this.pool.getStandardMaterial('upg_ac_body', { color: 0xe2e8f0, metalness: 0.4, roughness: 0.4 });
      const acFanMat = this.pool.getStandardMaterial('upg_ac_fan', { color: 0x1e293b, roughness: 0.8 });
      const acUnit = new THREE.Mesh(
        this.pool.getGeometry('upg_ac_geo', () => new THREE.BoxGeometry(0.7, 1.1, 1.5)),
        acMat
      );
      acUnit.position.set(w / 2 + 0.45, 3.2, -1.2);
      this.propertyGroup.add(acUnit);
      const fanGrill = new THREE.Mesh(
        this.pool.getGeometry('upg_ac_grill', () => new THREE.CylinderGeometry(0.38, 0.38, 0.08, 12)),
        acFanMat
      );
      fanGrill.rotation.z = Math.PI / 2;
      fanGrill.position.set(w / 2 + 0.82, 3.2, -1.2);
      this.propertyGroup.add(fanGrill);
    }

    if (ownedUpgrades.has('upg_est_showroom') && hasDoorsWindows) {
      const pedMat = this.pool.getStandardMaterial('upg_showroom_ped', {
        color: 0xf8fafc,
        roughness: 0.2,
        metalness: 0.3,
      });
      const glowMat = this.pool.getBasicMaterial(`upg_showroom_glow_${theme.hex}`, { color: theme.hex });
      const pedGeo = this.pool.getGeometry('upg_showroom_geo', () => new THREE.CylinderGeometry(0.55, 0.65, 1.0, 12));
      const orbGeo = this.pool.getGeometry('upg_showroom_orb', () => new THREE.OctahedronGeometry(0.32, 0));
      for (const sx of [-3.2, 3.2]) {
        const ped = new THREE.Mesh(pedGeo, pedMat);
        ped.position.set(sx, 0.7, d / 2 - 1.3);
        this.propertyGroup.add(ped);
        const orb = new THREE.Mesh(orbGeo, glowMat);
        orb.position.set(sx, 1.55, d / 2 - 1.3);
        this.propertyGroup.add(orb);
      }
    }

    if (ownedUpgrades.has('upg_mkt_panfletagem_vip')) {
      const standMat = this.pool.getStandardMaterial(`upg_banner_${theme.hex}`, {
        color: theme.hex,
        emissive: theme.hex,
        emissiveIntensity: 0.2,
        roughness: 0.4,
      });
      const poleMat = this.pool.getStandardMaterial('lamp_pole', { color: 0x334155, metalness: 0.8, roughness: 0.3 });
      const pole = new THREE.Mesh(
        this.pool.getGeometry('upg_flag_pole', () => new THREE.CylinderGeometry(0.06, 0.08, 3.6, 8)),
        poleMat
      );
      pole.position.set(-6.4, 1.8, d / 2 + 1.5);
      this.propertyGroup.add(pole);
      const flag = new THREE.Mesh(
        this.pool.getGeometry('upg_flag_cloth', () => new THREE.BoxGeometry(0.08, 1.8, 0.9)),
        standMat
      );
      flag.position.set(-6.4, 2.7, d / 2 + 2.0);
      this.propertyGroup.add(flag);
    }

    if (ownedUpgrades.has('upg_exp_deposito_anexo')) {
      const annex = new THREE.Mesh(
        this.pool.getGeometry('upg_annex_geo', () => new THREE.BoxGeometry(5.5, 4.0, 6.2)),
        this.pool.getStandardMaterial('upg_annex_mat', { color: 0x334155, roughness: 0.7, metalness: 0.25 })
      );
      annex.position.set(-w / 2 - 2.75, 2.0, -1.8);
      annex.castShadow = profile.shadowsEnabled;
      annex.receiveShadow = profile.shadowsEnabled;
      this.propertyGroup.add(annex);

      const shutter = new THREE.Mesh(
        this.pool.getGeometry('upg_annex_door', () => new THREE.BoxGeometry(3.2, 2.8, 0.12)),
        this.pool.getStandardMaterial('upg_shutter_mat', { color: 0x94a3b8, metalness: 0.7, roughness: 0.35 })
      );
      shutter.position.set(-w / 2 - 2.75, 1.4, 1.32);
      this.propertyGroup.add(shutter);
    }

    // 5. Entulhos e Lixo
    this.clearGroupChildren(this.debrisGroup);
    if (!hasRubbleCleared) {
      this.buildDebrisPiles();
    }

    // 6. Iluminação interna e faísca
    if (this.interiorLight) {
      this.interiorLight.intensity = hasElectricity ? 2.5 + (this.businessLevel - 1) * 0.35 : 0;
    }
    if (this.sparkLight) {
      this.sparkLight.intensity = !hasElectricity ? 1.5 : 0;
    }

    // 7. Equipamentos e Props Especializados dos 10 Segmentos
    this.buildSpecializedProps();

    // 8. Contorno sutil de seleção (visível ao passar o mouse sobre o imóvel)
    const outlineGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 0.6, 0.25, d + 0.6));
    const outlineMat = new THREE.LineBasicMaterial({
      color: theme.hex,
      transparent: true,
      opacity: this.isHoveredOnProperty ? 0.9 : 0.0,
    });
    this.hoverOutlineMesh = new THREE.LineSegments(outlineGeo, outlineMat);
    this.hoverOutlineMesh.position.set(0, 0.16, 0);
    this.propertyGroup.add(this.hoverOutlineMesh);

    // 9. Hitbox invisível para raycasting
    const hitGeo = this.pool.getGeometry('prop_hitbox', () => new THREE.BoxGeometry(w + 1, h + 2, d + 2));
    const hitMat = this.pool.getBasicMaterial('prop_hitbox_mat', { visible: false });
    this.propertyHitMesh = new THREE.Mesh(hitGeo, hitMat);
    this.propertyHitMesh.position.set(0, h / 2, 0);
    this.propertyGroup.add(this.propertyHitMesh);
  }

  private clearGroupChildren(group: THREE.Group) {
    for (const child of [...group.children]) {
      disposeObject3D(child, this.pool.sharedGeometrySet, this.pool.sharedMaterialSet);
      group.remove(child);
    }
  }

  private createAwning(width: number, projection: number, maxAnisotropy: number): THREE.Group {
    const group = new THREE.Group();
    const canvasTexture = this.generateAwningCanvasTexture(maxAnisotropy);

    const awningMat = new THREE.MeshStandardMaterial({
      map: canvasTexture,
      roughness: 0.8,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });

    const awningMesh = new THREE.Mesh(new THREE.PlaneGeometry(width, projection), awningMat);
    awningMesh.rotation.x = Math.PI / 4;
    group.add(awningMesh);
    return group;
  }

  private generateAwningCanvasTexture(maxAnisotropy: number): THREE.CanvasTexture {
    const theme = ENTERPRISE_THEME[this.chosenEnterpriseId] ?? ENTERPRISE_THEME.grafica;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    if (ctx) {
      const stripeWidth = 32;
      for (let i = 0; i < 256; i += stripeWidth * 2) {
        ctx.fillStyle = theme.awningCss;
        ctx.fillRect(i, 0, stripeWidth, 256);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(i + stripeWidth, 0, stripeWidth, 256);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.max(1, maxAnisotropy);
    return tex;
  }

  private createSignboard(
    w: number,
    h: number,
    z: number,
    y: number,
    maxAnisotropy: number
  ): THREE.Mesh {
    const theme = ENTERPRISE_THEME[this.chosenEnterpriseId] ?? ENTERPRISE_THEME.grafica;
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, 0, 1024, 256);
      ctx.strokeStyle = this.businessLevel >= 4 ? '#facc15' : theme.css;
      ctx.lineWidth = 12;
      ctx.strokeRect(10, 10, 1004, 236);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 64px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.businessName.slice(0, 26).toUpperCase(), 512, this.businessLevel >= 2 ? 108 : 128);
      if (this.businessLevel >= 2) {
        ctx.fillStyle = this.businessLevel >= 4 ? '#facc15' : theme.css;
        ctx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
        ctx.fillText('★'.repeat(this.businessLevel), 512, 188);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.max(1, maxAnisotropy);

    const signMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.3,
      metalness: 0.7,
      emissive: this.businessLevel >= 4 ? 0xfacc15 : theme.hex,
      emissiveIntensity: 0.45 + this.businessLevel * 0.05,
    });

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.25), signMat);
    mesh.position.set(0, y, z);
    return mesh;
  }

  private buildDebrisPiles() {
    const brickMat = this.pool.getStandardMaterial('debris_brick', { color: 0x991b1b, roughness: 0.9 });
    const trashMat = this.pool.getStandardMaterial('debris_trash', { color: 0x1e293b, roughness: 0.6 });
    const brickGeo = this.pool.getGeometry('debris_brick_geo', () => new THREE.BoxGeometry(0.95, 0.4, 0.6));

    for (let i = 0; i < 9; i++) {
      const brick = new THREE.Mesh(brickGeo, brickMat);
      const angle = i * 1.1;
      brick.position.set(
        3 + Math.cos(angle) * 0.9,
        0.2 + i * 0.14,
        3 + Math.sin(angle) * 0.9
      );
      brick.rotation.set(i * 0.3, i * 0.7, i * 0.2);
      this.debrisGroup.add(brick);
    }

    const bag = new THREE.Mesh(
      this.pool.getGeometry('debris_bag_geo', () => new THREE.DodecahedronGeometry(0.7, 1)),
      trashMat
    );
    bag.position.set(-4, 0.6, 2.5);
    this.debrisGroup.add(bag);
  }

  private buildSpecializedProps() {
    this.clearGroupChildren(this.specializedPropsGroup);
    if (this.currentStage < 4 && this.specializedActionsCompleted.length === 0) return;

    const entId = this.chosenEnterpriseId;

    if (entId === 'grafica') {
      const printer = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(4.2, 1.8, 1.8),
        this.pool.getStandardMaterial('prop_steel', { color: 0x334155, metalness: 0.7, roughness: 0.3 })
      );
      body.position.set(-2, 1.0, 0);
      printer.add(body);
      const screen = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 0.5, 0.1),
        this.pool.getBasicMaterial('prop_screen', { color: 0x38bdf8 })
      );
      screen.position.set(-1.2, 2.0, 0.8);
      printer.add(screen);
      this.specializedPropsGroup.add(printer);
    } else if (entId === 'padaria') {
      const oven = new THREE.Mesh(
        new THREE.BoxGeometry(3.0, 3.2, 2.5),
        this.pool.getStandardMaterial('prop_oven', { color: 0x78350f, roughness: 0.9 })
      );
      oven.position.set(-3.5, 1.6, -2);
      this.specializedPropsGroup.add(oven);
      const counter = new THREE.Mesh(
        new THREE.BoxGeometry(4.0, 1.2, 1.2),
        this.pool.getStandardMaterial('prop_bakery_counter', { color: 0xfef08a, roughness: 0.2, metalness: 0.6 })
      );
      counter.position.set(1.5, 0.7, 1.5);
      this.specializedPropsGroup.add(counter);
    } else if (entId === 'oficina') {
      const colMat = this.pool.getStandardMaterial('prop_lift_red', { color: 0xdc2626, metalness: 0.8, roughness: 0.2 });
      const colGeo = new THREE.BoxGeometry(0.4, 4.5, 0.4);
      const c1 = new THREE.Mesh(colGeo, colMat);
      c1.position.set(-2.5, 2.25, 0);
      const c2 = new THREE.Mesh(colGeo, colMat);
      c2.position.set(2.5, 2.25, 0);
      this.specializedPropsGroup.add(c1, c2);
    } else if (entId === 'assistencia') {
      const bench = new THREE.Mesh(
        new THREE.BoxGeometry(3.5, 1.1, 1.6),
        this.pool.getStandardMaterial('prop_tech_blue', { color: 0x0284c7, metalness: 0.5, roughness: 0.4 })
      );
      bench.position.set(0, 0.65, 0);
      this.specializedPropsGroup.add(bench);
    } else if (entId === 'estudio') {
      const tripod = new THREE.Mesh(
        new THREE.ConeGeometry(0.6, 2.2, 4),
        this.pool.getStandardMaterial('prop_dark_metal', { color: 0x0f172a, metalness: 0.9, roughness: 0.2 })
      );
      tripod.position.set(2, 1.1, 2);
      this.specializedPropsGroup.add(tripod);
    } else if (entId === 'roupas') {
      const rack = new THREE.Mesh(
        new THREE.BoxGeometry(3.5, 2.0, 0.8),
        this.pool.getStandardMaterial('prop_chrome', { color: 0xe2e8f0, metalness: 0.9, roughness: 0.1 })
      );
      rack.position.set(-2, 1.0, 1.2);
      this.specializedPropsGroup.add(rack);
    } else if (entId === 'eletronicos') {
      const showcase = new THREE.Mesh(
        new THREE.BoxGeometry(4.2, 1.3, 1.2),
        this.pool.getStandardMaterial('prop_elec_glass', { color: 0x38bdf8, metalness: 0.6, roughness: 0.2 })
      );
      showcase.position.set(0, 0.75, 1.0);
      this.specializedPropsGroup.add(showcase);
    } else if (entId === 'brinquedos') {
      const shelf = new THREE.Mesh(
        new THREE.BoxGeometry(3.6, 2.2, 1.0),
        this.pool.getStandardMaterial('prop_toys_amber', { color: 0xf59e0b, roughness: 0.5, metalness: 0.1 })
      );
      shelf.position.set(-1.5, 1.1, 0);
      this.specializedPropsGroup.add(shelf);
    } else if (entId === 'marcenaria') {
      const sawTable = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 1.0, 2.0),
        this.pool.getStandardMaterial('prop_wood_table', { color: 0xb45309, roughness: 0.8 })
      );
      sawTable.position.set(0, 0.6, -0.5);
      this.specializedPropsGroup.add(sawTable);
    } else {
      const desk = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 1.0, 1.5),
        this.pool.getStandardMaterial('prop_agency_desk', { color: 0x1e293b, metalness: 0.4, roughness: 0.5 })
      );
      desk.position.set(0, 0.6, 0);
      this.specializedPropsGroup.add(desk);
    }
  }

  // --- Frota Urbana de Veículos 3D ---
  private initCars(shadowsEnabled: boolean) {
    const carColors = [0xdc2626, 0x2563eb, 0xfacc15, 0xf8fafc, 0x16a34a, 0x7c3aed];

    for (let i = 0; i < 5; i++) {
      const isEast = i % 2 === 0;
      const color = carColors[i % carColors.length];
      const carGroup = this.createCarMesh(color, shadowsEnabled);
      const laneZ = isEast ? 12 : 16;
      const startX = -50 + i * 24;

      carGroup.position.set(startX, 0, laneZ);
      if (!isEast) carGroup.rotation.y = Math.PI;

      this.carsGroup.add(carGroup);
      this.cars.push({
        group: carGroup,
        wheels: (carGroup.userData.wheels as THREE.Mesh[]) || [],
        lane: isEast ? 'east' : 'west',
        speed: (isEast ? 1 : -1) * (14 + (i % 3) * 2.2),
      });
    }
  }

  private createCarMesh(bodyColor: number, shadowsEnabled: boolean): THREE.Group {
    const car = new THREE.Group();

    const bodyMat = this.pool.getStandardMaterial(`car_body_${bodyColor}`, {
      color: bodyColor,
      metalness: 0.85,
      roughness: 0.25,
    });
    const body = new THREE.Mesh(
      this.pool.getGeometry('car_body_geo', () => new THREE.BoxGeometry(4.2, 0.8, 1.8)),
      bodyMat
    );
    body.position.y = 0.65;
    body.castShadow = shadowsEnabled;
    car.add(body);

    const cabinMat = this.pool.getStandardMaterial('car_cabin', {
      color: 0x0f172a,
      metalness: 0.9,
      roughness: 0.1,
    });
    const cabin = new THREE.Mesh(
      this.pool.getGeometry('car_cabin_geo', () => new THREE.BoxGeometry(2.4, 0.75, 1.6)),
      cabinMat
    );
    cabin.position.set(-0.2, 1.4, 0);
    cabin.castShadow = shadowsEnabled;
    car.add(cabin);

    const lightMat = this.pool.getBasicMaterial('car_headlight', { color: 0xfef08a });
    const lightGeo = this.pool.getGeometry('car_headlight_geo', () => new THREE.BoxGeometry(0.1, 0.2, 0.35));
    const headlightR = new THREE.Mesh(lightGeo, lightMat);
    headlightR.position.set(2.1, 0.65, 0.6);
    const headlightL = new THREE.Mesh(lightGeo, lightMat);
    headlightL.position.set(2.1, 0.65, -0.6);
    car.add(headlightR, headlightL);

    const wheelMat = this.pool.getStandardMaterial('car_wheel', { color: 0x18181b, roughness: 0.9 });
    const wheelGeo = this.pool.getGeometry('car_wheel_geo', () => {
      const geo = new THREE.CylinderGeometry(0.38, 0.38, 0.3, 12);
      geo.rotateZ(Math.PI / 2);
      return geo;
    });

    const wheels: THREE.Mesh[] = [];
    const offsets = [
      [1.3, 0.38, 0.95],
      [1.3, 0.38, -0.95],
      [-1.3, 0.38, 0.95],
      [-1.3, 0.38, -0.95],
    ];
    for (const [wx, wy, wz] of offsets) {
      const wheel = new THREE.Mesh(wheelGeo, wheelMat);
      wheel.position.set(wx, wy, wz);
      car.add(wheel);
      wheels.push(wheel);
    }

    car.userData.wheels = wheels;
    return car;
  }

  // --- Pedestres 3D ---
  private initPedestrians() {
    const shirtColors = [0x38bdf8, 0xef4444, 0x10b981, 0xa855f7, 0xf97316];

    for (let i = 0; i < 6; i++) {
      const ped = this.createPedestrianMesh(shirtColors[i % shirtColors.length]);
      const isFrontSidewalk = i < 3;
      ped.position.set(-15 + i * 8, 0, isFrontSidewalk ? 6.5 : 23);
      this.pedestriansGroup.add(ped);

      this.pedestrians.push({
        group: ped,
        legs: (ped.userData.legs as THREE.Mesh[]) || [],
        path: isFrontSidewalk ? 'sidewalk_front' : 'sidewalk_cross',
        direction: i % 2 === 0 ? 1 : -1,
        speed: 1.8 + (i % 3) * 0.3,
      });
    }
  }

  private createPedestrianMesh(shirtColor: number): THREE.Group {
    const group = new THREE.Group();
    const shirtMat = this.pool.getStandardMaterial(`ped_shirt_${shirtColor}`, { color: shirtColor, roughness: 0.8 });
    const torso = new THREE.Mesh(
      this.pool.getGeometry('ped_torso', () => new THREE.BoxGeometry(0.5, 0.7, 0.3)),
      shirtMat
    );
    torso.position.y = 1.15;
    group.add(torso);

    const headMat = this.pool.getStandardMaterial('ped_head', { color: 0xfbbf24, roughness: 0.6 });
    const head = new THREE.Mesh(
      this.pool.getGeometry('ped_head_geo', () => new THREE.SphereGeometry(0.2, 8, 8)),
      headMat
    );
    head.position.y = 1.7;
    group.add(head);

    const pantsMat = this.pool.getStandardMaterial('ped_pants', { color: 0x1e293b, roughness: 0.9 });
    const legGeo = this.pool.getGeometry('ped_leg_geo', () => new THREE.BoxGeometry(0.18, 0.7, 0.2));
    const legL = new THREE.Mesh(legGeo, pantsMat);
    legL.position.set(-0.14, 0.45, 0);
    const legR = new THREE.Mesh(legGeo, pantsMat);
    legR.position.set(0.14, 0.45, 0);
    group.add(legL, legR);

    group.userData.legs = [legL, legR];
    return group;
  }

  // --- Interatividade de Pointer / Raycasting (throttled) ---
  private handlePointerMove = (e: PointerEvent) => {
    if (this.isDisposed || this.isContextLost || e.pointerType === 'touch') return;
    const now = performance.now();
    if (now - this.lastHoverCheckAt < 50) return;
    this.lastHoverCheckAt = now;

    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.mouse, this.camera);
    if (this.propertyHitMesh) {
      const intersects = this.raycaster.intersectObject(this.propertyHitMesh, false);
      const isHit = intersects.length > 0;
      if (isHit !== this.isHoveredOnProperty) {
        this.isHoveredOnProperty = isHit;
        this.canvas.style.cursor = isHit ? 'pointer' : 'grab';
      }
    }
  };

  public handleClick(screenX: number, screenY: number) {
    if (this.isDisposed || this.isContextLost) return;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.mouse.x = ((screenX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((screenY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.mouse, this.camera);
    if (this.propertyHitMesh) {
      const intersects = this.raycaster.intersectObject(this.propertyHitMesh, false);
      if (intersects.length > 0) {
        this.onPropertyClick?.();
      }
    }
  }

  // --- Câmera e Presets 3D ---
  public centerOnProperty() {
    this.setCameraPreset('isometric');
  }

  public setZoom(delta: number) {
    _vecDir.subVectors(this.camera.position, this.controls.target).normalize();
    const currentDist = this.camera.position.distanceTo(this.controls.target);
    const newDist = Math.max(7, Math.min(65, currentDist - delta * 12));
    this.camera.position.copy(this.controls.target).addScaledVector(_vecDir, newDist);
    this.controls.update();
  }

  public pan(dx: number, dy: number) {
    const factor = 0.04;
    _vecRight.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
    _vecRight.y = 0;
    _vecRight.normalize();

    _vecForward.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
    _vecForward.y = 0;
    _vecForward.normalize();

    this.controls.target.addScaledVector(_vecRight, -dx * factor);
    this.controls.target.addScaledVector(_vecForward, dy * factor);
    this.camera.position.addScaledVector(_vecRight, -dx * factor);
    this.camera.position.addScaledVector(_vecForward, dy * factor);
    this.controls.update();
  }

  public setCameraPreset(preset: CameraPreset) {
    this.isTransitioningCamera = true;
    this.cameraTarget.set(0, 2, 0);

    if (preset === 'isometric') {
      this.desiredCameraPos.set(20, 16, 22);
    } else if (preset === 'front') {
      this.desiredCameraPos.set(0, 4.5, 17);
    } else if (preset === 'top') {
      this.desiredCameraPos.set(0.1, 38, 0.1);
    }
  }

  // --- Loop de Renderização (com Pacing em Software WebGL e Resolução Dinâmica) ---
  public start() {
    if (this.isDisposed || this.isRunning) return;
    this.isRunning = true;
    this.clock.start();
    this.scheduleNextTick();
  }

  private scheduleNextTick() {
    if (this.isDisposed || !this.isRunning || this.isContextLost) return;

    if (this.capabilities.isSoftwareGl) {
      this.afterDraw(() => {
        if (!this.isDisposed && this.isRunning && !this.isContextLost) {
          this.tick();
        }
      });
    } else {
      this.animationFrameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void) {
    try {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (this.isDisposed || !this.isRunning) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            this.softwareTimerId = window.setTimeout(poll, 8);
          } else {
            if (sync) gl.deleteSync(sync);
            this.softwareTimerId = window.setTimeout(cb, 80);
          }
        };
        this.softwareTimerId = window.setTimeout(poll, 8);
        return;
      }
    } catch {
      // Fallback caso fenceSync não exista (WebGL1)
    }
    this.softwareTimerId = window.setTimeout(cb, 90);
  }

  private tick() {
    if (this.isDisposed || !this.isRunning || this.isContextLost) return;

    const rawDelta = this.clock.getDelta();
    const delta = Math.min(rawDelta, 0.1); // Evitar saltos após troca de aba
    const time = this.clock.getElapsedTime();

    // 1. Resolução dinâmica & telemetria interna de FPS (somente GPU dedicada)
    if (!this.capabilities.isSoftwareGl && rawDelta > 0 && rawDelta < 0.25) {
      const frameMs = rawDelta * 1000;
      this.emaFrameMs = this.emaFrameMs * 0.9 + frameMs * 0.1;
      const now = performance.now();
      const fps = Math.round(1000 / Math.max(1, this.emaFrameMs));

      if (this.dynamicResolution && now - this.lastResAdjustAt > 2500) {
        let nextScale = this.resolutionScale;
        if (fps < 42 && this.resolutionScale > 0.6) {
          nextScale = Math.max(0.6, Number((this.resolutionScale - 0.1).toFixed(2)));
        } else if (fps > 56 && this.resolutionScale < 1.0) {
          nextScale = Math.min(1.0, Number((this.resolutionScale + 0.05).toFixed(2)));
        }
        if (nextScale !== this.resolutionScale) {
          this.resolutionScale = nextScale;
          this.renderer.setPixelRatio(
            computeScaledPixelRatio(this.quality, this.capabilities, this.resolutionScale)
          );
          this.lastResAdjustAt = now;
        }
      }

      if (now - this.lastPerfReportAt > 1500) {
        this.lastPerfReportAt = now;
        this.callbacks.onPerformanceSample?.(fps, this.resolutionScale);
      }
    }

    // 2. Transição suave de câmera
    if (this.isTransitioningCamera) {
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.desiredCameraPos.x, 4.5, delta);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.desiredCameraPos.y, 4.5, delta);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.desiredCameraPos.z, 4.5, delta);

      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.cameraTarget.x, 4.5, delta);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, this.cameraTarget.y, 4.5, delta);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.cameraTarget.z, 4.5, delta);

      if (this.camera.position.distanceTo(this.desiredCameraPos) < 0.15) {
        this.isTransitioningCamera = false;
      }
    }

    this.controls.update();

    // 3. Faísca elétrica intermitente
    if (this.sparkLight && !this.completedActions.includes('consertar_eletricidade')) {
      this.sparkLight.intensity = Math.random() > 0.88 ? 2.5 : 0;
    }

    // 4. Hover suave no imóvel + contorno luminoso
    this.propertyGroup.position.y = THREE.MathUtils.damp(
      this.propertyGroup.position.y,
      this.isHoveredOnProperty ? 0.14 : 0.0,
      6,
      delta
    );
    if (this.hoverOutlineMesh) {
      const mat = this.hoverOutlineMesh.material as THREE.LineBasicMaterial;
      mat.opacity = THREE.MathUtils.damp(mat.opacity, this.isHoveredOnProperty ? 0.9 : 0.0, 10, delta);
    }

    // 4B. Partículas de celebração (reformas e evolução)
    if (this.particles.length > 0) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life += delta;
        if (p.life >= p.maxLife) {
          this.particlesGroup.remove(p.mesh);
          this.particles.splice(i, 1);
          continue;
        }
        p.vy -= 11.5 * delta;
        p.mesh.position.x += p.vx * delta;
        p.mesh.position.y += p.vy * delta;
        p.mesh.position.z += p.vz * delta;
        p.mesh.rotation.x += 5 * delta;
        p.mesh.rotation.y += 6 * delta;
        const scale = Math.max(0.05, 1 - p.life / p.maxLife);
        p.mesh.scale.setScalar(scale);
      }
    }

    // 5. Animação dos Carros 3D
    for (const car of this.cars) {
      car.group.position.x += car.speed * delta;
      for (const wheel of car.wheels) {
        wheel.rotation.x += car.speed * delta * 2.5;
      }
      if (car.speed > 0 && car.group.position.x > 58) {
        car.group.position.x = -58;
      } else if (car.speed < 0 && car.group.position.x < -58) {
        car.group.position.x = 58;
      }
    }

    // 6. Animação dos Pedestres 3D
    for (const ped of this.pedestrians) {
      ped.group.position.x += ped.direction * ped.speed * delta;
      const legSwing = Math.sin(time * 8 * ped.speed) * 0.35;
      if (ped.legs[0]) ped.legs[0].rotation.x = legSwing;
      if (ped.legs[1]) ped.legs[1].rotation.x = -legSwing;

      if (ped.direction > 0 && ped.group.position.x > 30) {
        ped.direction = -1;
        ped.group.rotation.y = Math.PI;
      } else if (ped.direction < 0 && ped.group.position.x < -30) {
        ped.direction = 1;
        ped.group.rotation.y = 0;
      }
    }

    // 7. Renderizar frame com proteção contra falha inesperada
    try {
      this.renderer.render(this.scene, this.camera);
    } catch (err) {
      this.stop();
      this.callbacks.onFatalError?.(
        err instanceof Error ? err : new Error('Erro durante renderização WebGL.')
      );
      return;
    }

    this.scheduleNextTick();
  }

  private stopLoopOnly() {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
    if (this.softwareTimerId !== null) {
      clearTimeout(this.softwareTimerId);
      this.softwareTimerId = null;
    }
  }

  public stop() {
    this.isRunning = false;
    this.stopLoopOnly();
  }

  public resize(width: number, height: number) {
    if (this.isDisposed || width <= 0 || height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  public dispose() {
    if (this.isDisposed) return;
    this.isDisposed = true;
    this.stop();

    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);
    this.controls.removeEventListener('start', this.handleControlsStart);
    this.controls.dispose();

    disposeObject3D(this.scene, this.pool.sharedGeometrySet, this.pool.sharedMaterialSet);
    this.pool.disposeAll();

    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
      this.envRenderTarget = null;
    }
    this.scene.environment = null;
    this.renderer.dispose();
  }

  public getMinimapData() {
    const camX = this.camera.position.x;
    const camZ = this.camera.position.z;
    const targetX = this.controls.target.x;
    const targetZ = this.controls.target.z;
    const angle = Math.atan2(camX - targetX, camZ - targetZ);

    return {
      cameraPos: { x: camX, z: camZ },
      cameraAngle: angle,
      pedestrians: this.pedestrians.map(p => ({ x: p.group.position.x, z: p.group.position.z })),
      cars: this.cars.map(c => ({ x: c.group.position.x, z: c.group.position.z })),
      propertyPos: { x: 0, z: 0 },
    };
  }

  public panToWorld(x: number, z: number) {
    const dx = x - this.controls.target.x;
    const dz = z - this.controls.target.z;
    this.controls.target.x += dx;
    this.controls.target.z += dz;
    this.camera.position.x += dx;
    this.camera.position.z += dz;
    this.controls.update();
  }
}
