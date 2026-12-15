import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Local +X is forward. Batch the crest, temple guards and rotating sun dial
// by finish so the number of gems does not dictate the number of draw calls.
export function addEclipseCrown(parent: THREE.Group, r: number): void {
  const dial = new THREE.Group();
  dial.name = 'eclipse-dial';
  dial.position.x = -0.42 * r;
  parent.add(dial);
  const gold = new THREE.MeshStandardMaterial({
    color: '#ffc454', metalness: .58, roughness: .24, emissive: '#a44a0e', emissiveIntensity: .59,
  });
  const amethyst = new THREE.MeshStandardMaterial({
    color: '#6845fb', metalness: .28, roughness: .18, emissive: '#6a24dc', emissiveIntensity: .85,
  });
  const light = new THREE.MeshBasicMaterial({color: '#fff2a9'});
  const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  function add(mat: THREE.Material, geo: THREE.BufferGeometry, x: number, y: number, z: number,
               sx = 1, sy = 1, sz = 1, tilt = 0) {
    if (!parts.has(mat)) parts.set(mat, []);
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.scale(sx, sy, sz).rotateX(tilt).translate(x,y,z);
    parts.get(mat)!.push(g);
  }
  function flush(target: THREE.Group) {
    parts.forEach((list, mat) => {
      const mesh = new THREE.Mesh(mergeGeometries(list), mat);
      mesh.scale.setScalar(r);
      target.add(mesh);
    });
    parts.clear();
  }
  const gem = () => new THREE.OctahedronGeometry(1);
  add(gold, new THREE.TorusGeometry(1.22,.025,7,64).rotateY(Math.PI/2),0,0,0);
  add(light, new THREE.TorusGeometry(1.16,.009,5,64).rotateY(Math.PI/2),0,0,0);
  for (let i=0; i<16; i++) {
    const a = i * Math.PI / 8;
    add(i%4 ? gold : amethyst, gem(),0,1.225*Math.cos(a),1.225*Math.sin(a),
        .053, i%4 ? .078 : .175, i%4 ? .036 : .084, a);
  }
  flush(dial);

  add(gold,new THREE.TorusGeometry(.70,.059,8,48).rotateX(Math.PI/2),0,.75,0);
  for (const side of [-1,1]) {
    for (let k=0; k<3; k++) {
      add(gold,gem(),.05,.28-k*.20,side*(1.14-k*.045),.18,.50-k*.06,.119,side*(.72+k*.12));
    }
    add(amethyst,gem(),.24,.10,side*1.02,.21,.32,.135,side*.36);
    add(light,gem(),.42,.12,side*1.01,.07,.14,.06,side*.36);
    add(gold,gem(),.13,1.02,side*.54,.18,.48,.16,side*.47);
    add(amethyst,gem(),.255,1.04,side*.55,.116,.30,.09,side*.47);
    add(gold,gem(),.5,.94,side*.28,.14,.30,.16,side*.36);
  }
  add(gold,gem(),.48,1.103,0,.23,.565,.276);
  add(amethyst,gem(),.62,1.10,0,.195,.398,.20);
  add(light,gem(),.79,1.10,0,.06,.21,.07);
  flush(parent);
}
