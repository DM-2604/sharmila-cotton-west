// Procedural 3D cotton bolls for the home hero (react-three-fiber).
// Each boll = 5 locks made of clustered, noise-displaced soft spheres (one InstancedMesh)
// sitting in brown bracts (a second InstancedMesh), floating and slowly turning.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float } from '@react-three/drei';
import * as THREE from 'three';
import { useItemAssets, YarnCone, Bale, FabricRoll, Spool, Leaf, Seeds } from './CottonItems.jsx';

// Deterministic pseudo-random so the composition is stable between visits
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// Lumpy "fluff" sphere: a sphere pushed in/out by a cheap trig noise field.
function makeFluffGeometry(detail) {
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

function Instanced({ geometry, material, matrices }) {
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
  useFrame((_, dt) => { if (ref.current) ref.current.rotation.y += dt * spin; });
  return (
    <group ref={ref}>
      <Instanced geometry={assets.fluffGeo} material={assets.fluffMat} matrices={data.fluff} />
      <Instanced geometry={assets.bractGeo} material={assets.bractMat} matrices={data.bracts} />
      <mesh geometry={assets.stemGeo} material={assets.stemMat} position={[0, -0.42, 0]} />
    </group>
  );
}

function Fibres({ count }) {
  const ref = useRef();
  const positions = useMemo(() => {
    const r = rng(99); const a = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) { a[i * 3] = (r() - 0.5) * 16; a[i * 3 + 1] = (r() - 0.5) * 9; a[i * 3 + 2] = (r() - 0.5) * 6 - 1; }
    return a;
  }, [count]);
  useFrame((_, dt) => { if (ref.current) { ref.current.rotation.y += dt * 0.015; ref.current.position.y = (ref.current.position.y + dt * 0.05) % 1; } });
  return (
    <points ref={ref}>
      <bufferGeometry><bufferAttribute attach="attributes-position" count={count} array={positions} itemSize={3} /></bufferGeometry>
      <pointsMaterial size={0.035} color="#FFF8EA" transparent opacity={0.7} sizeAttenuation depthWrite={false} />
    </points>
  );
}

// Gentle parallax: the whole scene leans toward the pointer.
function Rig({ pointer, children }) {
  const ref = useRef();
  useFrame((_, dt) => {
    const g = ref.current; if (!g) return;
    const k = 1 - Math.pow(0.04, dt);
    g.rotation.y += (pointer.current.x * 0.22 - g.rotation.y) * k;
    g.rotation.x += (-pointer.current.y * 0.12 - g.rotation.x) * k;
    g.position.x += (pointer.current.x * 0.25 - g.position.x) * k;
  });
  return <group ref={ref}>{children}</group>;
}

export function useAssets(mobile) {
  return useMemo(() => ({
    fluffGeo: makeFluffGeometry(mobile ? 20 : 32),
    fluffMat: new THREE.MeshPhysicalMaterial({ color: '#FFFDF7', roughness: 0.92, sheen: 1, sheenRoughness: 0.75, sheenColor: new THREE.Color('#FFF0D6') }),
    bractGeo: new THREE.SphereGeometry(1, 14, 10),
    bractMat: new THREE.MeshStandardMaterial({ color: '#6B4E3D', roughness: 0.85 }),
    stemGeo: new THREE.CylinderGeometry(0.035, 0.05, 0.36, 8),
    stemMat: new THREE.MeshStandardMaterial({ color: '#4F7A4A', roughness: 0.8 }),
  }), [mobile]);
}

function layout(mobile) {
  // [type, x, y, z, scale] — desktop keeps the left side clear for the headline
  return mobile
    ? [['boll', -0.85, 1.55, -0.5, 0.62], ['cone', 0.95, 1.45, -0.5, 0.48], ['boll', 0.3, 2.05, -3.2, 0.6], ['bale', 2.0, 1.7, -4.5, 0.45],
       ['spool', -2.1, 1.7, -4.5, 0.6], ['leaf', 0.05, 1.05, 0.8, 0.32]]
    : [['boll', 2.5, 0.3, 0.2, 1.2], ['cone', 4.4, 1.9, -1.2, 0.95], ['boll', 1.5, -2.0, -0.6, 0.85], ['bale', 4.1, -1.6, -1.0, 0.7],
       ['boll', 2.0, 2.5, -3.0, 0.8], ['roll', 5.6, 0.9, -3.4, 0.8], ['spool', 0.9, -3.2, -3.0, 0.85], ['boll', 7.2, 3.1, -5, 0.8],
       ['cone2', 3.3, 2.6, -4.6, 0.6], ['spoolRose', 6.3, -2.4, -3.6, 0.75], ['boll', 5.7, -3.4, -3.6, 0.7],
       ['leaf', 3.4, -0.7, 1.0, 0.55], ['leaf', 5.6, 2.9, -2.0, 0.5], ['leaf', 1.2, 1.4, -1.6, 0.42]];
}

function Item({ type, i, assets, items, reduced }) {
  const spin = reduced ? 0 : 0.12 + (i % 4) * 0.04;
  switch (type) {
    case 'boll': return <Boll seed={i * 7919 + 17} assets={assets} spin={spin} />;
    case 'cone': return <Spinner spin={spin}><YarnCone colour="#1F3A5F" assets={items} /></Spinner>;
    case 'cone2': return <Spinner spin={spin}><YarnCone colour="#C8963E" assets={items} /></Spinner>;
    case 'bale': return <Spinner spin={spin * 0.6}><Bale assets={items} /></Spinner>;
    case 'roll': return <Spinner spin={spin * 0.5}><FabricRoll assets={items} /></Spinner>;
    case 'spool': return <Spinner spin={spin}><Spool assets={items} /></Spinner>;
    case 'spoolRose': return <Spinner spin={spin}><Spool rose assets={items} /></Spinner>;
    case 'leaf': return <Spinner spin={spin * 0.8}><Leaf assets={items} /></Spinner>;
    default: return null;
  }
}

function Spinner({ spin, children }) {
  const ref = useRef();
  useFrame((_, dt) => { if (ref.current) ref.current.rotation.y += dt * spin; });
  return <group ref={ref}>{children}</group>;
}

function Scene({ mobile, reduced, pointer }) {
  const assets = useAssets(mobile);
  const items = useItemAssets(mobile);
  useEffect(() => () => Object.values(assets).forEach(a => a.dispose?.()), [assets]);
  return (
    <>
      <ambientLight intensity={0.75} />
      <hemisphereLight args={['#FFFFFF', '#1F3A5F', 0.9]} />
      <directionalLight position={[4, 6, 5]} intensity={1.8} color="#FFF3DF" />
      <directionalLight position={[-5, -2, -3]} intensity={0.7} color="#C8963E" />
      <pointLight position={[0, 0, 4]} intensity={6} distance={12} color="#FFFFFF" />
      <Rig pointer={pointer}>
        {layout(mobile).map(([type, x, y, z, s], i) => (
          <Float key={i} speed={reduced ? 0 : 1 + (i % 3) * 0.35} rotationIntensity={reduced ? 0 : 0.6} floatIntensity={reduced ? 0 : 0.9} floatingRange={[-0.15, 0.15]}>
            <group position={[x, y, z]} scale={s} rotation={[0.35 + (i % 2) * 0.3, i, (i % 3 - 1) * 0.25]}>
              <Item type={type} i={i} assets={assets} items={items} reduced={reduced} />
            </group>
          </Float>
        ))}
        <Fibres count={mobile ? 90 : 260} />
        <Seeds count={mobile ? 10 : 34} assets={items} />
      </Rig>
    </>
  );
}

export default function CottonScene({ onReady }) {
  const wrap = useRef(null);
  const pointer = useRef({ x: 0, y: 0 });
  const [active, setActive] = useState(true);
  const mobile = typeof window !== 'undefined' && window.matchMedia('(max-width: 700px)').matches;
  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    const move = e => { pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1; pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1; };
    window.addEventListener('pointermove', move, { passive: true });
    // Stop rendering while the hero is scrolled out of view or the tab is hidden
    const io = new IntersectionObserver(([e]) => setActive(e.isIntersecting));
    if (wrap.current) io.observe(wrap.current);
    return () => { window.removeEventListener('pointermove', move); io.disconnect(); };
  }, []);

  return (
    <div ref={wrap} className="hero-canvas" aria-hidden="true">
      <Canvas
        dpr={mobile ? [1, 1.25] : [1, 1.75]}
        camera={{ position: [0, 0, 8], fov: 42 }}
        gl={{ antialias: !mobile, alpha: true, powerPreference: 'high-performance' }}
        frameloop={active ? 'always' : 'never'}
        onCreated={({ gl }) => { gl.setClearColor(0x000000, 0); onReady?.(); }}
      >
        <Scene mobile={mobile} reduced={reduced} pointer={pointer} />
      </Canvas>
    </div>
  );
}
