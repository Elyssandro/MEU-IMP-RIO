/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { EnterpriseId } from '../../types/game';
import { GraphicsResourcePool } from './materialPool';

const _instMatrix = new THREE.Matrix4();
const _instPos = new THREE.Vector3();
const _instQuat = new THREE.Quaternion();
const _instScale = new THREE.Vector3(1, 1, 1);

/**
 * Veículo 3D composto (sedan ou van comercial) com para-choques, grade,
 * cabine envidraçada, retrovisores, faróis, lanternas e rodas com calotas.
 */
export function createDetailedCar(
  pool: GraphicsResourcePool,
  bodyColor: number,
  variant: 'sedan' | 'van',
  shadowsEnabled: boolean
): { group: THREE.Group; wheels: THREE.Object3D[] } {
  const car = new THREE.Group();

  const bodyMat = pool.getStandardMaterial(`car_body_${bodyColor}`, {
    color: bodyColor,
    metalness: 0.72,
    roughness: 0.24,
  });
  const bumperMat = pool.getStandardMaterial('car_bumper', {
    color: 0x1e293b,
    metalness: 0.25,
    roughness: 0.75,
  });
  const glassMat = pool.getStandardMaterial('car_glass', {
    color: 0x0f172a,
    metalness: 0.85,
    roughness: 0.08,
  });
  const chromeMat = pool.getStandardMaterial('car_chrome', {
    color: 0xe2e8f0,
    metalness: 0.9,
    roughness: 0.18,
  });
  const headlightMat = pool.getBasicMaterial('car_headlight', { color: 0xfef08a });
  const taillightMat = pool.getBasicMaterial('car_taillight', { color: 0xef4444 });
  const tireMat = pool.getStandardMaterial('car_tire', { color: 0x18181b, roughness: 0.92, metalness: 0.05 });

  // Chassi inferior + para-choques
  const chassis = new THREE.Mesh(
    pool.getGeometry('car_chassis_geo', () => new THREE.BoxGeometry(4.35, 0.24, 1.88)),
    bumperMat
  );
  chassis.position.set(0, 0.36, 0);
  car.add(chassis);

  // Carroceria principal
  const lowerBody = new THREE.Mesh(
    pool.getGeometry(
      variant === 'van' ? 'car_van_lower' : 'car_sedan_lower',
      () => new THREE.BoxGeometry(variant === 'van' ? 4.35 : 4.2, variant === 'van' ? 0.75 : 0.62, 1.82)
    ),
    bodyMat
  );
  lowerBody.position.set(0, variant === 'van' ? 0.82 : 0.74, 0);
  lowerBody.castShadow = shadowsEnabled;
  car.add(lowerBody);

  // Cabine superior
  if (variant === 'van') {
    const cargo = new THREE.Mesh(
      pool.getGeometry('car_van_cargo', () => new THREE.BoxGeometry(3.2, 0.92, 1.78)),
      bodyMat
    );
    cargo.position.set(-0.45, 1.56, 0);
    cargo.castShadow = shadowsEnabled;
    car.add(cargo);

    const windshield = new THREE.Mesh(
      pool.getGeometry('car_van_windshield', () => new THREE.BoxGeometry(0.14, 0.68, 1.56)),
      glassMat
    );
    windshield.position.set(1.22, 1.48, 0);
    windshield.rotation.z = 0.28;
    car.add(windshield);
  } else {
    const cabin = new THREE.Mesh(
      pool.getGeometry('car_sedan_cabin', () => new THREE.BoxGeometry(2.25, 0.64, 1.62)),
      bodyMat
    );
    cabin.position.set(-0.18, 1.32, 0);
    cabin.castShadow = shadowsEnabled;
    car.add(cabin);

    const glassWrap = new THREE.Mesh(
      pool.getGeometry('car_sedan_glass', () => new THREE.BoxGeometry(2.34, 0.44, 1.66)),
      glassMat
    );
    glassWrap.position.set(-0.18, 1.32, 0);
    car.add(glassWrap);
  }

  // Grade dianteira cromada
  const grille = new THREE.Mesh(
    pool.getGeometry('car_grille', () => new THREE.BoxGeometry(0.08, 0.24, 0.86)),
    chromeMat
  );
  grille.position.set(2.14, 0.66, 0);
  car.add(grille);

  // Faróis, feixes noturnos e lanternas
  const lightGeo = pool.getGeometry('car_light_geo', () => new THREE.BoxGeometry(0.1, 0.18, 0.34));
  const beamGeo = pool.getGeometry('car_headlight_beam_geo', () => new THREE.PlaneGeometry(3.2, 0.72));
  const beamMat = pool.getBasicMaterial('car_headlight_beam', {
    color: 0xfef9c3,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (const lz of [-0.62, 0.62]) {
    const head = new THREE.Mesh(lightGeo, headlightMat);
    head.position.set(2.12, 0.72, lz);
    car.add(head);

    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.rotation.x = -Math.PI / 2;
    beam.position.set(3.75, 0.14, lz);
    car.add(beam);

    const tail = new THREE.Mesh(lightGeo, taillightMat);
    tail.position.set(-2.14, 0.72, lz);
    car.add(tail);
  }

  // Retrovisores laterais
  const mirrorGeo = pool.getGeometry('car_mirror_geo', () => new THREE.BoxGeometry(0.14, 0.12, 0.22));
  for (const mz of [-0.98, 0.98]) {
    const mirror = new THREE.Mesh(mirrorGeo, bodyMat);
    mirror.position.set(0.75, 1.12, mz);
    car.add(mirror);
  }

  // Rodas compostas (pneu + aro metálico)
  const tireGeo = pool.getGeometry('car_tire_geo', () => {
    const g = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 14);
    g.rotateX(Math.PI / 2);
    return g;
  });
  const rimGeo = pool.getGeometry('car_rim_geo', () => {
    const g = new THREE.CylinderGeometry(0.22, 0.22, 0.31, 10);
    g.rotateX(Math.PI / 2);
    return g;
  });

  const wheels: THREE.Object3D[] = [];
  const offsets: Array<[number, number, number]> = [
    [1.32, 0.38, 0.92],
    [1.32, 0.38, -0.92],
    [-1.32, 0.38, 0.92],
    [-1.32, 0.38, -0.92],
  ];
  for (const [wx, wy, wz] of offsets) {
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(wx, wy, wz);
    wheelGroup.add(new THREE.Mesh(tireGeo, tireMat));
    wheelGroup.add(new THREE.Mesh(rimGeo, chromeMat));
    car.add(wheelGroup);
    wheels.push(wheelGroup);
  }

  return { group: car, wheels };
}

/**
 * Pedestre 3D articulado (pernas, braços, tronco, cabeça, cabelo e bolsa opcional).
 */
export function createDetailedPedestrian(
  pool: GraphicsResourcePool,
  shirtColor: number,
  skinColor: number,
  hairColor: number,
  withBag: boolean,
  shadowsEnabled: boolean
): { group: THREE.Group; legs: THREE.Object3D[]; arms: THREE.Object3D[] } {
  const group = new THREE.Group();

  const shirtMat = pool.getStandardMaterial(`ped_shirt_${shirtColor}`, { color: shirtColor, roughness: 0.78 });
  const pantsMat = pool.getStandardMaterial('ped_pants_dark', { color: 0x1e293b, roughness: 0.88 });
  const shoeMat = pool.getStandardMaterial('ped_shoe', { color: 0x0f172a, roughness: 0.65 });
  const skinMat = pool.getStandardMaterial(`ped_skin_${skinColor}`, { color: skinColor, roughness: 0.65 });
  const hairMat = pool.getStandardMaterial(`ped_hair_${hairColor}`, { color: hairColor, roughness: 0.85 });

  // Pernas com pivô no quadril (y = 0.78)
  const legGeo = pool.getGeometry('ped_leg_v2', () => new THREE.BoxGeometry(0.15, 0.66, 0.16));
  const shoeGeo = pool.getGeometry('ped_shoe_v2', () => new THREE.BoxGeometry(0.16, 0.1, 0.24));
  const legs: THREE.Object3D[] = [];
  for (const lx of [-0.11, 0.11]) {
    const pivot = new THREE.Group();
    pivot.position.set(lx, 0.78, 0);
    const leg = new THREE.Mesh(legGeo, pantsMat);
    leg.position.set(0, -0.33, 0);
    leg.castShadow = shadowsEnabled;
    pivot.add(leg);
    const shoe = new THREE.Mesh(shoeGeo, shoeMat);
    shoe.position.set(0, -0.71, 0.04);
    pivot.add(shoe);
    group.add(pivot);
    legs.push(pivot);
  }

  // Torso
  const torso = new THREE.Mesh(
    pool.getGeometry('ped_torso_v2', () => new THREE.BoxGeometry(0.42, 0.54, 0.24)),
    shirtMat
  );
  torso.position.set(0, 1.07, 0);
  torso.castShadow = shadowsEnabled;
  group.add(torso);

  // Braços articulados
  const armGeo = pool.getGeometry('ped_arm_v2', () => new THREE.BoxGeometry(0.12, 0.48, 0.12));
  const arms: THREE.Object3D[] = [];
  for (const ax of [-0.27, 0.27]) {
    const pivot = new THREE.Group();
    pivot.position.set(ax, 1.3, 0);
    const arm = new THREE.Mesh(armGeo, shirtMat);
    arm.position.set(0, -0.22, 0);
    pivot.add(arm);
    group.add(pivot);
    arms.push(pivot);
  }

  if (withBag) {
    const bagMat = pool.getStandardMaterial('ped_bag', { color: 0x78350f, roughness: 0.7, metalness: 0.15 });
    const bag = new THREE.Mesh(
      pool.getGeometry('ped_bag_geo', () => new THREE.BoxGeometry(0.12, 0.28, 0.34)),
      bagMat
    );
    bag.position.set(0.28, 0.92, -0.02);
    group.add(bag);
  }

  // Cabeça + cabelo
  const head = new THREE.Mesh(
    pool.getGeometry('ped_head_v2', () => new THREE.BoxGeometry(0.24, 0.26, 0.24)),
    skinMat
  );
  head.position.set(0, 1.52, 0);
  head.castShadow = shadowsEnabled;
  group.add(head);

  const hair = new THREE.Mesh(
    pool.getGeometry('ped_hair_v2', () => new THREE.BoxGeometry(0.26, 0.1, 0.26)),
    hairMat
  );
  hair.position.set(0, 1.66, -0.01);
  group.add(hair);

  return { group, legs, arms };
}

/**
 * Árvore urbana estilizada com canteiro de concreto, tronco cônico, galhos e copa em camadas.
 */
export function createDetailedTree(
  pool: GraphicsResourcePool,
  shadowsEnabled: boolean,
  scale = 1.0
): THREE.Group {
  const group = new THREE.Group();

  const curbMat = pool.getStandardMaterial('tree_curb', { color: 0x64748b, roughness: 0.9 });
  const soilMat = pool.getStandardMaterial('tree_soil', { color: 0x3b281c, roughness: 0.95 });
  const trunkMat = pool.getStandardMaterial('tree_trunk_v2', { color: 0x5c3a21, roughness: 0.92 });
  const leavesMainMat = pool.getStandardMaterial('tree_leaves_main', {
    color: 0x15803d,
    roughness: 0.82,
    metalness: 0.04,
  });
  const leavesLightMat = pool.getStandardMaterial('tree_leaves_light', {
    color: 0x22c55e,
    roughness: 0.78,
    metalness: 0.04,
  });

  // Canteiro / mureta na calçada
  const curb = new THREE.Mesh(
    pool.getGeometry('tree_curb_geo', () => new THREE.BoxGeometry(1.5, 0.16, 1.5)),
    curbMat
  );
  curb.position.y = 0.18;
  group.add(curb);

  const soil = new THREE.Mesh(
    pool.getGeometry('tree_soil_geo', () => new THREE.BoxGeometry(1.22, 0.18, 1.22)),
    soilMat
  );
  soil.position.y = 0.19;
  group.add(soil);

  // Tronco principal
  const trunk = new THREE.Mesh(
    pool.getGeometry('tree_trunk_v2_geo', () => new THREE.CylinderGeometry(0.18, 0.32, 3.1, 8)),
    trunkMat
  );
  trunk.position.y = 1.65;
  trunk.castShadow = shadowsEnabled;
  group.add(trunk);

  // Galhos inclinados
  const branchGeo = pool.getGeometry('tree_branch_geo', () => new THREE.CylinderGeometry(0.08, 0.13, 1.3, 6));
  const branchL = new THREE.Mesh(branchGeo, trunkMat);
  branchL.position.set(-0.42, 2.85, 0.1);
  branchL.rotation.z = 0.58;
  group.add(branchL);

  const branchR = new THREE.Mesh(branchGeo, trunkMat);
  branchR.position.set(0.42, 2.95, -0.18);
  branchR.rotation.z = -0.52;
  branchR.rotation.x = -0.2;
  group.add(branchR);

  // Copa multicamada em dois tons
  const canopyA = new THREE.Mesh(
    pool.getGeometry('tree_canopy_a', () => new THREE.DodecahedronGeometry(1.45, 1)),
    leavesMainMat
  );
  canopyA.position.set(0, 3.7, 0);
  canopyA.scale.set(1.12, 0.92, 1.12);
  canopyA.castShadow = shadowsEnabled;
  group.add(canopyA);

  const canopyB = new THREE.Mesh(
    pool.getGeometry('tree_canopy_b', () => new THREE.DodecahedronGeometry(1.05, 1)),
    leavesLightMat
  );
  canopyB.position.set(0.65, 4.35, 0.35);
  canopyB.castShadow = shadowsEnabled;
  group.add(canopyB);

  const canopyC = new THREE.Mesh(
    pool.getGeometry('tree_canopy_c', () => new THREE.DodecahedronGeometry(0.95, 1)),
    leavesMainMat
  );
  canopyC.position.set(-0.7, 3.9, -0.35);
  canopyC.castShadow = shadowsEnabled;
  group.add(canopyC);

  group.scale.setScalar(scale);
  return group;
}

/**
 * Poste urbano clássico com base de ferro fundido, haste afilada, braço e luminária LED.
 */
export function createStreetLamp(pool: GraphicsResourcePool, shadowsEnabled: boolean): THREE.Group {
  const group = new THREE.Group();
  const metalMat = pool.getStandardMaterial('lamp_metal_v2', {
    color: 0x334155,
    metalness: 0.78,
    roughness: 0.3,
  });
  const bulbMat = pool.getBasicMaterial('lamp_bulb_v2', { color: 0xfef9c3 });

  const base = new THREE.Mesh(
    pool.getGeometry('lamp_base_v2', () => new THREE.CylinderGeometry(0.22, 0.3, 0.7, 8)),
    metalMat
  );
  base.position.y = 0.35;
  group.add(base);

  const pole = new THREE.Mesh(
    pool.getGeometry('lamp_pole_v2', () => new THREE.CylinderGeometry(0.08, 0.14, 5.4, 8)),
    metalMat
  );
  pole.position.y = 3.2;
  pole.castShadow = shadowsEnabled;
  group.add(pole);

  const arm = new THREE.Mesh(
    pool.getGeometry('lamp_arm_v2', () => new THREE.BoxGeometry(1.65, 0.1, 0.1)),
    metalMat
  );
  arm.position.set(0.76, 5.85, 0);
  group.add(arm);

  const hood = new THREE.Mesh(
    pool.getGeometry('lamp_hood_v2', () => new THREE.BoxGeometry(0.62, 0.14, 0.32)),
    metalMat
  );
  hood.position.set(1.5, 5.8, 0);
  group.add(hood);

  const lens = new THREE.Mesh(
    pool.getGeometry('lamp_lens_v2', () => new THREE.BoxGeometry(0.5, 0.06, 0.24)),
    bulbMat
  );
  lens.position.set(1.5, 5.71, 0);
  group.add(lens);

  // Halo suave no chão sob a luminária (acende progressivamente ao anoitecer)
  const haloMat = pool.getBasicMaterial('lamp_glow_halo', {
    color: 0xfef08a,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const halo = new THREE.Mesh(
    pool.getGeometry('lamp_glow_halo_geo', () => new THREE.CircleGeometry(2.8, 18)),
    haloMat
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.set(1.5, 0.23, 0);
  group.add(halo);

  return group;
}

/**
 * Banco de praça / calçada com ripas de madeira e pés de ferro.
 */
export function createStreetBench(pool: GraphicsResourcePool, shadowsEnabled: boolean): THREE.Group {
  const group = new THREE.Group();
  const woodMat = pool.getStandardMaterial('bench_wood', { color: 0x9a5b2c, roughness: 0.78, metalness: 0.05 });
  const ironMat = pool.getStandardMaterial('bench_iron', { color: 0x1e293b, roughness: 0.45, metalness: 0.75 });

  const slatGeo = pool.getGeometry('bench_slat', () => new THREE.BoxGeometry(2.0, 0.07, 0.16));
  for (let i = 0; i < 3; i++) {
    const seat = new THREE.Mesh(slatGeo, woodMat);
    seat.position.set(0, 0.5, -0.18 + i * 0.18);
    seat.castShadow = shadowsEnabled;
    group.add(seat);
  }
  for (let i = 0; i < 2; i++) {
    const back = new THREE.Mesh(slatGeo, woodMat);
    back.position.set(0, 0.78 + i * 0.2, -0.3);
    back.rotation.x = -0.18;
    back.castShadow = shadowsEnabled;
    group.add(back);
  }

  const legGeo = pool.getGeometry('bench_leg', () => new THREE.BoxGeometry(0.08, 0.52, 0.52));
  for (const lx of [-0.82, 0.82]) {
    const leg = new THREE.Mesh(legGeo, ironMat);
    leg.position.set(lx, 0.26, -0.02);
    group.add(leg);
  }
  return group;
}

/**
 * Lixeira urbana municipal e hidrante detalhado.
 */
export function createTrashBin(pool: GraphicsResourcePool): THREE.Group {
  const group = new THREE.Group();
  const bodyMat = pool.getStandardMaterial('trash_body', { color: 0x0f766e, roughness: 0.55, metalness: 0.3 });
  const capMat = pool.getStandardMaterial('trash_cap', { color: 0x1e293b, roughness: 0.6, metalness: 0.4 });

  const stand = new THREE.Mesh(
    pool.getGeometry('trash_stand', () => new THREE.CylinderGeometry(0.05, 0.06, 0.4, 8)),
    capMat
  );
  stand.position.y = 0.2;
  group.add(stand);

  const bin = new THREE.Mesh(
    pool.getGeometry('trash_bin', () => new THREE.CylinderGeometry(0.24, 0.2, 0.58, 10)),
    bodyMat
  );
  bin.position.y = 0.66;
  group.add(bin);

  const lid = new THREE.Mesh(
    pool.getGeometry('trash_lid', () => new THREE.CylinderGeometry(0.26, 0.26, 0.08, 10)),
    capMat
  );
  lid.position.y = 0.98;
  group.add(lid);

  return group;
}

/**
 * Ponto de ônibus envidraçado na calçada oposta.
 */
export function createBusStop(pool: GraphicsResourcePool, shadowsEnabled: boolean): THREE.Group {
  const group = new THREE.Group();
  const frameMat = pool.getStandardMaterial('bus_frame', { color: 0x334155, metalness: 0.8, roughness: 0.28 });
  const glassMat = pool.getStandardMaterial('bus_glass', {
    color: 0x93c5fd,
    roughness: 0.1,
    metalness: 0.2,
    transparent: true,
    opacity: 0.42,
  });
  const adMat = pool.getStandardMaterial('bus_ad', {
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.35,
    roughness: 0.3,
  });

  const postGeo = pool.getGeometry('bus_post', () => new THREE.BoxGeometry(0.12, 2.7, 0.12));
  for (const px of [-2.2, 0, 2.2]) {
    const post = new THREE.Mesh(postGeo, frameMat);
    post.position.set(px, 1.35, -0.7);
    post.castShadow = shadowsEnabled;
    group.add(post);
  }

  const roof = new THREE.Mesh(
    pool.getGeometry('bus_roof', () => new THREE.BoxGeometry(4.9, 0.14, 1.9)),
    frameMat
  );
  roof.position.set(0, 2.74, 0);
  roof.castShadow = shadowsEnabled;
  group.add(roof);

  const backGlass = new THREE.Mesh(
    pool.getGeometry('bus_back_glass', () => new THREE.BoxGeometry(4.3, 2.2, 0.06)),
    glassMat
  );
  backGlass.position.set(0, 1.35, -0.68);
  group.add(backGlass);

  const adPanel = new THREE.Mesh(
    pool.getGeometry('bus_ad_panel', () => new THREE.BoxGeometry(0.18, 2.1, 1.3)),
    adMat
  );
  adPanel.position.set(-2.22, 1.35, 0);
  group.add(adPanel);

  const bench = createStreetBench(pool, shadowsEnabled);
  bench.position.set(0.5, 0, -0.15);
  group.add(bench);

  return group;
}

/**
 * Prédio vizinho brasileiro com térreo comercial (vitrines e toldo),
 * frisos de pavimento, janelas instanciadas e caixa d'água no topo.
 */
export function createDetailedNeighborBuilding(
  pool: GraphicsResourcePool,
  w: number,
  h: number,
  d: number,
  wallColor: number,
  windowColor: number,
  awningColor: number,
  shadowsEnabled: boolean
): THREE.Group {
  const group = new THREE.Group();

  const wallMat = pool.getStandardMaterial(`bldg_wall_${wallColor}`, {
    color: wallColor,
    roughness: 0.78,
    metalness: 0.08,
  });
  const baseMat = pool.getStandardMaterial('bldg_ground_base', {
    color: 0x1e293b,
    roughness: 0.65,
    metalness: 0.2,
  });
  const trimMat = pool.getStandardMaterial('bldg_concrete_trim', {
    color: 0x94a3b8,
    roughness: 0.85,
    metalness: 0.05,
  });
  const shopGlassMat = pool.getStandardMaterial('bldg_shop_glass', {
    color: 0x38bdf8,
    roughness: 0.15,
    metalness: 0.65,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.16,
  });
  const awningMat = pool.getStandardMaterial(`bldg_awning_${awningColor}`, {
    color: awningColor,
    roughness: 0.75,
  });

  // Base comercial térrea (3.6m de altura)
  const groundH = Math.min(3.8, h * 0.35);
  const ground = new THREE.Mesh(new THREE.BoxGeometry(w + 0.15, groundH, d + 0.15), baseMat);
  ground.position.y = groundH / 2;
  ground.castShadow = shadowsEnabled;
  ground.receiveShadow = shadowsEnabled;
  group.add(ground);

  // Vitrine do comércio vizinho + toldo inclinado
  const shopWindow = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 2.2, 0.12), shopGlassMat);
  shopWindow.position.set(0, 1.5, d / 2 + 0.09);
  group.add(shopWindow);

  const shopAwning = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 0.16, 1.3), awningMat);
  shopAwning.position.set(0, groundH - 0.55, d / 2 + 0.65);
  shopAwning.rotation.x = 0.25;
  group.add(shopAwning);

  // Torre superior
  const upperH = Math.max(2, h - groundH);
  const upper = new THREE.Mesh(new THREE.BoxGeometry(w, upperH, d), wallMat);
  upper.position.y = groundH + upperH / 2;
  upper.castShadow = shadowsEnabled;
  upper.receiveShadow = shadowsEnabled;
  group.add(upper);

  // Friso divisório entre térreo e pavimentos superiores
  const ledge = new THREE.Mesh(new THREE.BoxGeometry(w + 0.45, 0.32, d + 0.45), trimMat);
  ledge.position.y = groundH + 0.1;
  group.add(ledge);

  // Janelas instanciadas nos pavimentos superiores (1 draw call por prédio)
  const rows = Math.max(1, Math.floor(upperH / 3.0));
  const cols = Math.max(2, Math.floor(w / 3.0));
  const count = rows * cols;
  const winGeo = pool.getGeometry('bldg_window_v2', () => new THREE.BoxGeometry(1.35, 1.55, 0.14));
  const winMat = pool.getStandardMaterial(`bldg_win_${windowColor}`, {
    color: windowColor,
    roughness: 0.18,
    metalness: 0.78,
    emissive: windowColor,
    emissiveIntensity: 0.22,
  });
  const winInst = new THREE.InstancedMesh(winGeo, winMat, count);
  _instQuat.identity();
  let idx = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      _instPos.set((c - (cols - 1) / 2) * 2.8, groundH + 1.65 + r * 2.85, d / 2 + 0.05);
      _instMatrix.compose(_instPos, _instQuat, _instScale);
      winInst.setMatrixAt(idx++, _instMatrix);
    }
  }
  winInst.instanceMatrix.needsUpdate = true;
  winInst.computeBoundingSphere();
  group.add(winInst);

  // Platibanda / cobertura
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.7, d + 0.5), baseMat);
  parapet.position.y = h + 0.35;
  group.add(parapet);

  // Casa de máquinas + caixa d'água azul brasileira no terraço
  const penthouse = new THREE.Mesh(new THREE.BoxGeometry(w * 0.26, 2.2, d * 0.28), trimMat);
  penthouse.position.set(-w * 0.2, h + 1.4, -d * 0.15);
  group.add(penthouse);

  const tankMat = pool.getStandardMaterial('water_tank_blue', {
    color: 0x0284c7,
    roughness: 0.45,
    metalness: 0.15,
  });
  const tank = new THREE.Mesh(
    pool.getGeometry('water_tank_geo', () => new THREE.CylinderGeometry(0.85, 0.95, 1.25, 12)),
    tankMat
  );
  tank.position.set(w * 0.22, h + 1.15, -d * 0.1);
  group.add(tank);

  return group;
}

/**
 * Mobilia as 3 estações interativas dentro do imóvel (Balcão de Operações,
 * Bancada de Melhorias e Mesa Financeira) para exploração em 1ª e 3ª pessoa.
 */
export function buildInteriorStationsFurniture(
  pool: GraphicsResourcePool,
  themeHex: number,
  isCleaned: boolean,
  shadowsEnabled: boolean
): THREE.Group {
  const group = new THREE.Group();

  const deskWoodMat = pool.getStandardMaterial('station_wood', {
    color: isCleaned ? 0xb45309 : 0x573b24,
    roughness: 0.72,
    metalness: 0.05,
  });
  const metalMat = pool.getStandardMaterial('station_metal', {
    color: 0x1e293b,
    roughness: 0.4,
    metalness: 0.72,
  });
  const screenMat = pool.getBasicMaterial(`station_screen_${themeHex}`, { color: themeHex });
  const counterFrontMat = pool.getStandardMaterial(`station_counter_${themeHex}`, {
    color: isCleaned ? 0xf8fafc : 0x64748b,
    roughness: 0.45,
    metalness: 0.15,
  });

  // 1. Balcão de Operações (x: 4.5, z: 2.2) -> Planejar o Dia
  const counter = new THREE.Group();
  counter.position.set(4.5, 0.2, 2.2);
  const counterBody = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.0, 0.95), counterFrontMat);
  counterBody.position.y = 0.5;
  counterBody.castShadow = shadowsEnabled;
  counterBody.receiveShadow = shadowsEnabled;
  counter.add(counterBody);

  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.1, 1.08), deskWoodMat);
  counterTop.position.y = 1.03;
  counter.add(counterTop);

  const posStand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.14), metalMat);
  posStand.position.set(-0.4, 1.2, 0);
  counter.add(posStand);

  const posScreen = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.36, 0.06), metalMat);
  posScreen.position.set(-0.4, 1.42, 0);
  posScreen.rotation.x = -0.18;
  counter.add(posScreen);

  const posGlow = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.28, 0.02), screenMat);
  posGlow.position.set(-0.4, 1.42, 0.035);
  posGlow.rotation.x = -0.18;
  counter.add(posGlow);
  group.add(counter);

  // 2. Mesa de Gestão / Relatório Financeiro (x: 4.8, z: -3.2) -> Analytics
  const officeDesk = new THREE.Group();
  officeDesk.position.set(4.8, 0.2, -3.2);
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 1.05), deskWoodMat);
  deskTop.position.y = 0.78;
  deskTop.castShadow = shadowsEnabled;
  officeDesk.add(deskTop);

  for (const lx of [-0.95, 0.95]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.78, 0.92), metalMat);
    leg.position.set(lx, 0.39, 0);
    officeDesk.add(leg);
  }
  // Notebook aberto sobre a mesa
  const laptopBase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.32), metalMat);
  laptopBase.position.set(0, 0.84, 0.08);
  officeDesk.add(laptopBase);

  const laptopLid = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.3, 0.03), metalMat);
  laptopLid.position.set(0, 0.98, -0.07);
  laptopLid.rotation.x = -0.22;
  officeDesk.add(laptopLid);

  const laptopScreen = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.24, 0.015), screenMat);
  laptopScreen.position.set(0, 0.98, -0.05);
  laptopScreen.rotation.x = -0.22;
  officeDesk.add(laptopScreen);
  group.add(officeDesk);

  // 3. Bancada de Melhorias e Ferramentas (x: -4.9, z: -2.6) -> Upgrades
  const workbench = new THREE.Group();
  workbench.position.set(-4.9, 0.2, -2.6);
  const benchBase = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 0.95), metalMat);
  benchBase.position.y = 0.45;
  benchBase.castShadow = shadowsEnabled;
  workbench.add(benchBase);

  const benchTop = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.1, 1.05), deskWoodMat);
  benchTop.position.y = 0.93;
  workbench.add(benchTop);

  const pegboard = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 1.15, 0.08),
    pool.getStandardMaterial('pegboard_mat', { color: 0x334155, roughness: 0.7, metalness: 0.4 })
  );
  pegboard.position.set(0, 1.55, -0.45);
  workbench.add(pegboard);

  // Caixa de ferramentas azul/laranja
  const toolbox = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.32, 0.34),
    pool.getStandardMaterial('toolbox_red', { color: 0xdc2626, roughness: 0.4, metalness: 0.5 })
  );
  toolbox.position.set(-0.5, 1.14, 0.05);
  workbench.add(toolbox);
  group.add(workbench);

  return group;
}

/**
 * Constrói equipamentos compostos e detalhados específicos de cada um dos 10 segmentos,
 * deixando o corredor central (x entre -1.6 e +1.6) totalmente livre para o personagem andar!
 */
export function buildDetailedSegmentEquipment(
  pool: GraphicsResourcePool,
  enterpriseId: EnterpriseId,
  shadowsEnabled: boolean
): THREE.Group {
  const group = new THREE.Group();
  const steelMat = pool.getStandardMaterial('eq_steel', { color: 0x475569, metalness: 0.72, roughness: 0.28 });
  const darkMetalMat = pool.getStandardMaterial('eq_dark_metal', { color: 0x0f172a, metalness: 0.8, roughness: 0.25 });
  const whiteMat = pool.getStandardMaterial('eq_white', { color: 0xf8fafc, metalness: 0.15, roughness: 0.35 });
  const woodMat = pool.getStandardMaterial('eq_wood', { color: 0xb45309, roughness: 0.75, metalness: 0.05 });
  const glassMat = pool.getStandardMaterial('eq_glass', {
    color: 0xbae6fd,
    roughness: 0.1,
    metalness: 0.2,
    transparent: true,
    opacity: 0.45,
  });

  if (enterpriseId === 'grafica') {
    // Plotter industrial + cartuchos CMYK + rolo de papel
    const plotter = new THREE.Group();
    plotter.position.set(-4.3, 0.2, 1.6);

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.25, 1.3), steelMat);
    chassis.position.y = 0.68;
    chassis.castShadow = shadowsEnabled;
    plotter.add(chassis);

    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 2.3, 14), whiteMat);
    roll.rotation.z = Math.PI / 2;
    roll.position.set(0, 1.48, -0.2);
    plotter.add(roll);

    const paperSheet = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.03, 0.85), whiteMat);
    paperSheet.position.set(0, 1.15, 0.55);
    paperSheet.rotation.x = 0.35;
    plotter.add(paperSheet);

    // 4 cilindros de tinta CMYK
    const cmyk = [0x06b6d4, 0xec4899, 0xfacc15, 0x18181b];
    cmyk.forEach((col, i) => {
      const tank = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.42, 10),
        pool.getStandardMaterial(`ink_${col}`, { color: col, roughness: 0.35, metalness: 0.2 })
      );
      tank.position.set(-0.7 + i * 0.32, 1.48, 0.42);
      plotter.add(tank);
    });
    group.add(plotter);
  } else if (enterpriseId === 'padaria') {
    // Forno lastro com visor brilhante + vitrine de bolos e pães
    const oven = new THREE.Group();
    oven.position.set(-4.5, 0.2, 1.4);

    const ovenBody = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.3, 1.7), steelMat);
    ovenBody.position.y = 1.15;
    ovenBody.castShadow = shadowsEnabled;
    oven.add(ovenBody);

    const hearthGlow = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.55, 0.08),
      pool.getBasicMaterial('oven_fire', { color: 0xfb923c })
    );
    hearthGlow.position.set(0, 1.35, 0.86);
    oven.add(hearthGlow);

    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 2.4, 10), darkMetalMat);
    chimney.position.set(0, 3.4, -0.2);
    oven.add(chimney);
    group.add(oven);

    // Vitrine refrigerada de confeitaria
    const showcase = new THREE.Group();
    showcase.position.set(-0.3, 0.2, -3.4);
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.72, 1.1), whiteMat);
    base.position.y = 0.36;
    showcase.add(base);
    const dome = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.65, 1.05), glassMat);
    dome.position.y = 1.04;
    showcase.add(dome);
    const cakeColors = [0xf59e0b, 0xf472b6, 0x78350f];
    cakeColors.forEach((col, i) => {
      const cake = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.26, 0.24, 12),
        pool.getStandardMaterial(`cake_${col}`, { color: col, roughness: 0.6 })
      );
      cake.position.set(-0.9 + i * 0.9, 0.86, 0);
      showcase.add(cake);
    });
    group.add(showcase);
  } else if (enterpriseId === 'oficina') {
    // Elevador hidráulico de 2 colunas + carrinho de ferramentas vermelho + pilha de pneus
    const liftMat = pool.getStandardMaterial('eq_lift_red', { color: 0xdc2626, metalness: 0.65, roughness: 0.28 });
    const lift = new THREE.Group();
    lift.position.set(-3.4, 0.2, 0.8);
    for (const lx of [-1.45, 1.45]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.8, 0.36), liftMat);
      post.position.set(lx, 1.9, 0);
      post.castShadow = shadowsEnabled;
      lift.add(post);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 0.24), darkMetalMat);
      arm.position.set(lx > 0 ? lx - 0.55 : lx + 0.55, 0.55, 0.35);
      lift.add(arm);
    }
    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.2, 0.24), liftMat);
    crossBeam.position.set(0, 3.82, 0);
    lift.add(crossBeam);
    group.add(lift);

    // Pilha de pneus
    const tireMat = pool.getStandardMaterial('car_tire', { color: 0x18181b, roughness: 0.92 });
    for (let i = 0; i < 3; i++) {
      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.14, 8, 16), tireMat);
      tire.rotation.x = Math.PI / 2;
      tire.position.set(-0.4, 0.36 + i * 0.28, -3.5);
      group.add(tire);
    }
  } else if (enterpriseId === 'assistencia') {
    // Bancada ESD com osciloscópio, luminária articulada e estante de peças
    const esd = new THREE.Group();
    esd.position.set(-3.9, 0.2, 1.5);
    const matBlue = pool.getStandardMaterial('eq_esd_blue', { color: 0x0284c7, roughness: 0.5, metalness: 0.3 });
    const table = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.95, 1.25), steelMat);
    table.position.y = 0.48;
    esd.add(table);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.04, 0.95), matBlue);
    pad.position.y = 0.97;
    esd.add(pad);
    const scope = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.45, 0.38), whiteMat);
    scope.position.set(-0.6, 1.22, -0.25);
    esd.add(scope);
    const scopeScreen = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.28, 0.03),
      pool.getBasicMaterial('eq_scope_green', { color: 0x22c55e })
    );
    scopeScreen.position.set(-0.6, 1.24, -0.05);
    esd.add(scopeScreen);
    group.add(esd);
  } else if (enterpriseId === 'estudio') {
    // Fundo infinito + 2 softboxes em tripé + câmera DSLR
    const studio = new THREE.Group();
    studio.position.set(-3.5, 0.2, 0.6);
    const backdrop = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.1, 0.14), whiteMat);
    backdrop.position.set(0, 1.55, -1.6);
    studio.add(backdrop);
    const floorDrop = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.05, 2.2), whiteMat);
    floorDrop.position.set(0, 0.03, -0.5);
    studio.add(floorDrop);

    const glowMat = pool.getBasicMaterial('studio_softbox', { color: 0xffffff });
    for (const sx of [-1.4, 1.4]) {
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 2.3, 8), darkMetalMat);
      stand.position.set(sx, 1.15, 0.9);
      studio.add(stand);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.65, 0.35), darkMetalMat);
      box.position.set(sx, 2.35, 0.9);
      box.rotation.y = sx > 0 ? -0.5 : 0.5;
      studio.add(box);
      const diffuser = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.58, 0.04), glowMat);
      diffuser.position.set(sx, 2.35, 0.72);
      diffuser.rotation.y = sx > 0 ? -0.5 : 0.5;
      studio.add(diffuser);
    }
    group.add(studio);
  } else if (enterpriseId === 'roupas') {
    // Araras cromadas com roupas coloridas + manequim em pedestal
    const rack = new THREE.Group();
    rack.position.set(-4.1, 0.2, 1.4);
    const chrome = pool.getStandardMaterial('eq_chrome', { color: 0xe2e8f0, metalness: 0.9, roughness: 0.15 });
    for (const rx of [-1.2, 1.2]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.8, 8), chrome);
      leg.position.set(rx, 0.9, 0);
      rack.add(leg);
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.5, 8), chrome);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 1.8, 0);
    rack.add(bar);

    const clothColors = [0x818cf8, 0xf43f5e, 0x10b981, 0xfacc15, 0x38bdf8, 0xf8fafc];
    clothColors.forEach((col, i) => {
      const garment = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.92, 0.45),
        pool.getStandardMaterial(`cloth_${col}`, { color: col, roughness: 0.8 })
      );
      garment.position.set(-0.95 + i * 0.38, 1.25, 0);
      rack.add(garment);
    });
    group.add(rack);
  } else if (enterpriseId === 'eletronicos') {
    // Ilha expositora iluminada + painel demo na parede traseira
    const island = new THREE.Group();
    island.position.set(-3.9, 0.2, 1.4);
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.82, 1.15), darkMetalMat);
    base.position.y = 0.41;
    island.add(base);
    const topGlass = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.42, 1.1), glassMat);
    topGlass.position.y = 1.03;
    island.add(topGlass);
    const neonTrim = new THREE.Mesh(
      new THREE.BoxGeometry(2.84, 0.06, 1.18),
      pool.getBasicMaterial('eq_cyan_led', { color: 0x06b6d4 })
    );
    neonTrim.position.y = 0.82;
    island.add(neonTrim);
    group.add(island);

    // TV Demo na parede traseira
    const tvFrame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.8, 0.14), darkMetalMat);
    tvFrame.position.set(-0.2, 2.5, -4.68);
    group.add(tvFrame);
    const tvScreen = new THREE.Mesh(
      new THREE.BoxGeometry(2.96, 1.56, 0.04),
      pool.getBasicMaterial('eq_tv_screen', { color: 0x0ea5e9 })
    );
    tvScreen.position.set(-0.2, 2.5, -4.59);
    group.add(tvScreen);
  } else if (enterpriseId === 'brinquedos') {
    // Gôndola colorida de brinquedos + blocos empilhados
    const gondola = new THREE.Group();
    gondola.position.set(-4.1, 0.2, 1.4);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.0, 0.95), whiteMat);
    frame.position.y = 1.0;
    gondola.add(frame);

    const toyColors = [0xa855f7, 0xf59e0b, 0xef4444, 0x22c55e, 0x38bdf8];
    for (let row = 0; row < 2; row++) {
      for (let c = 0; c < 4; c++) {
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(0.45, 0.42, 0.42),
          pool.getStandardMaterial(`toy_${toyColors[(row * 4 + c) % toyColors.length]}`, {
            color: toyColors[(row * 4 + c) % toyColors.length],
            roughness: 0.45,
          })
        );
        box.position.set(-0.85 + c * 0.56, 0.65 + row * 0.72, 0.35);
        gondola.add(box);
      }
    }
    group.add(gondola);
  } else if (enterpriseId === 'marcenaria') {
    // Serra circular de bancada + pilha de tábuas de madeira nobre
    const saw = new THREE.Group();
    saw.position.set(-4.0, 0.2, 1.4);
    const table = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.92, 1.5), steelMat);
    table.position.y = 0.46;
    saw.add(table);
    const blade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.04, 18),
      pool.getStandardMaterial('eq_blade', { color: 0xe2e8f0, metalness: 0.95, roughness: 0.12 })
    );
    blade.rotation.x = Math.PI / 2;
    blade.position.set(0, 1.0, 0);
    saw.add(blade);
    const plank = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 0.45), woodMat);
    plank.position.set(0.1, 0.98, 0.36);
    saw.add(plank);
    group.add(saw);
  } else {
    // Agência de publicidade: ilha criativa com monitores duplos + quadro de briefing
    const studioDesk = new THREE.Group();
    studioDesk.position.set(-4.0, 0.2, 1.4);
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.1, 1.3), whiteMat);
    top.position.y = 0.82;
    studioDesk.add(top);
    for (const lx of [-1.25, 1.25]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.82, 1.1), darkMetalMat);
      leg.position.set(lx, 0.41, 0);
      studioDesk.add(leg);
    }
    const screenMat = pool.getBasicMaterial('eq_agency_screen', { color: 0x10b981 });
    for (const mx of [-0.55, 0.55]) {
      const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.52, 0.06), darkMetalMat);
      monitor.position.set(mx, 1.22, -0.15);
      studioDesk.add(monitor);
      const display = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.42, 0.02), screenMat);
      display.position.set(mx, 1.22, -0.11);
      studioDesk.add(display);
    }
    group.add(studioDesk);
  }

  return group;
}
