/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CustomerOrder,
  RestorationActionId,
  PropertyStageId,
  EnterpriseId,
  ShopCustomization,
} from '../types/game';
import {
  ACCENT_COLOR_OPTIONS,
  DEFAULT_SHOP_CUSTOMIZATION,
  FLOOR_FINISH_OPTIONS,
  LIGHTING_MOOD_OPTIONS,
  WALL_COLOR_OPTIONS,
} from './expansion';
import {
  CameraPreset,
  ConcreteGraphicsQuality,
  GraphicsCapabilities,
  ISceneRenderer,
  NearbyInteraction,
  RendererSyncState,
  SceneRendererCallbacks,
  TimeCycleSpeed,
  WeatherType,
} from '../types/graphics';
import {
  computeScaledPixelRatio,
  detectGraphicsCapabilities,
  disposeObject3D,
  getQualityProfile,
  WebGLInitError,
} from './graphics/compatibility';
import { GraphicsResourcePool } from './graphics/materialPool';
import {
  createAsphaltTexture,
  createFloorTexture,
  createSidewalkTexture,
  createWallTexture,
  createWoodTexture,
} from './graphics/proceduralTextures';
import {
  buildWorldColliders,
  ColliderAABB,
  findNearestInteraction,
  getGroundElevationAt,
  isPositionInsideProperty,
  PROPERTY_BOUNDS,
  resolvePlayerMovement,
  WORLD_STATIONS,
} from './graphics/characterPhysics';
import { PlayerCharacterRig } from './graphics/playerCharacter';
import {
  buildDetailedSegmentEquipment,
  buildInteriorStationsFurniture,
  createBusStop,
  createDetailedCar,
  createDetailedNeighborBuilding,
  createDetailedPedestrian,
  createDetailedTree,
  createStreetBench,
  createStreetLamp,
  createTrashBin,
} from './graphics/worldModels';
import {
  advanceWorkdayTime,
  evaluateEnvironmentLighting,
  formatSimTime,
  getNextDayWeather,
  getWeatherForDay,
  getWeatherLabel,
  LightingSample,
  WORKDAY_END_HOUR,
  WORKDAY_START_HOUR,
} from './graphics/environmentCycle';
import { ShopActorsManager } from './graphics/shopActors';
import { attachBoundsTree, installThreeMeshBVH } from './graphics/bvhSetup';
import { CityBehavioralAI } from './graphics/cityAI';

interface CarEntity {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  lane: 'east' | 'west';
  speed: number;
}

interface PedestrianEntity {
  group: THREE.Group;
  legs: THREE.Object3D[];
  arms: THREE.Object3D[];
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

interface StationMarker {
  id: string;
  ring: THREE.Mesh;
  beacon: THREE.Mesh;
  baseY: number;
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

const RAIN_DROP_COUNT = 160;
const STAR_COUNT = 140;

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
const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();
const _instMatrix = new THREE.Matrix4();
const _instPos = new THREE.Vector3();
const _instQuat = new THREE.Quaternion();
const _instScale = new THREE.Vector3(1, 1, 1);
const _upAxis = new THREE.Vector3(0, 1, 0);

const PLAYER_RADIUS = 0.42;
const WALK_SPEED = 4.1;
const SPRINT_SPEED = 7.0;
const JUMP_VELOCITY = 6.2;
const GRAVITY = 18.5;
const FIRST_PERSON_EYE_HEIGHT = 1.62;

function normalizeAngleDelta(from: number, to: number): number {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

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
  public hiredStaff: string[] = [];
  public reputation: number = 50;
  private activeOrders: CustomerOrder[] = [];
  private ordersCompletedToday = 0;
  private dailyOrderLimit = 1;
  private reducedMotion = false;
  private weatherEffectsEnabled = true;
  private timeCyclePaused = false;
  private timeCycleSpeed: TimeCycleSpeed = 1;
  private autoServeByStaff = true;
  private staffSpeedMultiplier = 1;
  private shopCustomization: ShopCustomization = { ...DEFAULT_SHOP_CUSTOMIZATION };
  private shopLayoutSlots: string[] = [];
  private ownedBranchesCount = 0;
  private lastPropertySignature = '';
  private lastMilestoneScore = -1;

  // Callback de clique no imóvel
  public onPropertyClick?: () => void;

  // Grupos hierárquicos 3D
  private cityGroup: THREE.Group;
  private propertyGroup: THREE.Group;
  private specializedPropsGroup: THREE.Group;
  private debrisGroup: THREE.Group;
  private stationMarkersGroup: THREE.Group;
  private particlesGroup: THREE.Group;
  private carsGroup: THREE.Group;
  private pedestriansGroup: THREE.Group;
  private lightsGroup: THREE.Group;
  private skyWeatherGroup: THREE.Group;
  private hemiLight: THREE.HemisphereLight | null = null;
  private sunLight: THREE.DirectionalLight | null = null;
  private streetLampLight: THREE.PointLight | null = null;
  private sparkLight: THREE.PointLight | null = null;
  private interiorLight: THREE.PointLight | null = null;
  private hoverOutlineMesh: THREE.LineSegments | null = null;

  // Ciclo Dia/Noite (07:00 -> 21:00) & Clima Leve em Tempo Real
  private timeOfDay = WORKDAY_START_HOUR;
  private weather: WeatherType = 'clear';
  private lightingSample: LightingSample = evaluateEnvironmentLighting(WORKDAY_START_HOUR, 'clear');
  private hasInitializedAtmosphere = false;
  private dampedNightFactor = 0.14;
  private sunVisual: THREE.Group | null = null;
  private sunCoreMat: THREE.MeshBasicMaterial | null = null;
  private sunHaloMat: THREE.MeshBasicMaterial | null = null;
  private moonVisual: THREE.Group | null = null;
  private moonCoreMat: THREE.MeshBasicMaterial | null = null;
  private moonHaloMat: THREE.MeshBasicMaterial | null = null;
  private starField: THREE.Points | null = null;
  private starMat: THREE.PointsMaterial | null = null;
  private lampGlowMat: THREE.MeshBasicMaterial | null = null;
  private carBeamMat: THREE.MeshBasicMaterial | null = null;
  private cloudGroups: THREE.Group[] = [];
  private cloudMat: THREE.MeshStandardMaterial | null = null;
  private rainLines: THREE.LineSegments | null = null;
  private rainPositions: Float32Array | null = null;
  private lastEnvEmitAt = 0;
  private lastEnvKey = '';

  // Clientes na fila & Funcionários contratados 3D
  private shopActors: ShopActorsManager;

  // Entidades dinâmicas
  private cars: CarEntity[] = [];
  private pedestrians: PedestrianEntity[] = [];
  private cityAI: CityBehavioralAI;
  private particles: CelebrationParticle[] = [];
  private stationMarkers: StationMarker[] = [];

  // Personagem jogável + Controlador 1ª/3ª Pessoa
  private playerRig: PlayerCharacterRig;
  private playerPos = new THREE.Vector3(0, 0.2, 7.2);
  private playerVelY = 0;
  private playerIsGrounded = true;
  private playerFacingYaw = Math.PI; // Olhando para -Z (fachada da empresa)
  private activeCameraPreset: CameraPreset = 'isometric';
  private lookYaw = Math.PI; // Direção da câmera em 1ª/3ª pessoa (PI = olhando para -Z)
  private lookPitch = 0.24; // Inclinação vertical (positivo = olhando de cima para baixo na 3ª pessoa)
  private thirdPersonDistance = 5.6;
  private headBobPhase = 0;
  private colliders: ColliderAABB[] = [];
  private currentNearbyInteraction: NearbyInteraction | null = null;

  // Input de teclado e virtual pad para personagem
  private heldKeys = new Set<string>();
  private virtualMoveForward = 0;
  private virtualMoveRight = 0;
  private virtualSprint = false;
  private inputBlocked = false;

  // Arraste de câmera para 1ª / 3ª pessoa
  private lookPointerId: number | null = null;
  private lookLastX = 0;
  private lookLastY = 0;

  // Raycasting & Hover (com throttle)
  private raycaster: THREE.Raycaster;
  private mouse: THREE.Vector2;
  private propertyHitMesh: THREE.Mesh | null = null;
  private isHoveredOnProperty = false;
  private lastHoverCheckAt = 0;

  // Câmera e transições suaves (modos overview)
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
    this.scene.background = new THREE.Color(0x152741);
    this.scene.fog = new THREE.FogExp2(0x152741, 0.0095);

    // 2. Câmera (near = 0.15 para primeira pessoa limpa sem clipping)
    const width = Math.max(1, canvas.clientWidth || window.innerWidth || 800);
    const height = Math.max(1, canvas.clientHeight || window.innerHeight || 600);
    this.camera = new THREE.PerspectiveCamera(48, width / height, 0.15, 280);
    this.camera.position.set(22, 18, 24);
    this.camera.lookAt(0, 2, 0);

    // 3. Inicialização resiliente do WebGLRenderer
    this.renderer = this.createResilientRenderer(profile.antialias);
    this.renderer.setSize(width, height, false);
    this.renderer.setPixelRatio(
      computeScaledPixelRatio(this.quality, this.capabilities, this.resolutionScale)
    );
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.shadowMap.enabled = profile.shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // 4. Studio Environment Reflection (RoomEnvironment)
    this.setupEnvironmentMap();

    // 5. OrbitControls (Mouse + Toque Android/iOS para modos overview)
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

    // 6. Raycasting acelerado com three-mesh-bvh + IA comportamental Yuka
    installThreeMeshBVH();
    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();
    this.cityAI = new CityBehavioralAI(8);

    // 7. Grupos Hierárquicos
    this.cityGroup = new THREE.Group();
    this.propertyGroup = new THREE.Group();
    this.specializedPropsGroup = new THREE.Group();
    this.debrisGroup = new THREE.Group();
    this.stationMarkersGroup = new THREE.Group();
    this.particlesGroup = new THREE.Group();
    this.carsGroup = new THREE.Group();
    this.pedestriansGroup = new THREE.Group();
    this.lightsGroup = new THREE.Group();
    this.skyWeatherGroup = new THREE.Group();

    this.scene.add(this.cityGroup);
    this.scene.add(this.propertyGroup);
    this.propertyGroup.add(this.specializedPropsGroup);
    this.propertyGroup.add(this.debrisGroup);
    this.scene.add(this.stationMarkersGroup);
    this.scene.add(this.particlesGroup);
    this.scene.add(this.carsGroup);
    this.scene.add(this.pedestriansGroup);
    this.scene.add(this.lightsGroup);
    this.scene.add(this.skyWeatherGroup);

    // 8. Personagem Jogável 3D + Atores da Loja (Clientes e Funcionários)
    this.playerRig = new PlayerCharacterRig(profile.shadowsEnabled, ENTERPRISE_THEME.grafica.hex);
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerFacingYaw;
    this.scene.add(this.playerRig.root);

    this.shopActors = new ShopActorsManager(this.pool);
    this.scene.add(this.shopActors.root);

    // 9. Construção inicial do mundo
    this.colliders = buildWorldColliders(false);
    this.setupLighting(profile);
    this.buildSkyAndWeather();
    this.applyEnvironmentVisuals(0);
    this.buildCityEnvironment(profile.shadowsEnabled, profile.maxAnisotropy);
    this.buildStationMarkers();
    this.buildProperty();
    this.initCars(profile.shadowsEnabled);
    this.initPedestrians(profile.shadowsEnabled);

    // Pré-compilar shaders em GPU dedicada
    if (!this.capabilities.isSoftwareGl) {
      try {
        this.renderer.compile(this.scene, this.camera);
      } catch {
        // Ignorar falha de pré-compilação não-fatal
      }
    }

    // 10. Listeners de ponteiro, teclado e contexto WebGL
    this.canvas.addEventListener('pointerdown', this.handleCharacterLookDown);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerup', this.handleCharacterLookUp);
    this.canvas.addEventListener('pointercancel', this.handleCharacterLookUp);
    this.canvas.addEventListener('wheel', this.handleCharacterWheel, { passive: false });
    this.canvas.addEventListener('webglcontextlost', this.handleContextLost, false);
    this.canvas.addEventListener('webglcontextrestored', this.handleContextRestored, false);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
  }

  private isCharacterMode(): boolean {
    return this.activeCameraPreset === 'third_person' || this.activeCameraPreset === 'first_person';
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

  private handleWindowBlur = () => {
    this.heldKeys.clear();
    this.virtualMoveForward = 0;
    this.virtualMoveRight = 0;
    this.virtualSprint = false;
    this.lookPointerId = null;
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (this.isDisposed || this.inputBlocked) return;
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
      return;
    }

    const code = e.code;
    this.heldKeys.add(code);

    if (this.isCharacterMode()) {
      if (code === 'Space') {
        e.preventDefault();
        this.triggerJump();
      } else if (code === 'KeyE') {
        e.preventDefault();
        this.triggerInteract();
      } else if (code === 'KeyQ' && this.currentNearbyInteraction?.secondaryAction) {
        e.preventDefault();
        this.callbacks.onWorldInteract?.(this.currentNearbyInteraction.secondaryAction.action);
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.heldKeys.delete(e.code);
  };

  private handleCharacterLookDown = (e: PointerEvent) => {
    if (!this.isCharacterMode() || this.isDisposed || this.isContextLost) return;
    if (this.lookPointerId === null) {
      this.lookPointerId = e.pointerId;
      this.lookLastX = e.clientX;
      this.lookLastY = e.clientY;
    }
  };

  private handleCharacterLookUp = (e: PointerEvent) => {
    if (e.pointerId === this.lookPointerId) {
      this.lookPointerId = null;
    }
  };

  private handleCharacterWheel = (e: WheelEvent) => {
    if (this.activeCameraPreset !== 'third_person') return;
    e.preventDefault();
    this.thirdPersonDistance = THREE.MathUtils.clamp(
      this.thirdPersonDistance + (e.deltaY > 0 ? 0.65 : -0.65),
      3.1,
      11.5
    );
  };

  public setInputBlocked(blocked: boolean): void {
    this.inputBlocked = blocked;
    if (blocked) {
      this.heldKeys.clear();
      this.virtualMoveForward = 0;
      this.virtualMoveRight = 0;
      this.virtualSprint = false;
      this.lookPointerId = null;
    }
  }

  public setVirtualMoveInput(forward: number, right: number, sprint = false): void {
    this.virtualMoveForward = THREE.MathUtils.clamp(forward, -1, 1);
    this.virtualMoveRight = THREE.MathUtils.clamp(right, -1, 1);
    this.virtualSprint = sprint;
  }

  public triggerJump(): void {
    if (!this.isCharacterMode() || !this.playerIsGrounded) return;
    this.playerVelY = JUMP_VELOCITY;
    this.playerIsGrounded = false;
  }

  public triggerInteract(): void {
    if (this.currentNearbyInteraction) {
      this.callbacks.onWorldInteract?.(
        this.currentNearbyInteraction.action,
        this.currentNearbyInteraction.orderId
      );
    }
  }

  public getCameraPreset(): CameraPreset {
    return this.activeCameraPreset;
  }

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

  // --- Céu Dinâmico (Sol, Lua, Estrelas), Nuvens Estilizadas e Chuva Leve ---
  private buildSkyAndWeather() {
    // 1. Sol estilizado (núcleo + halo suave sem sofrer neblina)
    this.sunVisual = new THREE.Group();
    this.sunCoreMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.95,
      fog: false,
      depthWrite: false,
    });
    this.sunHaloMat = new THREE.MeshBasicMaterial({
      color: 0xfdba74,
      transparent: true,
      opacity: 0.28,
      fog: false,
      depthWrite: false,
    });
    const sunCore = new THREE.Mesh(
      this.pool.getGeometry('sky_sun_core', () => new THREE.SphereGeometry(2.7, 16, 12)),
      this.sunCoreMat
    );
    const sunHalo = new THREE.Mesh(
      this.pool.getGeometry('sky_sun_halo', () => new THREE.SphereGeometry(4.5, 16, 12)),
      this.sunHaloMat
    );
    this.sunVisual.add(sunCore, sunHalo);
    this.skyWeatherGroup.add(this.sunVisual);

    // 2. Lua estilizada (núcleo prateado + halo frio)
    this.moonVisual = new THREE.Group();
    this.moonCoreMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
    });
    this.moonHaloMat = new THREE.MeshBasicMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
    });
    const moonCore = new THREE.Mesh(
      this.pool.getGeometry('sky_moon_core', () => new THREE.SphereGeometry(2.0, 16, 12)),
      this.moonCoreMat
    );
    const moonHalo = new THREE.Mesh(
      this.pool.getGeometry('sky_moon_halo', () => new THREE.SphereGeometry(3.4, 16, 12)),
      this.moonHaloMat
    );
    this.moonVisual.add(moonCore, moonHalo);
    this.moonVisual.visible = false;
    this.skyWeatherGroup.add(this.moonVisual);

    // 3. Campo de estrelas (1 único draw call com pontos determinísticos)
    const starPositions = new Float32Array(STAR_COUNT * 3);
    for (let i = 0; i < STAR_COUNT; i++) {
      const seedA = ((i * 2654435761) >>> 0) / 4294967295;
      const seedB = (((i + 17) * 2246822519) >>> 0) / 4294967295;
      const theta = seedA * Math.PI * 2;
      const elevation = 0.22 + seedB * 1.1; // Sempre acima do horizonte
      const radius = 82;
      const horiz = Math.cos(elevation) * radius;
      starPositions[i * 3] = Math.cos(theta) * horiz;
      starPositions[i * 3 + 1] = Math.sin(elevation) * radius + 4;
      starPositions[i * 3 + 2] = Math.sin(theta) * horiz;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    this.starMat = new THREE.PointsMaterial({
      color: 0xf8fafc,
      size: 0.72,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
    });
    this.starField = new THREE.Points(starGeo, this.starMat);
    this.starField.visible = false;
    this.skyWeatherGroup.add(this.starField);

    // Referência aos materiais compartilhados de postes e faróis para modulação noturna
    this.lampGlowMat = this.pool.getBasicMaterial('lamp_glow_halo', {
      color: 0xfef08a,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    this.carBeamMat = this.pool.getBasicMaterial('car_headlight_beam', {
      color: 0xfef9c3,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    // 4. Nuvens low-poly suaves
    this.cloudMat = this.pool.getStandardMaterial('sky_cloud_mat', {
      color: 0xf8fafc,
      roughness: 0.95,
      metalness: 0.0,
      transparent: true,
      opacity: 0.86,
    });
    const puffGeo = this.pool.getGeometry('cloud_puff_geo', () => new THREE.DodecahedronGeometry(2.6, 1));

    const cloudConfigs: Array<[number, number, number, number]> = [
      [-42, 27, -18, 1.15],
      [-12, 30, -28, 1.35],
      [22, 28, -22, 1.1],
      [48, 29, 10, 1.25],
      [-28, 31, 24, 1.0],
      [14, 27, 30, 1.2],
    ];
    for (const [cx, cy, cz, scale] of cloudConfigs) {
      const cloud = new THREE.Group();
      const offsets: Array<[number, number, number, number]> = [
        [0, 0, 0, 1.0],
        [-2.2, -0.35, 0.3, 0.78],
        [2.3, -0.25, -0.2, 0.82],
        [0.4, 0.5, -0.5, 0.72],
      ];
      for (const [ox, oy, oz, s] of offsets) {
        const puff = new THREE.Mesh(puffGeo, this.cloudMat);
        puff.position.set(ox, oy, oz);
        puff.scale.set(s * 1.2, s * 0.72, s);
        cloud.add(puff);
      }
      cloud.position.set(cx, cy, cz);
      cloud.scale.setScalar(scale);
      this.skyWeatherGroup.add(cloud);
      this.cloudGroups.push(cloud);
    }

    // 5. Chuva estilizada em 1 único draw call (LineSegments)
    const positions = new Float32Array(RAIN_DROP_COUNT * 2 * 3);
    for (let i = 0; i < RAIN_DROP_COUNT; i++) {
      const rx = (Math.random() - 0.5) * 46;
      const ry = Math.random() * 22;
      const rz = (Math.random() - 0.5) * 42 + 6;
      const idx = i * 6;
      positions[idx] = rx;
      positions[idx + 1] = ry;
      positions[idx + 2] = rz;
      positions[idx + 3] = rx - 0.14;
      positions[idx + 4] = ry - 0.85;
      positions[idx + 5] = rz;
    }
    this.rainPositions = positions;
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.42,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, rainMat);
    this.rainLines.visible = false;
    this.skyWeatherGroup.add(this.rainLines);
  }

  private applyEnvironmentVisuals(delta: number) {
    if (delta > 0) {
      this.timeOfDay = advanceWorkdayTime(
        this.timeOfDay,
        delta,
        this.timeCyclePaused,
        this.timeCycleSpeed
      );
    }
    this.shopActors.setWorkdayEnd(this.timeOfDay >= WORKDAY_END_HOUR - 0.5);

    const sample = evaluateEnvironmentLighting(this.timeOfDay, this.weather, this.lightingSample);
    const snap = !this.hasInitializedAtmosphere || delta <= 0;
    const smoothFactor = snap ? 1 : 1 - Math.exp(-3.2 * delta);
    this.hasInitializedAtmosphere = true;

    this.dampedNightFactor = snap
      ? sample.nightFactor
      : THREE.MathUtils.damp(this.dampedNightFactor, sample.nightFactor, 3.2, delta);

    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.lerp(sample.skyColor, smoothFactor);
    } else {
      this.scene.background = sample.skyColor.clone();
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.lerp(sample.fogColor, smoothFactor);
      this.scene.fog.density = snap
        ? sample.fogDensity
        : THREE.MathUtils.damp(this.scene.fog.density, sample.fogDensity, 3.0, delta);
    }

    if (this.sunLight) {
      this.sunLight.color.lerp(sample.sunColor, smoothFactor);
      this.sunLight.intensity = snap
        ? sample.sunIntensity
        : THREE.MathUtils.damp(this.sunLight.intensity, sample.sunIntensity, 3.2, delta);
      if (snap) {
        this.sunLight.position.copy(sample.sunPosition);
      } else {
        this.sunLight.position.lerp(sample.sunPosition, smoothFactor);
      }
    }
    if (this.hemiLight) {
      this.hemiLight.color.lerp(sample.hemiSkyColor, smoothFactor);
      this.hemiLight.groundColor.lerp(sample.hemiGroundColor, smoothFactor);
      this.hemiLight.intensity = snap
        ? sample.hemiIntensity
        : THREE.MathUtils.damp(this.hemiLight.intensity, sample.hemiIntensity, 3.2, delta);
    }

    // Posicionar e modular Sol, Lua e Estrelas
    if (this.sunVisual && this.sunCoreMat && this.sunHaloMat) {
      const sunVis = sample.sunVisibility;
      this.sunVisual.visible = sunVis > 0.02;
      if (this.sunVisual.visible) {
        this.sunVisual.position.set(
          sample.sunPosition.x * 1.65,
          Math.max(10, sample.sunPosition.y * 1.15),
          -48
        );
        this.sunCoreMat.color.copy(sample.sunColor);
        this.sunCoreMat.opacity = 0.95 * sunVis;
        this.sunHaloMat.opacity = 0.28 * sunVis;
      }
    }

    if (this.moonVisual && this.moonCoreMat && this.moonHaloMat) {
      const moonVis = sample.moonVisibility;
      this.moonVisual.visible = moonVis > 0.02;
      if (this.moonVisual.visible) {
        this.moonVisual.position.set(
          sample.moonPosition.x * 1.45,
          sample.moonPosition.y * 1.15,
          -52
        );
        this.moonCoreMat.opacity = 0.92 * moonVis;
        this.moonHaloMat.opacity = 0.24 * moonVis;
      }
    }

    if (this.starField && this.starMat) {
      const targetStarOpacity = sample.starOpacity;
      this.starField.visible = targetStarOpacity > 0.02;
      if (this.starField.visible) {
        const twinkle = this.reducedMotion ? 1 : 0.92 + Math.sin(this.clock.elapsedTime * 1.6) * 0.08;
        this.starMat.opacity = targetStarOpacity * twinkle;
      }
    }

    // Acendimento progressivo dos postes públicos, interior e faróis dos veículos
    if (this.streetLampLight) {
      this.streetLampLight.intensity = 0.35 + this.dampedNightFactor * 2.4;
    }
    if (this.lampGlowMat) {
      this.lampGlowMat.opacity = THREE.MathUtils.clamp((this.dampedNightFactor - 0.15) * 0.34, 0, 0.28);
    }
    if (this.carBeamMat) {
      this.carBeamMat.opacity = THREE.MathUtils.clamp((this.dampedNightFactor - 0.2) * 0.32, 0, 0.24);
    }
    if (this.interiorLight) {
      const hasElectricity = this.completedActions.includes('consertar_eletricidade');
      const mood =
        LIGHTING_MOOD_OPTIONS.find((m) => m.id === this.shopCustomization.lightingMood) ??
        LIGHTING_MOOD_OPTIONS[0];
      this.interiorLight.color.setHex(mood.lightHex);
      const baseInt = hasElectricity
        ? (2.4 + (this.businessLevel - 1) * 0.35) * mood.intensityMultiplier
        : 0.75;
      this.interiorLight.intensity = baseInt + this.dampedNightFactor * (hasElectricity ? 1.25 : 0.28);
    }

    // Nuvens estilizadas (respeitam weatherEffectsEnabled)
    const showClouds = this.weatherEffectsEnabled;
    if (this.cloudMat) {
      this.cloudMat.color.lerp(sample.cloudTint, smoothFactor);
      this.cloudMat.opacity = this.weather === 'rain' ? 0.92 : this.weather === 'breeze' ? 0.85 : 0.68;
    }
    const windSpeed =
      !showClouds || this.reducedMotion
        ? 0
        : this.weather === 'rain'
        ? 2.2
        : this.weather === 'breeze'
        ? 1.8
        : 0.75;
    for (const cloud of this.cloudGroups) {
      cloud.visible = showClouds;
      if (windSpeed > 0 && delta > 0) {
        cloud.position.x += windSpeed * delta;
        if (cloud.position.x > 65) {
          cloud.position.x = -65;
        }
      }
    }

    // Chuva estilizada leve (respeita weatherEffectsEnabled, reducedMotion, qualidade baixa e software WebGL)
    const showRain =
      this.weather === 'rain' &&
      this.weatherEffectsEnabled &&
      !this.reducedMotion &&
      this.quality !== 'low' &&
      !this.capabilities.isSoftwareGl;

    if (this.rainLines && this.rainPositions) {
      this.rainLines.visible = showRain;
      if (showRain && delta > 0) {
        const fall = 19 * delta;
        const drift = -2.4 * delta;
        const pos = this.rainPositions;
        for (let i = 0; i < RAIN_DROP_COUNT; i++) {
          const idx = i * 6;
          pos[idx] += drift;
          pos[idx + 1] -= fall;
          if (pos[idx + 1] < 0.2) {
            pos[idx] = (Math.random() - 0.5) * 46;
            pos[idx + 1] = 20 + Math.random() * 4;
            pos[idx + 2] = (Math.random() - 0.5) * 42 + 6;
          }
          pos[idx + 3] = pos[idx] - 0.14;
          pos[idx + 4] = pos[idx + 1] - 0.85;
          pos[idx + 5] = pos[idx + 2];
        }
        const attr = this.rainLines.geometry.attributes.position as THREE.BufferAttribute;
        attr.needsUpdate = true;
      }
    }

    // Emitir snapshot para o HUD com baixa frequência (~2-4x por segundo ou em mudanças relevantes)
    const now = performance.now();
    const formattedTime = formatSimTime(this.timeOfDay);
    const waitingCount = this.shopActors.getWaitingCount();
    const hiredCount = this.shopActors.getHiredEmployeesCount();
    const nextDay = getNextDayWeather(this.day);
    const isNight = sample.nightFactor >= 0.45;
    const isWorkdayEnd = this.timeOfDay >= WORKDAY_END_HOUR - 0.01;
    const envKey = `${formattedTime}-${sample.phase}-${this.weather}-${nextDay.weather}-${waitingCount}-${hiredCount}-${isWorkdayEnd}`;
    if (envKey !== this.lastEnvKey && (now - this.lastEnvEmitAt > 220 || delta === 0)) {
      this.lastEnvKey = envKey;
      this.lastEnvEmitAt = now;
      this.callbacks.onEnvironmentChange?.({
        timeOfDay: this.timeOfDay,
        formattedTime,
        phase: sample.phase,
        phaseLabel: sample.phaseLabel,
        weather: this.weather,
        weatherLabel: getWeatherLabel(this.weather),
        nextDayWeather: nextDay.weather,
        nextDayWeatherLabel: nextDay.label,
        isNight,
        isWorkdayEnd,
        waitingCustomersCount: waitingCount,
        hiredEmployeesCount: hiredCount,
      });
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
    this.hiredStaff = state.hiredStaff ?? [];
    this.reputation = state.reputation ?? 50;
    this.activeOrders = state.activeOrders ?? [];
    this.ordersCompletedToday = state.ordersCompletedToday ?? 0;
    this.dailyOrderLimit = state.dailyOrderLimit ?? 1;
    this.reducedMotion = Boolean(state.reducedMotion);
    this.weatherEffectsEnabled = state.weatherEffectsEnabled ?? true;
    this.timeCyclePaused = Boolean(state.timeCyclePaused);
    this.timeCycleSpeed = state.timeCycleSpeed ?? 1;
    this.autoServeByStaff = state.autoServeByStaff ?? true;
    this.staffSpeedMultiplier = state.staffSpeedMultiplier ?? 1;
    this.shopCustomization = state.shopCustomization ?? { ...DEFAULT_SHOP_CUSTOMIZATION };
    this.shopLayoutSlots = state.shopLayoutSlots ?? [];
    this.ownedBranchesCount = state.ownedBranchesCount ?? 0;

    const theme = ENTERPRISE_THEME[this.chosenEnterpriseId] ?? ENTERPRISE_THEME.grafica;
    const customAccent = ACCENT_COLOR_OPTIONS.find((c) => c.id === this.shopCustomization.accentColor);
    const activeAccentHex = customAccent?.hex ?? theme.hex;
    this.playerRig.setThemeColor(activeAccentHex);
    this.colliders = buildWorldColliders(this.purchasedUpgrades.includes('upg_exp_deposito_anexo'));

    if (prevDay !== this.day) {
      this.timeOfDay = WORKDAY_START_HOUR; // Amanhecer fresco das 07:00 ao iniciar novo dia
    }
    this.weather = getWeatherForDay(this.day);

    const profile = getQualityProfile(this.quality, this.capabilities);
    const remainingCapacity = Math.max(0, this.dailyOrderLimit - this.ordersCompletedToday);
    const isShopOpen =
      this.currentStage >= 5 &&
      this.specializedActionsCompleted.length > 0 &&
      remainingCapacity > 0;

    this.shopActors.syncOrdersAndStaff({
      isShopOpen,
      activeOrders: this.activeOrders.slice(0, remainingCapacity),
      purchasedUpgrades: this.purchasedUpgrades,
      hiredStaff: this.hiredStaff,
      themeHex: theme.hex,
      shadowsEnabled: profile.shadowsEnabled,
      isWorkdayEnd: this.timeOfDay >= WORKDAY_END_HOUR - 0.5,
      autoServeByStaff: this.autoServeByStaff,
      staffSpeedMultiplier: this.staffSpeedMultiplier,
    });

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
    this.syncNearbyInteraction();
    this.lastEnvKey = '';
    this.applyEnvironmentVisuals(0);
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

    this.lastPropertySignature = '';
    this.buildProperty();
  }

  // --- Iluminação de Estúdio & Cenário ---
  private setupLighting(profile: ReturnType<typeof getQualityProfile>) {
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.92);
    hemiLight.position.set(0, 50, 0);
    this.hemiLight = hemiLight;
    this.lightsGroup.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff7ed, 1.45);
    sunLight.position.set(25, 38, 20);
    sunLight.castShadow = profile.shadowsEnabled;
    sunLight.shadow.mapSize.width = profile.shadowMapSize;
    sunLight.shadow.mapSize.height = profile.shadowMapSize;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 100;
    sunLight.shadow.camera.left = -28;
    sunLight.shadow.camera.right = 28;
    sunLight.shadow.camera.top = 28;
    sunLight.shadow.camera.bottom = -28;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.025;
    this.sunLight = sunLight;
    this.lightsGroup.add(sunLight);

    const streetLamp = new THREE.PointLight(0xfef08a, 1.4, 22, 1.2);
    streetLamp.position.set(8, 6.2, 8.6);
    streetLamp.castShadow = false;
    this.streetLampLight = streetLamp;
    this.lightsGroup.add(streetLamp);

    this.interiorLight = new THREE.PointLight(0xfff7ed, 0.9, 18, 1.35);
    this.interiorLight.position.set(0, 4.3, 0);
    this.propertyGroup.add(this.interiorLight);

    this.sparkLight = new THREE.PointLight(0x38bdf8, 0, 9, 2);
    this.sparkLight.position.set(-2.5, 2.8, 3.2);
    this.propertyGroup.add(this.sparkLight);
  }

  // --- Marcadores de Estações Interativas no Piso (visíveis no modo personagem) ---
  private buildStationMarkers() {
    const ringGeo = this.pool.getGeometry('station_ring_geo', () => new THREE.RingGeometry(0.55, 0.72, 24));
    const beaconGeo = this.pool.getGeometry('station_beacon_geo', () => new THREE.OctahedronGeometry(0.18, 0));

    for (const station of WORLD_STATIONS) {
      const ringMat = this.pool.getBasicMaterial(`station_ring_${station.accentHex}`, {
        color: station.accentHex,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(station.x, 0.23, station.z);
      this.stationMarkersGroup.add(ring);

      const beaconMat = this.pool.getStandardMaterial(`station_beacon_${station.accentHex}`, {
        color: station.accentHex,
        emissive: station.accentHex,
        emissiveIntensity: 0.7,
        roughness: 0.2,
        metalness: 0.4,
      });
      const beacon = new THREE.Mesh(beaconGeo, beaconMat);
      const baseY = station.insideProperty ? 1.85 : 1.55;
      beacon.position.set(station.x, baseY, station.z);
      this.stationMarkersGroup.add(beacon);

      this.stationMarkers.push({ id: station.id, ring, beacon, baseY });
    }

    this.stationMarkersGroup.visible = false;
  }

  // --- Construção da Cidade ao Redor (Texturas Procedurais + Modelos Compostos) ---
  private buildCityEnvironment(shadowsEnabled: boolean, maxAnisotropy: number) {
    const terrainGeo = this.pool.getGeometry('terrain', () => new THREE.PlaneGeometry(180, 180));
    const terrainMat = this.pool.getStandardMaterial('terrain', {
      color: 0x0b1220,
      roughness: 0.95,
      metalness: 0.04,
    });
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.rotation.x = -Math.PI / 2;
    terrain.position.y = -0.04;
    terrain.receiveShadow = shadowsEnabled;
    this.cityGroup.add(terrain);

    this.createRoads(shadowsEnabled, maxAnisotropy);
    this.createSidewalks(shadowsEnabled, maxAnisotropy);
    this.createNeighboringBuildings(shadowsEnabled);
    this.createStreetFurniture(shadowsEnabled);
  }

  private createRoads(shadowsEnabled: boolean, maxAnisotropy: number) {
    const roadTex = createAsphaltTexture(maxAnisotropy, 16, 2);
    const roadMat = this.pool.getStandardMaterial('asphalt_v2', {
      map: roadTex,
      roughness: 0.88,
      metalness: 0.06,
    });

    const mainAvenue = new THREE.Mesh(
      this.pool.getGeometry('road_main', () => new THREE.PlaneGeometry(124, 12)),
      roadMat
    );
    mainAvenue.rotation.x = -Math.PI / 2;
    mainAvenue.position.set(0, 0.01, 14);
    mainAvenue.receiveShadow = shadowsEnabled;
    this.cityGroup.add(mainAvenue);

    const sideRoadTex = createAsphaltTexture(maxAnisotropy, 2, 12);
    const sideRoadMat = this.pool.getStandardMaterial('asphalt_side_v2', {
      map: sideRoadTex,
      roughness: 0.88,
      metalness: 0.06,
    });
    const sideStreet = new THREE.Mesh(
      this.pool.getGeometry('road_side', () => new THREE.PlaneGeometry(10, 90)),
      sideRoadMat
    );
    sideStreet.rotation.x = -Math.PI / 2;
    sideStreet.position.set(20, 0.01, 5);
    sideStreet.receiveShadow = shadowsEnabled;
    this.cityGroup.add(sideStreet);

    // Faixas centrais amarelas via InstancedMesh
    const dashPositions: number[] = [];
    for (let x = -55; x <= 55; x += 6) {
      if (Math.abs(x - 20) < 7) continue;
      dashPositions.push(x);
    }
    const dashGeo = this.pool.getGeometry('lane_dash', () => new THREE.PlaneGeometry(3, 0.24));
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

    // Faixa de pedestres via InstancedMesh
    const zebraZ: number[] = [];
    for (let z = 9; z <= 19; z += 1.3) {
      zebraZ.push(z);
    }
    const zebraGeo = this.pool.getGeometry('zebra_stripe', () => new THREE.PlaneGeometry(4, 0.72));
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

  private createSidewalks(shadowsEnabled: boolean, maxAnisotropy: number) {
    const sidewalkTex = createSidewalkTexture(maxAnisotropy, 12, 2);
    const sidewalkMat = this.pool.getStandardMaterial('sidewalk_v2', {
      map: sidewalkTex,
      roughness: 0.88,
      metalness: 0.05,
    });
    const curbMat = this.pool.getStandardMaterial('sidewalk_curb', {
      color: 0x94a3b8,
      roughness: 0.82,
      metalness: 0.08,
    });

    const playerSidewalk = new THREE.Mesh(
      this.pool.getGeometry('sidewalk_player', () => new THREE.BoxGeometry(27, 0.2, 5.4)),
      sidewalkMat
    );
    playerSidewalk.position.set(0, 0.1, 5.4);
    playerSidewalk.receiveShadow = shadowsEnabled;
    this.cityGroup.add(playerSidewalk);

    // Meio-fio frontal detalhado
    const frontCurb = new THREE.Mesh(
      this.pool.getGeometry('sidewalk_curb_front', () => new THREE.BoxGeometry(27.2, 0.24, 0.26)),
      curbMat
    );
    frontCurb.position.set(0, 0.12, 8.1);
    frontCurb.receiveShadow = shadowsEnabled;
    this.cityGroup.add(frontCurb);

    const oppTex = createSidewalkTexture(maxAnisotropy, 28, 5);
    const oppMat = this.pool.getStandardMaterial('sidewalk_opp_v2', {
      map: oppTex,
      roughness: 0.88,
      metalness: 0.05,
    });
    const oppositeSidewalk = new THREE.Mesh(
      this.pool.getGeometry('sidewalk_opposite', () => new THREE.BoxGeometry(104, 0.2, 18)),
      oppMat
    );
    oppositeSidewalk.position.set(0, 0.1, 29.8);
    oppositeSidewalk.receiveShadow = shadowsEnabled;
    this.cityGroup.add(oppositeSidewalk);

    const oppCurb = new THREE.Mesh(
      this.pool.getGeometry('sidewalk_curb_opp', () => new THREE.BoxGeometry(104, 0.24, 0.26)),
      curbMat
    );
    oppCurb.position.set(0, 0.12, 20.8);
    this.cityGroup.add(oppCurb);
  }

  private createNeighboringBuildings(shadowsEnabled: boolean) {
    const specs: Array<[number, number, number, number, number, number, number, number, number]> = [
      // [w, h, d, wallColor, winColor, awningColor, px, py, pz]
      [14, 18, 12, 0x1e3a8a, 0x7dd3fc, 0x0284c7, -18, 0, -1],
      [18, 13, 15, 0x334155, 0xbae6fd, 0xd97706, 36, 0, 5],
      [20, 24, 12, 0x475569, 0xfde047, 0x059669, -15, 0, 32],
      [16, 17, 12, 0x3f3f46, 0x67e8f9, 0xe11d48, 12, 0, 32],
    ];

    for (const [w, h, d, wallColor, winColor, awningColor, px, py, pz] of specs) {
      const b = createDetailedNeighborBuilding(
        this.pool,
        w,
        h,
        d,
        wallColor,
        winColor,
        awningColor,
        shadowsEnabled
      );
      b.position.set(px, py, pz);
      this.cityGroup.add(b);
    }
  }

  private createStreetFurniture(shadowsEnabled: boolean) {
    const treeSpecs: Array<[number, number, number, number]> = [
      [-10.2, 0, 7.2, 1.05],
      [10.2, 0, 7.2, 0.95],
      [-28, 0, 7.2, 1.1],
      [28, 0, 7.2, 1.0],
      [-5.5, 0, 22.4, 1.05],
      [22, 0, 22.4, 1.15],
    ];
    for (const [x, y, z, scale] of treeSpecs) {
      const tree = createDetailedTree(this.pool, shadowsEnabled, scale);
      tree.position.set(x, y, z);
      this.cityGroup.add(tree);
    }

    const lampPositions: Array<[number, number, number]> = [
      [8.2, 0, 7.4],
      [-15.5, 0, 7.4],
      [26, 0, 7.4],
      [0, 0, 21.4],
    ];
    for (const [lx, ly, lz] of lampPositions) {
      const lamp = createStreetLamp(this.pool, shadowsEnabled);
      lamp.position.set(lx, ly, lz);
      if (lz > 15) lamp.rotation.y = Math.PI;
      this.cityGroup.add(lamp);
    }

    // Bancos de calçada e lixeiras
    const benchLeft = createStreetBench(this.pool, shadowsEnabled);
    benchLeft.position.set(-6.8, 0.2, 7.3);
    this.cityGroup.add(benchLeft);

    const trashRight = createTrashBin(this.pool);
    trashRight.position.set(6.5, 0.2, 7.3);
    this.cityGroup.add(trashRight);

    // Ponto de ônibus envidraçado na calçada oposta
    const busStop = createBusStop(this.pool, shadowsEnabled);
    busStop.position.set(4.5, 0.2, 22.2);
    busStop.rotation.y = Math.PI;
    this.cityGroup.add(busStop);

    // Hidrante detalhado
    const hydrantGroup = new THREE.Group();
    const hydrantMat = this.pool.getStandardMaterial('hydrant', {
      color: 0xdc2626,
      metalness: 0.55,
      roughness: 0.38,
    });
    const hydrantBody = new THREE.Mesh(
      this.pool.getGeometry('hydrant_body', () => new THREE.CylinderGeometry(0.18, 0.23, 0.85, 10)),
      hydrantMat
    );
    hydrantBody.position.y = 0.42;
    hydrantGroup.add(hydrantBody);
    const hydrantCap = new THREE.Mesh(
      this.pool.getGeometry('hydrant_top', () => new THREE.SphereGeometry(0.2, 10, 8)),
      hydrantMat
    );
    hydrantCap.position.y = 0.86;
    hydrantGroup.add(hydrantCap);
    const nozzle = new THREE.Mesh(
      this.pool.getGeometry('hydrant_nozzle', () => new THREE.CylinderGeometry(0.08, 0.08, 0.52, 8)),
      hydrantMat
    );
    nozzle.rotation.z = Math.PI / 2;
    nozzle.position.y = 0.62;
    hydrantGroup.add(nozzle);
    hydrantGroup.position.set(4.2, 0.2, 7.5);
    this.cityGroup.add(hydrantGroup);
  }

  // --- Construção e Atualização 3D do Imóvel do Jogador (Entrável em 1ª e 3ª Pessoa!) ---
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
      cust: this.shopCustomization,
      lay: this.shopLayoutSlots,
      br: this.ownedBranchesCount,
    });
    if (signature === this.lastPropertySignature) return;
    this.lastPropertySignature = signature;

    const profile = getQualityProfile(this.quality, this.capabilities);
    const baseTheme = ENTERPRISE_THEME[this.chosenEnterpriseId] ?? ENTERPRISE_THEME.grafica;
    const accentChoice = ACCENT_COLOR_OPTIONS.find((a) => a.id === this.shopCustomization.accentColor);
    const wallChoice = WALL_COLOR_OPTIONS.find((wc) => wc.id === this.shopCustomization.wallColor);
    const floorChoice = FLOOR_FINISH_OPTIONS.find((fc) => fc.id === this.shopCustomization.floorFinish);
    const moodChoice =
      LIGHTING_MOOD_OPTIONS.find((lm) => lm.id === this.shopCustomization.lightingMood) ??
      LIGHTING_MOOD_OPTIONS[0];
    const theme = {
      ...baseTheme,
      hex: accentChoice?.hex ?? baseTheme.hex,
    };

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
    const w = PROPERTY_BOUNDS.halfW * 2; // 14
    const h = PROPERTY_BOUNDS.height; // 5.2
    const d = PROPERTY_BOUNDS.halfD * 2; // 10

    // 1. Piso Interior com Textura Procedural + Acabamento Personalizado
    const floorStyle = hasFloorRestored ? 'new' : hasCleaning ? 'clean' : 'dirty';
    const floorFinishKey = this.shopCustomization.floorFinish;
    const floorMat = this.pool.getStandardMaterial(`prop_floor_v3_${floorStyle}_${floorFinishKey}`, {
      map: createFloorTexture(floorStyle, profile.maxAnisotropy, 5, 4),
      color: floorChoice?.tintHex ?? 0xffffff,
      roughness: hasFloorRestored ? (floorChoice?.roughness ?? 0.22) : 0.85,
      metalness: hasFloorRestored && floorFinishKey === 'marmore' ? 0.26 : hasFloorRestored ? 0.16 : 0.05,
    });
    const floor = new THREE.Mesh(
      this.pool.getGeometry('prop_floor_geo', () => new THREE.BoxGeometry(w - 0.3, 0.2, d - 0.3)),
      floorMat
    );
    floor.position.set(0, 0.1, 0);
    floor.receiveShadow = profile.shadowsEnabled;
    this.propertyGroup.add(floor);

    // 2. Paredes Estruturais com Textura Procedural + Paleta Personalizada
    const wallKey = hasPaint ? 'paint' : hasWallsRepaired ? 'repaired' : 'raw';
    const wallColorKey = this.shopCustomization.wallColor;
    const wallMat = this.pool.getStandardMaterial(`prop_wall_v3_${wallKey}_${wallColorKey}`, {
      map: createWallTexture(wallKey, profile.maxAnisotropy, 4, 2),
      color: wallChoice?.tintHex ?? 0xffffff,
      roughness: hasPaint ? 0.52 : 0.9,
      metalness: hasPaint ? 0.08 : 0.02,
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

    // Rodapé interno e luminárias de teto para riqueza na vista em 1ª pessoa
    const trimMat = this.pool.getStandardMaterial('prop_interior_trim', {
      color: hasPaint ? 0x334155 : 0x1e293b,
      roughness: 0.65,
      metalness: 0.2,
    });
    const backTrim = new THREE.Mesh(new THREE.BoxGeometry(w - 0.6, 0.22, 0.08), trimMat);
    backTrim.position.set(0, 0.31, -d / 2 + 0.24);
    this.propertyGroup.add(backTrim);

    // Calhas de iluminação LED no teto interno
    const lampFixtureMat = this.pool.getStandardMaterial('ceiling_fixture', {
      color: 0x334155,
      roughness: 0.5,
      metalness: 0.6,
    });
    const lampTubeMat = this.pool.getBasicMaterial(
      hasElectricity ? 'ceiling_tube_on' : 'ceiling_tube_off',
      { color: hasElectricity ? 0xfffbeb : 0x475569 }
    );
    for (const lx of [-3.4, 3.4]) {
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 4.6), lampFixtureMat);
      housing.position.set(lx, h - 0.1, 0);
      this.propertyGroup.add(housing);
      const tube = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 4.3), lampTubeMat);
      tube.position.set(lx, h - 0.17, 0);
      this.propertyGroup.add(tube);
    }

    // Cobertura + Platibanda + Unidade HVAC detalhada
    const roofMat = this.pool.getStandardMaterial(`prop_roof_${hasWallsRepaired ? 'new' : 'old'}`, {
      color: hasWallsRepaired ? 0x1e293b : 0x451a03,
      roughness: 0.82,
    });
    const roof = new THREE.Mesh(
      this.pool.getGeometry('prop_roof_geo', () => new THREE.BoxGeometry(w + 0.6, 0.36, d + 0.6)),
      roofMat
    );
    roof.position.set(0, h + 0.18, 0);
    roof.castShadow = profile.shadowsEnabled;
    this.propertyGroup.add(roof);

    if (hasWallsRepaired || hasFacade) {
      const parapet = new THREE.Mesh(
        this.pool.getGeometry('prop_parapet', () => new THREE.BoxGeometry(w + 0.8, 0.72, d + 0.8)),
        this.pool.getStandardMaterial('prop_parapet_mat', { color: 0x0f172a, roughness: 0.7 })
      );
      parapet.position.set(0, h + 0.58, 0);
      this.propertyGroup.add(parapet);

      const hvac = new THREE.Mesh(
        this.pool.getGeometry('prop_hvac', () => new THREE.BoxGeometry(2.2, 1.15, 2.2)),
        this.pool.getStandardMaterial('prop_hvac_mat', { color: 0x64748b, metalness: 0.7, roughness: 0.38 })
      );
      hvac.position.set(-3, h + 1.2, -1.5);
      this.propertyGroup.add(hvac);
    }

    // 3. Fachada Frontal com Entrada Transitável (porta aberta para 1ª e 3ª pessoa!)
    const pillarGeo = this.pool.getGeometry('prop_pillar_v2', () => new THREE.BoxGeometry(2.0, h, 0.42));
    const pLeft = new THREE.Mesh(pillarGeo, wallMat);
    pLeft.position.set(-w / 2 + 1.0, h / 2, d / 2);
    pLeft.castShadow = profile.shadowsEnabled;
    this.propertyGroup.add(pLeft);

    const pRight = new THREE.Mesh(pillarGeo, wallMat);
    pRight.position.set(w / 2 - 1.0, h / 2, d / 2);
    pRight.castShadow = profile.shadowsEnabled;
    this.propertyGroup.add(pRight);

    // Verga superior acima da entrada e vitrines
    const headerBeam = new THREE.Mesh(
      this.pool.getGeometry('prop_front_header', () => new THREE.BoxGeometry(w - 3.6, 1.5, 0.42)),
      wallMat
    );
    headerBeam.position.set(0, h - 0.75, d / 2);
    this.propertyGroup.add(headerBeam);

    const alumMat = this.pool.getStandardMaterial('door_aluminum', {
      color: 0x0f172a,
      metalness: 0.82,
      roughness: 0.25,
    });

    if (hasDoorsWindows) {
      // Mureta baixa abaixo das vitrines laterais
      const sillGeo = this.pool.getGeometry('prop_win_sill', () => new THREE.BoxGeometry(3.65, 0.68, 0.42));
      for (const wx of [-3.2, 3.2]) {
        const sill = new THREE.Mesh(sillGeo, wallMat);
        sill.position.set(wx, 0.34, d / 2);
        this.propertyGroup.add(sill);
      }

      const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0x93c5fd,
        metalness: 0.1,
        roughness: 0.06,
        transmission: profile.enableTransmission ? 0.72 : 0,
        transparent: true,
        opacity: profile.enableTransmission ? 0.78 : 0.36,
        ior: 1.5,
        depthWrite: false,
      });

      const winGeo = this.pool.getGeometry('prop_front_win_v2', () => new THREE.BoxGeometry(3.55, 2.95, 0.08));
      for (const wx of [-3.2, 3.2]) {
        const win = new THREE.Mesh(winGeo, glassMat);
        win.position.set(wx, 2.18, d / 2);
        win.renderOrder = 2;
        this.propertyGroup.add(win);

        // Esquadria central metálica na vitrine
        const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.0, 0.14), alumMat);
        mullion.position.set(wx, 2.18, d / 2);
        this.propertyGroup.add(mullion);
      }

      // Batente da porta central (vão livre de 2.7m) + portas de vidro entreabertas
      const jambGeo = new THREE.BoxGeometry(0.14, 3.6, 0.24);
      const jambL = new THREE.Mesh(jambGeo, alumMat);
      jambL.position.set(-1.38, 1.85, d / 2);
      const jambR = new THREE.Mesh(jambGeo, alumMat);
      jambR.position.set(1.38, 1.85, d / 2);
      const jambTop = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.16, 0.24), alumMat);
      jambTop.position.set(0, 3.62, d / 2);
      this.propertyGroup.add(jambL, jambR, jambTop);

      // Folhas de porta de vidro abertas para dentro convidando o jogador a entrar
      const doorLeafGeo = new THREE.BoxGeometry(1.15, 3.3, 0.06);
      const leafL = new THREE.Mesh(doorLeafGeo, glassMat);
      leafL.position.set(-1.32, 1.85, d / 2 - 0.45);
      leafL.rotation.y = 1.05;
      const leafR = new THREE.Mesh(doorLeafGeo, glassMat);
      leafR.position.set(1.32, 1.85, d / 2 - 0.45);
      leafR.rotation.y = -1.05;
      this.propertyGroup.add(leafL, leafR);
    } else {
      // Estágios iniciais: tábuas de madeira nas vitrines laterais, mantendo o vão central transitável!
      const woodPlankMat = this.pool.getStandardMaterial('wood_plank_v2', {
        map: createWoodTexture(profile.maxAnisotropy, 2, 1),
        roughness: 0.9,
      });
      const sidePlankGeo = this.pool.getGeometry('wood_plank_side', () => new THREE.BoxGeometry(3.85, 0.42, 0.1));
      for (const sideX of [-3.25, 3.25]) {
        for (let i = 0; i < 6; i++) {
          const plank = new THREE.Mesh(sidePlankGeo, woodPlankMat);
          const jitter = (((i + (sideX > 0 ? 3 : 0)) * 37) % 10 - 5) * 0.01;
          plank.position.set(sideX, 0.55 + i * 0.56, d / 2 + jitter);
          plank.rotation.z = jitter * 0.9;
          this.propertyGroup.add(plank);
        }
      }
      // Batente rústico no vão de entrada
      const rusticJambL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.5, 0.22), woodPlankMat);
      rusticJambL.position.set(-1.38, 1.85, d / 2);
      const rusticJambR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.5, 0.22), woodPlankMat);
      rusticJambR.position.set(1.38, 1.85, d / 2);
      this.propertyGroup.add(rusticJambL, rusticJambR);
    }

    // 4. Fachada Comercial, Letreiro Personalizado e Toldo/Marquise 3D
    const facadeStyle = this.shopCustomization.facadeStyle ?? 'classica';
    const signageStyle = this.shopCustomization.signageStyle ?? 'padrao';
    const showcaseStyle = this.shopCustomization.showcaseStyle ?? 'padrao';

    if (hasDoorsWindows && showcaseStyle !== 'padrao') {
      const showcaseGroup = this.buildWindowShowcase(showcaseStyle, theme.hex, d);
      this.propertyGroup.add(showcaseGroup);
    }

    if (hasFacade || this.currentStage >= 5) {
      const facadeGroup = this.buildCustomFacade(facadeStyle, w, h, d, theme.hex, profile.maxAnisotropy);
      this.propertyGroup.add(facadeGroup);

      const sign = this.createSignboard(
        w - 1.8,
        1.45,
        d / 2 + 0.36,
        h + 0.34,
        profile.maxAnisotropy,
        signageStyle,
        theme.hex,
        theme.css
      );
      this.propertyGroup.add(sign);

      if (this.businessLevel >= 2) {
        const ledMat = this.pool.getBasicMaterial(`led_strip_${theme.hex}`, { color: theme.hex });
        const ledBar = new THREE.Mesh(
          this.pool.getGeometry('prop_led_bar', () => new THREE.BoxGeometry(w + 0.85, 0.14, 0.16)),
          ledMat
        );
        ledBar.position.set(0, h + 1.04, d / 2 + 0.42);
        this.propertyGroup.add(ledBar);
      }

      if (this.businessLevel >= 4 || facadeStyle === 'boutique_premium') {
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
      const pedGeo = this.pool.getGeometry('upg_showroom_geo', () => new THREE.CylinderGeometry(0.48, 0.56, 0.9, 12));
      const orbGeo = this.pool.getGeometry('upg_showroom_orb', () => new THREE.OctahedronGeometry(0.28, 0));
      for (const sx of [-3.2, 3.2]) {
        const ped = new THREE.Mesh(pedGeo, pedMat);
        ped.position.set(sx, 0.65, d / 2 - 1.0);
        this.propertyGroup.add(ped);
        const orb = new THREE.Mesh(orbGeo, glowMat);
        orb.position.set(sx, 1.4, d / 2 - 1.0);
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
      const poleMat = this.pool.getStandardMaterial('lamp_metal_v2', { color: 0x334155, metalness: 0.78, roughness: 0.3 });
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

    // 4C. Mobilia Interativa Interna (Balcão, Mesa de Gestão e Bancada de Melhorias)
    const stationsFurniture = buildInteriorStationsFurniture(
      this.pool,
      theme.hex,
      hasCleaning || this.currentStage >= 2,
      profile.shadowsEnabled
    );
    this.propertyGroup.add(stationsFurniture);

    // 4D. Faixas luminosas de layout dos setores (reagem em tempo real à ordem definida no Organizador)
    if (hasCleaning || this.currentStage >= 2) {
      const zoneAnchorMap: Record<string, { x: number; z: number; color: number }> = {
        balcao_atendimento: { x: 0, z: 2.35, color: theme.hex },
        vitrine_exposicao: { x: -4.2, z: 3.4, color: 0x38bdf8 },
        bancada_producao: { x: 4.2, z: -2.4, color: 0xf59e0b },
        mesa_gestao: { x: -4.2, z: -2.4, color: 0x818cf8 },
      };
      const primaryZoneId = this.shopLayoutSlots[0] ?? 'balcao_atendimento';
      const orderedIds =
        this.shopLayoutSlots.length > 0 ? this.shopLayoutSlots : Object.keys(zoneAnchorMap);

      orderedIds.forEach((zoneId, idx) => {
        const anchor = zoneAnchorMap[zoneId];
        if (!anchor) return;
        const isPrimary = zoneId === primaryZoneId;
        const stripColor = isPrimary ? theme.hex : anchor.color;
        const stripMat = this.pool.getStandardMaterial(
          `zone_strip_${zoneId}_${stripColor}_${isPrimary ? 1 : 0}`,
          {
            color: stripColor,
            emissive: stripColor,
            emissiveIntensity: isPrimary ? 0.65 : 0.22,
            roughness: 0.35,
            metalness: 0.2,
          }
        );
        const stripWidth = isPrimary ? 2.4 : 1.5;
        const strip = new THREE.Mesh(
          this.pool.getGeometry(`zone_strip_geo_${isPrimary ? 'p' : 's'}`, () =>
            new THREE.BoxGeometry(stripWidth, 0.04, 0.22)
          ),
          stripMat
        );
        strip.position.set(anchor.x, 0.22, anchor.z);
        this.propertyGroup.add(strip);

        // Pequeno totem luminoso indicando o setor #1 prioritário
        if (idx === 0) {
          const beacon = new THREE.Mesh(
            this.pool.getGeometry('zone_priority_beacon', () => new THREE.CylinderGeometry(0.11, 0.14, 0.55, 10)),
            stripMat
          );
          beacon.position.set(anchor.x + stripWidth * 0.52, 0.48, anchor.z);
          this.propertyGroup.add(beacon);
        }
      });

      // Moldura superior de iluminação ambiente personalizada
      const ceilingTrimMat = this.pool.getStandardMaterial(
        `ceiling_mood_trim_${moodChoice.id}_${theme.hex}`,
        {
          color: moodChoice.lightHex,
          emissive: moodChoice.lightHex,
          emissiveIntensity: moodChoice.id === 'neon' ? 0.9 : 0.45,
          roughness: 0.25,
        }
      );
      const ceilingTrim = new THREE.Mesh(
        this.pool.getGeometry('ceiling_mood_strip', () => new THREE.BoxGeometry(w - 1.4, 0.1, 0.14)),
        ceilingTrimMat
      );
      ceilingTrim.position.set(0, h - 0.32, -d / 2 + 0.35);
      this.propertyGroup.add(ceilingTrim);
    }

    // 4E. Estrelas Douradas de Matriz na fachada para cada filial aberta na cidade
    if (this.ownedBranchesCount > 0 && (hasFacade || this.currentStage >= 5)) {
      const starMat = this.pool.getStandardMaterial('hq_branch_star_gold', {
        color: 0xfbbf24,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.55,
        metalness: 0.72,
        roughness: 0.22,
      });
      const starGeo = this.pool.getGeometry('hq_branch_star_geo', () => new THREE.OctahedronGeometry(0.24, 0));
      const count = Math.min(4, this.ownedBranchesCount);
      for (let i = 0; i < count; i++) {
        const offsetX = (i - (count - 1) / 2) * 0.72;
        const star = new THREE.Mesh(starGeo, starMat);
        star.position.set(offsetX, h + 1.05, d / 2 + 0.28);
        this.propertyGroup.add(star);
      }
    }

    // 5. Entulhos e Lixo (fora do corredor central para permitir caminhar dentro)
    this.clearGroupChildren(this.debrisGroup);
    if (!hasRubbleCleared) {
      this.buildDebrisPiles();
    }

    // 6. Iluminação interna personalizada (sempre um mínimo suave para legibilidade em 1ª pessoa)
    if (this.interiorLight) {
      this.interiorLight.color.setHex(moodChoice.lightHex);
      this.interiorLight.intensity = hasElectricity
        ? (2.6 + (this.businessLevel - 1) * 0.35) * moodChoice.intensityMultiplier
        : 0.75;
    }
    if (this.sparkLight) {
      this.sparkLight.intensity = !hasElectricity ? 1.5 : 0;
    }

    // 7. Equipamentos Especializados Compostos dos 10 Segmentos
    this.buildSpecializedProps(profile.shadowsEnabled);

    // 8. Contorno sutil de seleção (overview hover)
    const outlineGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 0.6, 0.25, d + 0.6));
    const outlineMat = new THREE.LineBasicMaterial({
      color: theme.hex,
      transparent: true,
      opacity: this.isHoveredOnProperty && !this.isCharacterMode() ? 0.9 : 0.0,
    });
    this.hoverOutlineMesh = new THREE.LineSegments(outlineGeo, outlineMat);
    this.hoverOutlineMesh.position.set(0, 0.16, 0);
    this.propertyGroup.add(this.hoverOutlineMesh);

    // 9. Hitbox invisível para raycasting
    const hitGeo = this.pool.getGeometry('prop_hitbox', () => new THREE.BoxGeometry(w + 1, h + 2, d + 2));
    const hitMat = this.pool.getBasicMaterial('prop_hitbox_mat', { visible: false });
    this.propertyHitMesh = new THREE.Mesh(hitGeo, hitMat);
    this.propertyHitMesh.position.set(0, h / 2, 0);
    attachBoundsTree(this.propertyHitMesh);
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
      roughness: 0.78,
      metalness: 0.08,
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

  private buildCustomFacade(
    facadeStyle: string,
    w: number,
    h: number,
    d: number,
    accentHex: number,
    maxAnisotropy: number
  ): THREE.Group {
    const group = new THREE.Group();
    const planterMat = this.pool.getStandardMaterial('planter', { color: 0x334155, roughness: 0.72 });
    const foliageMat = this.pool.getStandardMaterial('foliage', { color: 0x15803d, roughness: 0.85 });
    const planterGeo = this.pool.getGeometry('planter_geo', () => new THREE.BoxGeometry(0.85, 0.7, 0.85));
    const shrubGeo = this.pool.getGeometry('shrub_geo', () => new THREE.DodecahedronGeometry(0.52, 1));

    if (facadeStyle === 'vidro_executivo') {
      const steelMat = this.pool.getStandardMaterial('facade_exec_steel', {
        color: 0x1e293b,
        metalness: 0.82,
        roughness: 0.22,
      });
      const canopyGlassMat = this.pool.getStandardMaterial('facade_exec_glass', {
        color: 0x38bdf8,
        metalness: 0.2,
        roughness: 0.12,
        transparent: true,
        opacity: 0.58,
      });
      // Marquise arquitetônica plana em aço escovado + vidro azulado
      const frame = new THREE.Mesh(
        this.pool.getGeometry('facade_exec_canopy_frame', () => new THREE.BoxGeometry(w - 0.4, 0.22, 1.85)),
        steelMat
      );
      frame.position.set(0, 4.18, d / 2 + 0.92);
      group.add(frame);

      const glassBlade = new THREE.Mesh(
        this.pool.getGeometry('facade_exec_canopy_glass', () => new THREE.BoxGeometry(w - 0.8, 0.08, 1.65)),
        canopyGlassMat
      );
      glassBlade.position.set(0, 4.3, d / 2 + 0.92);
      group.add(glassBlade);

      // Brises verticais metálicos nas laterais da fachada
      const finGeo = this.pool.getGeometry('facade_exec_fin', () => new THREE.BoxGeometry(0.14, h - 0.3, 0.36));
      for (const fx of [-w / 2 + 0.45, -w / 2 + 0.95, w / 2 - 0.95, w / 2 - 0.45]) {
        const fin = new THREE.Mesh(finGeo, steelMat);
        fin.position.set(fx, h / 2, d / 2 + 0.28);
        group.add(fin);
      }

      // Floreiras minimalistas em concreto claro
      const stoneMat = this.pool.getStandardMaterial('facade_exec_stone', { color: 0xcbd5e1, roughness: 0.45 });
      for (const px of [-4.7, 4.7]) {
        const p = new THREE.Mesh(planterGeo, stoneMat);
        p.position.set(px, 0.45, d / 2 + 0.68);
        const s = new THREE.Mesh(shrubGeo, foliageMat);
        s.scale.set(0.85, 1.15, 0.85);
        s.position.set(px, 1.05, d / 2 + 0.68);
        group.add(p, s);
      }
      return group;
    }

    if (facadeStyle === 'industrial_urbano') {
      const ironMat = this.pool.getStandardMaterial('facade_ind_iron', {
        color: 0x18181b,
        metalness: 0.72,
        roughness: 0.55,
      });
      const rustAccentMat = this.pool.getStandardMaterial('facade_ind_copper', {
        color: 0xc2410c,
        metalness: 0.48,
        roughness: 0.42,
      });
      const warmBulbMat = this.pool.getStandardMaterial('facade_ind_bulb', {
        color: 0xfef3c7,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.95,
        roughness: 0.2,
      });

      // Marquise industrial inclinada escura + tirantes metálicos
      const roof = new THREE.Mesh(
        this.pool.getGeometry('facade_ind_canopy', () => new THREE.BoxGeometry(w - 0.5, 0.16, 1.9)),
        ironMat
      );
      roof.position.set(0, 4.22, d / 2 + 0.9);
      roof.rotation.x = 0.18;
      group.add(roof);

      const beamGeo = this.pool.getGeometry('facade_ind_beam', () => new THREE.BoxGeometry(0.32, h + 0.2, 0.34));
      for (const bx of [-w / 2 + 0.2, w / 2 - 0.2]) {
        const beam = new THREE.Mesh(beamGeo, ironMat);
        beam.position.set(bx, h / 2, d / 2 + 0.22);
        group.add(beam);
      }

      // Barra horizontal de cobre + 4 lâmpadas Edison pendentes
      const bar = new THREE.Mesh(
        this.pool.getGeometry('facade_ind_bar', () => new THREE.BoxGeometry(w - 1.2, 0.1, 0.1)),
        rustAccentMat
      );
      bar.position.set(0, 3.88, d / 2 + 1.55);
      group.add(bar);

      const bulbGeo = this.pool.getGeometry('facade_ind_bulb_geo', () => new THREE.SphereGeometry(0.14, 10, 8));
      for (const lx of [-3.8, -1.4, 1.4, 3.8]) {
        const bulb = new THREE.Mesh(bulbGeo, warmBulbMat);
        bulb.position.set(lx, 3.72, d / 2 + 1.55);
        group.add(bulb);
      }

      for (const px of [-4.6, 4.6]) {
        const barrel = new THREE.Mesh(
          this.pool.getGeometry('facade_ind_barrel', () => new THREE.CylinderGeometry(0.42, 0.42, 0.8, 12)),
          ironMat
        );
        barrel.position.set(px, 0.5, d / 2 + 0.65);
        const shrub = new THREE.Mesh(shrubGeo, foliageMat);
        shrub.position.set(px, 1.1, d / 2 + 0.65);
        group.add(barrel, shrub);
      }
      return group;
    }

    if (facadeStyle === 'boutique_premium') {
      const darkMarbleMat = this.pool.getStandardMaterial('facade_lux_marble', {
        color: 0x0f172a,
        metalness: 0.35,
        roughness: 0.2,
      });
      const brassMat = this.pool.getStandardMaterial('facade_lux_brass', {
        color: 0xfacc15,
        metalness: 0.88,
        roughness: 0.18,
        emissive: 0xd97706,
        emissiveIntensity: 0.22,
      });

      // Marquise em mármore escuro com friso dourado
      const canopy = new THREE.Mesh(
        this.pool.getGeometry('facade_lux_canopy', () => new THREE.BoxGeometry(w - 0.5, 0.34, 1.75)),
        darkMarbleMat
      );
      canopy.position.set(0, 4.24, d / 2 + 0.85);
      group.add(canopy);

      const goldLip = new THREE.Mesh(
        this.pool.getGeometry('facade_lux_lip', () => new THREE.BoxGeometry(w - 0.42, 0.09, 1.82)),
        brassMat
      );
      goldLip.position.set(0, 4.07, d / 2 + 0.86);
      group.add(goldLip);

      // Pilastras clássicas douradas ladeando a porta principal
      const pilasterGeo = this.pool.getGeometry('facade_lux_pilaster', () => new THREE.BoxGeometry(0.24, 3.8, 0.28));
      for (const px of [-1.62, 1.62]) {
        const pil = new THREE.Mesh(pilasterGeo, brassMat);
        pil.position.set(px, 2.0, d / 2 + 0.2);
        group.add(pil);
      }

      // Cornija ornamental no topo
      const crown = new THREE.Mesh(
        this.pool.getGeometry('facade_lux_crown', () => new THREE.BoxGeometry(w + 0.35, 0.28, 0.55)),
        darkMarbleMat
      );
      crown.position.set(0, h + 0.05, d / 2 + 0.18);
      group.add(crown);

      // Vasos boutique com faixa dourada
      const bandGeo = this.pool.getGeometry('facade_lux_band', () => new THREE.BoxGeometry(0.9, 0.12, 0.9));
      for (const px of [-4.6, 4.6]) {
        const p = new THREE.Mesh(planterGeo, darkMarbleMat);
        p.position.set(px, 0.5, d / 2 + 0.68);
        const band = new THREE.Mesh(bandGeo, brassMat);
        band.position.set(px, 0.68, d / 2 + 0.68);
        const shrub = new THREE.Mesh(shrubGeo, foliageMat);
        shrub.position.set(px, 1.12, d / 2 + 0.68);
        group.add(p, band, shrub);
      }
      return group;
    }

    // Padrão: Clássica de Bairro (toldo listrado + jardineiras)
    const awning = this.createAwning(w - 0.8, 2.2, maxAnisotropy);
    awning.position.set(0, 4.15, d / 2 + 1.05);
    group.add(awning);

    // Sutil friso de destaque sob o toldo
    const accentTrim = new THREE.Mesh(
      this.pool.getGeometry('facade_classic_trim', () => new THREE.BoxGeometry(w - 0.9, 0.08, 0.1)),
      this.pool.getStandardMaterial(`facade_classic_trim_mat_${accentHex}`, {
        color: accentHex,
        roughness: 0.4,
      })
    );
    accentTrim.position.set(0, 4.35, d / 2 + 0.22);
    group.add(accentTrim);

    for (const px of [-4.6, 4.6]) {
      const planter = new THREE.Mesh(planterGeo, planterMat);
      planter.position.set(px, 0.5, d / 2 + 0.65);
      const shrub = new THREE.Mesh(shrubGeo, foliageMat);
      shrub.position.set(px, 1.05, d / 2 + 0.65);
      group.add(planter, shrub);
    }

    return group;
  }

  private buildWindowShowcase(showcaseStyle: string, accentHex: number, d: number): THREE.Group {
    const group = new THREE.Group();
    const zBase = d / 2 - 0.92;

    for (const wx of [-3.2, 3.2]) {
      if (showcaseStyle === 'vitrine_ofertas') {
        const riserWhite = this.pool.getStandardMaterial('show_offer_white', { color: 0xf8fafc, roughness: 0.35 });
        const promoMat = this.pool.getStandardMaterial('show_offer_promo', {
          color: 0xf43f5e,
          emissive: 0xe11d48,
          emissiveIntensity: 0.35,
          roughness: 0.3,
        });
        const accentMat = this.pool.getStandardMaterial(`show_offer_acc_${accentHex}`, {
          color: accentHex,
          roughness: 0.35,
        });
        const step1 = new THREE.Mesh(
          this.pool.getGeometry('show_offer_s1', () => new THREE.BoxGeometry(2.3, 0.45, 0.72)),
          riserWhite
        );
        step1.position.set(wx, 0.44, zBase);
        const cubeL = new THREE.Mesh(
          this.pool.getGeometry('show_offer_c1', () => new THREE.BoxGeometry(0.58, 0.62, 0.52)),
          promoMat
        );
        cubeL.position.set(wx - 0.68, 0.98, zBase);
        const cubeC = new THREE.Mesh(
          this.pool.getGeometry('show_offer_c2', () => new THREE.BoxGeometry(0.64, 0.92, 0.52)),
          accentMat
        );
        cubeC.position.set(wx, 1.12, zBase);
        const cubeR = new THREE.Mesh(
          this.pool.getGeometry('show_offer_c3', () => new THREE.BoxGeometry(0.56, 0.52, 0.52)),
          promoMat
        );
        cubeR.position.set(wx + 0.68, 0.92, zBase);
        const tag = new THREE.Mesh(
          this.pool.getGeometry('show_offer_tag', () => new THREE.BoxGeometry(1.1, 0.32, 0.08)),
          promoMat
        );
        tag.position.set(wx, 1.88, zBase + 0.12);
        group.add(step1, cubeL, cubeC, cubeR, tag);
      } else if (showcaseStyle === 'vitrine_tech') {
        const darkMat = this.pool.getStandardMaterial('show_tech_dark', {
          color: 0x0f172a,
          metalness: 0.65,
          roughness: 0.25,
        });
        const screenMat = this.pool.getStandardMaterial('show_tech_screen', {
          color: 0x38bdf8,
          emissive: 0x0ea5e9,
          emissiveIntensity: 0.85,
          roughness: 0.15,
        });
        const base = new THREE.Mesh(
          this.pool.getGeometry('show_tech_base', () => new THREE.BoxGeometry(2.4, 0.26, 0.74)),
          darkMat
        );
        base.position.set(wx, 0.34, zBase);
        const totemL = new THREE.Mesh(
          this.pool.getGeometry('show_tech_totem', () => new THREE.BoxGeometry(0.74, 1.65, 0.16)),
          darkMat
        );
        totemL.position.set(wx - 0.52, 1.3, zBase);
        const scrL = new THREE.Mesh(
          this.pool.getGeometry('show_tech_scr', () => new THREE.BoxGeometry(0.6, 1.32, 0.06)),
          screenMat
        );
        scrL.position.set(wx - 0.52, 1.32, zBase + 0.08);
        const totemR = new THREE.Mesh(
          this.pool.getGeometry('show_tech_totem_sm', () => new THREE.BoxGeometry(0.7, 1.25, 0.16)),
          darkMat
        );
        totemR.position.set(wx + 0.55, 1.1, zBase);
        const scrR = new THREE.Mesh(
          this.pool.getGeometry('show_tech_scr_sm', () => new THREE.BoxGeometry(0.56, 0.96, 0.06)),
          screenMat
        );
        scrR.position.set(wx + 0.55, 1.12, zBase + 0.08);
        group.add(base, totemL, scrL, totemR, scrR);
      } else if (showcaseStyle === 'vitrine_familia') {
        const woodMat = this.pool.getStandardMaterial('show_fam_wood', {
          color: 0xb45309,
          roughness: 0.65,
        });
        const leafMat = this.pool.getStandardMaterial('show_fam_leaf', { color: 0x16a34a, roughness: 0.78 });
        const lampMat = this.pool.getStandardMaterial('show_fam_lamp', {
          color: 0xfef3c7,
          emissive: 0xf59e0b,
          emissiveIntensity: 0.75,
          roughness: 0.3,
        });
        const tableTop = new THREE.Mesh(
          this.pool.getGeometry('show_fam_top', () => new THREE.BoxGeometry(2.3, 0.12, 0.78)),
          woodMat
        );
        tableTop.position.set(wx, 1.02, zBase);
        const legGeo = this.pool.getGeometry('show_fam_leg', () => new THREE.BoxGeometry(0.1, 0.8, 0.1));
        for (const lx of [-0.95, 0.95]) {
          const leg = new THREE.Mesh(legGeo, woodMat);
          leg.position.set(wx + lx, 0.6, zBase);
          group.add(leg);
        }
        const pot = new THREE.Mesh(
          this.pool.getGeometry('show_fam_pot', () => new THREE.CylinderGeometry(0.2, 0.15, 0.28, 10)),
          this.pool.getStandardMaterial('show_fam_terra', { color: 0xd97706, roughness: 0.72 })
        );
        pot.position.set(wx - 0.65, 1.22, zBase);
        const bush = new THREE.Mesh(
          this.pool.getGeometry('show_fam_bush', () => new THREE.DodecahedronGeometry(0.28, 1)),
          leafMat
        );
        bush.position.set(wx - 0.65, 1.5, zBase);
        const lampShade = new THREE.Mesh(
          this.pool.getGeometry('show_fam_shade', () => new THREE.CylinderGeometry(0.16, 0.28, 0.38, 12)),
          lampMat
        );
        lampShade.position.set(wx + 0.55, 1.48, zBase);
        const lampStem = new THREE.Mesh(
          this.pool.getGeometry('show_fam_stem', () => new THREE.CylinderGeometry(0.05, 0.08, 0.34, 8)),
          woodMat
        );
        lampStem.position.set(wx + 0.55, 1.22, zBase);
        group.add(tableTop, pot, bush, lampStem, lampShade);
      } else if (showcaseStyle === 'vitrine_luxo') {
        const marbleMat = this.pool.getStandardMaterial('show_lux_marble', {
          color: 0xf8fafc,
          roughness: 0.16,
          metalness: 0.15,
        });
        const goldMat = this.pool.getStandardMaterial('show_lux_gold', {
          color: 0xfacc15,
          metalness: 0.9,
          roughness: 0.18,
          emissive: 0xd97706,
          emissiveIntensity: 0.25,
        });
        const gemMat = this.pool.getStandardMaterial(`show_lux_gem_${accentHex}`, {
          color: accentHex,
          emissive: accentHex,
          emissiveIntensity: 0.55,
          metalness: 0.3,
          roughness: 0.1,
        });
        const ped = new THREE.Mesh(
          this.pool.getGeometry('show_lux_ped', () => new THREE.CylinderGeometry(0.48, 0.56, 1.05, 14)),
          marbleMat
        );
        ped.position.set(wx, 0.74, zBase);
        const ring = new THREE.Mesh(
          this.pool.getGeometry('show_lux_ring', () => new THREE.TorusGeometry(0.68, 0.05, 10, 24)),
          goldMat
        );
        ring.position.set(wx, 1.72, zBase);
        const gem = new THREE.Mesh(
          this.pool.getGeometry('show_lux_gem_geo', () => new THREE.OctahedronGeometry(0.28, 0)),
          gemMat
        );
        gem.position.set(wx, 1.62, zBase);
        group.add(ped, ring, gem);
      }
    }

    return group;
  }

  private createSignboard(
    w: number,
    h: number,
    z: number,
    y: number,
    maxAnisotropy: number,
    signageStyle = 'padrao',
    accentHex?: number,
    accentCss?: string
  ): THREE.Group {
    const group = new THREE.Group();
    const theme = ENTERPRISE_THEME[this.chosenEnterpriseId] ?? ENTERPRISE_THEME.grafica;
    const resolvedHex = accentHex ?? theme.hex;
    const resolvedCss = accentCss ?? theme.css;

    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      if (signageStyle === 'madeira_artesanal') {
        ctx.fillStyle = '#451a03';
        ctx.fillRect(0, 0, 1024, 256);
        // Ripas de madeira horizontais sutis
        ctx.fillStyle = '#78350f';
        for (let row = 0; row < 256; row += 32) {
          ctx.fillRect(0, row, 1024, 26);
        }
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 10;
        ctx.strokeRect(14, 14, 996, 228);
        ctx.fillStyle = '#fffbeb';
        ctx.font = 'bold 62px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.businessName.slice(0, 24), 512, 114);
        ctx.fillStyle = '#fcd34d';
        ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
        ctx.fillText('ATENDIMENTO ARTESANAL & FAMÍLIA', 512, 186);
      } else if (signageStyle === 'neon_urbano') {
        ctx.fillStyle = '#050814';
        ctx.fillRect(0, 0, 1024, 256);
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 14;
        ctx.strokeRect(12, 12, 1000, 232);
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 5;
        ctx.strokeRect(28, 28, 968, 200);
        ctx.fillStyle = '#ecfeff';
        ctx.font = '900 66px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.businessName.slice(0, 24).toUpperCase(), 512, 112);
        ctx.fillStyle = '#22d3ee';
        ctx.font = 'bold 28px "Plus Jakarta Sans", sans-serif';
        ctx.fillText('ABERTO · NEON STUDIO', 512, 184);
      } else if (signageStyle === 'letras_caixa_ouro') {
        ctx.fillStyle = '#0b1120';
        ctx.fillRect(0, 0, 1024, 256);
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 14;
        ctx.strokeRect(12, 12, 1000, 232);
        ctx.fillStyle = '#fde047';
        ctx.font = '800 62px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.businessName.slice(0, 24).toUpperCase(), 512, 110);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
        ctx.fillText('★'.repeat(Math.max(3, this.businessLevel)) + '  PREMIUM', 512, 186);
      } else if (signageStyle === 'painel_led_digital') {
        ctx.fillStyle = '#020617';
        ctx.fillRect(0, 0, 1024, 256);
        ctx.fillStyle = '#064e3b';
        ctx.fillRect(16, 174, 992, 62);
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 10;
        ctx.strokeRect(10, 10, 1004, 236);
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 64px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.businessName.slice(0, 24).toUpperCase(), 512, 96);
        ctx.fillStyle = '#6ee7b7';
        ctx.font = 'bold 28px monospace';
        ctx.fillText('OFERTAS DO DIA · QUALIDADE GARANTIDA', 512, 206);
      } else {
        ctx.fillStyle = '#090d16';
        ctx.fillRect(0, 0, 1024, 256);
        ctx.strokeStyle = this.businessLevel >= 4 ? '#facc15' : resolvedCss;
        ctx.lineWidth = 12;
        ctx.strokeRect(10, 10, 1004, 236);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 64px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.businessName.slice(0, 26).toUpperCase(), 512, this.businessLevel >= 2 ? 108 : 128);
        if (this.businessLevel >= 2) {
          ctx.fillStyle = this.businessLevel >= 4 ? '#facc15' : resolvedCss;
          ctx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
          ctx.fillText('★'.repeat(this.businessLevel), 512, 188);
        }
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.max(1, maxAnisotropy);

    const emissiveHex =
      signageStyle === 'neon_urbano'
        ? 0x22d3ee
        : signageStyle === 'letras_caixa_ouro'
        ? 0xfacc15
        : signageStyle === 'painel_led_digital'
        ? 0x10b981
        : signageStyle === 'madeira_artesanal'
        ? 0xd97706
        : this.businessLevel >= 4
        ? 0xfacc15
        : resolvedHex;

    const emissiveIntensity =
      signageStyle === 'neon_urbano'
        ? 0.9
        : signageStyle === 'painel_led_digital'
        ? 0.78
        : signageStyle === 'madeira_artesanal'
        ? 0.22
        : 0.48 + this.businessLevel * 0.05;

    const signMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: signageStyle === 'madeira_artesanal' ? 0.62 : 0.26,
      metalness: signageStyle === 'letras_caixa_ouro' ? 0.82 : signageStyle === 'madeira_artesanal' ? 0.12 : 0.65,
      emissive: emissiveHex,
      emissiveIntensity,
    });

    const boardMesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.28), signMat);
    boardMesh.position.set(0, y, z);
    group.add(boardMesh);

    // Detalhes arquitetônicos 3D específicos por estilo de letreiro
    if (signageStyle === 'letras_caixa_ouro') {
      const spotMat = this.pool.getStandardMaterial('sign_gold_spot', {
        color: 0xfacc15,
        metalness: 0.88,
        roughness: 0.2,
      });
      const spotGeo = this.pool.getGeometry('sign_spot_geo', () => new THREE.CylinderGeometry(0.08, 0.12, 0.36, 10));
      for (const sx of [-w * 0.32, 0, w * 0.32]) {
        const lamp = new THREE.Mesh(spotGeo, spotMat);
        lamp.position.set(sx, y + h / 2 + 0.18, z + 0.24);
        lamp.rotation.x = Math.PI / 3;
        group.add(lamp);
      }
    } else if (signageStyle === 'neon_urbano') {
      const tubeMat = this.pool.getBasicMaterial('sign_neon_tube', { color: 0x22d3ee });
      const sideBarGeo = this.pool.getGeometry('sign_neon_side', () => new THREE.BoxGeometry(0.1, h + 0.12, 0.1));
      for (const sx of [-w / 2 - 0.12, w / 2 + 0.12]) {
        const bar = new THREE.Mesh(sideBarGeo, tubeMat);
        bar.position.set(sx, y, z + 0.12);
        group.add(bar);
      }
    } else if (signageStyle === 'madeira_artesanal') {
      const sconceMat = this.pool.getStandardMaterial('sign_wood_sconce', {
        color: 0xfef3c7,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.85,
      });
      const sconceGeo = this.pool.getGeometry('sign_sconce_geo', () => new THREE.SphereGeometry(0.16, 10, 8));
      for (const sx of [-w / 2 - 0.24, w / 2 + 0.24]) {
        const sconce = new THREE.Mesh(sconceGeo, sconceMat);
        sconce.position.set(sx, y, z + 0.1);
        group.add(sconce);
      }
    }

    return group;
  }

  private buildDebrisPiles() {
    const brickMat = this.pool.getStandardMaterial('debris_brick', { color: 0x991b1b, roughness: 0.9 });
    const trashMat = this.pool.getStandardMaterial('debris_trash', { color: 0x1e293b, roughness: 0.65 });
    const brickGeo = this.pool.getGeometry('debris_brick_geo', () => new THREE.BoxGeometry(0.85, 0.36, 0.55));

    for (let i = 0; i < 8; i++) {
      const brick = new THREE.Mesh(brickGeo, brickMat);
      const angle = i * 1.1;
      brick.position.set(
        -2.6 + Math.cos(angle) * 0.8,
        0.3 + i * 0.12,
        2.8 + Math.sin(angle) * 0.7
      );
      brick.rotation.set(i * 0.3, i * 0.7, i * 0.2);
      this.debrisGroup.add(brick);
    }

    const bag = new THREE.Mesh(
      this.pool.getGeometry('debris_bag_geo', () => new THREE.DodecahedronGeometry(0.6, 1)),
      trashMat
    );
    bag.position.set(-5.2, 0.58, 3.2);
    this.debrisGroup.add(bag);
  }

  private buildSpecializedProps(shadowsEnabled: boolean) {
    this.clearGroupChildren(this.specializedPropsGroup);
    if (this.currentStage < 4 && this.specializedActionsCompleted.length === 0) return;

    const props = buildDetailedSegmentEquipment(this.pool, this.chosenEnterpriseId, shadowsEnabled);
    this.specializedPropsGroup.add(props);
  }

  // --- Frota Urbana de Veículos 3D Compostos ---
  private initCars(shadowsEnabled: boolean) {
    const carColors = [0xdc2626, 0x2563eb, 0xfacc15, 0xf8fafc, 0x16a34a, 0x7c3aed];

    for (let i = 0; i < 6; i++) {
      const isEast = i % 2 === 0;
      const color = carColors[i % carColors.length];
      const variant = i % 3 === 1 ? 'van' : 'sedan';
      const { group, wheels } = createDetailedCar(this.pool, color, variant, shadowsEnabled);
      const laneZ = isEast ? 11.8 : 16.2;
      const startX = -52 + i * 21;

      group.position.set(startX, 0.02, laneZ);
      if (!isEast) group.rotation.y = Math.PI;

      this.carsGroup.add(group);
      this.cars.push({
        group,
        wheels,
        lane: isEast ? 'east' : 'west',
        speed: (isEast ? 1 : -1) * (12 + (i % 3) * 2.4),
      });
    }
  }

  // --- Pedestres 3D Articulados com IA Comportamental Yuka ---
  private initPedestrians(shadowsEnabled: boolean) {
    const shirtColors = [0x38bdf8, 0xef4444, 0x10b981, 0xa855f7, 0xf97316, 0xeab308, 0x14b8a6, 0xf43f5e];
    const skinColors = [0xe6b58a, 0xc68652, 0xf3cfb6, 0x8d5524];
    const hairColors = [0x1c1411, 0x451a03, 0x0f172a, 0x713f12];
    const agents = this.cityAI.getAgentStates();

    for (let i = 0; i < agents.length; i++) {
      const agent = agents[i];
      const { group, legs, arms } = createDetailedPedestrian(
        this.pool,
        shirtColors[i % shirtColors.length],
        skinColors[i % skinColors.length],
        hairColors[i % hairColors.length],
        i % 2 === 0,
        shadowsEnabled
      );
      group.position.set(agent.x, 0.2, agent.z);
      group.rotation.y = agent.rotationY;
      this.pedestriansGroup.add(group);

      this.pedestrians.push({
        group,
        legs,
        arms,
        path: agent.z < 12 ? 'sidewalk_front' : 'sidewalk_cross',
        direction: agent.rotationY >= 0 ? 1 : -1,
        speed: agent.speed,
      });
    }
  }

  // --- Interatividade de Pointer / Raycasting / Freelook ---
  private handlePointerMove = (e: PointerEvent) => {
    if (this.isDisposed || this.isContextLost) return;

    // Olhar em 1ª / 3ª pessoa arrastando na tela
    if (this.isCharacterMode() && e.pointerId === this.lookPointerId) {
      const dx = e.clientX - this.lookLastX;
      const dy = e.clientY - this.lookLastY;
      this.lookLastX = e.clientX;
      this.lookLastY = e.clientY;

      const sensitivity = this.activeCameraPreset === 'first_person' ? 0.0052 : 0.0062;
      this.lookYaw -= dx * sensitivity;

      if (this.activeCameraPreset === 'first_person') {
        this.lookPitch = THREE.MathUtils.clamp(this.lookPitch - dy * sensitivity, -1.12, 1.12);
      } else {
        this.lookPitch = THREE.MathUtils.clamp(this.lookPitch + dy * sensitivity, -0.15, 0.95);
      }
      return;
    }

    if (e.pointerType === 'touch' || this.isCharacterMode()) return;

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

    // 1. Clique direto em qualquer cliente 3D na fila abre o atendimento na hora!
    const customerHits = this.shopActors.getCustomerHitMeshes();
    if (customerHits.length > 0) {
      const hitCustomer = this.raycaster.intersectObjects(customerHits, false);
      if (hitCustomer.length > 0) {
        const orderId = hitCustomer[0].object.userData.orderId as string | undefined;
        if (orderId) {
          this.callbacks.onWorldInteract?.('serve_order', orderId);
          return;
        }
      }
    }

    // 1B. Clique direto em qualquer balconista ou auxiliar 3D abre o painel de Equipe
    const employeeHits = this.shopActors.getEmployeeHitMeshes();
    if (employeeHits.length > 0) {
      const hitEmployee = this.raycaster.intersectObjects(employeeHits, false);
      if (hitEmployee.length > 0) {
        this.callbacks.onWorldInteract?.('staff');
        return;
      }
    }

    // 2. Em 1ª ou 3ª pessoa, clicar perto de uma estação interage com ela
    if (this.isCharacterMode()) {
      if (this.currentNearbyInteraction) {
        this.triggerInteract();
      }
      return;
    }

    // 3. Em modo panorâmico, clicar no imóvel abre o Planejamento
    if (this.propertyHitMesh) {
      const intersects = this.raycaster.intersectObject(this.propertyHitMesh, false);
      if (intersects.length > 0) {
        this.onPropertyClick?.();
      }
    }
  }

  // --- Câmera e Presets 3D (Overview + 3ª Pessoa + 1ª Pessoa) ---
  public centerOnProperty() {
    if (this.isCharacterMode()) {
      // Reposiciona o personagem diante da entrada olhando para o negócio
      this.playerPos.set(0, 0.2, 7.2);
      this.playerVelY = 0;
      this.playerIsGrounded = true;
      this.lookYaw = Math.PI;
      this.lookPitch = this.activeCameraPreset === 'first_person' ? 0.0 : 0.24;
      this.playerFacingYaw = Math.PI;
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.y = this.playerFacingYaw;
      return;
    }
    this.setCameraPreset('isometric');
  }

  public setZoom(delta: number) {
    if (this.activeCameraPreset === 'third_person') {
      this.thirdPersonDistance = THREE.MathUtils.clamp(
        this.thirdPersonDistance - delta * 4.5,
        3.1,
        11.5
      );
      return;
    }
    if (this.activeCameraPreset === 'first_person') {
      return;
    }
    _vecDir.subVectors(this.camera.position, this.controls.target).normalize();
    const currentDist = this.camera.position.distanceTo(this.controls.target);
    const newDist = Math.max(7, Math.min(65, currentDist - delta * 12));
    this.camera.position.copy(this.controls.target).addScaledVector(_vecDir, newDist);
    this.controls.update();
  }

  public pan(dx: number, dy: number) {
    if (this.isCharacterMode()) return;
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
    const prevPreset = this.activeCameraPreset;
    this.activeCameraPreset = preset;
    this.lookPointerId = null;

    if (preset === 'third_person' || preset === 'first_person') {
      this.controls.enabled = false;
      this.isTransitioningCamera = false;
      this.isHoveredOnProperty = false;
      this.canvas.style.cursor = 'grab';
      this.stationMarkersGroup.visible = true;

      // Ajustar pitch confortavelmente ao alternar entre 1ª e 3ª pessoa
      if (preset === 'first_person') {
        this.playerRig.setFirstPersonHidden(true);
        this.camera.fov = 66;
        this.camera.updateProjectionMatrix();
        if (prevPreset !== 'first_person') {
          this.lookPitch = 0.0;
        }
      } else {
        this.playerRig.setFirstPersonHidden(false);
        this.camera.fov = 52;
        this.camera.updateProjectionMatrix();
        if (prevPreset !== 'third_person') {
          this.lookPitch = 0.24;
        }
      }

      this.syncNearbyInteraction();
    } else {
      this.controls.enabled = true;
      this.playerRig.setFirstPersonHidden(false);
      this.stationMarkersGroup.visible = false;
      this.camera.fov = 48;
      this.camera.updateProjectionMatrix();

      if (this.currentNearbyInteraction !== null) {
        this.currentNearbyInteraction = null;
        this.callbacks.onNearbyInteractionChange?.(null);
      }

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

    this.callbacks.onCameraPresetChange?.(preset);
  }

  private syncNearbyInteraction() {
    if (!this.isCharacterMode()) {
      if (this.currentNearbyInteraction !== null) {
        this.currentNearbyInteraction = null;
        this.callbacks.onNearbyInteractionChange?.(null);
      }
      return;
    }

    let next: NearbyInteraction | null = null;

    // Prioridade 1: Cliente aguardando na frente da fila / próximo ao balcão (ação direta sem modal!)
    const frontCustomer = this.shopActors.getFrontCustomer();
    if (frontCustomer) {
      const distToCustomer = Math.hypot(
        this.playerPos.x - frontCustomer.group.position.x,
        this.playerPos.z - frontCustomer.group.position.z
      );
      const distToCounter = Math.hypot(this.playerPos.x - 4.1, this.playerPos.z - 2.0);
      if (distToCustomer <= 2.9 || distToCounter <= 2.7) {
        next = {
          id: `serve_${frontCustomer.order.id}`,
          action: 'serve_order',
          orderId: frontCustomer.order.id,
          label: `Atender ${frontCustomer.order.customerName}`,
          subtitle: `${frontCustomer.order.title} · R$ ${frontCustomer.order.budget}`,
          secondaryAction: {
            action: 'planner',
            label: 'Planejar Dia',
          },
        };
      }
    }

    // Prioridade 2: Estações físicas do imóvel
    if (!next) {
      const station = findNearestInteraction(this.playerPos.x, this.playerPos.z);
      if (
        station &&
        station.id === 'station_counter' &&
        this.ordersCompletedToday > 0 &&
        this.shopActors.getWaitingCount() === 0
      ) {
        next = {
          id: 'counter_end_day',
          action: 'end_day',
          label: 'Encerrar Expediente',
          subtitle: 'Fechar o caixa e avançar para o próximo dia',
          secondaryAction: {
            action: 'planner',
            label: 'Planejar Dia',
          },
        };
      } else if (station && station.id === 'station_analytics') {
        next = {
          ...station,
          secondaryAction: {
            action: 'skills',
            label: 'Habilidades',
          },
        };
      } else if (station && station.id === 'station_upgrades') {
        next = {
          ...station,
          secondaryAction: {
            action: 'staff',
            label: 'Equipe 3D',
          },
        };
      } else {
        next = station;
      }
    }

    const prev = this.currentNearbyInteraction;
    if (next?.id !== prev?.id || next?.orderId !== prev?.orderId || next?.action !== prev?.action) {
      this.currentNearbyInteraction = next;
      this.callbacks.onNearbyInteractionChange?.(next);
    }
  }

  // --- Atualização de Física, Movimento e Câmera em 1ª / 3ª Pessoa ---
  private updateCharacterAndCamera(delta: number, time: number) {
    let moveF = this.virtualMoveForward;
    let moveR = this.virtualMoveRight;
    let isSprinting = this.virtualSprint;

    if (!this.inputBlocked) {
      if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) moveF += 1;
      if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) moveF -= 1;
      if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) moveR += 1;
      if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) moveR -= 1;
      if (this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight')) isSprinting = true;
    }

    const inputLen = Math.hypot(moveF, moveR);
    let horizontalSpeed = 0;

    if (inputLen > 0.01) {
      const normF = moveF / Math.max(1, inputLen);
      const normR = moveR / Math.max(1, inputLen);
      const speed = isSprinting ? SPRINT_SPEED : WALK_SPEED;

      // Direção forward baseada em lookYaw (yaw=0 -> +Z, yaw=PI -> -Z)
      const fwdX = Math.sin(this.lookYaw);
      const fwdZ = Math.cos(this.lookYaw);
      // Direita perpendicular (cruzamento forward x up): (-cos(yaw), sin(yaw))
      const rightX = -Math.cos(this.lookYaw);
      const rightZ = Math.sin(this.lookYaw);

      const dirX = fwdX * normF + rightX * normR;
      const dirZ = fwdZ * normF + rightZ * normR;
      const stepX = dirX * speed * delta;
      const stepZ = dirZ * speed * delta;

      const resolved = resolvePlayerMovement(
        this.playerPos.x + stepX,
        this.playerPos.z + stepZ,
        PLAYER_RADIUS,
        this.colliders
      );

      const movedDist = Math.hypot(resolved.x - this.playerPos.x, resolved.z - this.playerPos.z);
      horizontalSpeed = movedDist / Math.max(0.001, delta);
      this.playerPos.x = resolved.x;
      this.playerPos.z = resolved.z;

      if (this.activeCameraPreset === 'third_person') {
        const targetYaw = Math.atan2(dirX, dirZ);
        const diff = normalizeAngleDelta(this.playerFacingYaw, targetYaw);
        this.playerFacingYaw += diff * Math.min(1, delta * 12);
      } else {
        this.playerFacingYaw = this.lookYaw;
      }
    } else if (this.activeCameraPreset === 'first_person') {
      this.playerFacingYaw = this.lookYaw;
    }

    // Gravidade e altura do piso (asfalto vs calçada/interior)
    const groundY = getGroundElevationAt(this.playerPos.x, this.playerPos.z);
    if (!this.playerIsGrounded || this.playerPos.y > groundY + 0.01) {
      this.playerVelY -= GRAVITY * delta;
      this.playerPos.y += this.playerVelY * delta;
      if (this.playerPos.y <= groundY) {
        this.playerPos.y = groundY;
        this.playerVelY = 0;
        this.playerIsGrounded = true;
      }
    } else {
      this.playerPos.y = THREE.MathUtils.damp(this.playerPos.y, groundY, 18, delta);
    }

    // Atualizar malha do personagem
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerFacingYaw;
    this.playerRig.updateAnimation(delta, horizontalSpeed, isSprinting, this.playerIsGrounded);

    // Animar marcadores de estações interativas
    for (const marker of this.stationMarkers) {
      marker.beacon.rotation.y = time * 1.8;
      marker.beacon.position.y = marker.baseY + Math.sin(time * 3.0) * 0.1;
      const s = 1 + Math.sin(time * 2.5) * 0.08;
      marker.ring.scale.set(s, s, 1);
    }

    this.syncNearbyInteraction();

    // Posicionar Câmera conforme modo 1ª ou 3ª Pessoa
    if (this.activeCameraPreset === 'first_person') {
      if (horizontalSpeed > 0.25 && this.playerIsGrounded) {
        this.headBobPhase += delta * (isSprinting ? 13 : 9);
      }
      const bobY = horizontalSpeed > 0.25 && this.playerIsGrounded ? Math.sin(this.headBobPhase) * 0.042 : 0;

      const eyeY = this.playerPos.y + FIRST_PERSON_EYE_HEIGHT + bobY;
      this.camera.position.set(this.playerPos.x, eyeY, this.playerPos.z);

      const cosPitch = Math.cos(this.lookPitch);
      _lookGoal.set(
        this.playerPos.x + Math.sin(this.lookYaw) * cosPitch * 10,
        eyeY + Math.sin(this.lookPitch) * 10,
        this.playerPos.z + Math.cos(this.lookYaw) * cosPitch * 10
      );
      this.camera.lookAt(_lookGoal);
    } else if (this.activeCameraPreset === 'third_person') {
      const inside = isPositionInsideProperty(this.playerPos.x, this.playerPos.z);
      const effectiveDist = inside ? Math.min(this.thirdPersonDistance, 3.25) : this.thirdPersonDistance;
      const shoulderRight = inside ? 0.28 : 0.48;

      const horizDist = effectiveDist * Math.cos(this.lookPitch);
      const vertOffset = Math.max(0.55, effectiveDist * Math.sin(this.lookPitch));

      // Câmera atrás do personagem (oposto de lookYaw) + leve offset sobre o ombro direito
      const rightX = -Math.cos(this.lookYaw);
      const rightZ = Math.sin(this.lookYaw);

      let camX = this.playerPos.x - Math.sin(this.lookYaw) * horizDist + rightX * shoulderRight;
      let camY = this.playerPos.y + 1.48 + vertOffset;
      let camZ = this.playerPos.z - Math.cos(this.lookYaw) * horizDist + rightZ * shoulderRight;

      // Evita que a câmera atravesse o teto ou paredes quando dentro da loja
      if (inside) {
        camX = THREE.MathUtils.clamp(camX, -PROPERTY_BOUNDS.halfW + 0.55, PROPERTY_BOUNDS.halfW - 0.55);
        camZ = THREE.MathUtils.clamp(camZ, -PROPERTY_BOUNDS.halfD + 0.55, PROPERTY_BOUNDS.halfD + 1.8);
        camY = THREE.MathUtils.clamp(camY, 1.35, PROPERTY_BOUNDS.height - 0.55);
      } else {
        camY = Math.max(0.9, camY);
      }

      _camGoal.set(camX, camY, camZ);
      const smooth = 1 - Math.exp(-11 * delta);
      this.camera.position.lerp(_camGoal, smooth);

      _lookGoal.set(
        this.playerPos.x + rightX * 0.25,
        this.playerPos.y + 1.45,
        this.playerPos.z + rightZ * 0.25
      );
      this.camera.lookAt(_lookGoal);
    }
  }

  // --- Loop de Renderização ---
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
      // Fallback caso fenceSync não exista
    }
    this.softwareTimerId = window.setTimeout(cb, 90);
  }

  private tick() {
    if (this.isDisposed || !this.isRunning || this.isContextLost) return;

    const rawDelta = this.clock.getDelta();
    const delta = Math.min(rawDelta, 0.08);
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

    // 2. Câmera e Personagem (1ª/3ª Pessoa vs Overview Orbit)
    if (this.isCharacterMode()) {
      this.updateCharacterAndCamera(delta, time);
    } else {
      // Animação idle do personagem mesmo quando em visão panorâmica
      this.playerRig.updateAnimation(delta, 0, false, true);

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
    }

    // 3. Faísca elétrica intermitente
    if (this.sparkLight && !this.completedActions.includes('consertar_eletricidade')) {
      this.sparkLight.intensity = Math.random() > 0.88 ? 2.5 : 0;
    }

    // 4. Hover suave no imóvel (somente nos modos overview)
    const showHover = this.isHoveredOnProperty && !this.isCharacterMode();
    this.propertyGroup.position.y = THREE.MathUtils.damp(
      this.propertyGroup.position.y,
      showHover ? 0.12 : 0.0,
      6,
      delta
    );
    if (this.hoverOutlineMesh) {
      const mat = this.hoverOutlineMesh.material as THREE.LineBasicMaterial;
      mat.opacity = THREE.MathUtils.damp(mat.opacity, showHover ? 0.9 : 0.0, 10, delta);
    }

    // 4B. Partículas de celebração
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

    // 5. Animação dos Carros 3D Compostos
    for (const car of this.cars) {
      car.group.position.x += car.speed * delta;
      for (const wheel of car.wheels) {
        wheel.rotation.z -= Math.abs(car.speed) * delta * 2.4;
      }
      if (car.speed > 0 && car.group.position.x > 60) {
        car.group.position.x = -60;
      } else if (car.speed < 0 && car.group.position.x < -60) {
        car.group.position.x = 60;
      }
    }

    // 6. Animação dos Pedestres 3D guiados por IA Comportamental Yuka
    const shopOperational =
      this.currentStage >= 5 && this.specializedActionsCompleted.length > 0;
    this.cityAI.step(delta, shopOperational);
    const agentStates = this.cityAI.getAgentStates();
    for (let i = 0; i < this.pedestrians.length && i < agentStates.length; i++) {
      const ped = this.pedestrians[i];
      const agent = agentStates[i];
      ped.group.position.x = agent.x;
      ped.group.position.z = agent.z;

      // Suavizar rotação do pedestre para curvas naturais
      let angleDiff = agent.rotationY - ped.group.rotation.y;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
      ped.group.rotation.y += angleDiff * Math.min(1, delta * 8);

      const moveBlend = Math.min(1, agent.speed / 1.4);
      const swing = Math.sin(time * 5.2 * Math.max(0.8, agent.speed)) * 0.48 * moveBlend;
      if (ped.legs[0]) ped.legs[0].rotation.x = swing;
      if (ped.legs[1]) ped.legs[1].rotation.x = -swing;
      if (ped.arms[0]) ped.arms[0].rotation.x = -swing * 0.7;
      if (ped.arms[1]) ped.arms[1].rotation.x = swing * 0.7;
    }

    // 6B. Atualizar Clientes na Fila, Funcionários 3D e Ciclo Dia/Noite + Clima
    this.shopActors.update(delta, time, {
      allowAutoServe: !this.inputBlocked && !this.timeCyclePaused,
      timeScale: this.timeCycleSpeed,
      cameraQuaternion: this.camera.quaternion,
      onStaffCompleteOrder: (orderId, staffName, staffScore) => {
        this.emitCelebrationBurst();
        this.callbacks.onStaffCompleteOrder?.(orderId, staffName, staffScore);
      },
    });
    this.applyEnvironmentVisuals(delta);

    // 7. Renderizar frame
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

    this.canvas.removeEventListener('pointerdown', this.handleCharacterLookDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerup', this.handleCharacterLookUp);
    this.canvas.removeEventListener('pointercancel', this.handleCharacterLookUp);
    this.canvas.removeEventListener('wheel', this.handleCharacterWheel);
    this.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    this.controls.removeEventListener('start', this.handleControlsStart);
    this.controls.dispose();
    this.shopActors.dispose();
    this.cityAI.dispose();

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
    const targetX = this.isCharacterMode() ? this.playerPos.x : this.controls.target.x;
    const targetZ = this.isCharacterMode() ? this.playerPos.z : this.controls.target.z;
    const angle = this.isCharacterMode() ? this.lookYaw : Math.atan2(camX - targetX, camZ - targetZ);

    return {
      cameraPos: { x: camX, z: camZ },
      cameraAngle: angle,
      playerPos: { x: this.playerPos.x, z: this.playerPos.z },
      pedestrians: this.pedestrians.map((p) => ({ x: p.group.position.x, z: p.group.position.z })),
      cars: this.cars.map((c) => ({ x: c.group.position.x, z: c.group.position.z })),
      propertyPos: { x: 0, z: 0 },
    };
  }

  public panToWorld(x: number, z: number) {
    if (this.isCharacterMode()) {
      const resolved = resolvePlayerMovement(x, z, PLAYER_RADIUS, this.colliders);
      this.playerPos.set(resolved.x, getGroundElevationAt(resolved.x, resolved.z), resolved.z);
      this.playerRig.root.position.copy(this.playerPos);
      return;
    }
    const dx = x - this.controls.target.x;
    const dz = z - this.controls.target.z;
    this.controls.target.x += dx;
    this.controls.target.z += dz;
    this.camera.position.x += dx;
    this.camera.position.z += dz;
    this.controls.update();
  }
}

// Referência silenciosa para evitar aviso de variável não usada caso _upAxis seja necessário em extensões
void _upAxis;
