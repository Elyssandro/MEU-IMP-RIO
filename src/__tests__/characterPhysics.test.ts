/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import {
  buildWorldColliders,
  findNearestInteraction,
  getGroundElevationAt,
  isPositionInsideProperty,
  resolvePlayerMovement,
  WORLD_WALK_BOUNDS,
} from '../game/graphics/characterPhysics';

describe('characterPhysics', () => {
  const colliders = buildWorldColliders(false);

  it('permite atravessar a porta frontal central para entrar no imóvel', () => {
    const atDoorway = resolvePlayerMovement(0, 5.0, 0.42, colliders);
    expect(Math.abs(atDoorway.x)).toBeLessThan(0.05);
    expect(atDoorway.z).toBeCloseTo(5.0, 2);

    const inside = resolvePlayerMovement(0, 2.0, 0.42, colliders);
    expect(isPositionInsideProperty(inside.x, inside.z)).toBe(true);
  });

  it('bloqueia atravessar as paredes sólidas da fachada e fundo', () => {
    const hitFrontWall = resolvePlayerMovement(4.0, 5.0, 0.42, colliders);
    expect(Math.abs(hitFrontWall.z - 5.0)).toBeGreaterThan(0.4);

    const hitBackWall = resolvePlayerMovement(0, -5.0, 0.42, colliders);
    expect(Math.abs(hitBackWall.z - -5.0)).toBeGreaterThan(0.4);
  });

  it('mantém o personagem dentro dos limites caminháveis da rua', () => {
    const clamped = resolvePlayerMovement(999, -999, 0.42, colliders);
    expect(clamped.x).toBeLessThanOrEqual(WORLD_WALK_BOUNDS.maxX);
    expect(clamped.z).toBeGreaterThanOrEqual(WORLD_WALK_BOUNDS.minZ);
  });

  it('retorna elevação correta entre calçada/interior e asfalto', () => {
    expect(getGroundElevationAt(0, 0)).toBeCloseTo(0.2);
    expect(getGroundElevationAt(0, 6.5)).toBeCloseTo(0.2);
    expect(getGroundElevationAt(0, 14)).toBeCloseTo(0.02);
  });

  it('detecta estações interativas corretas por proximidade', () => {
    expect(findNearestInteraction(4.1, 2.0)?.action).toBe('planner');
    expect(findNearestInteraction(-4.4, -1.6)?.action).toBe('upgrades');
    expect(findNearestInteraction(4.4, -2.6)?.action).toBe('analytics');
    expect(findNearestInteraction(0, 14)).toBeNull();
  });
});
