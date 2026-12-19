/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RestorationActionId, PropertyStageId, EnterpriseId } from '../types/game';

// Detecção segura de WebGL por software (headless, VDI, sem aceleração de hardware)
const isSoftwareGl = (() => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
})();

interface CarEntity {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  lane: 'east' | 'west' | 'north' | 'south';
  speed: number;
}

interface PedestrianEntity {
  group: THREE.Group;
  legs: THREE.Mesh[];
  path: 'sidewalk_front' | 'sidewalk_cross';
  direction: number;
  speed: number;
}

export class CityRenderer3D {
  private canvas: HTMLCanvasElement;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;
  private animationFrameId: number | null = null;
  private clock: THREE.Clock;

  // Estado do jogo sincronizado
  public completedActions: RestorationActionId[] = [];
  public specializedActionsCompleted: string[] = [];
  public chosenEnterpriseId: EnterpriseId = 'grafica';
  public currentStage: PropertyStageId = 1;
  public businessName: string = 'MEU IMPÉRIO';
  public day: number = 1;

  // Callbacks
  public onPropertyClick?: () => void;

  // Grupos e componentes 3D
  private cityGroup: THREE.Group;
  private propertyGroup: THREE.Group;
  private specializedPropsGroup: THREE.Group;
  private debrisGroup: THREE.Group;
  private carsGroup: THREE.Group;
  private pedestriansGroup: THREE.Group;
  private lightsGroup: THREE.Group;
  private sparkLight: THREE.PointLight | null = null;
  private interiorLight: THREE.PointLight | null = null;
  private signageMesh: THREE.Mesh | null = null;
  private signboardCanvasTexture: THREE.CanvasTexture | null = null;

  // Entidades dinâmicas
  private cars: CarEntity[] = [];
  private pedestrians: PedestrianEntity[] = [];

  // Raycasting & Hover
  private raycaster: THREE.Raycaster;
  private mouse: THREE.Vector2;
  private propertyHitMesh: THREE.Mesh | null = null;
  private isHoveredOnProperty: boolean = false;

  // Câmera e transições
  private cameraTarget = new THREE.Vector3(0, 2, 0);
  private desiredCameraPos = new THREE.Vector3(22, 18, 24);
  private isTransitioningCamera: boolean = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.clock = new THREE.Clock();

    // 1. Cena
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0f172a); // Slate-900
    this.scene.fog = new THREE.FogExp2(0x0f172a, 0.012);

    // 2. Câmera
    const aspect = canvas.clientWidth / (canvas.clientHeight || 1);
    this.camera = new THREE.PerspectiveCamera(45, aspect, 0.5, 300);
    this.camera.position.set(22, 18, 24);
    this.camera.lookAt(0, 2, 0);

    // 3. Renderer Three.js PBR
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    this.renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = !isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // 4. Studio Environment Reflection (RoomEnvironment)
    try {
      const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      pmremGenerator.dispose();
    } catch (e) {
      console.warn('RoomEnvironment fallback:', e);
    }

    // 5. OrbitControls
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = !isSoftwareGl;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.05; // Não passar por debaixo do chão
    this.controls.minDistance = 6;
    this.controls.maxDistance = 75;
    this.controls.target.copy(this.cameraTarget);

    // 6. Raycasting
    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();

    // 7. Grupos Hierárquicos
    this.cityGroup = new THREE.Group();
    this.propertyGroup = new THREE.Group();
    this.specializedPropsGroup = new THREE.Group();
    this.debrisGroup = new THREE.Group();
    this.carsGroup = new THREE.Group();
    this.pedestriansGroup = new THREE.Group();
    this.lightsGroup = new THREE.Group();

    this.scene.add(this.cityGroup);
    this.scene.add(this.propertyGroup);
    this.propertyGroup.add(this.specializedPropsGroup);
    this.propertyGroup.add(this.debrisGroup);
    this.scene.add(this.carsGroup);
    this.scene.add(this.pedestriansGroup);
    this.scene.add(this.lightsGroup);

    // 8. Construção inicial do mundo
    this.setupLighting();
    this.buildCityEnvironment();
    this.buildProperty();
    this.initCars();
    this.initPedestrians();

    // Eventos
    this.canvas.addEventListener('mousemove', this.handlePointerMove);
  }

  // --- Iluminação de Estúdio & Cenário ---
  private setupLighting() {
    // Hemisfério com contraste quente (sol) / frio (céu urbano)
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.7);
    hemiLight.position.set(0, 50, 0);
    this.lightsGroup.add(hemiLight);

    // Sol direcional com sombras suaves calibradas
    const sunLight = new THREE.DirectionalLight(0xfff7ed, 1.35);
    sunLight.position.set(25, 38, 20);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 100;
    sunLight.shadow.camera.left = -25;
    sunLight.shadow.camera.right = 25;
    sunLight.shadow.camera.top = 25;
    sunLight.shadow.camera.bottom = -25;
    sunLight.shadow.bias = -0.0006;
    sunLight.shadow.normalBias = 0.02;
    this.lightsGroup.add(sunLight);

    // Poste de luz da calçada do jogador
    const streetLamp = new THREE.PointLight(0xfef08a, 1.2, 18, 1.2);
    streetLamp.position.set(8, 6.5, 9);
    streetLamp.castShadow = false;
    this.lightsGroup.add(streetLamp);

    // Luz interior do estabelecimento (ativada ao consertar eletricidade)
    this.interiorLight = new THREE.PointLight(0xffedd5, 0, 14, 1.5);
    this.interiorLight.position.set(0, 3.2, 0);
    this.propertyGroup.add(this.interiorLight);

    // Faísca intermitente de fiação (estágio inicial abandonado)
    this.sparkLight = new THREE.PointLight(0x38bdf8, 0, 8, 2);
    this.sparkLight.position.set(-2, 2.8, 3.5);
    this.propertyGroup.add(this.sparkLight);
  }

  // --- Construção da Cidade ao Redor ---
  private buildCityEnvironment() {
    // 1. Chão geral estendido com horizonte
    const terrainGeo = new THREE.PlaneGeometry(160, 160);
    const terrainMat = new THREE.MeshStandardMaterial({
      color: 0x090d16,
      roughness: 0.95,
      metalness: 0.05,
    });
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.rotation.x = -Math.PI / 2;
    terrain.position.y = -0.04;
    terrain.receiveShadow = !isSoftwareGl;
    this.cityGroup.add(terrain);

    // 2. Sistema Viário (Avenida frontal e rua lateral)
    this.createRoads();

    // 3. Calçadas (Sidewalks)
    this.createSidewalks();

    // 4. Edifícios vizinhos da cidade
    this.createNeighboringBuildings();

    // 5. Elementos de mobiliário urbano (postes, árvores, hidrantes, bancos)
    this.createStreetFurniture();
  }

  private createRoads() {
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.85,
      metalness: 0.1,
    });

    // Avenida Principal Frontal (ao longo de X, de -60 a +60, em Z = 14)
    const mainAvenueGeo = new THREE.PlaneGeometry(120, 12);
    const mainAvenue = new THREE.Mesh(mainAvenueGeo, roadMat);
    mainAvenue.rotation.x = -Math.PI / 2;
    mainAvenue.position.set(0, 0.01, 14);
    mainAvenue.receiveShadow = !isSoftwareGl;
    this.cityGroup.add(mainAvenue);

    // Rua Lateral Perpendicular (ao longo de Z, de -40 a +50, em X = 20)
    const sideStreetGeo = new THREE.PlaneGeometry(10, 90);
    const sideStreet = new THREE.Mesh(sideStreetGeo, roadMat);
    sideStreet.rotation.x = -Math.PI / 2;
    sideStreet.position.set(20, 0.01, 5);
    sideStreet.receiveShadow = !isSoftwareGl;
    this.cityGroup.add(sideStreet);

    // Faixas brancas e amarelas pintadas na pista
    const laneDashMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 }); // Amarelo central
    for (let x = -55; x <= 55; x += 6) {
      if (Math.abs(x - 20) < 7) continue; // Cruzamento livre
      const dashGeo = new THREE.PlaneGeometry(3, 0.25);
      const dash = new THREE.Mesh(dashGeo, laneDashMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(x, 0.02, 14);
      this.cityGroup.add(dash);
    }

    // Faixa de pedestres (Zebra Crosswalk)
    const zebraMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let z = 9; z <= 19; z += 1.3) {
      const stripeGeo = new THREE.PlaneGeometry(4, 0.75);
      const stripe = new THREE.Mesh(stripeGeo, zebraMat);
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(13.5, 0.025, z);
      this.cityGroup.add(stripe);
    }
  }

  private createSidewalks() {
    const sidewalkMat = new THREE.MeshStandardMaterial({
      color: 0x475569, // Concreto médio
      roughness: 0.9,
      metalness: 0.05,
    });

    // Calçada frontal do lote do jogador
    const playerSidewalkGeo = new THREE.BoxGeometry(26, 0.2, 5);
    const playerSidewalk = new THREE.Mesh(playerSidewalkGeo, sidewalkMat);
    playerSidewalk.position.set(0, 0.1, 5.5);
    playerSidewalk.receiveShadow = !isSoftwareGl;
    this.cityGroup.add(playerSidewalk);

    // Calçada do quarteirão em frente (outro lado da avenida)
    const oppositeSidewalkGeo = new THREE.BoxGeometry(100, 0.2, 18);
    const oppositeSidewalk = new THREE.Mesh(oppositeSidewalkGeo, sidewalkMat);
    oppositeSidewalk.position.set(0, 0.1, 30);
    oppositeSidewalk.receiveShadow = !isSoftwareGl;
    this.cityGroup.add(oppositeSidewalk);
  }

  private createNeighboringBuildings() {
    // 1. Prédio Comercial Moderno à Esquerda do jogador (X = -18)
    const b1 = this.createBuildingBlock(14, 18, 12, 0x1e3a8a, 0x38bdf8, 'Empresa de Tecnologia');
    b1.position.set(-18, 0, -1);
    this.cityGroup.add(b1);

    // 2. Galpão Logístico / Loja à Direita (X = 35)
    const b2 = this.createBuildingBlock(18, 12, 15, 0x334155, 0x94a3b8, 'Centro Comercial');
    b2.position.set(36, 0, 5);
    this.cityGroup.add(b2);

    // 3. Quarteirão Residencial/Comercial do outro lado da avenida (Z = 34)
    const b3 = this.createBuildingBlock(20, 24, 12, 0x475569, 0xfde047, 'Edifício Central');
    b3.position.set(-15, 0, 32);
    this.cityGroup.add(b3);

    const b4 = this.createBuildingBlock(16, 16, 12, 0x3f3f46, 0x67e8f9, 'Banco Regional');
    b4.position.set(12, 0, 32);
    this.cityGroup.add(b4);
  }

  private createBuildingBlock(
    w: number,
    h: number,
    d: number,
    wallColor: number,
    windowColor: number,
    label: string
  ): THREE.Group {
    const group = new THREE.Group();

    // Paredes principais
    const wallGeo = new THREE.BoxGeometry(w, h, d);
    const wallMat = new THREE.MeshStandardMaterial({
      color: wallColor,
      roughness: 0.7,
      metalness: 0.15,
    });
    const wall = new THREE.Mesh(wallGeo, wallMat);
    wall.position.y = h / 2;
    wall.castShadow = !isSoftwareGl;
    wall.receiveShadow = !isSoftwareGl;
    group.add(wall);

    // Janelas repetidas
    const winGeo = new THREE.BoxGeometry(1.2, 1.6, 0.1);
    const winMat = new THREE.MeshStandardMaterial({
      color: windowColor,
      roughness: 0.2,
      metalness: 0.8,
      emissive: windowColor,
      emissiveIntensity: 0.25,
    });

    const rows = Math.floor(h / 3);
    const cols = Math.floor(w / 3);
    for (let r = 1; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const win = new THREE.Mesh(winGeo, winMat);
        win.position.set((c - (cols - 1) / 2) * 2.8, r * 2.8 + 1, d / 2 + 0.06);
        group.add(win);
      }
    }

    // Parapeto da cobertura
    const parapetGeo = new THREE.BoxGeometry(w + 0.4, 0.6, d + 0.4);
    const parapetMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
    const parapet = new THREE.Mesh(parapetGeo, parapetMat);
    parapet.position.y = h + 0.3;
    group.add(parapet);

    return group;
  }

  private createStreetFurniture() {
    // 1. Árvores urbanas
    const treePositions = [
      [-10, 0, 7.2],
      [10, 0, 7.2],
      [-28, 0, 7.2],
      [28, 0, 7.2],
      [-5, 0, 22],
      [22, 0, 22],
    ];
    for (const [x, y, z] of treePositions) {
      const tree = this.createTree();
      tree.position.set(x, y, z);
      this.cityGroup.add(tree);
    }

    // 2. Postes de iluminação pública com luminárias
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.3 });
    const lampHeadMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

    const lampPositions = [
      [8, 0, 7.2],
      [-16, 0, 7.2],
      [26, 0, 7.2],
    ];

    for (const [lx, ly, lz] of lampPositions) {
      const lampGroup = new THREE.Group();
      // Poste vertical
      const poleGeo = new THREE.CylinderGeometry(0.12, 0.16, 6, 8);
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.y = 3;
      lampGroup.add(pole);

      // Braço horizontal
      const armGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.8, 8);
      const arm = new THREE.Mesh(armGeo, poleMat);
      arm.rotation.z = Math.PI / 2;
      arm.position.set(0.7, 5.8, 0);
      lampGroup.add(arm);

      // Cúpula da lâmpada
      const headGeo = new THREE.ConeGeometry(0.35, 0.4, 8);
      const head = new THREE.Mesh(headGeo, lampHeadMat);
      head.position.set(1.5, 5.6, 0);
      lampGroup.add(head);

      lampGroup.position.set(lx, ly, lz);
      this.cityGroup.add(lampGroup);
    }

    // 3. Hidrante vermelho na calçada
    const hydrantGroup = new THREE.Group();
    const hydrantMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.6, roughness: 0.4 });
    const hydrantBody = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.9, 8), hydrantMat);
    hydrantBody.position.y = 0.45;
    hydrantGroup.add(hydrantBody);
    const hydrantTop = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), hydrantMat);
    hydrantTop.position.y = 0.9;
    hydrantGroup.add(hydrantTop);
    hydrantGroup.position.set(4, 0.1, 7.3);
    this.cityGroup.add(hydrantGroup);
  }

  private createTree(): THREE.Group {
    const group = new THREE.Group();
    // Tronco cônico
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.35, 3.2, 7), trunkMat);
    trunk.position.y = 1.6;
    trunk.castShadow = !isSoftwareGl;
    group.add(trunk);

    // Copa esférica multi-camada
    const leavesMat = new THREE.MeshStandardMaterial({
      color: 0x166534,
      roughness: 0.85,
      metalness: 0.05,
    });
    const canopy1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.6, 1), leavesMat);
    canopy1.position.y = 3.6;
    canopy1.castShadow = !isSoftwareGl;
    group.add(canopy1);

    const canopy2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.2, 1), leavesMat);
    canopy2.position.set(0.3, 4.5, -0.2);
    canopy2.castShadow = !isSoftwareGl;
    group.add(canopy2);

    return group;
  }

  // --- Construção e Atualização 3D do Imóvel do Jogador ---
  public buildProperty() {
    // Limpar geometrias antigas do imóvel
    while (this.propertyGroup.children.length > 0) {
      const child = this.propertyGroup.children[0];
      this.propertyGroup.remove(child);
    }
    // Re-adicionar luzes internas e grupos filhos essenciais
    if (this.interiorLight) this.propertyGroup.add(this.interiorLight);
    if (this.sparkLight) this.propertyGroup.add(this.sparkLight);
    this.propertyGroup.add(this.specializedPropsGroup);
    this.propertyGroup.add(this.debrisGroup);

    const hasCleaning = this.completedActions.includes('fazer_limpeza');
    const hasRubbleCleared = this.completedActions.includes('retirar_entulho');
    const hasWallsRepaired = this.completedActions.includes('reparar_paredes');
    const hasFloorRestored = this.completedActions.includes('restaurar_piso');
    const hasElectricity = this.completedActions.includes('consertar_eletricidade');
    const hasDoorsWindows = this.completedActions.includes('trocar_portas_janelas');
    const hasPaint = this.completedActions.includes('pintar_imovel');
    const hasFacade = this.completedActions.includes('restaurar_fachada');

    // Dimensões do imóvel do jogador: 14m x 5.2m x 10m
    const w = 14;
    const h = 5.2;
    const d = 10;

    // 1. Piso Interior
    const floorMat = new THREE.MeshStandardMaterial({
      color: hasFloorRestored ? 0xe2e8f0 : hasCleaning ? 0x64748b : 0x334155,
      roughness: hasFloorRestored ? 0.2 : 0.85,
      metalness: hasFloorRestored ? 0.3 : 0.1,
    });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(w - 0.4, 0.2, d - 0.4), floorMat);
    floor.position.set(0, 0.1, 0);
    floor.receiveShadow = !isSoftwareGl;
    this.propertyGroup.add(floor);

    // 2. Paredes do Imóvel (Paredes Traseira, Esquerda, Direita e Teto)
    const wallColor = hasPaint ? 0xf8fafc : hasWallsRepaired ? 0x94a3b8 : 0x78350f; // Tijolo escuro vs Pintura nobre
    const wallMat = new THREE.MeshStandardMaterial({
      color: wallColor,
      roughness: hasPaint ? 0.5 : 0.9,
      metalness: hasPaint ? 0.1 : 0.05,
    });

    // Parede Traseira
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.4), wallMat);
    backWall.position.set(0, h / 2, -d / 2);
    backWall.castShadow = !isSoftwareGl;
    backWall.receiveShadow = !isSoftwareGl;
    this.propertyGroup.add(backWall);

    // Parede Esquerda
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, h, d), wallMat);
    leftWall.position.set(-w / 2, h / 2, 0);
    leftWall.castShadow = !isSoftwareGl;
    leftWall.receiveShadow = !isSoftwareGl;
    this.propertyGroup.add(leftWall);

    // Parede Direita
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, h, d), wallMat);
    rightWall.position.set(w / 2, h / 2, 0);
    rightWall.castShadow = !isSoftwareGl;
    rightWall.receiveShadow = !isSoftwareGl;
    this.propertyGroup.add(rightWall);

    // Teto / Cobertura
    const roofMat = new THREE.MeshStandardMaterial({
      color: hasWallsRepaired ? 0x1e293b : 0x451a03,
      roughness: 0.8,
    });
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.4, d + 0.6), roofMat);
    roof.position.set(0, h + 0.2, 0);
    roof.castShadow = !isSoftwareGl;
    this.propertyGroup.add(roof);

    // Parapeto arquitetônico no telhado
    if (hasWallsRepaired || hasFacade) {
      const parapet = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.8, 0.8, d + 0.8),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 })
      );
      parapet.position.set(0, h + 0.6, 0);
      this.propertyGroup.add(parapet);

      // Unidade de ar condicionado industrial no teto
      const hvac = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 1.2, 2.2),
        new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.7, roughness: 0.4 })
      );
      hvac.position.set(-3, h + 1.2, -1.5);
      this.propertyGroup.add(hvac);
    }

    // 3. Fachada Frontal (Vitrine, Portas e Paredes Laterais da Fachada)
    if (hasDoorsWindows) {
      // Pilares laterais modernos
      const pillarMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.6 });
      const pLeft = new THREE.Mesh(new THREE.BoxGeometry(2.5, h, 0.4), pillarMat);
      pLeft.position.set(-w / 2 + 1.25, h / 2, d / 2);
      this.propertyGroup.add(pLeft);

      const pRight = new THREE.Mesh(new THREE.BoxGeometry(2.5, h, 0.4), pillarMat);
      pRight.position.set(w / 2 - 1.25, h / 2, d / 2);
      this.propertyGroup.add(pRight);

      // Vidro panorâmico espelhado / translúcido
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0x93c5fd,
        metalness: 0.1,
        roughness: 0.05,
        transmission: isSoftwareGl ? 0 : 0.8,
        transparent: true,
        opacity: isSoftwareGl ? 0.4 : 0.85,
        ior: 1.5,
      });

      // Vitrine Esquerda
      const windowLeft = new THREE.Mesh(new THREE.BoxGeometry(3.5, 3.2, 0.1), glassMat);
      windowLeft.position.set(-3.2, 2.2, d / 2);
      this.propertyGroup.add(windowLeft);

      // Vitrine Direita
      const windowRight = new THREE.Mesh(new THREE.BoxGeometry(3.5, 3.2, 0.1), glassMat);
      windowRight.position.set(3.2, 2.2, d / 2);
      this.propertyGroup.add(windowRight);

      // Porta de entrada de vidro com moldura de alumínio
      const doorFrame = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 3.4, 0.15),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8, roughness: 0.3 })
      );
      doorFrame.position.set(0, 1.8, d / 2);
      this.propertyGroup.add(doorFrame);
    } else {
      // Estado Abandonado / Inicial: Madeira tapumada e tijolos quebrados
      const woodPlankMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
      for (let i = 0; i < 7; i++) {
        const plank = new THREE.Mesh(new THREE.BoxGeometry(11, 0.45, 0.1), woodPlankMat);
        plank.position.set(0, 0.8 + i * 0.6, d / 2 + (Math.random() - 0.5) * 0.05);
        plank.rotation.z = (Math.random() - 0.5) * 0.04;
        this.propertyGroup.add(plank);
      }
    }

    // 4. Fachada Comercial, Letreiro Neon e Toldo (Stage 5 ou restaurar_fachada)
    if (hasFacade || this.currentStage >= 5) {
      // Toldo de tecido listrado em balanço
      const awning = this.createAwning(w - 1, 2.2);
      awning.position.set(0, 4.1, d / 2 + 1.1);
      this.propertyGroup.add(awning);

      // Grande Letreiro Luminoso da Empresa no topo
      this.createSignboard(w - 2, 1.4, d / 2 + 0.3, h + 0.3);

      // Vasos de plantas decorativos na entrada
      const planterMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
      const foliageMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.9 });

      for (const px of [-4.5, 4.5]) {
        const planter = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.7, 0.8), planterMat);
        planter.position.set(px, 0.45, d / 2 + 0.6);
        this.propertyGroup.add(planter);

        const shrub = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 8), foliageMat);
        shrub.position.set(px, 1.0, d / 2 + 0.6);
        this.propertyGroup.add(shrub);
      }
    }

    // 5. Entulhos e Lixo (se não foram retirados)
    if (!hasRubbleCleared) {
      this.buildDebrisPiles();
    } else {
      while (this.debrisGroup.children.length > 0) {
        this.debrisGroup.remove(this.debrisGroup.children[0]);
      }
    }

    // 6. Atualizar iluminação do imóvel
    if (this.interiorLight) {
      this.interiorLight.intensity = hasElectricity ? 2.5 : 0;
    }
    if (this.sparkLight) {
      this.sparkLight.intensity = !hasElectricity ? 1.5 : 0;
    }

    // 7. Equipamentos e Props Especializados do Segmento
    this.buildSpecializedProps();

    // 8. Hitbox invisível para raycasting de clique no imóvel
    const hitGeo = new THREE.BoxGeometry(w + 1, h + 2, d + 2);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    this.propertyHitMesh = new THREE.Mesh(hitGeo, hitMat);
    this.propertyHitMesh.position.set(0, h / 2, 0);
    this.propertyGroup.add(this.propertyHitMesh);
  }

  // --- Toldo Listrado em Balanço ---
  private createAwning(width: number, projection: number): THREE.Group {
    const group = new THREE.Group();
    const canvasTexture = this.generateAwningCanvasTexture();

    const awningMat = new THREE.MeshStandardMaterial({
      map: canvasTexture,
      roughness: 0.8,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });

    const awningGeo = new THREE.PlaneGeometry(width, projection);
    const awningMesh = new THREE.Mesh(awningGeo, awningMat);
    awningMesh.rotation.x = Math.PI / 4; // Inclinado 45 graus
    group.add(awningMesh);

    return group;
  }

  private generateAwningCanvasTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    const stripeWidth = 32;

    for (let i = 0; i < 256; i += stripeWidth * 2) {
      ctx.fillStyle = '#0284c7'; // Azul vibrante
      ctx.fillRect(i, 0, stripeWidth, 256);
      ctx.fillStyle = '#ffffff'; // Branco
      ctx.fillRect(i + stripeWidth, 0, stripeWidth, 256);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // --- Letreiro Luminoso da Fachada ---
  private createSignboard(w: number, h: number, z: number, y: number) {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    // Fundo escuro elegante com moldura neon
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, 1024, 256);

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, 1004, 236);

    // Texto da empresa
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 74px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.businessName.toUpperCase(), 512, 128);

    this.signboardCanvasTexture = new THREE.CanvasTexture(canvas);
    this.signboardCanvasTexture.colorSpace = THREE.SRGBColorSpace;

    const signMat = new THREE.MeshStandardMaterial({
      map: this.signboardCanvasTexture,
      roughness: 0.3,
      metalness: 0.7,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.45,
    });

    const signGeo = new THREE.BoxGeometry(w, h, 0.25);
    this.signageMesh = new THREE.Mesh(signGeo, signMat);
    this.signageMesh.position.set(0, y, z);
    this.propertyGroup.add(this.signageMesh);
  }

  // --- Pilhas de Entulho 3D (Estágio Abandonado) ---
  private buildDebrisPiles() {
    while (this.debrisGroup.children.length > 0) {
      this.debrisGroup.remove(this.debrisGroup.children[0]);
    }

    const brickMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.9 });
    const trashMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });

    // Pilha 1: Frente direita
    for (let i = 0; i < 9; i++) {
      const brick = new THREE.Mesh(
        new THREE.BoxGeometry(0.8 + Math.random() * 0.4, 0.4, 0.5 + Math.random() * 0.3),
        brickMat
      );
      brick.position.set(3 + (Math.random() - 0.5) * 2, 0.2 + i * 0.15, 3 + (Math.random() - 0.5) * 2);
      brick.rotation.set(Math.random(), Math.random(), Math.random());
      this.debrisGroup.add(brick);
    }

    // Pilha 2: Saco de entulho e pallets quebrados à esquerda
    const bag = new THREE.Mesh(new THREE.DodecahedronGeometry(0.7, 1), trashMat);
    bag.position.set(-4, 0.6, 2.5);
    this.debrisGroup.add(bag);
  }

  // --- Props Especializados dos 10 Negócios ---
  private buildSpecializedProps() {
    while (this.specializedPropsGroup.children.length > 0) {
      this.specializedPropsGroup.remove(this.specializedPropsGroup.children[0]);
    }

    // Apenas renderiza equipamentos se o estágio ou reforma permitir
    if (this.currentStage < 4 && this.specializedActionsCompleted.length === 0) return;

    const entId = this.chosenEnterpriseId;

    if (entId === 'grafica') {
      // Impressora industrial offset digital
      const printer = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(4.2, 1.8, 1.8),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 })
      );
      body.position.set(-2, 1.0, 0);
      printer.add(body);

      // Painel de controle touch
      const screen = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 0.5, 0.1),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      );
      screen.position.set(-1.2, 2.0, 0.8);
      printer.add(screen);
      this.specializedPropsGroup.add(printer);
    } else if (entId === 'padaria') {
      // Forno de pedra e vitrine de pães
      const oven = new THREE.Mesh(
        new THREE.BoxGeometry(3.0, 3.2, 2.5),
        new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 })
      );
      oven.position.set(-3.5, 1.6, -2);
      this.specializedPropsGroup.add(oven);

      // Balcão vitrine com iluminação quente
      const counter = new THREE.Mesh(
        new THREE.BoxGeometry(4.0, 1.2, 1.2),
        new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.2, metalness: 0.8 })
      );
      counter.position.set(1.5, 0.7, 1.5);
      this.specializedPropsGroup.add(counter);
    } else if (entId === 'oficina') {
      // Elevador hidráulico automotivo vermelho
      const lift = new THREE.Group();
      const colMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.8, roughness: 0.2 });
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.5, 0.4), colMat);
      c1.position.set(-2.5, 2.25, 0);
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.5, 0.4), colMat);
      c2.position.set(2.5, 2.25, 0);
      lift.add(c1);
      lift.add(c2);
      this.specializedPropsGroup.add(lift);
    } else if (entId === 'assistencia') {
      // Bancada de eletrônica azul com microscópio
      const bench = new THREE.Mesh(
        new THREE.BoxGeometry(3.5, 1.1, 1.6),
        new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.5, roughness: 0.4 })
      );
      bench.position.set(0, 0.65, 0);
      this.specializedPropsGroup.add(bench);
    } else if (entId === 'estudio') {
      // Fundo infinito e tripé fotográfico
      const tripod = new THREE.Mesh(
        new THREE.ConeGeometry(0.6, 2.2, 4),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.9 })
      );
      tripod.position.set(2, 1.1, 2);
      this.specializedPropsGroup.add(tripod);
    } else if (entId === 'roupas') {
      // Araras de roupas cromadas e manequins
      const rack = new THREE.Mesh(
        new THREE.BoxGeometry(3.5, 2.0, 0.8),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.1 })
      );
      rack.position.set(-2, 1.0, 1.2);
      this.specializedPropsGroup.add(rack);
    } else {
      // Mobiliário corporativo / comercial genérico elegante
      const desk = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 1.0, 1.4),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.4, roughness: 0.5 })
      );
      desk.position.set(0, 0.6, 0);
      this.specializedPropsGroup.add(desk);
    }
  }

  // --- Frota Urbana de Veículos 3D ---
  private initCars() {
    const carColors = [0xdc2626, 0x2563eb, 0xfacc15, 0xf8fafc, 0x16a34a, 0x7c3aed];

    // Carros na Avenida Principal (Lanes East e West)
    for (let i = 0; i < 5; i++) {
      const isEast = i % 2 === 0;
      const color = carColors[i % carColors.length];
      const carGroup = this.createCarMesh(color);
      const laneZ = isEast ? 12 : 16;
      const startX = -50 + i * 24;

      carGroup.position.set(startX, 0, laneZ);
      if (!isEast) carGroup.rotation.y = Math.PI;

      this.carsGroup.add(carGroup);
      this.cars.push({
        group: carGroup,
        wheels: (carGroup.userData.wheels as THREE.Mesh[]) || [],
        lane: isEast ? 'east' : 'west',
        speed: (isEast ? 1 : -1) * (14 + Math.random() * 6),
      });
    }
  }

  private createCarMesh(bodyColor: number): THREE.Group {
    const car = new THREE.Group();

    // 1. Chassi / Corpo inferior
    const bodyMat = new THREE.MeshStandardMaterial({
      color: bodyColor,
      metalness: 0.85,
      roughness: 0.25,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.8, 1.8), bodyMat);
    body.position.y = 0.65;
    body.castShadow = !isSoftwareGl;
    car.add(body);

    // 2. Cabine com vidros fumê
    const cabinMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.9,
      roughness: 0.1,
    });
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.75, 1.6), cabinMat);
    cabin.position.set(-0.2, 1.4, 0);
    cabin.castShadow = !isSoftwareGl;
    car.add(cabin);

    // 3. Faróis dianteiros e lanternas traseiras
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const headlightR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.2, 0.35), lightMat);
    headlightR.position.set(2.1, 0.65, 0.6);
    car.add(headlightR);

    const headlightL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.2, 0.35), lightMat);
    headlightL.position.set(2.1, 0.65, -0.6);
    car.add(headlightL);

    // 4. Rodas cilíndricas giratórias
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
    const wheels: THREE.Mesh[] = [];
    const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.3, 12);
    wheelGeo.rotateZ(Math.PI / 2);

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

  // --- Pedestres 3D Caminhando ---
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
        speed: 1.8 + Math.random() * 0.8,
      });
    }
  }

  private createPedestrianMesh(shirtColor: number): THREE.Group {
    const group = new THREE.Group();
    // Tronco
    const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.8 });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.3), shirtMat);
    torso.position.y = 1.15;
    group.add(torso);

    // Cabeça
    const headMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.6 });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), headMat);
    head.position.y = 1.7;
    group.add(head);

    // Pernas
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });
    const legGeo = new THREE.BoxGeometry(0.18, 0.7, 0.2);
    const legL = new THREE.Mesh(legGeo, pantsMat);
    legL.position.set(-0.14, 0.45, 0);
    group.add(legL);

    const legR = new THREE.Mesh(legGeo, pantsMat);
    legR.position.set(0.14, 0.45, 0);
    group.add(legR);

    group.userData.legs = [legL, legR];
    return group;
  }

  // --- Interatividade de Pointer / Raycasting ---
  private handlePointerMove = (e: MouseEvent) => {
    const rect = this.canvas.getBoundingClientRect();
    this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.mouse, this.camera);
    if (this.propertyHitMesh) {
      const intersects = this.raycaster.intersectObject(this.propertyHitMesh, false);
      const isHit = intersects.length > 0;
      if (isHit !== this.isHoveredOnProperty) {
        this.isHoveredOnProperty = isHit;
        this.canvas.style.cursor = isHit ? 'pointer' : 'default';
      }
    }
  };

  public handleClick(screenX: number, screenY: number) {
    const rect = this.canvas.getBoundingClientRect();
    this.mouse.x = ((screenX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((screenY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.mouse, this.camera);
    if (this.propertyHitMesh) {
      const intersects = this.raycaster.intersectObject(this.propertyHitMesh, false);
      if (intersects.length > 0) {
        if (this.onPropertyClick) {
          this.onPropertyClick();
        }
      }
    }
  }

  // --- Câmera e Presets de Vista 3D ---
  public centerOnProperty() {
    this.setCameraPreset('isometric');
  }

  public setZoom(delta: number) {
    // Aproximar ou afastar na direção do vetor da câmera
    const dir = new THREE.Vector3().subVectors(this.camera.position, this.controls.target).normalize();
    const currentDist = this.camera.position.distanceTo(this.controls.target);
    const newDist = Math.max(7, Math.min(65, currentDist - delta * 12));
    this.camera.position.copy(this.controls.target).addScaledVector(dir, newDist);
    this.controls.update();
  }

  public pan(dx: number, dy: number) {
    // Pan lateral com base na orientação da câmera
    const factor = 0.04;
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    right.y = 0;
    right.normalize();

    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    forward.y = 0;
    forward.normalize();

    this.controls.target.addScaledVector(right, -dx * factor);
    this.controls.target.addScaledVector(forward, dy * factor);
    this.camera.position.addScaledVector(right, -dx * factor);
    this.camera.position.addScaledVector(forward, dy * factor);
    this.controls.update();
  }

  public setCameraPreset(preset: 'isometric' | 'front' | 'top') {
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

  // --- Loop de Renderização e Animação ---
  public start() {
    if (this.animationFrameId !== null) return;

    const animate = () => {
      const delta = this.clock.getDelta();
      const time = this.clock.getElapsedTime();

      // 1. Suavização de Transição de Câmera
      if (this.isTransitioningCamera) {
        this.camera.position.lerp(this.desiredCameraPos, delta * 3.5);
        this.controls.target.lerp(this.cameraTarget, delta * 3.5);
        if (this.camera.position.distanceTo(this.desiredCameraPos) < 0.2) {
          this.isTransitioningCamera = false;
        }
      }

      this.controls.update();

      // 2. Animação de Faísca Elétrica (quando sem eletricidade)
      if (this.sparkLight && !this.completedActions.includes('consertar_eletricidade')) {
        this.sparkLight.intensity = Math.random() > 0.88 ? 2.5 : 0;
      }

      // 3. Leve destaque de elevação/respiração quando sob o mouse
      if (this.isHoveredOnProperty) {
        this.propertyGroup.position.y = THREE.MathUtils.damp(this.propertyGroup.position.y, 0.15, 6, delta);
      } else {
        this.propertyGroup.position.y = THREE.MathUtils.damp(this.propertyGroup.position.y, 0.0, 6, delta);
      }

      // 4. Animação dos Carros 3D
      for (const car of this.cars) {
        car.group.position.x += car.speed * delta;
        // Girar rodas em torno do eixo X local
        for (const wheel of car.wheels) {
          wheel.rotation.x += car.speed * delta * 2.5;
        }
        // Retornar ao início da pista
        if (car.speed > 0 && car.group.position.x > 58) {
          car.group.position.x = -58;
        } else if (car.speed < 0 && car.group.position.x < -58) {
          car.group.position.x = 58;
        }
      }

      // 5. Animação dos Pedestres 3D
      for (const ped of this.pedestrians) {
        ped.group.position.x += ped.direction * ped.speed * delta;
        // Movimento de balanço das pernas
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

      // 6. Renderizar frame
      this.renderer.render(this.scene, this.camera);

      this.animationFrameId = requestAnimationFrame(animate);
    };

    this.animationFrameId = requestAnimationFrame(animate);
  }

  public stop() {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }

  public resize(width: number, height: number) {
    this.camera.aspect = width / (height || 1);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  public dispose() {
    this.stop();
    this.canvas.removeEventListener('mousemove', this.handlePointerMove);
    this.controls.dispose();
    this.renderer.dispose();
  }
}
