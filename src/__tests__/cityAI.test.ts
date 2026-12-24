import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { CityBehavioralAI } from '../game/graphics/cityAI';
import { attachBoundsTree, installThreeMeshBVH, isBVHInstalled } from '../game/graphics/bvhSetup';

describe('Yuka CityBehavioralAI & three-mesh-bvh', () => {
  it('moves living-city citizens smoothly along sidewalks clear of traffic lanes', () => {
    const ai = new CityBehavioralAI(8);
    expect(ai.getAgentCount()).toBe(8);

    const before = ai.getAgentStates().map((a) => ({ x: a.x, z: a.z }));

    for (let step = 0; step < 60; step++) {
      ai.step(0.05, true);
    }

    const after = ai.getAgentStates();
    expect(after).toHaveLength(8);

    let movedCount = 0;
    for (let i = 0; i < after.length; i++) {
      const a = after[i];
      expect(Number.isFinite(a.x)).toBe(true);
      expect(Number.isFinite(a.z)).toBe(true);
      expect(Number.isFinite(a.rotationY)).toBe(true);
      expect(a.x).toBeGreaterThanOrEqual(-44);
      expect(a.x).toBeLessThanOrEqual(44);

      // Must stay strictly on either front sidewalk (5.9..8.1) or opposite sidewalk (21.8..24.2), never in road (10..19)
      const onFrontSidewalk = a.z >= 5.85 && a.z <= 8.15;
      const onNorthSidewalk = a.z >= 21.75 && a.z <= 24.25;
      expect(onFrontSidewalk || onNorthSidewalk).toBe(true);

      if (Math.hypot(a.x - before[i].x, a.z - before[i].z) > 0.2) {
        movedCount += 1;
      }
    }

    expect(movedCount).toBeGreaterThan(4);

    ai.dispose();
    expect(ai.getAgentCount()).toBe(0);
  });

  it('installs three-mesh-bvh and builds boundsTree on interactive meshes', () => {
    installThreeMeshBVH();
    expect(isBVHInstalled()).toBe(true);

    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(10, 5, 8),
      new THREE.MeshBasicMaterial()
    );
    attachBoundsTree(mesh);

    const geom = mesh.geometry as THREE.BufferGeometry & { boundsTree?: unknown };
    expect(geom.boundsTree).toBeDefined();

    mesh.geometry.dispose();
    (mesh.material as THREE.Material).dispose();
  });
});
