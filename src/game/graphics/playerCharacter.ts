/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

/**
 * Personagem 3D jogável do empreendedor com pivô inferior central em y = 0,
 * articulação completa de pernas, braços, tronco, cabeça e prancheta/tablet,
 * com suporte limpo a 3ª Pessoa e ocultação em 1ª Pessoa.
 */
export class PlayerCharacterRig {
  public readonly root: THREE.Group;
  private readonly bodyRoot: THREE.Group;
  private readonly torsoGroup: THREE.Group;
  private readonly headGroup: THREE.Group;
  private readonly leftLegPivot: THREE.Group;
  private readonly rightLegPivot: THREE.Group;
  private readonly leftArmPivot: THREE.Group;
  private readonly rightArmPivot: THREE.Group;

  private readonly accentMaterial: THREE.MeshStandardMaterial;
  private readonly screenMaterial: THREE.MeshBasicMaterial;
  private walkCycle = 0;
  private idleTime = 0;

  constructor(shadowsEnabled: boolean, accentHex = 0x38bdf8) {
    this.root = new THREE.Group();
    this.root.name = 'PlayerEntrepreneur';

    this.bodyRoot = new THREE.Group();
    this.root.add(this.bodyRoot);

    const jacketMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.72,
      metalness: 0.12,
    });
    const shirtMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.75,
      metalness: 0.04,
    });
    const pantsMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.85,
      metalness: 0.05,
    });
    const shoeMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.55,
      metalness: 0.2,
    });
    const soleMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.8,
      metalness: 0.05,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xe6b58a,
      roughness: 0.65,
      metalness: 0.02,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: 0x1c1411,
      roughness: 0.88,
      metalness: 0.05,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.25,
      metalness: 0.2,
    });
    const beltMat = new THREE.MeshStandardMaterial({
      color: 0x451a03,
      roughness: 0.6,
      metalness: 0.15,
    });
    const buckleMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.28,
      metalness: 0.85,
    });
    this.accentMaterial = new THREE.MeshStandardMaterial({
      color: accentHex,
      roughness: 0.45,
      metalness: 0.25,
      emissive: accentHex,
      emissiveIntensity: 0.18,
    });
    const tabletBodyMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.32,
      metalness: 0.75,
    });
    this.screenMaterial = new THREE.MeshBasicMaterial({
      color: accentHex,
    });

    // --- Pernas Articuladas (pivô no quadril em y = 0.84) ---
    this.leftLegPivot = this.createLeg(pantsMat, shoeMat, soleMat, shadowsEnabled);
    this.leftLegPivot.position.set(-0.13, 0.84, 0);
    this.bodyRoot.add(this.leftLegPivot);

    this.rightLegPivot = this.createLeg(pantsMat, shoeMat, soleMat, shadowsEnabled);
    this.rightLegPivot.position.set(0.13, 0.84, 0);
    this.bodyRoot.add(this.rightLegPivot);

    // --- Tronco / Blazer Corporativo ---
    this.torsoGroup = new THREE.Group();
    this.torsoGroup.position.set(0, 0.84, 0);
    this.bodyRoot.add(this.torsoGroup);

    // Quadril / cinto
    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.24), pantsMat);
    pelvis.position.set(0, 0.04, 0);
    pelvis.castShadow = shadowsEnabled;
    this.torsoGroup.add(pelvis);

    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.055, 0.255), beltMat);
    belt.position.set(0, 0.09, 0);
    this.torsoGroup.add(belt);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.03), buckleMat);
    buckle.position.set(0, 0.09, 0.13);
    this.torsoGroup.add(buckle);

    // Blazer principal
    const jacket = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.5, 0.26), jacketMat);
    jacket.position.set(0, 0.35, 0);
    jacket.castShadow = shadowsEnabled;
    this.torsoGroup.add(jacket);

    // Camisa frontal + gravata/crachá temático da empresa
    const shirtFront = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 0.04), shirtMat);
    shirtFront.position.set(0, 0.37, 0.12);
    this.torsoGroup.add(shirtFront);

    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.3, 0.03), this.accentMaterial);
    tie.position.set(0, 0.36, 0.145);
    this.torsoGroup.add(tie);

    // Crachá / broche de empreendedor no peito esquerdo
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.025), this.accentMaterial);
    badge.position.set(0.13, 0.44, 0.135);
    this.torsoGroup.add(badge);

    // Gola da camisa
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.07, 10), shirtMat);
    collar.position.set(0, 0.61, 0);
    this.torsoGroup.add(collar);

    // --- Braços Articulados (pivô nos ombros em y = 0.54 relativo ao torso) ---
    this.leftArmPivot = this.createArm(jacketMat, shirtMat, skinMat, shadowsEnabled, false, tabletBodyMat);
    this.leftArmPivot.position.set(-0.3, 0.54, 0);
    this.torsoGroup.add(this.leftArmPivot);

    this.rightArmPivot = this.createArm(jacketMat, shirtMat, skinMat, shadowsEnabled, true, tabletBodyMat);
    this.rightArmPivot.position.set(0.3, 0.54, 0);
    this.torsoGroup.add(this.rightArmPivot);

    // --- Cabeça & Rosto ---
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.63, 0);
    this.torsoGroup.add(this.headGroup);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.1, 10), skinMat);
    neck.position.set(0, 0.04, 0);
    this.headGroup.add(neck);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.28), skinMat);
    head.position.set(0, 0.22, 0);
    head.castShadow = shadowsEnabled;
    this.headGroup.add(head);

    // Orelhas
    const earGeo = new THREE.BoxGeometry(0.04, 0.08, 0.05);
    const earL = new THREE.Mesh(earGeo, skinMat);
    earL.position.set(-0.15, 0.21, 0);
    const earR = new THREE.Mesh(earGeo, skinMat);
    earR.position.set(0.15, 0.21, 0);
    this.headGroup.add(earL, earR);

    // Nariz sutil
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.04), skinMat);
    nose.position.set(0, 0.2, 0.15);
    this.headGroup.add(nose);

    // Olhos + sobrancelhas
    const eyeGeo = new THREE.BoxGeometry(0.042, 0.042, 0.02);
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.065, 0.24, 0.142);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(0.065, 0.24, 0.142);
    this.headGroup.add(eyeL, eyeR);

    const browGeo = new THREE.BoxGeometry(0.06, 0.018, 0.02);
    const browL = new THREE.Mesh(browGeo, hairMat);
    browL.position.set(-0.065, 0.285, 0.144);
    const browR = new THREE.Mesh(browGeo, hairMat);
    browR.position.set(0.065, 0.285, 0.144);
    this.headGroup.add(browL, browR);

    // Cabelo estilizado em camadas (coroa + topete + laterais + nuca)
    const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.1, 0.31), hairMat);
    hairTop.position.set(0, 0.38, -0.01);
    hairTop.castShadow = shadowsEnabled;
    this.headGroup.add(hairTop);

    const hairFront = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.075, 0.08), hairMat);
    hairFront.position.set(0.01, 0.37, 0.13);
    hairFront.rotation.z = -0.08;
    this.headGroup.add(hairFront);

    const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.08), hairMat);
    hairBack.position.set(0, 0.25, -0.13);
    this.headGroup.add(hairBack);
  }

  private createLeg(
    pantsMat: THREE.Material,
    shoeMat: THREE.Material,
    soleMat: THREE.Material,
    shadowsEnabled: boolean
  ): THREE.Group {
    const pivot = new THREE.Group();

    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.17), pantsMat);
    thigh.position.set(0, -0.21, 0);
    thigh.castShadow = shadowsEnabled;
    pivot.add(thigh);

    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.34, 0.155), pantsMat);
    shin.position.set(0, -0.57, 0);
    shin.castShadow = shadowsEnabled;
    pivot.add(shin);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.26), shoeMat);
    shoe.position.set(0, -0.77, 0.045);
    shoe.castShadow = shadowsEnabled;
    pivot.add(shoe);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.168, 0.03, 0.27), soleMat);
    sole.position.set(0, -0.825, 0.045);
    pivot.add(sole);

    return pivot;
  }

  private createArm(
    jacketMat: THREE.Material,
    shirtMat: THREE.Material,
    skinMat: THREE.Material,
    shadowsEnabled: boolean,
    withTablet: boolean,
    tabletBodyMat: THREE.Material
  ): THREE.Group {
    const pivot = new THREE.Group();

    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.44, 0.14), jacketMat);
    sleeve.position.set(0, -0.2, 0);
    sleeve.castShadow = shadowsEnabled;
    pivot.add(sleeve);

    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.13), shirtMat);
    cuff.position.set(0, -0.44, 0);
    pivot.add(cuff);

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.11, 0.1), skinMat);
    hand.position.set(0, -0.51, 0.01);
    pivot.add(hand);

    if (withTablet) {
      const tabletGroup = new THREE.Group();
      tabletGroup.position.set(0, -0.54, 0.12);
      tabletGroup.rotation.x = -0.35;

      const body = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.17), tabletBodyMat);
      tabletGroup.add(body);

      const screen = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.18, 0.13), this.screenMaterial);
      tabletGroup.add(screen);

      pivot.add(tabletGroup);
    }

    return pivot;
  }

  public setThemeColor(hex: number): void {
    this.accentMaterial.color.setHex(hex);
    this.accentMaterial.emissive.setHex(hex);
    this.screenMaterial.color.setHex(hex);
  }

  public setFirstPersonHidden(hidden: boolean): void {
    this.bodyRoot.visible = !hidden;
  }

  public updateAnimation(
    delta: number,
    horizontalSpeed: number,
    isSprinting: boolean,
    isGrounded: boolean
  ): void {
    this.idleTime += delta;
    const speedFactor = Math.min(1.5, horizontalSpeed / 4.2);

    if (!isGrounded) {
      // Pose no ar durante salto
      this.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.leftLegPivot.rotation.x, 0.42, 12, delta);
      this.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.rightLegPivot.rotation.x, -0.32, 12, delta);
      this.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.leftArmPivot.rotation.x, -0.55, 12, delta);
      this.rightArmPivot.rotation.x = THREE.MathUtils.damp(this.rightArmPivot.rotation.x, -0.35, 12, delta);
      this.torsoGroup.rotation.x = THREE.MathUtils.damp(this.torsoGroup.rotation.x, 0.08, 10, delta);
      this.bodyRoot.position.y = THREE.MathUtils.damp(this.bodyRoot.position.y, 0, 14, delta);
      return;
    }

    if (horizontalSpeed > 0.15) {
      const freq = isSprinting ? 12.5 : 8.5;
      this.walkCycle += delta * freq;
      const swingAmp = Math.min(0.82, 0.45 + speedFactor * 0.28);
      const swing = Math.sin(this.walkCycle) * swingAmp;
      const bounce = Math.abs(Math.cos(this.walkCycle)) * (isSprinting ? 0.08 : 0.045);

      this.leftLegPivot.rotation.x = swing;
      this.rightLegPivot.rotation.x = -swing;
      this.leftArmPivot.rotation.x = -swing * 0.78;
      // Braço direito segura o tablet um pouco mais estável
      this.rightArmPivot.rotation.x = swing * 0.45 - 0.18;
      this.torsoGroup.rotation.x = THREE.MathUtils.damp(
        this.torsoGroup.rotation.x,
        isSprinting ? 0.14 : 0.05,
        10,
        delta
      );
      this.bodyRoot.position.y = THREE.MathUtils.damp(this.bodyRoot.position.y, bounce, 18, delta);
      this.headGroup.rotation.y = Math.sin(this.walkCycle * 0.5) * 0.04;
    } else {
      // Respiração natural em repouso
      const breath = Math.sin(this.idleTime * 2.3);
      this.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.leftLegPivot.rotation.x, 0, 10, delta);
      this.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.rightLegPivot.rotation.x, 0, 10, delta);
      this.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.leftArmPivot.rotation.x, breath * 0.04, 8, delta);
      this.rightArmPivot.rotation.x = THREE.MathUtils.damp(this.rightArmPivot.rotation.x, -0.14 - breath * 0.03, 8, delta);
      this.torsoGroup.rotation.x = THREE.MathUtils.damp(this.torsoGroup.rotation.x, 0, 10, delta);
      this.bodyRoot.position.y = THREE.MathUtils.damp(this.bodyRoot.position.y, breath * 0.012, 8, delta);
      this.headGroup.rotation.y = Math.sin(this.idleTime * 0.7) * 0.08;
    }
  }
}
