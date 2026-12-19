/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

/**
 * Pool centralizado de materiais e geometrias reutilizáveis para reduzir draw calls,
 * evitar duplicação de shaders e garantir descarte completo na limpeza do renderer.
 */
export class GraphicsResourcePool {
  private readonly materials = new Map<string, THREE.Material>();
  private readonly geometries = new Map<string, THREE.BufferGeometry>();
  public readonly sharedMaterialSet = new Set<THREE.Material>();
  public readonly sharedGeometrySet = new Set<THREE.BufferGeometry>();

  public getStandardMaterial(
    key: string,
    params: THREE.MeshStandardMaterialParameters
  ): THREE.MeshStandardMaterial {
    const existing = this.materials.get(key);
    if (existing && existing instanceof THREE.MeshStandardMaterial) {
      return existing;
    }
    const mat = new THREE.MeshStandardMaterial(params);
    this.materials.set(key, mat);
    this.sharedMaterialSet.add(mat);
    return mat;
  }

  public getBasicMaterial(
    key: string,
    params: THREE.MeshBasicMaterialParameters
  ): THREE.MeshBasicMaterial {
    const existing = this.materials.get(key);
    if (existing && existing instanceof THREE.MeshBasicMaterial) {
      return existing;
    }
    const mat = new THREE.MeshBasicMaterial(params);
    this.materials.set(key, mat);
    this.sharedMaterialSet.add(mat);
    return mat;
  }

  public getGeometry<T extends THREE.BufferGeometry>(
    key: string,
    factory: () => T
  ): T {
    const existing = this.geometries.get(key);
    if (existing) {
      return existing as T;
    }
    const geo = factory();
    this.geometries.set(key, geo);
    this.sharedGeometrySet.add(geo);
    return geo;
  }

  public disposeAll(): void {
    for (const mat of this.materials.values()) {
      const std = mat as THREE.MeshStandardMaterial;
      if (std.map) std.map.dispose();
      if (std.normalMap) std.normalMap.dispose();
      if (std.roughnessMap) std.roughnessMap.dispose();
      if (std.emissiveMap) std.emissiveMap.dispose();
      mat.dispose();
    }
    for (const geo of this.geometries.values()) {
      geo.dispose();
    }
    this.materials.clear();
    this.geometries.clear();
    this.sharedMaterialSet.clear();
    this.sharedGeometrySet.clear();
  }
}
