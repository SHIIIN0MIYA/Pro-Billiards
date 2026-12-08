import * as THREE from 'three';
import type { RefereeAppearance } from './ArenaCharacters';

import { mesh, piping, ringSurface, sculpt, type Point } from './RefereeModelGeometry';

function panel(parent: THREE.Group, material: THREE.Material, points: Point[]): void {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const geometry = new THREE.ShapeGeometry(shape);
  const positions = geometry.getAttribute('position');
  // ShapeGeometry triangulates the outline in XY. Restore the measured depth of each corner.
  for (let i = 0; i < positions.count; i++) {
    const point = points.find(([x, y]) =>
      Math.abs(x - positions.getX(i)) < 1e-6 && Math.abs(y - positions.getY(i)) < 1e-6);
    if (point) positions.setZ(i, point[2]);
  }
  geometry.computeVertexNormals();
  mesh(parent, geometry, material);
}

function hairPoint(t: number, angle: number): Point {
  const front = Math.cos(angle);
  const hairline = 1.65 - 0.47 * front - 0.12 * Math.max(0, front) * Math.sin(2 * angle);
  const polar = (1 - t) * hairline;
  const lift = Math.max(0, front) * Math.sin(polar) * Math.sin(polar) * 0.013;
  return [
    0.101 * Math.sin(angle) * Math.sin(polar) - 0.008 * t,
    0.169 + 0.113 * Math.cos(polar) + lift,
    0.001 + 0.115 * front * Math.sin(polar),
  ];
}

export const buildTournamentReferee: RefereeAppearance = ({ root, torso, head, leftArm, rightArm, leftForearm, rightForearm }) => {
  const jacket = new THREE.MeshStandardMaterial({ color: '#222835', roughness: 0.83 });
  const trousers = new THREE.MeshStandardMaterial({ color: '#191e28', roughness: 0.91 });
  const waistcoat = new THREE.MeshStandardMaterial({ color: '#353b46', roughness: 0.83 });
  const satin = new THREE.MeshPhysicalMaterial({ color: '#181c27', roughness: 0.38, clearcoat: 0.32 });
  const shirt = new THREE.MeshStandardMaterial({ color: '#edeef1', roughness: 0.70 });
  const shirtShadow = new THREE.MeshStandardMaterial({ color: '#d8dde3', roughness: 0.74 });
  const glove = new THREE.MeshStandardMaterial({ color: '#e9e6dd', roughness: 0.83 });
  const gloveSeam = new THREE.MeshStandardMaterial({ color: '#c9c9c1', roughness: 0.90 });
  const sole = new THREE.MeshStandardMaterial({ color: '#111318', roughness: 0.80 });
  const leather = new THREE.MeshPhysicalMaterial({ color: '#171b21', roughness: 0.33, clearcoat: 0.38 });
  const skin = new THREE.MeshStandardMaterial({ color: '#dba985', roughness: 0.65 });
  const warmSkin = new THREE.MeshStandardMaterial({ color: '#bd876a', roughness: 0.72 });
  const lip = new THREE.MeshStandardMaterial({ color: '#85514b', roughness: 0.77 });
  const hair = new THREE.MeshStandardMaterial({ color: '#302622', roughness: 0.79 });
  const hairDetail = new THREE.MeshStandardMaterial({ color: '#3b2e28', roughness: 0.76 });
  const eyeWhite = new THREE.MeshStandardMaterial({ color: '#e8e3d8', roughness: 0.55 });
  const iris = new THREE.MeshStandardMaterial({ color: '#514133', roughness: 0.35 });
  const pupil = new THREE.MeshStandardMaterial({ color: '#19171a', roughness: 0.30 });
  const gold = new THREE.MeshStandardMaterial({ color: '#c89d55', roughness: 0.38, metalness: 0.65 });

  const legGeometry = sculpt([
    [0.064, 0.048, 0.044], [0.089, 0.050, 0.050], [0.160, 0.047, 0.051, -0.007],
    [0.340, 0.054, 0.054, -0.011], [0.477, 0.060, 0.060, 0.006],
    [0.622, 0.070, 0.064, -0.003], [0.780, 0.076, 0.071], [0.890, 0.074, 0.070],
  ]);
  const soleGeometry = sculpt([
    [0.002, 0.038, 0.103, 0.042], [0.009, 0.044, 0.112, 0.043],
    [0.018, 0.043, 0.109, 0.043], [0.019, 0.002, 0.009, 0.043],
  ]);
  const shoeGeometry = sculpt([
    [0.014, 0.043, 0.109, 0.043], [0.027, 0.044, 0.108, 0.042],
    [0.043, 0.039, 0.094, 0.037], [0.057, 0.035, 0.065, 0.015],
    [0.077, 0.032, 0.041, -0.008], [0.084, 0.030, 0.037, -0.009],
  ]);
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.x = side * 0.098;
    leg.rotation.y = side * 0.12;
    root.add(leg);
    mesh(leg, legGeometry, trousers, true);
    mesh(leg, soleGeometry, sole);
    mesh(leg, shoeGeometry, leather, true);
    piping(leg, sole, [[-0.036, 0.032, 0.096], [0, 0.044, 0.105], [0.036, 0.032, 0.096]], 0.0016);
  }

  mesh(root, sculpt([
    [0.807, 0.145, 0.077], [0.857, 0.170, 0.091], [0.927, 0.163, 0.094], [0.978, 0.158, 0.086],
  ]), trousers, true);

  mesh(torso, sculpt([
    [-0.168, 0.169, 0.094], [-0.146, 0.182, 0.106], [-0.054, 0.185, 0.114],
    [0.074, 0.178, 0.111], [0.173, 0.177, 0.117], [0.300, 0.198, 0.127],
    [0.406, 0.224, 0.117], [0.445, 0.211, 0.102], [0.466, 0.171, 0.090],
    [0.485, 0.109, 0.075], [0.503, 0.058, 0.059],
  ], 28), jacket, true);

  panel(torso, waistcoat, [
    [-0.093, 0.365, 0.123], [0.093, 0.365, 0.123], [0.072, 0.053, 0.114],
    [0.032, 0.031, 0.119], [0, 0.049, 0.122], [-0.032, 0.031, 0.119], [-0.072, 0.053, 0.114],
  ]);
  panel(torso, shirt, [
    [-0.071, 0.468, 0.107], [0, 0.484, 0.110], [0.071, 0.468, 0.107],
    [0.054, 0.350, 0.137], [0, 0.245, 0.139], [-0.054, 0.350, 0.137],
  ]);
  panel(torso, shirt, [
    [-0.033, 0.508, 0.074], [0.033, 0.508, 0.074], [0.042, 0.466, 0.119], [-0.042, 0.466, 0.119],
  ]);
  const collar = mesh(torso, new THREE.CylinderGeometry(0.058, 0.076, 0.036, 24), shirt);
  collar.position.y = 0.517;

  for (const side of [-1, 1]) {
    const mirrored = (points: Point[]): Point[] => points.map(([x, y, z]) => [side * x, y, z]);
    panel(torso, satin, mirrored([
      [0.064, 0.487, 0.096], [0.131, 0.425, 0.101], [0.112, 0.414, 0.116],
      [0.148, 0.424, 0.102], [0.108, 0.347, 0.122], [0.018, 0.196, 0.146], [0.054, 0.365, 0.139],
    ]));
    panel(torso, shirtShadow, mirrored([
      [0.007, 0.507, 0.073], [0.044, 0.504, 0.064], [0.053, 0.466, 0.112], [0.032, 0.444, 0.132],
    ]));
    panel(torso, satin, mirrored([
      [0.006, 0.459, 0.142], [0.046, 0.470, 0.127], [0.043, 0.435, 0.138], [0.006, 0.442, 0.143],
    ]));
    piping(torso, satin, mirrored([[0.108, 0.113, 0.092], [0.130, 0.118, 0.080], [0.155, 0.121, 0.061]]), 0.0030);
  }

  panel(torso, shirt, [
    [0.125, 0.326, 0.105], [0.127, 0.350, 0.105], [0.142, 0.342, 0.098],
    [0.150, 0.350, 0.092], [0.164, 0.332, 0.084], [0.164, 0.325, 0.083],
  ]);
  piping(torso, satin, [[0.124, 0.325, 0.106], [0.146, 0.325, 0.096], [0.167, 0.326, 0.081]], 0.0033);

  const knot = mesh(torso, new THREE.SphereGeometry(0.010, 12, 8), satin);
  knot.scale.set(0.85, 1.12, 0.62);
  knot.position.set(0, 0.451, 0.145);
  const badge = mesh(torso, new THREE.CylinderGeometry(0.008, 0.008, 0.003, 12), gold);
  badge.position.set(-0.106, 0.398, 0.121);
  badge.rotation.set(Math.PI / 2, 0, -0.32);
  const buttonGeometry = new THREE.CylinderGeometry(0.0055, 0.0055, 0.003, 10);
  for (const y of [0.162, 0.123, 0.084]) {
    const button = mesh(torso, buttonGeometry, satin);
    button.rotation.x = Math.PI / 2;
    button.position.set(0, y, 0.124);
  }
  piping(torso, gold, [[0.012, 0.126, 0.127], [0.057, 0.101, 0.124], [0.108, 0.115, 0.097]], 0.0018);

  const neck = mesh(head, new THREE.CylinderGeometry(0.047, 0.050, 0.090, 16), skin);
  neck.position.y = 0.024;
  mesh(head, sculpt([
    [0.048, 0.038, 0.040, 0.021], [0.065, 0.050, 0.057, 0.021],
    [0.085, 0.063, 0.072, 0.018], [0.112, 0.076, 0.081, 0.012],
    [0.141, 0.085, 0.089, 0.007], [0.161, 0.086, 0.095, 0.002],
    [0.190, 0.088, 0.096], [0.216, 0.083, 0.089, -0.004],
    [0.242, 0.068, 0.074, -0.009], [0.262, 0.035, 0.049, -0.009],
    [0.273, 0.002, 0.003, -0.009],
  ], 28), skin, true);
  mesh(head, ringSurface(13, 30, (ring, angle) => hairPoint(ring / 12 * 0.998, angle)), hair);
  for (const start of [-0.77, -0.46, -0.15, 0.16, 0.46]) {
    const sweep = [0.05, 0.22, 0.39, 0.56, 0.71].map((t): Point => {
      const [x, y, z] = hairPoint(t, start - t * 1.35);
      return [x, y + 0.0012, z + 0.0012];
    });
    piping(head, hairDetail, sweep, 0.0017);
  }

  const eyes: THREE.Group[] = [];
  const pupils: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const ear = mesh(head, new THREE.SphereGeometry(1, 12, 10), skin);
    ear.position.set(side * 0.086, 0.139, -0.005);
    ear.scale.set(0.015, 0.026, 0.016);
    ear.rotation.z = -side * 0.15;
    const earFold = mesh(head, new THREE.SphereGeometry(1, 10, 8), warmSkin);
    earFold.position.set(side * 0.096, 0.138, 0.005);
    earFold.scale.set(0.0038, 0.014, 0.006);

    const eye = new THREE.Group();
    eye.name = 'Referee eye';
    eye.position.set(side * 0.033, 0.164, 0.090);
    eye.rotation.y = side * 0.29;
    head.add(eye);
    eyes.push(eye);
    const sclera = mesh(eye, new THREE.SphereGeometry(1, 14, 10), eyeWhite);
    sclera.scale.set(0.014, 0.006, 0.006);
    const gaze = new THREE.Group();
    gaze.position.set(-side * 0.001, -0.0004, 0.0052);
    eye.add(gaze);
    pupils.push(gaze);
    const irisMesh = mesh(gaze, new THREE.SphereGeometry(1, 12, 8), iris);
    irisMesh.scale.set(0.0049, 0.0051, 0.0020);
    const pupilMesh = mesh(gaze, new THREE.SphereGeometry(1, 10, 8), pupil);
    pupilMesh.scale.set(0.0025, 0.0028, 0.0009);
    pupilMesh.position.z = 0.0018;
    piping(eye, hair, [[-0.014, 0, 0.0005], [-0.008, 0.0047, 0.0035], [0, 0.006, 0.004],
      [0.008, 0.0047, 0.0035], [0.014, 0, 0.0005]], 0.00135);
    piping(head, hair, [
      [side * 0.017, 0.180, 0.096], [side * 0.033, 0.184, 0.092],
      [side * 0.047, 0.182, 0.085], [side * 0.052, 0.178, 0.079],
    ], 0.0027);
  }

  mesh(head, sculpt([
    [0.120, 0.005, 0.009, 0.094], [0.125, 0.013, 0.013, 0.096],
    [0.132, 0.012, 0.017, 0.099], [0.143, 0.008, 0.015, 0.098],
    [0.159, 0.006, 0.011, 0.095], [0.177, 0.006, 0.005, 0.093],
  ], 14), skin);
  piping(head, lip, [[-0.018, 0.101, 0.087], [-0.008, 0.099, 0.094],
    [0, 0.100, 0.095], [0.008, 0.099, 0.094], [0.018, 0.101, 0.087]], 0.00145);

  const sleeveGeometry = sculpt([
    [-0.282, 0.038, 0.036], [-0.251, 0.044, 0.041], [-0.148, 0.049, 0.045],
    [-0.035, 0.055, 0.051], [0.008, 0.054, 0.049], [0.035, 0.036, 0.038], [0.044, 0.008, 0.012],
  ]);
  const elbowGeometry = sculpt([
    [-0.224, 0.032, 0.029], [-0.210, 0.036, 0.033], [-0.104, 0.039, 0.036],
    [-0.030, 0.042, 0.040], [0.006, 0.041, 0.038], [0.026, 0.026, 0.026], [0.037, 0.006, 0.007],
  ]);
  const cuffGeometry = new THREE.CylinderGeometry(0.030, 0.028, 0.026, 20);
  const palmGeometry = sculpt([
    [-0.056, 0.006, 0.004, -0.002], [-0.052, 0.017, 0.008, -0.001],
    [-0.046, 0.020, 0.011], [-0.038, 0.022, 0.0125], [-0.029, 0.022, 0.013], [-0.015, 0.018, 0.012],
    [-0.005, 0.014, 0.010], [0.010, 0.015, 0.011],
  ], 18);
  const fingers = [
    { across: -0.0145, base: -0.042, length: 0.041, width: 0.0055, splay: -0.045 },
    { across: -0.0048, base: -0.045, length: 0.043, width: 0.0056, splay: -0.015 },
    { across: 0.0056, base: -0.045, length: 0.039, width: 0.0054, splay: 0.025 },
    { across: 0.015, base: -0.041, length: 0.031, width: 0.0049, splay: 0.075 },
  ].map(({ across, base, length, width, splay }) => ({
    across, base, splay,
    geometry: sculpt([
      [-length, 0.0005, 0.0005, -0.014], [-length * 0.98, width * 0.49, width * 0.47, -0.0135],
      [-length * 0.92, width * 0.77, width * 0.73, -0.012],
      [-length * 0.73, width * 0.91, width * 0.85, -0.008],
      [-length * 0.48, width, width * 0.86, -0.003],
      [-length * 0.22, width * 1.02, width * 0.96], [0, width * 1.10, width],
    ], 12),
  }));
  const thumbGeometry = sculpt([
    [-0.037, 0.0006, 0.0006, -0.005], [-0.033, 0.0046, 0.0042, -0.004],
    [-0.025, 0.0065, 0.0056, -0.002], [-0.013, 0.0079, 0.0063],
    [-0.003, 0.010, 0.008], [0.004, 0.008, 0.006],
  ], 12);

  const buildArm = (side: number, arm: THREE.Group, forearm: THREE.Group) => {
    mesh(arm, sleeveGeometry, jacket, true);
    mesh(forearm, elbowGeometry, jacket, true);
    const cuff = mesh(forearm, cuffGeometry, shirt);
    cuff.position.y = -0.234;
    const cufflink = mesh(forearm, buttonGeometry, gold);
    cufflink.position.set(side * 0.0295, -0.234, 0);
    cufflink.rotation.z = Math.PI / 2;
    const hand = new THREE.Group();
    hand.name = 'Referee glove';
    hand.position.set(0, -0.246, 0.003);
    hand.rotation.set(0.10, -side * 0.24, side * 0.03);
    forearm.add(hand);
    mesh(hand, palmGeometry, glove, true);
    for (const { across, base, splay, geometry } of fingers) {
      const digit = mesh(hand, geometry, glove);
      digit.position.set(side * across, base, -0.0015);
      digit.rotation.z = side * splay;
    }
    const thumb = mesh(hand, thumbGeometry, glove);
    thumb.position.set(-side * 0.0115, -0.017, -0.004);
    thumb.rotation.set(0.26, side * 0.14, -side * 0.39);
    for (const x of [-0.006, 0.005]) {
      piping(hand, gloveSeam, [[x, -0.021, 0.0128], [x, -0.029, 0.0133], [x, -0.038, 0.0131]], 0.0004);
    }
  };

  buildArm(-1, leftArm, leftForearm);
  buildArm(1, rightArm, rightForearm);

  return (amount) => {
    for (const eye of eyes) eye.scale.y = 1 - amount * 0.95;
    for (const pupil of pupils) pupil.visible = amount < 0.9;
  };
};
