import * as THREE from 'three';
import type { RefereeAppearance, RefereeRestPose } from './ArenaCharacters';
import { mesh, piping, ringSurface } from './RefereeModelGeometry';

export const goldenRefereePose: RefereeRestPose = {
  left: { armX: -0.61, armZ: -0.14, forearmX: -1.17, forearmZ: 0.94 },
  right: { armX: -1.30, armZ: 0.98, forearmX: -0.99, forearmZ: 0.51 },
};

// Sample a smooth silhouette so the belly, shoulders and crown share a continuous outline.
function roundedProfile(points: [number, number, number][], rings: number, sides: number) {
  const curve = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
  const profile = curve.getPoints(rings);
  return ringSurface(profile.length, sides, (ring, angle) => {
    const { x: y, y: width, z: depth } = profile[ring];
    return [width * Math.sin(angle), y, depth * Math.cos(angle)];
  });
}

export const buildGoldenReferee: RefereeAppearance = ({ root, torso, head, leftArm, rightArm, leftForearm, rightForearm }) => {
  const gold = new THREE.Color('#f3c439');
  const cream = new THREE.Color('#fff0be');
  const limb = new THREE.MeshStandardMaterial({ color: gold, roughness: 0.72 });
  // Interpolate distance across triangles before sampling the narrow cream border.
  const gradient = new Uint8Array(256 * 4);
  const tint = new THREE.Color();
  for (let i = 0; i < 256; i++) {
    tint.copy(cream).lerp(gold, THREE.MathUtils.smoothstep(i / 255, 0.47, 0.53));
    gradient.set([Math.round(tint.r * 255), Math.round(tint.g * 255), Math.round(tint.b * 255), 255], i * 4);
  }
  const bellyMap = new THREE.DataTexture(gradient, 256, 1);
  bellyMap.magFilter = bellyMap.minFilter = THREE.LinearFilter;
  bellyMap.needsUpdate = true;
  const belly = new THREE.MeshStandardMaterial({ map: bellyMap, roughness: 0.76 });
  belly.addEventListener('dispose', () => bellyMap.dispose());
  const paw = new THREE.MeshStandardMaterial({ color: '#745321', roughness: 0.83 });
  const lip = new THREE.MeshStandardMaterial({ color: '#83561f', roughness: 0.83 });
  const sclera = new THREE.MeshStandardMaterial({ color: '#f0e7bd', roughness: 0.52 });
  const iris = new THREE.MeshPhysicalMaterial({ color: '#539e83', roughness: 0.33, clearcoat: 0.31 });
  const pupil = new THREE.MeshStandardMaterial({ color: '#101915', roughness: 0.33 });
  const glint = new THREE.MeshBasicMaterial({ color: '#fff5d9' });
  const ball = new THREE.SphereGeometry(1, 20, 14);

  head.position.set(0, 0.31, 0);
  leftArm.position.set(-0.267, 0.125, 0.075);
  rightArm.position.set(0.260, 0.126, 0.056);
  leftForearm.position.y = rightForearm.position.y = -0.265;

  const body = roundedProfile([
    [-0.673, 0.001, 0.001], [-0.655, 0.145, 0.128], [-0.598, 0.298, 0.245],
    [-0.493, 0.402, 0.331], [-0.350, 0.447, 0.369], [-0.202, 0.440, 0.363],
    [-0.043, 0.377, 0.314], [0.101, 0.285, 0.240], [0.222, 0.212, 0.184],
    [0.326, 0.173, 0.159], [0.435, 0.157, 0.154], [0.502, 0.136, 0.139],
    [0.548, 0.092, 0.102], [0.571, 0.045, 0.053], [0.577, 0.001, 0.001],
  ], 88, 80);
  const positions = body.getAttribute('position');
  const uv = new Float32Array(positions.count * 2);
  const weights = new Float32Array(positions.count * 4);
  const indices = new Uint16Array(positions.count * 4);
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);
    const face = THREE.MathUtils.smoothstep(y, 0.13, 0.42);
    positions.setZ(i, z + 0.048 * face);
    const oval = (x / 0.316) ** 2 + ((y + 0.189) / 0.317) ** 2;
    uv[i * 2] = z > 0 ? oval * 0.5 : 1;
    uv[i * 2 + 1] = 0.5;
    indices[i * 4 + 1] = 1;
    weights[i * 4] = 1 - face;
    weights[i * 4 + 1] = face;
  }
  body.computeVertexNormals();
  body.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  body.setAttribute('skinIndex', new THREE.BufferAttribute(indices, 4));
  body.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4));

  // Blend the existing gaze pivot into the upper body without a visible neck joint.
  const baseBone = new THREE.Bone();
  const faceBone = new THREE.Bone();
  torso.add(baseBone);
  head.add(faceBone);
  const skin = new THREE.SkinnedMesh(body, belly);
  skin.castShadow = true;
  torso.add(skin);
  const initialPitch = head.rotation.x;
  head.rotation.x = 0;
  torso.updateWorldMatrix(true, true);
  skin.bind(new THREE.Skeleton([baseBone, faceBone]));
  head.rotation.x = initialPitch;

  piping(head, lip, [[-0.057, 0.087, 0.193], [-0.029, 0.086, 0.201],
    [0, 0.086, 0.204], [0.029, 0.086, 0.201], [0.057, 0.087, 0.193]], 0.0021);
  const eyes: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const eye = new THREE.Group();
    eye.name = 'Golden referee eye';
    eye.position.set(side * 0.085, 0.156, 0.169);
    eye.rotation.y = side * 0.61;
    head.add(eye);
    eyes.push(eye);
    mesh(eye, ball, sclera).scale.set(0.030, 0.032, 0.014);
    const irisMesh = mesh(eye, ball, iris);
    irisMesh.position.set(-side * 0.003, -0.001, 0.014);
    irisMesh.scale.set(0.025, 0.028, 0.009);
    const pupilMesh = mesh(eye, ball, pupil);
    pupilMesh.position.set(-side * 0.009, -0.002, 0.021);
    pupilMesh.scale.set(0.017, 0.021, 0.005);
    const catchlight = mesh(eye, ball, glint);
    catchlight.position.set(-0.005 - side * 0.009, 0.006, 0.025);
    catchlight.scale.setScalar(0.0046);

    // Wide folded thighs taper into short ankles, with the feet turned out.
    const leg = roundedProfile([
      [0.033, 0.040, 0.041], [0.103, 0.060, 0.065], [0.176, 0.104, 0.098],
      [0.238, 0.133, 0.125], [0.298, 0.141, 0.137], [0.370, 0.145, 0.143],
      [0.451, 0.117, 0.120], [0.484, 0.052, 0.065],
    ], 36, 28);
    const legPositions = leg.getAttribute('position');
    for (let i = 0; i < legPositions.count; i++) {
      const y = legPositions.getY(i);
      const knee = Math.exp(-((y - 0.21) ** 2) / 0.014);
      const hip = THREE.MathUtils.smoothstep(y, 0.22, 0.48);
      legPositions.setX(i, legPositions.getX(i) + side * (0.365 + 0.080 * knee - 0.166 * hip));
      legPositions.setZ(i, legPositions.getZ(i) + 0.081 * knee);
    }
    leg.computeVertexNormals();
    mesh(root, leg, limb, true);
    const foot = mesh(root, ball, paw, true);
    foot.position.set(side * 0.396, 0.031, 0.049);
    foot.rotation.y = side * 0.92;
    foot.scale.set(0.061, 0.030, 0.130);
  }

  const upper = roundedProfile([
    [-0.332, 0.001, 0.001], [-0.302, 0.065, 0.060], [-0.253, 0.081, 0.077],
    [-0.130, 0.099, 0.092], [-0.034, 0.102, 0.092], [0.035, 0.078, 0.072], [0.074, 0.001, 0.001],
  ], 24, 24);
  const lower = roundedProfile([
    [-0.233, 0.041, 0.040], [-0.160, 0.069, 0.063], [-0.066, 0.083, 0.078],
    [-0.005, 0.080, 0.076], [0.051, 0.056, 0.054], [0.074, 0.001, 0.001],
  ], 20, 24);
  const buildArm = (side: number, arm: THREE.Group, forearm: THREE.Group) => {
    mesh(arm, upper, limb, true);
    mesh(forearm, lower, limb, true);
    const hand = new THREE.Group();
    hand.name = 'Golden referee paw';
    hand.position.set(0, -0.251, 0);
    hand.rotation.y = side * 0.22;
    forearm.add(hand);
    mesh(hand, ball, paw, true).scale.set(0.050, 0.049, 0.038);
    for (const x of [-0.030, 0, 0.030]) {
      const pad = mesh(hand, ball, paw);
      const raised = side > 0;
      pad.position.set(x, (raised ? -0.055 : -0.037) + Math.abs(x) * 0.20, -0.002);
      pad.scale.set(0.019, raised ? 0.036 : 0.025, raised ? 0.019 : 0.029);
      if (raised) pad.rotation.z = x * 5;
    }
    const thumb = mesh(hand, ball, paw);
    thumb.position.set(-side * 0.038, -0.004, 0.022);
    thumb.scale.set(0.018, 0.023, 0.015);
  };
  buildArm(-1, leftArm, leftForearm);
  buildArm(1, rightArm, rightForearm);

  return (amount) => {
    for (const eye of eyes) eye.scale.y = 1 - amount * 0.96;
  };
};
