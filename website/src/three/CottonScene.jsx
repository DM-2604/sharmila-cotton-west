// The procedural cotton boll (kept from the first version at the client's request):
// 5 locks of clustered, noise-displaced soft spheres (one InstancedMesh) sitting in brown
// bracts (a second InstancedMesh) on a short stem. `useAssets` builds the shared geometry
// and materials once; `makeFluffGeometry` is also used for loose cotton fluff.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { COTTON } from './products.config.js';

// Deterministic pseudo-random so the composition is stable between visits
export function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// Lumpy "fluff" sphere: a sphere pushed in/out by a cheap trig noise field.
export function makeFluffGeometry(detail) {
  const g = new THREE.SphereGeometry(1, detail, Math.round(detail * 0.75));
  const p = g.attributes.position; const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * 7.1 + v.y * 2.3) * Math.sin(v.y * 6.3 + v.z * 1.7) * Math.sin(v.z * 5.7 + v.x * 3.1)
      + 0.5 * Math.sin(v.x * 13.7 + v.z * 11.3) * Math.sin(v.y * 12.9);
    v.multiplyScalar(1 + n * 0.07);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function buildBoll(seed) {
  const rand = rng(seed);
  const dummy = new THREE.Object3D();
  const fluff = [];
  const locks = 5;
  for (let l = 0; l < locks; l++) {
    const a = (l / locks) * Math.PI * 2 + rand() * 0.3;
    const cx = Math.cos(a) * 0.36, cz = Math.sin(a) * 0.36, cy = 0.12 + rand() * 0.08;
    const puffs = 7;
    for (let k = 0; k < puffs; k++) {
      const r = 0.2 + rand() * 0.13;
      dummy.position.set(cx + (rand() - 0.5) * 0.3, cy + (rand() - 0.35) * 0.34, cz + (rand() - 0.5) * 0.3);
      dummy.rotation.set(rand() * 6, rand() * 6, rand() * 6);
      dummy.scale.set(r * (0.9 + rand() * 0.25), r * (0.85 + rand() * 0.2), r * (0.9 + rand() * 0.25));
      dummy.updateMatrix(); fluff.push(dummy.matrix.clone());
    }
  }
  // crown puff
  dummy.position.set(0, 0.34, 0); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(0.3); dummy.updateMatrix(); fluff.push(dummy.matrix.clone());

  const bracts = [];
  for (let l = 0; l < locks; l++) {
    const a = (l / locks) * Math.PI * 2 + Math.PI / locks;
    const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    dummy.position.set(dir.x * 0.34, -0.2, dir.z * 0.34);
    dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
    dummy.lookAt(dummy.position.clone().add(dir).add(new THREE.Vector3(0, 0.35 + rand() * 0.2, 0)));
    dummy.scale.set(0.2, 0.045, 0.42);
    dummy.updateMatrix(); bracts.push(dummy.matrix.clone());
  }
  return { fluff, bracts };
}

export function Instanced({ geometry, material, matrices }) {
  const ref = useRef();
  useEffect(() => {
    matrices.forEach((m, i) => ref.current.setMatrixAt(i, m));
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [matrices]);
  return <instancedMesh ref={ref} args={[geometry, material, matrices.length]} />;
}

export function Boll({ seed, assets, spin }) {
  const ref = useRef();
  const data = useMemo(() => buildBoll(seed), [seed]);
  useFrame((_, dt) => { if (ref.current && spin) ref.current.rotation.y += dt * spin; });
  return (
    <group ref={ref}>
      <Instanced geometry={assets.fluffGeo} material={assets.fluffMat} matrices={data.fluff} />
      <Instanced geometry={assets.bractGeo} material={assets.bractMat} matrices={data.bracts} />
      <mesh geometry={assets.stemGeo} material={assets.stemMat} position={[0, -0.42, 0]} />
    </group>
  );
}

export function useAssets(mobile) {
  return useMemo(() => ({
    fluffGeo: makeFluffGeometry(mobile ? 20 : 32),
    fluffMat: new THREE.MeshPhysicalMaterial({ color: COTTON.fluff, roughness: 0.92, sheen: 1, sheenRoughness: 0.75, sheenColor: new THREE.Color(COTTON.sheen) }),
    bractGeo: new THREE.SphereGeometry(1, 14, 10),
    bractMat: new THREE.MeshStandardMaterial({ color: '#6B4E3D', roughness: 0.85 }),
    stemGeo: new THREE.CylinderGeometry(0.035, 0.05, 0.36, 8),
    stemMat: new THREE.MeshStandardMaterial({ color: '#4F7A4A', roughness: 0.8 }),
  }), [mobile]);
}
