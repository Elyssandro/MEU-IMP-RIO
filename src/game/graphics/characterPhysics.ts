/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { NearbyInteraction, WorldInteractionAction } from '../../types/graphics';

export interface ColliderAABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface WorldStation {
  id: string;
  action: WorldInteractionAction;
  label: string;
  subtitle: string;
  x: number;
  z: number;
  radius: number;
  accentHex: number;
  insideProperty: boolean;
}

export const WORLD_WALK_BOUNDS = {
  minX: -34,
  maxX: 34,
  minZ: -8.5,
  maxZ: 25.5,
} as const;

export const PROPERTY_BOUNDS = {
  halfW: 7,
  halfD: 5,
  height: 5.2,
  doorHalfWidth: 1.35,
} as const;

export const WORLD_STATIONS: WorldStation[] = [
  {
    id: 'station_counter',
    action: 'planner',
    label: 'Balcão de Operações',
    subtitle: 'Planejar o Dia, Reformas e Pedidos',
    x: 4.1,
    z: 2.0,
    radius: 2.5,
    accentHex: 0x10b981,
    insideProperty: true,
  },
  {
    id: 'station_upgrades',
    action: 'upgrades',
    label: 'Bancada de Melhorias',
    subtitle: 'Equipamentos, Equipe e Evolução',
    x: -4.4,
    z: -1.6,
    radius: 2.6,
    accentHex: 0x38bdf8,
    insideProperty: true,
  },
  {
    id: 'station_analytics',
    action: 'analytics',
    label: 'Mesa de Gestão',
    subtitle: 'Relatório Financeiro e Histórico',
    x: 4.4,
    z: -2.6,
    radius: 2.4,
    accentHex: 0xf59e0b,
    insideProperty: true,
  },
  {
    id: 'station_entrance',
    action: 'planner',
    label: 'Entrada da Empresa',
    subtitle: 'Abrir Planejamento Diário',
    x: 0,
    z: 6.4,
    radius: 2.0,
    accentHex: 0x10b981,
    insideProperty: false,
  },
];

/**
 * Constrói os colisores estáticos do cenário: paredes do imóvel do jogador
 * (com abertura frontal transitável na porta central) e prédios vizinhos.
 */
export function buildWorldColliders(hasAnnex: boolean): ColliderAABB[] {
  const { halfW, halfD, doorHalfWidth } = PROPERTY_BOUNDS;
  const wallT = 0.28;

  const colliders: ColliderAABB[] = [
    // Parede traseira do imóvel
    { minX: -halfW - wallT, maxX: halfW + wallT, minZ: -halfD - wallT, maxZ: -halfD + wallT },
    // Parede esquerda do imóvel
    { minX: -halfW - wallT, maxX: -halfW + wallT, minZ: -halfD - wallT, maxZ: halfD + wallT },
    // Parede direita do imóvel
    { minX: halfW - wallT, maxX: halfW + wallT, minZ: -halfD - wallT, maxZ: halfD + wallT },
    // Fachada frontal esquerda (deixa vão livre de -doorHalfWidth a +doorHalfWidth)
    { minX: -halfW - wallT, maxX: -doorHalfWidth, minZ: halfD - wallT, maxZ: halfD + wallT },
    // Fachada frontal direita
    { minX: doorHalfWidth, maxX: halfW + wallT, minZ: halfD - wallT, maxZ: halfD + wallT },

    // Prédios vizinhos
    { minX: -25.2, maxX: -10.8, minZ: -7.2, maxZ: 5.2 },
    { minX: 26.8, maxX: 45.2, minZ: -2.7, maxZ: 12.7 },
    { minX: -25.2, maxX: -4.8, minZ: 25.8, maxZ: 38.2 },
    { minX: 3.8, maxX: 20.2, minZ: 25.8, maxZ: 38.2 },
  ];

  if (hasAnnex) {
    colliders.push({
      minX: -halfW - 5.6,
      maxX: -halfW,
      minZ: -4.95,
      maxZ: 1.35,
    });
  }

  return colliders;
}

/**
 * Resolve colisões de círculo (personagem) contra AABBs com deslizamento suave
 * e mantém o personagem dentro dos limites caminháveis do bairro.
 */
export function resolvePlayerMovement(
  targetX: number,
  targetZ: number,
  radius: number,
  colliders: ColliderAABB[]
): { x: number; z: number } {
  let x = Math.max(WORLD_WALK_BOUNDS.minX, Math.min(WORLD_WALK_BOUNDS.maxX, targetX));
  let z = Math.max(WORLD_WALK_BOUNDS.minZ, Math.min(WORLD_WALK_BOUNDS.maxZ, targetZ));

  // Duas iterações garantem resolução limpa em cantos internos
  for (let iter = 0; iter < 2; iter++) {
    for (const box of colliders) {
      const closestX = Math.max(box.minX, Math.min(x, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(z, box.maxZ));
      const dx = x - closestX;
      const dz = z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        if (distSq > 1e-8) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          x += (dx / dist) * overlap;
          z += (dz / dist) * overlap;
        } else {
          // Centro do personagem dentro da AABB: empurra pela menor penetração
          const penLeft = Math.abs(x - box.minX);
          const penRight = Math.abs(box.maxX - x);
          const penTop = Math.abs(z - box.minZ);
          const penBottom = Math.abs(box.maxZ - z);
          const minPen = Math.min(penLeft, penRight, penTop, penBottom);
          if (minPen === penLeft) x = box.minX - radius;
          else if (minPen === penRight) x = box.maxX + radius;
          else if (minPen === penTop) z = box.minZ - radius;
          else z = box.maxZ + radius;
        }
      }
    }
  }

  return {
    x: Math.max(WORLD_WALK_BOUNDS.minX, Math.min(WORLD_WALK_BOUNDS.maxX, x)),
    z: Math.max(WORLD_WALK_BOUNDS.minZ, Math.min(WORLD_WALK_BOUNDS.maxZ, z)),
  };
}

/**
 * Retorna a altura do piso no ponto (x, z): interior/calçada elevada (0.2) ou asfalto (0.02).
 */
export function getGroundElevationAt(x: number, z: number): number {
  const insideProperty =
    Math.abs(x) <= PROPERTY_BOUNDS.halfW + 0.1 && Math.abs(z) <= PROPERTY_BOUNDS.halfD + 0.1;
  const onFrontSidewalk = Math.abs(x) <= 13.5 && z >= 3.0 && z <= 8.05;
  const onOppositeSidewalk = z >= 20.9;
  if (insideProperty || onFrontSidewalk || onOppositeSidewalk) {
    return 0.2;
  }
  return 0.02;
}

export function isPositionInsideProperty(x: number, z: number): boolean {
  return (
    Math.abs(x) < PROPERTY_BOUNDS.halfW - 0.15 &&
    z > -PROPERTY_BOUNDS.halfD + 0.15 &&
    z < PROPERTY_BOUNDS.halfD - 0.05
  );
}

export function findNearestInteraction(x: number, z: number): NearbyInteraction | null {
  let nearest: WorldStation | null = null;
  let bestDistSq = Infinity;

  for (const station of WORLD_STATIONS) {
    const dx = x - station.x;
    const dz = z - station.z;
    const distSq = dx * dx + dz * dz;
    if (distSq <= station.radius * station.radius && distSq < bestDistSq) {
      bestDistSq = distSq;
      nearest = station;
    }
  }

  if (!nearest) return null;
  return {
    id: nearest.id,
    action: nearest.action,
    label: nearest.label,
    subtitle: nearest.subtitle,
  };
}
