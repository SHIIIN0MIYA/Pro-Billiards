import * as THREE from 'three';
import { TABLE } from '../constants';

export type RefereeGesture = 'idle' | 'pot' | 'foul' | 'win';

/**
 * Articulated 3D Championship Billiards Referee:
 * - Crisp white dress shirt, tailored black waistcoat with buttons, bow tie, white gloves
 * - Natural idle breathing, smooth head & torso tracking of active play on the table
 * - Official referee gestures on legal pots (nod & poised hand acknowledgement), fouls (raised white-gloved hand), and wins!
 */
export class RefereeCharacter {
  public readonly root = new THREE.Group();
  private readonly torsoPivot = new THREE.Group();
  private readonly headPivot = new THREE.Group();
  private readonly leftArmPivot = new THREE.Group();
  private readonly rightArmPivot = new THREE.Group();
  private readonly leftForearmPivot = new THREE.Group();
  private readonly rightForearmPivot = new THREE.Group();
  private readonly eyelids: THREE.Mesh[] = [];

  private breathPhase = 0;
  private blinkTimer = 3.2;
  private blinkProgress = 0;
  private gesture: RefereeGesture = 'idle';
  private gestureTimer = 0;
  private gestureDuration = 0;
  private currentHeadYaw = 0;
  private currentHeadPitch = 0.22;
  private currentTorsoYaw = 0;

  constructor() {
    this.buildModel();
    // Stand attentively beside the far long rail, facing the playing table (+Z)
    this.root.position.set(0.06, -TABLE.TABLE_HEIGHT, -1.36);
    this.root.rotation.y = 0; // Local +Z faces toward the table!
  }

  private buildModel(): void {
    const suitBlack = new THREE.MeshPhysicalMaterial({
      color: '#141822',
      roughness: 0.56,
      metalness: 0.08,
      clearcoat: 0.16,
    });
    const jacketMat = new THREE.MeshPhysicalMaterial({
      color: '#191f2d',
      roughness: 0.52,
      metalness: 0.10,
      clearcoat: 0.18,
    });
    const lapelMat = new THREE.MeshPhysicalMaterial({
      color: '#0c0f17',
      roughness: 0.28,
      metalness: 0.18,
      clearcoat: 0.62,
    });
    const trouserMat = new THREE.MeshStandardMaterial({ color: '#171c27', roughness: 0.72 });
    const shoeMat = new THREE.MeshPhysicalMaterial({
      color: '#101218',
      roughness: 0.22,
      metalness: 0.20,
      clearcoat: 0.82,
    });
    const shirtWhite = new THREE.MeshStandardMaterial({ color: '#f5f8fc', roughness: 0.52 });
    const gloveWhite = new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      roughness: 0.36,
      clearcoat: 0.15,
    });
    const skinMat = new THREE.MeshPhysicalMaterial({
      color: '#e8bfa2',
      roughness: 0.54,
      clearcoat: 0.08,
    });
    const skinShadeMat = new THREE.MeshStandardMaterial({ color: '#d4a180', roughness: 0.60 });
    const lipMat = new THREE.MeshStandardMaterial({ color: '#c48674', roughness: 0.55 });
    const hairMat = new THREE.MeshStandardMaterial({ color: '#1a1514', roughness: 0.62 });
    const silverMat = new THREE.MeshStandardMaterial({ color: '#dce4ef', roughness: 0.20, metalness: 0.94 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#eab84e', roughness: 0.22, metalness: 0.92 });
    const scleraMat = new THREE.MeshBasicMaterial({ color: '#f8fafc' });
    const irisMat = new THREE.MeshPhysicalMaterial({ color: '#1a1412', roughness: 0.12, clearcoat: 1.0 });

    // 1. Polished Oxford Dress Shoes & Tailored Tapered Trousers (height 0.0 -> 0.86m)
    for (const sx of [-1, 1]) {
      const shoeGroup = new THREE.Group();
      shoeGroup.position.set(sx * 0.112, 0, 0.02);
      // Heel + sole
      const heel = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.042, 0.12), shoeMat);
      heel.position.set(0, 0.021, -0.02);
      shoeGroup.add(heel);
      // Rounded glossy toe vamp
      const vamp = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.095, 8, 12), shoeMat);
      vamp.rotation.x = Math.PI / 2;
      vamp.scale.set(1.05, 1, 0.68);
      vamp.position.set(0, 0.032, 0.055);
      vamp.castShadow = true;
      shoeGroup.add(vamp);
      this.root.add(shoeGroup);

      // Tapered calf & trouser cuff
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.056, 0.04, 14), trouserMat);
      cuff.position.set(sx * 0.112, 0.075, 0);
      this.root.add(cuff);

      const lowerLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.051, 0.39, 14), trouserMat);
      lowerLeg.position.set(sx * 0.112, 0.28, 0);
      lowerLeg.castShadow = true;
      this.root.add(lowerLeg);

      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.061, 12, 10), trouserMat);
      knee.position.set(sx * 0.112, 0.475, 0.006);
      this.root.add(knee);

      const upperLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.061, 0.40, 14), trouserMat);
      upperLeg.position.set(sx * 0.106, 0.675, 0);
      upperLeg.castShadow = true;
      this.root.add(upperLeg);
    }

    // Tailored Hip / Pelvis & Leather Belt with Silver Buckle
    const pelvisGeo = new THREE.CylinderGeometry(0.158, 0.168, 0.15, 18);
    pelvisGeo.scale(1.12, 1, 0.68);
    const pelvis = new THREE.Mesh(pelvisGeo, trouserMat);
    pelvis.position.set(0, 0.885, 0);
    pelvis.castShadow = true;
    this.root.add(pelvis);

    const beltGeo = new THREE.CylinderGeometry(0.161, 0.161, 0.036, 20);
    beltGeo.scale(1.13, 1, 0.70);
    const belt = new THREE.Mesh(beltGeo, shoeMat);
    belt.position.set(0, 0.945, 0);
    this.root.add(belt);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.030, 0.014), silverMat);
    buckle.position.set(0, 0.945, 0.115);
    this.root.add(buckle);

    // 2. Articulated Torso Pivot (waist at y = 0.955m) — Tailored Crucible Tuxedo Jacket & Waistcoat!
    this.torsoPivot.position.set(0, 0.955, 0);
    this.root.add(this.torsoPivot);

    // Sculpted athletic tailored suit jacket torso + flared tuxedo skirt hem
    const jacketSkirtGeo = new THREE.CylinderGeometry(0.168, 0.186, 0.18, 22);
    jacketSkirtGeo.scale(1.13, 1, 0.69);
    const jacketSkirt = new THREE.Mesh(jacketSkirtGeo, jacketMat);
    jacketSkirt.position.set(0, -0.04, -0.008);
    jacketSkirt.castShadow = true;
    this.torsoPivot.add(jacketSkirt);

    const vestLowerGeo = new THREE.CylinderGeometry(0.174, 0.156, 0.24, 22);
    vestLowerGeo.scale(1.13, 1, 0.68);
    const vestLower = new THREE.Mesh(vestLowerGeo, jacketMat);
    vestLower.position.set(0, 0.125, 0);
    vestLower.castShadow = true;
    this.torsoPivot.add(vestLower);

    const vestUpperGeo = new THREE.CylinderGeometry(0.198, 0.174, 0.25, 22);
    vestUpperGeo.scale(1.15, 1, 0.67);
    const vestUpper = new THREE.Mesh(vestUpperGeo, jacketMat);
    vestUpper.position.set(0, 0.36, 0);
    vestUpper.castShadow = true;
    this.torsoPivot.add(vestUpper);

    // Inner dark waistcoat vest front peeking beneath the open jacket lapels
    const innerVestGeo = new THREE.BoxGeometry(0.165, 0.27, 0.03);
    const innerVest = new THREE.Mesh(innerVestGeo, suitBlack);
    innerVest.position.set(0, 0.195, 0.114);
    this.torsoPivot.add(innerVest);

    for (const sx of [-1, 1]) {
      // Sculpted satin tuxedo peak lapels
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.255, 0.020), lapelMat);
      lapel.position.set(sx * 0.064, 0.355, 0.118);
      lapel.rotation.z = -sx * 0.26;
      lapel.rotation.y = sx * 0.22;
      this.torsoPivot.add(lapel);

      // Subtle welt waist pocket trims
      const pocketWelt = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.011, 0.012), lapelMat);
      pocketWelt.position.set(sx * 0.115, 0.085, 0.108);
      pocketWelt.rotation.y = sx * 0.36;
      this.torsoPivot.add(pocketWelt);
    }

    // Crisp folded white silk pocket square + official gold WPBSA referee lapel pin!
    const pocketSquare = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.018, 0.008), shirtWhite);
    pocketSquare.position.set(0.112, 0.345, 0.118);
    pocketSquare.rotation.z = -0.14;
    pocketSquare.rotation.y = 0.28;
    this.torsoPivot.add(pocketSquare);

    const lapelPin = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.005, 14), goldMat);
    lapelPin.rotation.x = Math.PI / 2;
    lapelPin.position.set(-0.072, 0.382, 0.128);
    this.torsoPivot.add(lapelPin);

    // Classic gold referee pocket-watch chain draped subtly across lower waistcoat!
    const chainCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0.008, 0.145, 0.129),
      new THREE.Vector3(0.068, 0.088, 0.131),
      new THREE.Vector3(0.122, 0.122, 0.118)
    );
    const chainGeo = new THREE.TubeGeometry(chainCurve, 14, 0.0032, 6, false);
    const chain = new THREE.Mesh(chainGeo, goldMat);
    this.torsoPivot.add(chain);

    // Crisp white dress shirt V-bib, placket & folded dress collar wings
    const shirtBib = new THREE.Mesh(new THREE.ConeGeometry(0.082, 0.24, 4), shirtWhite);
    shirtBib.rotation.x = Math.PI;
    shirtBib.rotation.y = Math.PI / 4;
    shirtBib.scale.set(1.05, 1, 0.22);
    shirtBib.position.set(0, 0.38, 0.118);
    this.torsoPivot.add(shirtBib);

    const collarBase = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.084, 0.055, 18), shirtWhite);
    collarBase.position.set(0, 0.495, 0);
    this.torsoPivot.add(collarBase);

    for (const sx of [-1, 1]) {
      const collarWing = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.036, 0.014), shirtWhite);
      collarWing.position.set(sx * 0.036, 0.488, 0.078);
      collarWing.rotation.z = sx * 0.32;
      collarWing.rotation.y = sx * 0.36;
      this.torsoPivot.add(collarWing);
    }

    // Sculpted Satin Black Bow Tie
    for (const sx of [-1, 1]) {
      const bowWing = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.044, 8), lapelMat);
      bowWing.rotation.z = sx * (Math.PI / 2);
      bowWing.scale.set(1, 1, 0.45);
      bowWing.position.set(sx * 0.022, 0.474, 0.116);
      this.torsoPivot.add(bowWing);
    }
    const bowKnot = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.018, 0.016), lapelMat);
    bowKnot.position.set(0, 0.474, 0.119);
    this.torsoPivot.add(bowKnot);

    // 3 polished silver waistcoat buttons
    for (let i = 0; i < 3; i++) {
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.006, 12), silverMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(0, 0.235 - i * 0.062, 0.130);
      this.torsoPivot.add(btn);
    }

    // Tailored charcoal tuxedo shoulder yoke blending seamlessly into black suit sleeves
    const shoulderYoke = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.31, 12, 16), jacketMat);
    shoulderYoke.rotation.z = Math.PI / 2;
    shoulderYoke.scale.set(1, 1, 0.86);
    shoulderYoke.position.set(0, 0.44, 0);
    shoulderYoke.castShadow = true;
    this.torsoPivot.add(shoulderYoke);

    // 3. Sculpted Head Pivot (refined oval jawline, cheekbones, layered hair, blinking eyes)
    this.headPivot.position.set(0, 0.525, 0);
    this.torsoPivot.add(this.headPivot);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 0.088, 18), skinMat);
    neck.position.set(0, 0.032, 0);
    this.headPivot.add(neck);

    const craniumGeo = new THREE.SphereGeometry(0.104, 28, 22);
    craniumGeo.scale(0.90, 1.05, 0.98);
    const cranium = new THREE.Mesh(craniumGeo, skinMat);
    cranium.position.set(0, 0.160, 0.004);
    cranium.castShadow = true;
    this.headPivot.add(cranium);

    const jawGeo = new THREE.SphereGeometry(0.074, 22, 16);
    jawGeo.scale(0.84, 0.94, 0.90);
    const jaw = new THREE.Mesh(jawGeo, skinMat);
    jaw.position.set(0, 0.106, 0.024);
    this.headPivot.add(jaw);

    // Styled swept-back layered hair (crown + swept pompadour wave + neat sideburns + back taper)
    const hairCrownGeo = new THREE.SphereGeometry(0.109, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.54);
    hairCrownGeo.scale(0.93, 1.04, 1.04);
    const hairCrown = new THREE.Mesh(hairCrownGeo, hairMat);
    hairCrown.position.set(0, 0.174, -0.008);
    hairCrown.rotation.x = -0.24;
    this.headPivot.add(hairCrown);

    const hairSweep = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.088, 10, 14), hairMat);
    hairSweep.rotation.z = Math.PI / 2 - 0.14;
    hairSweep.scale.set(1, 0.85, 1.25);
    hairSweep.position.set(-0.012, 0.244, 0.026);
    this.headPivot.add(hairSweep);

    const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.094, 18, 14), hairMat);
    hairBack.scale.set(0.92, 0.94, 0.72);
    hairBack.position.set(0, 0.152, -0.046);
    this.headPivot.add(hairBack);

    for (const sx of [-1, 1]) {
      const sb = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.056, 0.024), hairMat);
      sb.position.set(sx * 0.088, 0.162, 0.012);
      this.headPivot.add(sb);

      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.021, 12, 10), skinShadeMat);
      ear.scale.set(0.46, 1.24, 0.80);
      ear.position.set(sx * 0.094, 0.148, -0.004);
      this.headPivot.add(ear);

      // Arched eyebrows
      const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.0038, 0.024, 6, 8), hairMat);
      brow.rotation.z = Math.PI / 2 - sx * 0.08;
      brow.position.set(sx * 0.035, 0.185, 0.096);
      this.headPivot.add(brow);

      // Expressive eyes (sclera + glossy iris + subtle catchlight + animated upper eyelid!)
      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.013, 12, 10), scleraMat);
      sclera.scale.set(1.15, 0.82, 0.58);
      sclera.position.set(sx * 0.035, 0.165, 0.093);
      this.headPivot.add(sclera);

      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0074, 12, 10), irisMat);
      iris.position.set(sx * 0.035, 0.165, 0.099);
      this.headPivot.add(iris);

      const eyelid = new THREE.Mesh(new THREE.SphereGeometry(0.0145, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), skinShadeMat);
      eyelid.scale.set(1.16, 0.88, 0.72);
      eyelid.position.set(sx * 0.035, 0.166, 0.094);
      eyelid.rotation.x = -0.35; // Resting open; rotates downward cleanly during blink!
      this.headPivot.add(eyelid);
      this.eyelids.push(eyelid);
    }

    // Refined nose bridge + rounded tip & calm natural mouth
    const noseBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.0072, 0.026, 6, 10), skinShadeMat);
    noseBridge.position.set(0, 0.148, 0.098);
    noseBridge.rotation.x = -0.22;
    this.headPivot.add(noseBridge);

    const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 8), skinShadeMat);
    noseTip.position.set(0, 0.133, 0.104);
    this.headPivot.add(noseTip);

    const mouth = new THREE.Mesh(new THREE.CapsuleGeometry(0.0032, 0.024, 6, 8), lipMat);
    mouth.rotation.z = Math.PI / 2;
    mouth.position.set(0, 0.106, 0.091);
    this.headPivot.add(mouth);

    // 4. Tailored Tuxedo Suit Sleeves + Crisp French Shirt Cuffs + Silver Cufflinks + Contoured White Gloves!
    const buildArm = (
      side: -1 | 1,
      armPivot: THREE.Group,
      forearmPivot: THREE.Group
    ) => {
      armPivot.position.set(side * 0.210, 0.435, 0);
      this.torsoPivot.add(armPivot);

      const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.060, 16, 14), jacketMat);
      armPivot.add(shoulderCap);

      const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.27, 16), jacketMat);
      upperArm.position.set(0, -0.135, 0);
      upperArm.castShadow = true;
      armPivot.add(upperArm);

      forearmPivot.position.set(0, -0.27, 0);
      armPivot.add(forearmPivot);

      const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.044, 14, 12), jacketMat);
      forearmPivot.add(elbowCap);

      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.035, 0.22, 16), jacketMat);
      forearm.position.set(0, -0.11, 0);
      forearm.castShadow = true;
      forearmPivot.add(forearm);

      // Crisp 1.8cm white French shirt cuff peeking past suit sleeve + silver cufflink
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.032, 0.028, 16), shirtWhite);
      cuff.position.set(0, -0.228, 0);
      forearmPivot.add(cuff);
      const cufflink = new THREE.Mesh(new THREE.SphereGeometry(0.0058, 8, 8), silverMat);
      cufflink.position.set(side * 0.034, -0.228, 0);
      forearmPivot.add(cufflink);

      // Contoured White Tournament Referee Glove (sculpted palm + 4 fingers + articulated thumb)
      const gloveGroup = new THREE.Group();
      gloveGroup.position.set(0, -0.260, 0.004);
      const palm = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.022, 8, 12), gloveWhite);
      palm.scale.set(1.12, 1.0, 0.62);
      palm.castShadow = true;
      gloveGroup.add(palm);

      for (let f = 0; f < 4; f++) {
        const fx = -0.018 + f * 0.012;
        const fLen = f === 1 || f === 2 ? 0.032 : 0.026;
        const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.0055, fLen, 6, 8), gloveWhite);
        finger.position.set(fx, -0.036 - fLen * 0.25, 0.004);
        finger.rotation.x = 0.18;
        gloveGroup.add(finger);
      }

      const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.007, 0.024, 6, 8), gloveWhite);
      thumb.position.set(-side * 0.028, -0.006, 0.010);
      thumb.rotation.z = side * 0.42;
      thumb.rotation.x = 0.22;
      gloveGroup.add(thumb);
      forearmPivot.add(gloveGroup);
    };

    buildArm(-1, this.leftArmPivot, this.leftForearmPivot);
    buildArm(1, this.rightArmPivot, this.rightForearmPivot);

    // Classic poised World Snooker referee stance: hands respectfully clasped in front of waist!
    this.leftArmPivot.rotation.set(-0.18, 0, -0.08);
    this.leftForearmPivot.rotation.set(-0.78, 0, 0.44);
    this.rightArmPivot.rotation.set(-0.18, 0, 0.08);
    this.rightForearmPivot.rotation.set(-0.78, 0, -0.44);
  }

  public triggerGesture(type: RefereeGesture): void {
    this.gesture = type;
    this.gestureTimer = 0;
    this.gestureDuration = type === 'win' ? 3.2 : type === 'foul' ? 2.1 : 1.45;
  }

  public update(dt: number, focusX: number, focusZ: number): void {
    this.breathPhase += dt * 1.9;
    const breath = Math.sin(this.breathPhase);

    // Subtle natural breathing & poised torso lean
    this.torsoPivot.position.y = 0.95 + breath * 0.005;
    this.torsoPivot.rotation.x = 0.05 + breath * 0.012;

    // Smoothly track the active cue ball / moving ball cluster on the table
    const dx = focusX - this.root.position.x;
    const dz = focusZ - this.root.position.z;
    const desiredYaw = THREE.MathUtils.clamp(Math.atan2(dx, Math.max(0.25, dz)), -0.78, 0.78);
    const dist = Math.hypot(dx, dz);
    const desiredPitch = THREE.MathUtils.clamp(Math.atan2(0.76, Math.max(0.5, dist)) * 0.52, 0.14, 0.42);

    const alpha = 1 - Math.exp(-4.8 * dt);
    this.currentTorsoYaw = THREE.MathUtils.lerp(this.currentTorsoYaw, desiredYaw * 0.38, alpha);
    this.currentHeadYaw = THREE.MathUtils.lerp(this.currentHeadYaw, desiredYaw * 0.62, alpha);
    this.currentHeadPitch = THREE.MathUtils.lerp(this.currentHeadPitch, desiredPitch, alpha);

    this.torsoPivot.rotation.y = this.currentTorsoYaw;
    this.headPivot.rotation.y = this.currentHeadYaw;
    this.headPivot.rotation.x = this.currentHeadPitch;

    // Natural subtle eye blink every 3.5–5.5 seconds
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blinkProgress += dt * 7.5;
      if (this.blinkProgress >= Math.PI) {
        this.blinkProgress = 0;
        this.blinkTimer = 3.4 + Math.random() * 2.4;
      }
      const blinkAmt = Math.sin(this.blinkProgress);
      for (const lid of this.eyelids) {
        lid.rotation.x = -0.35 + blinkAmt * 0.68;
      }
    }

    // Default poised Crucible referee arm pose (hands gracefully clasped in front of waist!)
    let lArmX = -0.18;
    let lArmZ = -0.08;
    let lForeX = -0.78;
    let lForeZ = 0.44;

    let rArmX = -0.18;
    let rArmZ = 0.08;
    let rForeX = -0.78;
    let rForeZ = -0.44;

    if (this.gesture !== 'idle') {
      this.gestureTimer += dt;
      if (this.gestureTimer >= this.gestureDuration) {
        this.gesture = 'idle';
      } else {
        const p = this.gestureTimer / this.gestureDuration;
        const env = Math.sin(p * Math.PI); // Smooth 0 -> 1 -> 0 envelope

        if (this.gesture === 'pot') {
          // Subtle respectful nod + poised right-hand presentation toward table
          this.headPivot.rotation.x += Math.sin(p * Math.PI * 2) * 0.10 * env;
          rArmX = THREE.MathUtils.lerp(-0.18, -0.72, env);
          rArmZ = THREE.MathUtils.lerp(0.08, 0.22, env);
          rForeX = THREE.MathUtils.lerp(-0.78, -0.32, env);
          rForeZ = THREE.MathUtils.lerp(-0.44, -0.10, env);
        } else if (this.gesture === 'foul') {
          // Official referee foul call: raises right white-gloved hand cleanly upward!
          rArmX = THREE.MathUtils.lerp(-0.18, -1.72, env);
          rArmZ = THREE.MathUtils.lerp(0.08, 0.18, env);
          rForeX = THREE.MathUtils.lerp(-0.78, -0.38, env);
          rForeZ = THREE.MathUtils.lerp(-0.44, -0.06, env);
          this.headPivot.rotation.y += Math.sin(p * Math.PI * 3) * 0.12 * env;
        } else if (this.gesture === 'win') {
          // Tournament victory applause / respectful clapping in front of chest
          const clap = Math.sin(this.gestureTimer * 13) * 0.16 * env;
          lArmX = THREE.MathUtils.lerp(-0.18, -0.82, env);
          rArmX = THREE.MathUtils.lerp(-0.18, -0.82, env);
          lForeX = THREE.MathUtils.lerp(-0.78, -1.05, env);
          rForeX = THREE.MathUtils.lerp(-0.78, -1.05, env);
          lForeZ = THREE.MathUtils.lerp(0.44, 0.62 - clap, env);
          rForeZ = THREE.MathUtils.lerp(-0.44, -0.62 + clap, env);
        }
      }
    }

    const armAlpha = 1 - Math.exp(-8.5 * dt);
    this.leftArmPivot.rotation.x = THREE.MathUtils.lerp(this.leftArmPivot.rotation.x, lArmX, armAlpha);
    this.leftArmPivot.rotation.z = THREE.MathUtils.lerp(this.leftArmPivot.rotation.z, lArmZ, armAlpha);
    this.leftForearmPivot.rotation.x = THREE.MathUtils.lerp(this.leftForearmPivot.rotation.x, lForeX, armAlpha);
    this.leftForearmPivot.rotation.z = THREE.MathUtils.lerp(this.leftForearmPivot.rotation.z, lForeZ, armAlpha);

    this.rightArmPivot.rotation.x = THREE.MathUtils.lerp(this.rightArmPivot.rotation.x, rArmX, armAlpha);
    this.rightArmPivot.rotation.z = THREE.MathUtils.lerp(this.rightArmPivot.rotation.z, rArmZ, armAlpha);
    this.rightForearmPivot.rotation.x = THREE.MathUtils.lerp(this.rightForearmPivot.rotation.x, rForeX, armAlpha);
    this.rightForearmPivot.rotation.z = THREE.MathUtils.lerp(this.rightForearmPivot.rotation.z, rForeZ, armAlpha);
  }
}

interface SpectatorSeat {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  phase: number;
}

/**
 * 130+ Seated 3D Tournament Spectators rendered via 4 InstancedMesh draw calls
 * (ultra-fast 60fps on Android mobile!) with subtle natural idle movement & cheer reactions.
 */
export class SpectatorCrowd {
  public readonly root = new THREE.Group();
  private readonly seats: SpectatorSeat[] = [];
  private torsoMesh!: THREE.InstancedMesh;
  private headMesh!: THREE.InstancedMesh;
  private hairMesh!: THREE.InstancedMesh;
  private legsMesh!: THREE.InstancedMesh;

  private readonly dummy = new THREE.Object3D();
  private elapsed = 0;
  private cheerTimer = 0;

  constructor() {
    this.generateSeats();
    this.buildInstancedMeshes();
    this.updateMatrices(0);
  }

  private generateSeats(): void {
    // 3 tiered arena rings matching PoolScene bleacher tiers (r = 5.26, 6.08, 6.90)
    const tiers = [
      { radius: 5.22, floorY: -TABLE.TABLE_HEIGHT + 0.34, count: 38 },
      { radius: 6.04, floorY: -TABLE.TABLE_HEIGHT + 0.68, count: 46 },
      { radius: 6.86, floorY: -TABLE.TABLE_HEIGHT + 1.02, count: 52 },
    ];

    // Seeded pseudo-random so audience layout is rich & consistent
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (const tier of tiers) {
      for (let i = 0; i < tier.count; i++) {
        // Leave occasional realistic empty seats & small aisle gaps
        if (rand() < 0.14) continue;
        const baseAngle = (i / tier.count) * Math.PI * 2;
        const jitterAngle = (rand() - 0.5) * 0.045;
        const ang = baseAngle + jitterAngle;

        const r = tier.radius + (rand() - 0.5) * 0.12;
        const x = Math.cos(ang) * r;
        const z = Math.sin(ang) * r;
        const yaw = Math.atan2(-x, -z) + (rand() - 0.5) * 0.18;

        this.seats.push({
          x,
          y: tier.floorY,
          z,
          yaw,
          scale: 0.90 + rand() * 0.18,
          phase: rand() * Math.PI * 2,
        });
      }
    }
  }

  private buildInstancedMeshes(): void {
    const count = this.seats.length;

    const torsoGeo = new THREE.BoxGeometry(0.38, 0.46, 0.22);
    const headGeo = new THREE.SphereGeometry(0.115, 10, 8);
    const hairGeo = new THREE.SphereGeometry(0.122, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55);
    const legsGeo = new THREE.BoxGeometry(0.34, 0.36, 0.32);

    const torsoMat = new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0.04 });
    const headMat = new THREE.MeshStandardMaterial({ roughness: 0.72 });
    const hairMat = new THREE.MeshStandardMaterial({ roughness: 0.85 });
    const legsMat = new THREE.MeshStandardMaterial({ color: '#141821', roughness: 0.88 });

    this.torsoMesh = new THREE.InstancedMesh(torsoGeo, torsoMat, count);
    this.headMesh = new THREE.InstancedMesh(headGeo, headMat, count);
    this.hairMesh = new THREE.InstancedMesh(hairGeo, hairMat, count);
    this.legsMesh = new THREE.InstancedMesh(legsGeo, legsMat, count);

    // Rich evening championship attire palette (moody & refined, never cartoonish neon)
    const jacketPalette = [
      '#1e293b',
      '#273549',
      '#312e81',
      '#4c1d24',
      '#1f3a3d',
      '#334155',
      '#475569',
      '#3f2e26',
      '#1e3a5f',
      '#64748b',
      '#7f1d1d',
      '#14532d',
    ];
    const skinPalette = ['#e5bc9c', '#d8a684', '#c5906c', '#ecc8ae', '#9c6e50'];
    const hairPalette = ['#171312', '#2b1f1a', '#4a3728', '#5c5856', '#111114'];

    const col = new THREE.Color();
    for (let i = 0; i < count; i++) {
      col.set(jacketPalette[i % jacketPalette.length]);
      this.torsoMesh.setColorAt(i, col);

      col.set(skinPalette[(i * 3) % skinPalette.length]);
      this.headMesh.setColorAt(i, col);

      col.set(hairPalette[(i * 5) % hairPalette.length]);
      this.hairMesh.setColorAt(i, col);
    }
    if (this.torsoMesh.instanceColor) this.torsoMesh.instanceColor.needsUpdate = true;
    if (this.headMesh.instanceColor) this.headMesh.instanceColor.needsUpdate = true;
    if (this.hairMesh.instanceColor) this.hairMesh.instanceColor.needsUpdate = true;

    this.root.add(this.legsMesh, this.torsoMesh, this.headMesh, this.hairMesh);
  }

  public triggerCheer(duration = 1.6): void {
    this.cheerTimer = Math.max(this.cheerTimer, duration);
  }

  public update(dt: number): void {
    this.elapsed += dt;
    if (this.cheerTimer > 0) {
      this.cheerTimer = Math.max(0, this.cheerTimer - dt);
    }
    this.updateMatrices(this.elapsed);
  }

  private updateMatrices(t: number): void {
    const cheering = this.cheerTimer > 0;
    const cheerAmp = cheering ? Math.min(1, this.cheerTimer) * 0.045 : 0;

    for (let i = 0; i < this.seats.length; i++) {
      const s = this.seats[i];
      const sway = Math.sin(t * 1.15 + s.phase) * 0.025;
      const bob = cheering ? Math.abs(Math.sin(t * 9.5 + s.phase * 2)) * cheerAmp : 0;
      const sc = s.scale;

      // Seated legs (static on tier bench)
      this.dummy.position.set(s.x, s.y + 0.18 * sc, s.z);
      this.dummy.rotation.set(0, s.yaw, 0);
      this.dummy.scale.setScalar(sc);
      this.dummy.updateMatrix();
      this.legsMesh.setMatrixAt(i, this.dummy.matrix);

      // Seated torso
      this.dummy.position.set(s.x, s.y + (0.54 * sc) + bob, s.z);
      this.dummy.rotation.set(0.06, s.yaw + sway, 0);
      this.dummy.scale.setScalar(sc);
      this.dummy.updateMatrix();
      this.torsoMesh.setMatrixAt(i, this.dummy.matrix);

      // Head
      this.dummy.position.set(s.x, s.y + (0.90 * sc) + bob * 1.15, s.z);
      this.dummy.rotation.set(0.14, s.yaw + sway * 1.4, 0);
      this.dummy.scale.setScalar(sc);
      this.dummy.updateMatrix();
      this.headMesh.setMatrixAt(i, this.dummy.matrix);

      // Hair cap
      this.dummy.position.set(s.x, s.y + (0.92 * sc) + bob * 1.15, s.z);
      this.dummy.rotation.set(-0.08, s.yaw + sway * 1.4, 0);
      this.dummy.scale.setScalar(sc);
      this.dummy.updateMatrix();
      this.hairMesh.setMatrixAt(i, this.dummy.matrix);
    }

    this.legsMesh.instanceMatrix.needsUpdate = true;
    this.torsoMesh.instanceMatrix.needsUpdate = true;
    this.headMesh.instanceMatrix.needsUpdate = true;
    this.hairMesh.instanceMatrix.needsUpdate = true;
  }
}
