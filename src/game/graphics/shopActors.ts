/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { CustomerOrder, StaffRole } from '../../types/game';
import { STAFF_ROSTER } from '../constants';
import { GraphicsResourcePool } from './materialPool';
import { createDetailedPedestrian } from './worldModels';

export interface QueuedCustomerActor {
  orderId: string;
  order: CustomerOrder;
  group: THREE.Group;
  legs: THREE.Object3D[];
  arms: THREE.Object3D[];
  bubbleSprite: THREE.Sprite;
  hitMesh: THREE.Mesh;
  queueSlot: number; // -1 when leaving
  waypoints: Array<{ x: number; z: number }>;
  state: 'entering' | 'queued' | 'leaving';
  speed: number;
  facingYaw: number;
  bobPhase: number;
}

interface EmployeeTaskStop {
  x: number;
  z: number;
  faceYaw: number;
  duration: number;
  taskLabel: string;
  carryPropDuringWalk: boolean;
  workGesture: 'counter' | 'inspect' | 'clipboard' | 'restock';
}

export interface HiredEmployeeActor {
  id: string;
  fullName: string;
  displayName: string;
  role: StaffRole;
  roleLabel: string;
  accentCss: string;
  group: THREE.Group;
  legs: THREE.Object3D[];
  arms: THREE.Object3D[];
  carryBoxMesh: THREE.Mesh | null;
  clipboardMesh: THREE.Mesh | null;
  hitMesh: THREE.Mesh;
  labelSprite: THREE.Sprite;
  currentSubtitle: string;
  tasks: EmployeeTaskStop[];
  taskIndex: number;
  state: 'entering' | 'walking' | 'working';
  waypoints: Array<{ x: number; z: number }>;
  workTimer: number;
  speed: number;
  facingYaw: number;
  workOffset: number;
  isLeaving: boolean;
}

export interface ShopActorsUpdateOptions {
  allowAutoServe?: boolean;
  timeScale?: number;
  cameraQuaternion?: THREE.Quaternion;
  onStaffCompleteOrder?: (orderId: string, staffName: string, staffScore: number) => void;
}

/**
 * Posições organizadas da fila dentro da loja, voltadas para o Balcão de Operações (x: 4.5, z: 2.2)
 */
export const CUSTOMER_QUEUE_SLOTS: ReadonlyArray<{ x: number; z: number; faceYaw: number }> = [
  { x: 2.35, z: 2.2, faceYaw: Math.PI / 2 }, // Slot 0: frente do balcão
  { x: 1.0, z: 2.2, faceYaw: Math.PI / 2 }, // Slot 1
  { x: -0.35, z: 2.2, faceYaw: Math.PI / 2 }, // Slot 2
  { x: -0.35, z: 3.35, faceYaw: 0 }, // Slot 3
];

const SHIRT_PALETTE = [0x0ea5e9, 0xf43f5e, 0x8b5cf6, 0x10b981, 0xf97316, 0xec4899];
const SKIN_PALETTE = [0xe6b58a, 0xc68652, 0xf3cfb6, 0x8d5524];
const HAIR_PALETTE = [0x1c1411, 0x451a03, 0x0f172a, 0x713f12];

function normalizeAngleDelta(from: number, to: number): number {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function hashOrderId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function createFloatingBadgeSprite(
  title: string,
  subtitle: string,
  accentCss: string,
  isPrimary: boolean
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 384, 128);

    const r = 22;
    ctx.fillStyle = isPrimary ? 'rgba(6, 78, 59, 0.94)' : 'rgba(15, 23, 42, 0.92)';
    ctx.strokeStyle = accentCss;
    ctx.lineWidth = isPrimary ? 6 : 4;
    ctx.beginPath();
    ctx.roundRect(10, 10, 364, 96, r);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isPrimary ? 'rgba(6, 78, 59, 0.94)' : 'rgba(15, 23, 42, 0.92)';
    ctx.beginPath();
    ctx.moveTo(176, 106);
    ctx.lineTo(192, 124);
    ctx.lineTo(208, 106);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title.slice(0, 24), 192, 44);

    ctx.fillStyle = accentCss;
    ctx.font = 'bold 21px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(subtitle.slice(0, 28), 192, 80);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.9, 0.64, 1);
  return sprite;
}

function disposeSprite(sprite: THREE.Sprite) {
  const mat = sprite.material as THREE.SpriteMaterial;
  mat.map?.dispose();
  mat.dispose();
}

function getTasksForEmployee(id: string): EmployeeTaskStop[] {
  switch (id) {
    case 'staff_balconista_1':
      return [
        {
          x: 4.1,
          z: 1.15,
          faceYaw: -0.35,
          duration: 5.5,
          taskLabel: 'Operando caixa',
          carryPropDuringWalk: false,
          workGesture: 'counter',
        },
        {
          x: 5.05,
          z: 1.15,
          faceYaw: 0,
          duration: 4.0,
          taskLabel: 'Organizando entregas',
          carryPropDuringWalk: false,
          workGesture: 'counter',
        },
        {
          x: 3.25,
          z: 1.15,
          faceYaw: -0.7,
          duration: 4.5,
          taskLabel: 'Recepcionando fila',
          carryPropDuringWalk: false,
          workGesture: 'clipboard',
        },
      ];
    case 'staff_balconista_2':
      return [
        {
          x: 5.4,
          z: 1.15,
          faceYaw: -0.25,
          duration: 5.0,
          taskLabel: 'Conferindo pedidos',
          carryPropDuringWalk: false,
          workGesture: 'clipboard',
        },
        {
          x: 1.65,
          z: 3.65,
          faceYaw: -0.45,
          duration: 4.2,
          taskLabel: 'Acolhendo clientes',
          carryPropDuringWalk: false,
          workGesture: 'clipboard',
        },
        {
          x: 2.75,
          z: 0.9,
          faceYaw: 0.25,
          duration: 4.0,
          taskLabel: 'Agilizando balcão',
          carryPropDuringWalk: false,
          workGesture: 'counter',
        },
      ];
    case 'staff_auxiliar_1':
      return [
        {
          x: -4.2,
          z: -1.35,
          faceYaw: Math.PI,
          duration: 4.0,
          taskLabel: 'Separando insumos',
          carryPropDuringWalk: false,
          workGesture: 'restock',
        },
        {
          x: 3.55,
          z: 0.85,
          faceYaw: 0,
          duration: 3.6,
          taskLabel: 'Abastecendo balcão',
          carryPropDuringWalk: true,
          workGesture: 'restock',
        },
        {
          x: 1.7,
          z: -2.7,
          faceYaw: Math.PI,
          duration: 3.8,
          taskLabel: 'Organizando estoque',
          carryPropDuringWalk: false,
          workGesture: 'inspect',
        },
      ];
    case 'staff_auxiliar_2':
      return [
        {
          x: -2.9,
          z: 1.25,
          faceYaw: -Math.PI / 2,
          duration: 4.5,
          taskLabel: 'Checando equipamentos',
          carryPropDuringWalk: false,
          workGesture: 'inspect',
        },
        {
          x: -3.2,
          z: -1.5,
          faceYaw: -Math.PI / 2,
          duration: 3.8,
          taskLabel: 'Calibrando bancada',
          carryPropDuringWalk: false,
          workGesture: 'inspect',
        },
        {
          x: 3.45,
          z: -2.1,
          faceYaw: 2.35,
          duration: 3.6,
          taskLabel: 'Conferindo fichas',
          carryPropDuringWalk: true,
          workGesture: 'clipboard',
        },
        {
          x: 5.0,
          z: 0.75,
          faceYaw: 0,
          duration: 3.4,
          taskLabel: 'Entregando peças',
          carryPropDuringWalk: true,
          workGesture: 'restock',
        },
      ];
    case 'emp_ajudante':
      return [
        {
          x: 5.6,
          z: 3.45,
          faceYaw: -Math.PI / 2,
          duration: 4.5,
          taskLabel: 'Apoio operacional',
          carryPropDuringWalk: false,
          workGesture: 'counter',
        },
        {
          x: 3.6,
          z: 3.55,
          faceYaw: Math.PI,
          duration: 4.0,
          taskLabel: 'Organizando salão',
          carryPropDuringWalk: true,
          workGesture: 'restock',
        },
      ];
    default:
      return [
        {
          x: -2.2,
          z: -0.25,
          faceYaw: -Math.PI / 2,
          duration: 5.0,
          taskLabel: 'Produção técnica',
          carryPropDuringWalk: false,
          workGesture: 'inspect',
        },
        {
          x: -3.4,
          z: -1.4,
          faceYaw: Math.PI,
          duration: 4.0,
          taskLabel: 'Acabamento fino',
          carryPropDuringWalk: false,
          workGesture: 'inspect',
        },
      ];
  }
}

/**
 * Gerencia clientes 3D reais entrando pela porta da loja e fazendo fila no balcão
 * (conectados aos pedidos reais `activeOrders`) e balconistas/auxiliares contratados
 * trabalhando ativamente na loja 3D durante o expediente.
 */
export class ShopActorsManager {
  public readonly root: THREE.Group;
  private readonly customersGroup: THREE.Group;
  private readonly employeesGroup: THREE.Group;
  private readonly activeRingMesh: THREE.Mesh;
  private readonly serviceBarGroup: THREE.Group;
  private readonly serviceBarFill: THREE.Mesh;

  private customers = new Map<string, QueuedCustomerActor>();
  private leavingCustomers: QueuedCustomerActor[] = [];
  private employees = new Map<string, HiredEmployeeActor>();
  private leavingEmployees: HiredEmployeeActor[] = [];
  private hasSyncedEmployeesOnce = false;
  private isWorkdayEnd = false;
  private isShopOpen = false;
  private autoServeByStaff = true;
  private staffSpeedMultiplier = 1;
  private activeServeOrderId: string | null = null;
  private activeServeProgress = 0;
  private serviceCooldown = 0;

  constructor(private readonly pool: GraphicsResourcePool) {
    this.root = new THREE.Group();
    this.root.name = 'ShopActorsManager';

    this.customersGroup = new THREE.Group();
    this.employeesGroup = new THREE.Group();
    this.root.add(this.customersGroup);
    this.root.add(this.employeesGroup);

    // Anel luminoso sob o cliente na frente da fila
    const ringGeo = this.pool.getGeometry('customer_active_ring', () => new THREE.RingGeometry(0.42, 0.56, 24));
    const ringMat = this.pool.getBasicMaterial('customer_active_ring_mat', {
      color: 0x34d399,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    this.activeRingMesh = new THREE.Mesh(ringGeo, ringMat);
    this.activeRingMesh.rotation.x = -Math.PI / 2;
    this.activeRingMesh.position.set(CUSTOMER_QUEUE_SLOTS[0].x, 0.24, CUSTOMER_QUEUE_SLOTS[0].z);
    this.activeRingMesh.visible = false;
    this.root.add(this.activeRingMesh);

    // Barra de progresso 3D sobre o balconista em atendimento ativo
    this.serviceBarGroup = new THREE.Group();
    const barBg = new THREE.Mesh(
      this.pool.getGeometry('staff_bar_bg_geo', () => new THREE.PlaneGeometry(1.18, 0.16)),
      this.pool.getBasicMaterial('staff_bar_bg_mat', {
        color: 0x0f172a,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
      })
    );
    const barBorder = new THREE.Mesh(
      this.pool.getGeometry('staff_bar_border_geo', () => new THREE.PlaneGeometry(1.24, 0.22)),
      this.pool.getBasicMaterial('staff_bar_border_mat', {
        color: 0x34d399,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
      })
    );
    barBorder.position.z = -0.005;
    this.serviceBarFill = new THREE.Mesh(
      this.pool.getGeometry('staff_bar_fill_geo', () => {
        const g = new THREE.PlaneGeometry(1.1, 0.1);
        g.translate(0.55, 0, 0); // Pivô à esquerda para crescer via scale.x
        return g;
      }),
      this.pool.getBasicMaterial('staff_bar_fill_mat', {
        color: 0x34d399,
        side: THREE.DoubleSide,
      })
    );
    this.serviceBarFill.position.set(-0.55, 0, 0.006);
    this.serviceBarFill.scale.x = 0.01;
    this.serviceBarGroup.add(barBorder, barBg, this.serviceBarFill);
    this.serviceBarGroup.visible = false;
    this.root.add(this.serviceBarGroup);
  }

  public syncOrdersAndStaff(params: {
    isShopOpen: boolean;
    activeOrders: CustomerOrder[];
    purchasedUpgrades: string[];
    hiredStaff?: string[];
    themeHex: number;
    shadowsEnabled: boolean;
    isWorkdayEnd?: boolean;
    autoServeByStaff?: boolean;
    staffSpeedMultiplier?: number;
  }): void {
    const {
      isShopOpen,
      activeOrders,
      purchasedUpgrades,
      hiredStaff = [],
      themeHex,
      shadowsEnabled,
      isWorkdayEnd = false,
      autoServeByStaff = true,
      staffSpeedMultiplier = 1,
    } = params;
    this.isShopOpen = isShopOpen;
    this.isWorkdayEnd = isWorkdayEnd;
    this.autoServeByStaff = autoServeByStaff;
    this.staffSpeedMultiplier = Math.max(1, staffSpeedMultiplier);

    // 1. Sincronizar Balconistas, Auxiliares e Funcionários 3D Contratados
    this.syncEmployees(hiredStaff, purchasedUpgrades, themeHex, shadowsEnabled);

    // 2. Sincronizar Clientes na Fila (somente quando loja está aberta)
    const visibleOrders = isShopOpen ? activeOrders.slice(0, CUSTOMER_QUEUE_SLOTS.length) : [];
    const wantedIds = new Set(visibleOrders.map((o) => o.id));

    for (const [id, actor] of this.customers.entries()) {
      if (!wantedIds.has(id)) {
        actor.state = 'leaving';
        actor.queueSlot = -1;
        actor.bubbleSprite.visible = false;
        actor.waypoints = [
          { x: 0, z: 3.1 },
          { x: 0, z: 6.8 },
          { x: 16, z: 6.8 },
        ];
        this.leavingCustomers.push(actor);
        this.customers.delete(id);
      }
    }

    visibleOrders.forEach((order, slotIdx) => {
      const existing = this.customers.get(order.id);
      const slot = CUSTOMER_QUEUE_SLOTS[slotIdx];

      if (existing) {
        const slotChanged = existing.queueSlot !== slotIdx;
        existing.order = order;
        existing.queueSlot = slotIdx;
        if (slotChanged && existing.state === 'queued') {
          existing.state = 'entering';
          existing.waypoints = [{ x: slot.x, z: slot.z }];
        }
        if (slotChanged && slotIdx === 0) {
          existing.group.remove(existing.bubbleSprite);
          disposeSprite(existing.bubbleSprite);
          const freshBubble = createFloatingBadgeSprite(
            order.customerName.split(' ').slice(0, 2).join(' '),
            `R$ ${order.budget} · Atender`,
            '#34d399',
            true
          );
          freshBubble.position.set(0, 2.22, 0);
          existing.group.add(freshBubble);
          existing.bubbleSprite = freshBubble;
        }
        return;
      }

      const h = hashOrderId(order.id);
      const { group, legs, arms } = createDetailedPedestrian(
        this.pool,
        SHIRT_PALETTE[h % SHIRT_PALETTE.length],
        SKIN_PALETTE[(h >> 3) % SKIN_PALETTE.length],
        HAIR_PALETTE[(h >> 5) % HAIR_PALETTE.length],
        h % 2 === 0,
        shadowsEnabled
      );

      const spawnFromLeft = h % 2 === 0;
      const startX = spawnFromLeft ? -7.5 - slotIdx * 1.6 : 7.5 + slotIdx * 1.6;
      group.position.set(startX, 0.2, 6.85);

      const accent = slotIdx === 0 ? '#34d399' : order.tolerance === 'Exigente' ? '#fbbf24' : '#38bdf8';
      const bubble = createFloatingBadgeSprite(
        order.customerName.split(' ').slice(0, 2).join(' '),
        slotIdx === 0 ? `R$ ${order.budget} · Atender` : `R$ ${order.budget}`,
        accent,
        slotIdx === 0
      );
      bubble.position.set(0, 2.22, 0);
      group.add(bubble);

      const hitMesh = new THREE.Mesh(
        this.pool.getGeometry('customer_hit_geo', () => new THREE.BoxGeometry(0.95, 2.1, 0.95)),
        this.pool.getBasicMaterial('customer_hit_mat', { visible: false })
      );
      hitMesh.position.set(0, 1.05, 0);
      hitMesh.userData.orderId = order.id;
      group.add(hitMesh);

      this.customersGroup.add(group);
      this.customers.set(order.id, {
        orderId: order.id,
        order,
        group,
        legs,
        arms,
        bubbleSprite: bubble,
        hitMesh,
        queueSlot: slotIdx,
        waypoints: [
          { x: 0, z: 6.4 },
          { x: 0, z: 3.2 },
          { x: slot.x, z: slot.z },
        ],
        state: 'entering',
        speed: 2.35 + (slotIdx % 2) * 0.2,
        facingYaw: spawnFromLeft ? Math.PI / 2 : -Math.PI / 2,
        bobPhase: (h % 10) * 0.6,
      });
    });
  }

  private syncEmployees(
    hiredStaff: string[],
    purchasedUpgrades: string[],
    themeHex: number,
    shadowsEnabled: boolean
  ) {
    interface DesiredEmployeeSpec {
      id: string;
      fullName: string;
      displayName: string;
      role: StaffRole;
      roleLabel: string;
      shirtHex: number;
      accentCss: string;
      skinHex: number;
      hairHex: number;
    }

    const desiredSpecs: DesiredEmployeeSpec[] = [];

    for (const staffId of hiredStaff) {
      const member = STAFF_ROSTER.find((s) => s.id === staffId);
      if (!member) continue;
      desiredSpecs.push({
        id: member.id,
        fullName: member.name,
        displayName: member.name.split(' ')[0],
        role: member.role,
        roleLabel: member.role === 'balconista' ? 'Balconista' : 'Auxiliar',
        shirtHex: member.shirtAccentHex,
        accentCss: member.role === 'balconista' ? '#38bdf8' : '#34d399',
        skinHex: member.skinHex,
        hairHex: member.hairHex,
      });
    }

    // Compatibilidade com upgrades de equipe existentes
    if (purchasedUpgrades.includes('upg_func_ajudante')) {
      desiredSpecs.push({
        id: 'emp_ajudante',
        fullName: 'Assistente Operacional',
        displayName: 'Assistente',
        role: 'auxiliar',
        roleLabel: 'Auxiliar',
        shirtHex: themeHex,
        accentCss: '#38bdf8',
        skinHex: 0xe6b58a,
        hairHex: 0x1c1411,
      });
    }
    if (purchasedUpgrades.includes('upg_func_especialista')) {
      desiredSpecs.push({
        id: 'emp_especialista',
        fullName: 'Especialista Técnico',
        displayName: 'Especialista',
        role: 'auxiliar',
        roleLabel: 'Técnico',
        shirtHex: themeHex,
        accentCss: '#fbbf24',
        skinHex: 0xc68652,
        hairHex: 0x0f172a,
      });
    }

    const wantedIds = new Set(desiredSpecs.map((s) => s.id));

    // Funcionários dispensados saem caminhando pela porta da frente
    for (const [id, emp] of this.employees.entries()) {
      if (!wantedIds.has(id)) {
        emp.isLeaving = true;
        emp.state = 'walking';
        emp.labelSprite.visible = false;
        if (emp.carryBoxMesh) emp.carryBoxMesh.visible = false;
        emp.waypoints = [
          { x: 0, z: 3.0 },
          { x: 0, z: 6.7 },
          { x: -15, z: 6.7 },
        ];
        this.leavingEmployees.push(emp);
        this.employees.delete(id);
      }
    }

    desiredSpecs.forEach((spec, idx) => {
      if (this.employees.has(spec.id)) return;

      const tasks = getTasksForEmployee(spec.id);
      const firstStop = tasks[0];
      const { group, legs, arms } = createDetailedPedestrian(
        this.pool,
        spec.shirtHex,
        spec.skinHex,
        spec.hairHex,
        false,
        shadowsEnabled
      );

      // Avental / Colete corporativo composto diferenciando funcionários
      const apronMat = this.pool.getStandardMaterial(`emp_apron_${spec.role}`, {
        color: spec.role === 'balconista' ? 0x0f172a : 0x1e293b,
        roughness: 0.72,
        metalness: 0.1,
      });
      const apron = new THREE.Mesh(
        this.pool.getGeometry('emp_apron_geo', () => new THREE.BoxGeometry(0.44, 0.48, 0.27)),
        apronMat
      );
      apron.position.set(0, 0.94, 0.01);
      apron.castShadow = shadowsEnabled;
      group.add(apron);

      // Crachá corporativo
      const badge = new THREE.Mesh(
        this.pool.getGeometry('emp_badge_geo', () => new THREE.BoxGeometry(0.13, 0.09, 0.04)),
        this.pool.getBasicMaterial('emp_badge_mat', { color: 0xf8fafc })
      );
      badge.position.set(0.11, 1.18, 0.145);
      group.add(badge);

      // Acessório de cabeça por cargo (headset para balconista, boné/aba para auxiliar)
      if (spec.role === 'balconista') {
        const headsetBand = new THREE.Mesh(
          this.pool.getGeometry('emp_headset_geo', () => new THREE.BoxGeometry(0.28, 0.05, 0.06)),
          this.pool.getStandardMaterial('emp_headset_mat', { color: 0x0f172a, roughness: 0.35, metalness: 0.7 })
        );
        headsetBand.position.set(0, 1.66, 0.02);
        group.add(headsetBand);
      } else {
        const capBrim = new THREE.Mesh(
          this.pool.getGeometry('emp_cap_brim_geo', () => new THREE.BoxGeometry(0.24, 0.04, 0.14)),
          this.pool.getStandardMaterial(`emp_cap_${spec.shirtHex}`, { color: spec.shirtHex, roughness: 0.65 })
        );
        capBrim.position.set(0, 1.66, 0.14);
        group.add(capBrim);
      }

      // Prancheta 3D (para balconistas e conferências)
      let clipboardMesh: THREE.Mesh | null = null;
      if (spec.role === 'balconista' || spec.id === 'staff_auxiliar_2') {
        clipboardMesh = new THREE.Mesh(
          this.pool.getGeometry('emp_clipboard_geo', () => new THREE.BoxGeometry(0.18, 0.24, 0.03)),
          this.pool.getStandardMaterial('emp_clipboard_mat', { color: 0xe2e8f0, roughness: 0.55 })
        );
        clipboardMesh.position.set(0, -0.34, 0.14);
        clipboardMesh.rotation.x = -0.5;
        if (arms[0]) arms[0].add(clipboardMesh);
      }

      // Caixa de insumos 3D carregada nas mãos pelos auxiliares durante reposição
      let carryBoxMesh: THREE.Mesh | null = null;
      if (spec.role === 'auxiliar') {
        carryBoxMesh = new THREE.Mesh(
          this.pool.getGeometry('emp_crate_geo', () => new THREE.BoxGeometry(0.36, 0.28, 0.32)),
          this.pool.getStandardMaterial('emp_crate_mat', { color: 0xb45309, roughness: 0.82, metalness: 0.05 })
        );
        carryBoxMesh.position.set(0, 1.05, 0.34);
        carryBoxMesh.castShadow = shadowsEnabled;
        carryBoxMesh.visible = false;
        group.add(carryBoxMesh);
      }

      const hitMesh = new THREE.Mesh(
        this.pool.getGeometry('customer_hit_geo', () => new THREE.BoxGeometry(0.95, 2.1, 0.95)),
        this.pool.getBasicMaterial('customer_hit_mat', { visible: false })
      );
      hitMesh.position.set(0, 1.05, 0);
      hitMesh.userData.staffId = spec.id;
      group.add(hitMesh);

      const initialSub = this.hasSyncedEmployeesOnce ? 'Iniciando turno' : firstStop.taskLabel;
      const labelSprite = createFloatingBadgeSprite(
        `${spec.displayName} · ${spec.roleLabel}`,
        initialSub,
        spec.accentCss,
        false
      );
      labelSprite.position.set(0, 2.2, 0);
      labelSprite.scale.set(1.65, 0.54, 1);
      group.add(labelSprite);

      // Se contratado durante a sessão, entra caminhando pela porta da loja!
      const walkInNow = this.hasSyncedEmployeesOnce;
      if (walkInNow) {
        group.position.set(0, 0.2, 6.2);
        group.rotation.y = Math.PI;
      } else {
        group.position.set(firstStop.x, 0.2, firstStop.z);
        group.rotation.y = firstStop.faceYaw;
      }

      this.employeesGroup.add(group);

      this.employees.set(spec.id, {
        id: spec.id,
        fullName: spec.fullName,
        displayName: spec.displayName,
        role: spec.role,
        roleLabel: spec.roleLabel,
        accentCss: spec.accentCss,
        group,
        legs,
        arms,
        carryBoxMesh,
        clipboardMesh,
        hitMesh,
        labelSprite,
        currentSubtitle: initialSub,
        tasks,
        taskIndex: 0,
        state: walkInNow ? 'entering' : 'working',
        waypoints: walkInNow
          ? [
              { x: 0, z: 3.1 },
              { x: firstStop.x, z: firstStop.z },
            ]
          : [],
        workTimer: firstStop.duration * (0.55 + (idx % 3) * 0.2),
        speed: spec.role === 'balconista' ? 1.85 : 2.1,
        facingYaw: walkInNow ? Math.PI : firstStop.faceYaw,
        workOffset: idx * 1.65,
        isLeaving: false,
      });
    });

    this.hasSyncedEmployeesOnce = true;
  }

  private setEmployeeSubtitle(emp: HiredEmployeeActor, nextSubtitle: string) {
    if (emp.currentSubtitle === nextSubtitle) return;
    emp.currentSubtitle = nextSubtitle;
    emp.group.remove(emp.labelSprite);
    disposeSprite(emp.labelSprite);
    const fresh = createFloatingBadgeSprite(
      `${emp.displayName} · ${emp.roleLabel}`,
      nextSubtitle,
      emp.accentCss,
      false
    );
    fresh.position.set(0, 2.2, 0);
    fresh.scale.set(1.65, 0.54, 1);
    emp.group.add(fresh);
    emp.labelSprite = fresh;
  }

  public setWorkdayEnd(ended: boolean): void {
    this.isWorkdayEnd = ended;
  }

  public getCustomerHitMeshes(): THREE.Mesh[] {
    const meshes: THREE.Mesh[] = [];
    for (const actor of this.customers.values()) {
      meshes.push(actor.hitMesh);
    }
    return meshes;
  }

  public getEmployeeHitMeshes(): THREE.Mesh[] {
    const meshes: THREE.Mesh[] = [];
    for (const emp of this.employees.values()) {
      meshes.push(emp.hitMesh);
    }
    return meshes;
  }

  /**
   * Retorna o cliente pronto na frente da fila (slot 0) se ele já entrou ou está se aproximando do balcão.
   */
  public getFrontCustomer(): QueuedCustomerActor | null {
    for (const actor of this.customers.values()) {
      if (actor.queueSlot === 0) return actor;
    }
    return null;
  }

  public getWaitingCount(): number {
    return this.customers.size;
  }

  public getHiredEmployeesCount(): number {
    return this.employees.size;
  }

  public update(delta: number, time: number, options?: ShopActorsUpdateOptions): void {
    // 1. Atualizar clientes ativos (entrando / aguardando na fila)
    let frontCustomer: QueuedCustomerActor | null = null;
    let frontCustomerPos: THREE.Vector3 | null = null;
    let frontCustomerQueued = false;

    for (const actor of this.customers.values()) {
      this.stepCustomerMovement(actor, delta, time);
      if (actor.queueSlot === 0) {
        frontCustomer = actor;
        frontCustomerPos = actor.group.position;
        frontCustomerQueued = actor.state === 'queued';
      }
      actor.bubbleSprite.position.y = 2.22 + Math.sin(time * 2.6 + actor.bobPhase) * 0.06;
    }

    if (frontCustomerPos) {
      this.activeRingMesh.visible = true;
      this.activeRingMesh.position.set(frontCustomerPos.x, 0.24, frontCustomerPos.z);
      const pulse = 1 + Math.sin(time * 3.2) * 0.08;
      this.activeRingMesh.scale.set(pulse, pulse, 1);
    } else {
      this.activeRingMesh.visible = false;
    }

    // 2. Atualizar clientes saindo após atendimento
    for (let i = this.leavingCustomers.length - 1; i >= 0; i--) {
      const actor = this.leavingCustomers[i];
      this.stepCustomerMovement(actor, delta, time);
      if (actor.waypoints.length === 0) {
        disposeSprite(actor.bubbleSprite);
        this.customersGroup.remove(actor.group);
        this.leavingCustomers.splice(i, 1);
      }
    }

    // 3. Atualizar balconistas e auxiliares trabalhando ativamente na loja 3D
    const activeBalconistas: HiredEmployeeActor[] = [];
    let activeAuxiliaresCount = 0;

    for (const emp of this.employees.values()) {
      if (emp.role === 'balconista') activeBalconistas.push(emp);
      else activeAuxiliaresCount += 1;
      this.stepEmployeeRoutine(emp, delta, time, frontCustomerPos, frontCustomerQueued);
    }

    // 3B. Atendimento Ativo no Balcão pelo Balconista 3D (com barra de progresso real!)
    this.stepActiveCounterService(
      delta,
      frontCustomer,
      frontCustomerQueued,
      activeBalconistas,
      activeAuxiliaresCount,
      options
    );

    // 4. Atualizar funcionários dispensados saindo da loja
    for (let i = this.leavingEmployees.length - 1; i >= 0; i--) {
      const emp = this.leavingEmployees[i];
      this.stepEmployeeWalkOnly(emp, delta, time);
      if (emp.waypoints.length === 0) {
        emp.group.traverse((obj) => {
          if (obj instanceof THREE.Sprite) disposeSprite(obj);
        });
        this.employeesGroup.remove(emp.group);
        this.leavingEmployees.splice(i, 1);
      }
    }
  }

  private stepActiveCounterService(
    delta: number,
    frontCustomer: QueuedCustomerActor | null,
    frontCustomerQueued: boolean,
    activeBalconistas: HiredEmployeeActor[],
    activeAuxiliaresCount: number,
    options?: ShopActorsUpdateOptions
  ) {
    if (this.serviceCooldown > 0) {
      this.serviceCooldown = Math.max(0, this.serviceCooldown - delta);
    }

    const canAutoServe =
      this.autoServeByStaff &&
      this.isShopOpen &&
      !this.isWorkdayEnd &&
      (options?.allowAutoServe ?? true) &&
      frontCustomer !== null &&
      frontCustomerQueued &&
      activeBalconistas.length > 0 &&
      this.serviceCooldown <= 0;

    if (!canAutoServe || !frontCustomer) {
      if (!frontCustomer || frontCustomer.orderId !== this.activeServeOrderId) {
        this.activeServeOrderId = null;
        this.activeServeProgress = 0;
      }
      this.serviceBarGroup.visible = false;
      return;
    }

    // Preferir o balconista já posicionado atrás do balcão
    const primaryClerk =
      activeBalconistas.find((b) => b.state === 'working' && b.group.position.z < 2.2) ??
      activeBalconistas[0];

    if (!primaryClerk) {
      this.serviceBarGroup.visible = false;
      return;
    }

    // Se o balconista escolhido estiver longe do balcão (ex: recepcionando a entrada), guia-o de volta ao balcão
    if (primaryClerk.state !== 'entering' && primaryClerk.group.position.z > 2.2) {
      primaryClerk.taskIndex = 0;
      primaryClerk.state = 'walking';
      primaryClerk.waypoints = [
        { x: 1.2, z: primaryClerk.group.position.z },
        { x: 1.2, z: 1.15 },
        { x: 4.1, z: 1.15 },
      ];
      this.serviceBarGroup.visible = false;
      return;
    }

    if (primaryClerk.state === 'entering') {
      this.serviceBarGroup.visible = false;
      return;
    }

    if (this.activeServeOrderId !== frontCustomer.orderId) {
      this.activeServeOrderId = frontCustomer.orderId;
      this.activeServeProgress = 0;
    }

    // Velocidade baseada na equipe contratada + Logística Avançada (1 balconista ~13s, otimizado até ~4.0s)
    const hasSenior = activeBalconistas.some((b) => b.id === 'staff_balconista_2');
    const baseSeconds = activeBalconistas.length >= 2 ? 8.5 : hasSenior ? 10.5 : 13.0;
    const auxSpeedBoost = (1 + Math.min(3, activeAuxiliaresCount) * 0.16) * this.staffSpeedMultiplier;
    const speedScale = options?.timeScale ?? 1;
    const effectiveSeconds = Math.max(4.0, baseSeconds / auxSpeedBoost);

    this.activeServeProgress = Math.min(
      1,
      this.activeServeProgress + (delta * speedScale) / effectiveSeconds
    );

    const pct = Math.min(99, Math.round(this.activeServeProgress * 100));
    this.setEmployeeSubtitle(primaryClerk, `Atendendo (${pct}%)`);

    // Exibir barra de progresso 3D sobre o balconista
    this.serviceBarGroup.visible = true;
    this.serviceBarGroup.position.set(
      primaryClerk.group.position.x,
      primaryClerk.group.position.y + 2.66,
      primaryClerk.group.position.z
    );
    if (options?.cameraQuaternion) {
      this.serviceBarGroup.quaternion.copy(options.cameraQuaternion);
    }
    this.serviceBarFill.scale.x = Math.max(0.02, this.activeServeProgress);

    if (this.activeServeProgress >= 1) {
      const completedOrderId = frontCustomer.orderId;
      const baseScore =
        (hasSenior ? 82 : 75) +
        (activeBalconistas.length >= 2 ? 4 : 0) +
        Math.min(3, activeAuxiliaresCount) * 4;
      const finalStaffScore = Math.min(94, baseScore);

      this.activeServeOrderId = null;
      this.activeServeProgress = 0;
      this.serviceCooldown = 1.8;
      this.serviceBarGroup.visible = false;
      this.setEmployeeSubtitle(primaryClerk, 'Pedido entregue!');

      options?.onStaffCompleteOrder?.(completedOrderId, primaryClerk.fullName, finalStaffScore);
    }
  }

  private stepEmployeeWalkOnly(emp: HiredEmployeeActor, delta: number, time: number): boolean {
    if (emp.waypoints.length === 0) return false;
    const wp = emp.waypoints[0];
    const dx = wp.x - emp.group.position.x;
    const dz = wp.z - emp.group.position.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.14) {
      emp.group.position.x = wp.x;
      emp.group.position.z = wp.z;
      emp.waypoints.shift();
      return emp.waypoints.length > 0;
    }

    const step = Math.min(dist, emp.speed * delta);
    emp.group.position.x += (dx / dist) * step;
    emp.group.position.z += (dz / dist) * step;

    const targetYaw = Math.atan2(dx, dz);
    const yawDiff = normalizeAngleDelta(emp.facingYaw, targetYaw);
    emp.facingYaw += yawDiff * Math.min(1, delta * 9);
    emp.group.rotation.y = emp.facingYaw;

    const swing = Math.sin(time * 8.6 + emp.workOffset) * 0.42;
    if (emp.legs[0]) emp.legs[0].rotation.x = swing;
    if (emp.legs[1]) emp.legs[1].rotation.x = -swing;

    const carryingCrate = Boolean(emp.carryBoxMesh && emp.carryBoxMesh.visible);
    if (carryingCrate) {
      if (emp.arms[0]) emp.arms[0].rotation.x = -0.95;
      if (emp.arms[1]) emp.arms[1].rotation.x = -0.95;
    } else {
      if (emp.arms[0]) emp.arms[0].rotation.x = -swing * 0.55;
      if (emp.arms[1]) emp.arms[1].rotation.x = swing * 0.55;
    }
    return true;
  }

  private stepEmployeeRoutine(
    emp: HiredEmployeeActor,
    delta: number,
    time: number,
    frontCustomerPos: THREE.Vector3 | null,
    frontCustomerQueued: boolean
  ) {
    const currentStop = emp.tasks[emp.taskIndex] ?? emp.tasks[0];

    // Se está caminhando até o próximo posto de trabalho
    if (emp.state === 'entering' || emp.state === 'walking') {
      const stillWalking = this.stepEmployeeWalkOnly(emp, delta, time);
      if (stillWalking) {
        return;
      }
      emp.state = 'working';
      emp.workTimer = currentStop.duration;
      if (emp.carryBoxMesh) emp.carryBoxMesh.visible = false;
      this.setEmployeeSubtitle(
        emp,
        this.isWorkdayEnd ? 'Fechando expediente' : currentStop.taskLabel
      );
    }

    // Em atividade no posto atual
    if (emp.legs[0]) emp.legs[0].rotation.x = THREE.MathUtils.damp(emp.legs[0].rotation.x, 0, 10, delta);
    if (emp.legs[1]) emp.legs[1].rotation.x = THREE.MathUtils.damp(emp.legs[1].rotation.x, 0, 10, delta);

    let desiredYaw = currentStop.faceYaw;
    let activeLabel = this.isWorkdayEnd
      ? emp.role === 'balconista'
        ? 'Fechando caixa'
        : 'Organizando loja'
      : currentStop.taskLabel;

    // Balconista vira ativamente para o cliente da fila quando há cliente no balcão
    const servingCustomer =
      emp.role === 'balconista' &&
      !this.isWorkdayEnd &&
      frontCustomerQueued &&
      frontCustomerPos !== null &&
      emp.group.position.z < 2.2;

    if (servingCustomer && frontCustomerPos) {
      const dx = frontCustomerPos.x - emp.group.position.x;
      const dz = frontCustomerPos.z - emp.group.position.z;
      desiredYaw = Math.atan2(dx, dz);
      activeLabel = 'Atendendo cliente';
    }

    this.setEmployeeSubtitle(emp, activeLabel);

    const yawDiff = normalizeAngleDelta(emp.facingYaw, desiredYaw);
    emp.facingYaw += yawDiff * Math.min(1, delta * 7);
    emp.group.rotation.y = emp.facingYaw;

    // Gestos de braço realistas conforme a tarefa
    const wave = Math.sin(time * 3.4 + emp.workOffset);
    if (servingCustomer || currentStop.workGesture === 'counter') {
      if (emp.arms[0]) emp.arms[0].rotation.x = -0.45 + wave * 0.18;
      if (emp.arms[1]) emp.arms[1].rotation.x = -0.35 - wave * 0.22;
    } else if (currentStop.workGesture === 'clipboard') {
      if (emp.arms[0]) emp.arms[0].rotation.x = -0.78 + wave * 0.04;
      if (emp.arms[1]) emp.arms[1].rotation.x = -0.22 + wave * 0.18;
    } else if (currentStop.workGesture === 'restock') {
      if (emp.arms[0]) emp.arms[0].rotation.x = -0.58 + wave * 0.24;
      if (emp.arms[1]) emp.arms[1].rotation.x = -0.58 - wave * 0.24;
    } else {
      if (emp.arms[0]) emp.arms[0].rotation.x = -0.32 + wave * 0.14;
      if (emp.arms[1]) emp.arms[1].rotation.x = -0.42 - wave * 0.14;
    }

    emp.labelSprite.position.y = 2.2 + Math.sin(time * 2.1 + emp.workOffset) * 0.03;

    // No fim do expediente, funcionários ficam no posto de fechamento sem iniciar nova ronda
    if (this.isWorkdayEnd) return;

    emp.workTimer -= delta;
    if (emp.workTimer <= 0 && emp.tasks.length > 1) {
      emp.taskIndex = (emp.taskIndex + 1) % emp.tasks.length;
      const nextStop = emp.tasks[emp.taskIndex];
      emp.state = 'walking';

      // Rota limpa evitando atravessar o balcão de operações (x: 3.1..5.9, z: 1.65..2.75)
      const crossingCounterZone =
        (emp.group.position.z < 1.5 && nextStop.z > 2.8) ||
        (emp.group.position.z > 2.8 && nextStop.z < 1.5);
      emp.waypoints = crossingCounterZone
        ? [
            { x: 1.2, z: emp.group.position.z },
            { x: 1.2, z: nextStop.z },
            { x: nextStop.x, z: nextStop.z },
          ]
        : [{ x: nextStop.x, z: nextStop.z }];

      if (emp.carryBoxMesh) {
        emp.carryBoxMesh.visible = nextStop.carryPropDuringWalk;
      }
      this.setEmployeeSubtitle(
        emp,
        nextStop.carryPropDuringWalk ? 'Levando insumos' : nextStop.taskLabel
      );
    }
  }

  private stepCustomerMovement(actor: QueuedCustomerActor, delta: number, time: number) {
    if (actor.waypoints.length > 0) {
      const wp = actor.waypoints[0];
      const dx = wp.x - actor.group.position.x;
      const dz = wp.z - actor.group.position.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.14) {
        actor.group.position.x = wp.x;
        actor.group.position.z = wp.z;
        actor.waypoints.shift();
        if (actor.waypoints.length === 0 && actor.state === 'entering') {
          actor.state = 'queued';
        }
      } else {
        const step = Math.min(dist, actor.speed * delta);
        actor.group.position.x += (dx / dist) * step;
        actor.group.position.z += (dz / dist) * step;

        const targetYaw = Math.atan2(dx, dz);
        actor.facingYaw = targetYaw;
        actor.group.rotation.y = targetYaw;

        const swing = Math.sin(time * 9.5 + actor.bobPhase) * 0.45;
        if (actor.legs[0]) actor.legs[0].rotation.x = swing;
        if (actor.legs[1]) actor.legs[1].rotation.x = -swing;
        if (actor.arms[0]) actor.arms[0].rotation.x = -swing * 0.65;
        if (actor.arms[1]) actor.arms[1].rotation.x = swing * 0.65;
        return;
      }
    }

    const slot = CUSTOMER_QUEUE_SLOTS[Math.max(0, actor.queueSlot)];
    if (slot && actor.state === 'queued') {
      actor.group.rotation.y = slot.faceYaw;
    }
    if (actor.legs[0]) actor.legs[0].rotation.x = 0;
    if (actor.legs[1]) actor.legs[1].rotation.x = 0;
    const waitSway = Math.sin(time * 2.2 + actor.bobPhase) * 0.06;
    if (actor.arms[0]) actor.arms[0].rotation.x = waitSway;
    if (actor.arms[1]) actor.arms[1].rotation.x = -waitSway;
  }

  public dispose(): void {
    for (const actor of this.customers.values()) {
      disposeSprite(actor.bubbleSprite);
    }
    for (const actor of this.leavingCustomers) {
      disposeSprite(actor.bubbleSprite);
    }
    for (const emp of this.employees.values()) {
      emp.group.traverse((obj) => {
        if (obj instanceof THREE.Sprite) disposeSprite(obj);
      });
    }
    for (const emp of this.leavingEmployees) {
      emp.group.traverse((obj) => {
        if (obj instanceof THREE.Sprite) disposeSprite(obj);
      });
    }
    this.customers.clear();
    this.leavingCustomers = [];
    this.employees.clear();
    this.leavingEmployees = [];
  }
}
