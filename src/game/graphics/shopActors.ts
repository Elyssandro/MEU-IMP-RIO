/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { CustomerOrder } from '../../types/game';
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

export interface HiredEmployeeActor {
  id: string;
  roleLabel: string;
  group: THREE.Group;
  arms: THREE.Object3D[];
  headRef: THREE.Object3D | null;
  workOffset: number;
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

    // Cartão arredondado nítido
    const r = 22;
    ctx.fillStyle = isPrimary ? 'rgba(6, 78, 59, 0.94)' : 'rgba(15, 23, 42, 0.92)';
    ctx.strokeStyle = accentCss;
    ctx.lineWidth = isPrimary ? 6 : 4;
    ctx.beginPath();
    ctx.roundRect(10, 10, 364, 96, r);
    ctx.fill();
    ctx.stroke();

    // Pontinha do balão
    ctx.fillStyle = isPrimary ? 'rgba(6, 78, 59, 0.94)' : 'rgba(15, 23, 42, 0.92)';
    ctx.beginPath();
    ctx.moveTo(176, 106);
    ctx.lineTo(192, 124);
    ctx.lineTo(208, 106);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title.slice(0, 22), 192, 44);

    ctx.fillStyle = accentCss;
    ctx.font = 'bold 23px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(subtitle.slice(0, 26), 192, 80);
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

/**
 * Gerencia clientes 3D reais entrando pela porta da loja e fazendo fila no balcão
 * (conectados aos pedidos reais `activeOrders`) e funcionários contratados trabalhando na loja.
 */
export class ShopActorsManager {
  public readonly root: THREE.Group;
  private readonly customersGroup: THREE.Group;
  private readonly employeesGroup: THREE.Group;
  private readonly activeRingMesh: THREE.Mesh;

  private customers = new Map<string, QueuedCustomerActor>();
  private leavingCustomers: QueuedCustomerActor[] = [];
  private employees: HiredEmployeeActor[] = [];
  private lastEmployeeSignature = '';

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
  }

  public syncOrdersAndStaff(params: {
    isShopOpen: boolean;
    activeOrders: CustomerOrder[];
    purchasedUpgrades: string[];
    themeHex: number;
    shadowsEnabled: boolean;
  }): void {
    const { isShopOpen, activeOrders, purchasedUpgrades, themeHex, shadowsEnabled } = params;

    // 1. Sincronizar Funcionários 3D Contratados
    const hasHelper = purchasedUpgrades.includes('upg_func_ajudante');
    const hasSpecialist = purchasedUpgrades.includes('upg_func_especialista');
    const empSig = `${hasHelper}-${hasSpecialist}-${themeHex}`;
    if (empSig !== this.lastEmployeeSignature) {
      this.lastEmployeeSignature = empSig;
      this.rebuildEmployees(hasHelper, hasSpecialist, themeHex, shadowsEnabled);
    }

    // 2. Sincronizar Clientes na Fila (somente quando loja está aberta)
    const visibleOrders = isShopOpen ? activeOrders.slice(0, CUSTOMER_QUEUE_SLOTS.length) : [];
    const wantedIds = new Set(visibleOrders.map((o) => o.id));

    // Clientes cujo pedido foi atendido/removido saem caminhando pela porta!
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

    // Adicionar novos clientes e atualizar slots da fila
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
        // Se subiu para o primeiro lugar da fila, atualizar destaque do balão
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

      // Criar novo cliente 3D caminhando da calçada até a fila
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

      // Hitbox invisível para permitir clicar direto no cliente 3D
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

  private rebuildEmployees(
    hasHelper: boolean,
    hasSpecialist: boolean,
    themeHex: number,
    shadowsEnabled: boolean
  ) {
    for (const emp of this.employees) {
      emp.group.traverse((obj) => {
        if (obj instanceof THREE.Sprite) disposeSprite(obj);
      });
      this.employeesGroup.remove(emp.group);
    }
    this.employees = [];

    const specs: Array<{
      id: string;
      label: string;
      subtitle: string;
      x: number;
      z: number;
      yaw: number;
      skin: number;
      hair: number;
    }> = [];

    if (hasHelper) {
      specs.push({
        id: 'emp_ajudante',
        label: 'Atendente',
        subtitle: 'Balcão & Caixa',
        x: 5.55,
        z: 2.2,
        yaw: -Math.PI / 2,
        skin: 0xe6b58a,
        hair: 0x1c1411,
      });
    }

    if (hasSpecialist) {
      specs.push({
        id: 'emp_especialista',
        label: 'Especialista',
        subtitle: 'Produção Ativa',
        x: -2.25,
        z: 1.4,
        yaw: -Math.PI / 2,
        skin: 0xc68652,
        hair: 0x0f172a,
      });
    }

    specs.forEach((spec, idx) => {
      const { group, arms } = createDetailedPedestrian(
        this.pool,
        themeHex,
        spec.skin,
        spec.hair,
        false,
        shadowsEnabled
      );

      // Avental / crachá branco corporativo diferenciando funcionários de clientes
      const badge = new THREE.Mesh(
        this.pool.getGeometry('emp_badge_geo', () => new THREE.BoxGeometry(0.14, 0.1, 0.04)),
        this.pool.getBasicMaterial('emp_badge_mat', { color: 0xf8fafc })
      );
      badge.position.set(0.1, 1.18, 0.14);
      group.add(badge);

      const labelSprite = createFloatingBadgeSprite(spec.label, spec.subtitle, '#38bdf8', false);
      labelSprite.position.set(0, 2.18, 0);
      labelSprite.scale.set(1.55, 0.52, 1);
      group.add(labelSprite);

      group.position.set(spec.x, 0.2, spec.z);
      group.rotation.y = spec.yaw;
      this.employeesGroup.add(group);

      this.employees.push({
        id: spec.id,
        roleLabel: spec.label,
        group,
        arms,
        headRef: null,
        workOffset: idx * 1.7,
      });
    });
  }

  public getCustomerHitMeshes(): THREE.Mesh[] {
    const meshes: THREE.Mesh[] = [];
    for (const actor of this.customers.values()) {
      meshes.push(actor.hitMesh);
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
    return this.employees.length;
  }

  public update(delta: number, time: number): void {
    // 1. Atualizar clientes ativos (entrando / aguardando na fila)
    let frontCustomerPos: THREE.Vector3 | null = null;

    for (const actor of this.customers.values()) {
      this.stepActorMovement(actor, delta, time);
      if (actor.queueSlot === 0) {
        frontCustomerPos = actor.group.position;
      }
      // Flutuação suave do balão acima do cliente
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
      this.stepActorMovement(actor, delta, time);
      if (actor.waypoints.length === 0) {
        disposeSprite(actor.bubbleSprite);
        this.customersGroup.remove(actor.group);
        this.leavingCustomers.splice(i, 1);
      }
    }

    // 3. Animar funcionários contratados trabalhando
    for (const emp of this.employees) {
      const workWave = Math.sin(time * 3.1 + emp.workOffset);
      if (emp.arms[0]) emp.arms[0].rotation.x = -0.35 + workWave * 0.16;
      if (emp.arms[1]) emp.arms[1].rotation.x = -0.35 - workWave * 0.16;
    }
  }

  private stepActorMovement(actor: QueuedCustomerActor, delta: number, time: number) {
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

    // Em repouso na fila: vira para o balcão e faz animação sutil de espera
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
    for (const emp of this.employees) {
      emp.group.traverse((obj) => {
        if (obj instanceof THREE.Sprite) disposeSprite(obj);
      });
    }
    this.customers.clear();
    this.leavingCustomers = [];
    this.employees = [];
  }
}
