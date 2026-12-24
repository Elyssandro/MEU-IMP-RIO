/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import {
  acceleratedRaycast,
  computeBoundsTree,
  disposeBoundsTree,
} from 'three-mesh-bvh';

let bvhInstalled = false;

/**
 * Patches Three.js BufferGeometry & Mesh prototypes once to enable
 * three-mesh-bvh accelerated raycasting for interactive 3D picking.
 */
export function installThreeMeshBVH(): void {
  if (bvhInstalled) return;
  const proto = THREE.BufferGeometry.prototype as THREE.BufferGeometry & {
    computeBoundsTree?: typeof computeBoundsTree;
    disposeBoundsTree?: typeof disposeBoundsTree;
  };
  proto.computeBoundsTree = computeBoundsTree;
  proto.disposeBoundsTree = disposeBoundsTree;
  THREE.Mesh.prototype.raycast = acceleratedRaycast;
  bvhInstalled = true;
}

/**
 * Computes BVH bounds trees on all eligible meshes in an Object3D subtree.
 */
export function attachBoundsTree(root: THREE.Object3D): void {
  installThreeMeshBVH();
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const geom = obj.geometry as THREE.BufferGeometry & {
      boundsTree?: unknown;
      computeBoundsTree?: () => void;
    };
    if (!geom || geom.boundsTree || !geom.attributes?.position) return;
    if (geom.attributes.position.count < 3) return;
    try {
      geom.computeBoundsTree?.();
    } catch {
      // Non-standard geometries fall back cleanly to default raycast
    }
  });
}

export function isBVHInstalled(): boolean {
  return bvhInstalled;
}
