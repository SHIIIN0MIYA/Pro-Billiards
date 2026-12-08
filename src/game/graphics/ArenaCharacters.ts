import * as THREE from 'three';
import { TABLE } from '../constants';
import { buildTournamentReferee } from './TournamentReferee';

export type RefereeGesture = 'idle' | 'pot' | 'foul' | 'win';

/** Rest-pose attachment points in meters. Local +Z faces the table; the arms extend down local -Y. */
export interface RefereeRig {
  readonly root: THREE.Group;
  readonly torso: THREE.Group;
  readonly head: THREE.Group;
  readonly leftArm: THREE.Group;
  readonly rightArm: THREE.Group;
  readonly leftForearm: THREE.Group;
  readonly rightForearm: THREE.Group;
}

/** Mount meshes on the rig and optionally return a blink handler (0 = open, 1 = closed). */
export type RefereeAppearance = (rig: RefereeRig) => ((amount: number) => void) | void;

const REST_ARMS = {
  left: { armX: -0.08, armZ: -0.05, forearmX: -0.63, forearmZ: 0.78 },
  right: { armX: -0.10, armZ: 0.03, forearmX: -0.79, forearmZ: -0.78 },
};

export type RefereeRestPose = typeof REST_ARMS;

export class RefereeCharacter {
  public readonly root = new THREE.Group();
  private readonly torsoPivot = new THREE.Group();
  private readonly headPivot = new THREE.Group();
  private readonly leftArmPivot = new THREE.Group();
  private readonly rightArmPivot = new THREE.Group();
  private readonly leftForearmPivot = new THREE.Group();
  private readonly rightForearmPivot = new THREE.Group();
  private readonly setBlink: ((amount: number) => void) | void;

  private breathPhase = 0;
  private blinkTimer = 3.2;
  private blinkProgress = 0;
  private gesture: RefereeGesture = 'idle';
  private gestureTimer = 0;
  private gestureDuration = 0;
  private currentHeadYaw = 0;
  private currentHeadPitch = 0.22;
  private currentTorsoYaw = 0;

  constructor(
    appearance: RefereeAppearance = buildTournamentReferee,
    private readonly restPose: RefereeRestPose = REST_ARMS,
  ) {
    this.torsoPivot.position.y = 0.955;
    this.headPivot.position.y = 0.525;
    this.headPivot.rotation.x = this.currentHeadPitch;
    this.leftArmPivot.position.set(-0.210, 0.435, 0);
    this.rightArmPivot.position.set(0.210, 0.435, 0);
    this.leftForearmPivot.position.y = this.rightForearmPivot.position.y = -0.27;

    this.root.add(this.torsoPivot);
    this.torsoPivot.add(this.headPivot, this.leftArmPivot, this.rightArmPivot);
    this.leftArmPivot.add(this.leftForearmPivot);
    this.rightArmPivot.add(this.rightForearmPivot);

    this.setBlink = appearance({
      root: this.root,
      torso: this.torsoPivot,
      head: this.headPivot,
      leftArm: this.leftArmPivot,
      rightArm: this.rightArmPivot,
      leftForearm: this.leftForearmPivot,
      rightForearm: this.rightForearmPivot,
    });
    this.leftArmPivot.rotation.set(restPose.left.armX, 0, restPose.left.armZ);
    this.leftForearmPivot.rotation.set(restPose.left.forearmX, 0, restPose.left.forearmZ);
    this.rightArmPivot.rotation.set(restPose.right.armX, 0, restPose.right.armZ);
    this.rightForearmPivot.rotation.set(restPose.right.forearmX, 0, restPose.right.forearmZ);

    // Stand attentively beside the far long rail, facing the playing table (+Z)
    this.root.position.set(0.06, -TABLE.TABLE_HEIGHT, -1.36);
  }

  public triggerGesture(type: RefereeGesture): void {
    this.gesture = type;
    this.gestureTimer = 0;
    this.gestureDuration = type === 'win' ? 3.2 : type === 'foul' ? 2.1 : 1.45;
  }

  public dispose(): void {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    this.root.traverse((part) => {
      if (!(part instanceof THREE.Mesh)) return;
      if (part instanceof THREE.SkinnedMesh) part.skeleton.dispose();
      geometries.add(part.geometry);
      for (const material of Array.isArray(part.material) ? part.material : [part.material]) {
        materials.add(material);
      }
    });
    this.root.removeFromParent();
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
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

    // Brief blinks with a variable pause between them.
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0 && this.setBlink) {
      this.blinkProgress += dt / 0.18;
      const amount = 1 - Math.abs(2 * Math.min(this.blinkProgress, 1) - 1);
      this.setBlink(THREE.MathUtils.smoothstep(amount, 0, 1));
      if (this.blinkProgress >= 1) {
        this.blinkProgress = 0;
        this.blinkTimer = 3.4 + Math.random() * 2.4;
      }
    }

    let { armX: lArmX, armZ: lArmZ, forearmX: lForeX, forearmZ: lForeZ } = this.restPose.left;
    let { armX: rArmX, armZ: rArmZ, forearmX: rForeX, forearmZ: rForeZ } = this.restPose.right;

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
          rArmX = THREE.MathUtils.lerp(rArmX, -0.72, env);
          rArmZ = THREE.MathUtils.lerp(rArmZ, 0.22, env);
          rForeX = THREE.MathUtils.lerp(rForeX, -0.32, env);
          rForeZ = THREE.MathUtils.lerp(rForeZ, -0.10, env);
        } else if (this.gesture === 'foul') {
          // Official referee foul call: raises right white-gloved hand cleanly upward!
          rArmX = THREE.MathUtils.lerp(rArmX, -1.72, env);
          rArmZ = THREE.MathUtils.lerp(rArmZ, 0.18, env);
          rForeX = THREE.MathUtils.lerp(rForeX, -0.38, env);
          rForeZ = THREE.MathUtils.lerp(rForeZ, -0.06, env);
          this.headPivot.rotation.y += Math.sin(p * Math.PI * 3) * 0.12 * env;
        } else if (this.gesture === 'win') {
          // Tournament victory applause / respectful clapping in front of chest
          const clap = 0.75 + Math.sin(this.gestureTimer * 13) * 0.13;
          lArmX = THREE.MathUtils.lerp(lArmX, -0.82, env);
          rArmX = THREE.MathUtils.lerp(rArmX, -0.82, env);
          lArmZ = THREE.MathUtils.lerp(lArmZ, -0.05, env);
          rArmZ = THREE.MathUtils.lerp(rArmZ, 0.03, env);
          lForeX = THREE.MathUtils.lerp(lForeX, -1.05, env);
          rForeX = THREE.MathUtils.lerp(rForeX, -1.05, env);
          lForeZ = THREE.MathUtils.lerp(lForeZ, clap, env);
          rForeZ = THREE.MathUtils.lerp(rForeZ, -clap, env);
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
