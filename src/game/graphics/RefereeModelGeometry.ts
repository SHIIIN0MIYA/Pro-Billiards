import * as THREE from 'three';

type Contour = [height: number, halfWidth: number, halfDepth: number, centerZ?: number];
export type Point = [x: number, y: number, z: number];

export function ringSurface(
  ringCount: number,
  segments: number,
  pointAt: (ring: number, angle: number) => Point,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let ring = 0; ring < ringCount; ring++) {
    for (let step = 0; step < segments; step++) {
      positions.push(...pointAt(ring, step * Math.PI * 2 / segments));
      if (ring === 0) continue;
      const lower = (ring - 1) * segments;
      const next = (step + 1) % segments;
      indices.push(lower + step, lower + next, lower + step + segments);
      indices.push(lower + next, lower + next + segments, lower + step + segments);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function sculpt(contours: Contour[], segments = 20): THREE.BufferGeometry {
  return ringSurface(contours.length, segments, (ring, angle) => {
    const [y, halfWidth, halfDepth, centerZ = 0] = contours[ring];
    return [halfWidth * Math.sin(angle), y, centerZ + halfDepth * Math.cos(angle)];
  });
}

export function mesh(parent: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material, castShadow = false) {
  const part = new THREE.Mesh(geometry, material);
  part.castShadow = castShadow;
  parent.add(part);
  return part;
}

export function piping(parent: THREE.Group, material: THREE.Material, points: Point[], radius: number): void {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
  mesh(parent, new THREE.TubeGeometry(curve, points.length * 3, radius, 5), material);
}
