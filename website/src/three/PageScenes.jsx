// PageScenes.jsx — unique 3D hero scenes, one per page
// Each is a self-contained Canvas, different shape/mood/palette.
// NO slots system, NO shared canvas — each page loads its own tiny scene.
import { Suspense, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, MeshDistortMaterial, Sphere } from '@react-three/drei';
import * as THREE from 'three';
import { CottonBoll, CottonMattress, CottonCushion, FoamMattress } from './MattressScene.jsx';

function Lights({ warm = true }) {
  return (
    <>
      <ambientLight intensity={0.6} color={warm ? '#FFF5E8' : '#E8F5FF'} />
      <directionalLight position={[-3, 5, 3]} intensity={2.2} color={warm ? '#FFE0A8' : '#C8E8FF'} castShadow />
      <directionalLight position={[4, 1, -2]} intensity={0.8} color={warm ? '#C8DFD0' : '#FFE8C8'} />
    </>
  );
}

// ─── ABOUT — slow-spinning DNA-like double helix of cotton bolls ───────────
function BollHelix() {
  const group = useRef();
  useFrame((state) => {
    if (!group.current) return;
    group.current.rotation.y = state.clock.elapsedTime * 0.25;
  });
  const bolls = Array.from({ length: 12 }, (_, i) => {
    const t = (i / 12) * Math.PI * 2;
    const strand = i % 2;
    const r = 0.9;
    return {
      x: Math.cos(t + strand * Math.PI) * r,
      y: (i / 11) * 2.6 - 1.3,
      z: Math.sin(t + strand * Math.PI) * r,
      s: 0.5 + (i % 3) * 0.08,
      seed: i * 7,
    };
  });
  return (
    <group ref={group}>
      {bolls.map((b, i) => (
        <CottonBoll key={i} position={[b.x, b.y, b.z]} scale={b.s} seed={b.seed} animate={false} />
      ))}
      {/* connecting thread */}
      {bolls.slice(0, -1).map((b, i) => {
        const next = bolls[i + 1];
        const mid = [(b.x + next.x) / 2, (b.y + next.y) / 2, (b.z + next.z) / 2];
        const len = Math.hypot(next.x - b.x, next.y - b.y, next.z - b.z);
        return (
          <mesh key={i} position={mid}>
            <cylinderGeometry args={[0.012, 0.012, len, 6]} />
            <meshStandardMaterial color="#8DB87A" roughness={0.9} />
          </mesh>
        );
      })}
    </group>
  );
}

export function AboutScene() {
  return (
    <Canvas dpr={[1, 1.5]} camera={{ position: [0, 0, 3.6], fov: 46 }}
      gl={{ antialias: true, alpha: true }} style={{ background: 'transparent', width: '100%', height: '100%' }}>
      <Lights warm />
      <Suspense fallback={null}><BollHelix /></Suspense>
    </Canvas>
  );
}

// ─── PRODUCTS — stacked mattress tower with floating price tags ────────────
function MattressStack() {
  const ref = useRef();
  useFrame((state) => {
    if (!ref.current) return;
    ref.current.rotation.y = state.clock.elapsedTime * 0.2;
  });
  return (
    <group ref={ref}>
      {/* stacked mattresses at different heights and slight rotations */}
      <CottonMattress position={[0, -0.65, 0]} width={2.2} height={0.22} depth={1.3}
        coverColor="#E8D8C4" stripeColor="#6B9B7A" animate={false} />
      <CottonMattress position={[0.05, -0.3, 0]} width={1.9} height={0.2} depth={1.1}
        coverColor="#D8E4DC" stripeColor="#8EB09A" animate={false} />
      <FoamMattress position={[0, 0.08, 0]} width={1.7} depth={1.0} animate={false} />
      <CottonCushion position={[-0.5, 0.42, 0.1]} rotation={[0.1, 0.4, 0.05]}
        size={[0.65, 0.18, 0.44]} color="#F0E4CC" accentColor="#9BC4A8" animate={false} />
      <CottonCushion position={[0.5, 0.42, 0.1]} rotation={[0.08, -0.35, -0.04]}
        size={[0.65, 0.18, 0.44]} color="#E8DDD0" accentColor="#7A9E7E" animate={false} />
      {/* floating bolls behind */}
      <Float speed={1} floatIntensity={0.3}>
        <CottonBoll position={[1.5, 0.3, -0.8]} scale={0.65} seed={3} animate />
      </Float>
      <Float speed={0.8} floatIntensity={0.4}>
        <CottonBoll position={[-1.4, 0.2, -0.6]} scale={0.55} seed={8} animate />
      </Float>
    </group>
  );
}

export function ProductsScene() {
  return (
    <Canvas dpr={[1, 1.5]} camera={{ position: [0, 0.4, 4.0], fov: 44 }}
      gl={{ antialias: true, alpha: true }} style={{ background: 'transparent', width: '100%', height: '100%' }}>
      <Lights warm />
      <Suspense fallback={null}><MattressStack /></Suspense>
    </Canvas>
  );
}

// ─── GALLERY — floating photo frames with fabric texture ──────────────────
function PhotoFrame({ position, rotation, color, size = [1.2, 0.9] }) {
  const ref = useRef();
  useFrame((state) => {
    if (!ref.current) return;
    ref.current.rotation.y += 0.004;
    ref.current.position.y = position[1] + Math.sin(state.clock.elapsedTime * 0.5 + position[0]) * 0.06;
  });
  const [w, h] = size;
  return (
    <group ref={ref} position={position} rotation={rotation}>
      {/* frame border */}
      <mesh>
        <boxGeometry args={[w + 0.1, h + 0.1, 0.06]} />
        <meshStandardMaterial color="#2E2822" roughness={0.5} metalness={0.1} />
      </mesh>
      {/* photo panel */}
      <mesh position={[0, 0, 0.04]}>
        <boxGeometry args={[w, h, 0.01]} />
        <meshStandardMaterial color={color} roughness={0.8} />
      </mesh>
      {/* fabric texture lines on photo */}
      {Array.from({ length: 5 }, (_, i) => (
        <mesh key={i} position={[(i / 4 - 0.5) * w * 0.8, 0, 0.051]}>
          <boxGeometry args={[0.008, h * 0.85, 0.001]} />
          <meshStandardMaterial color="rgba(255,255,255,0.15)" transparent opacity={0.15} />
        </mesh>
      ))}
    </group>
  );
}

function GalleryFrames() {
  const group = useRef();
  useFrame((state) => {
    if (!group.current) return;
    group.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.12) * 0.15;
  });
  const frames = [
    { pos: [-1.1, 0.3, 0],    rot: [0, 0.25, 0.04],  color: '#E8D8C4', size: [1.1, 0.85] },
    { pos: [0,    0.1, 0.3],  rot: [0, 0,    0],      color: '#C8DED6', size: [1.3, 1.0]  },
    { pos: [1.1,  0.3, 0],    rot: [0, -0.25, -0.03], color: '#D4C8B8', size: [1.0, 0.8]  },
    { pos: [-0.5, -0.8, 0.2], rot: [0, 0.15, 0.02],   color: '#E0D0B8', size: [0.9, 0.7]  },
    { pos: [0.6,  -0.7, 0.1], rot: [0, -0.1, -0.02],  color: '#BED4CC', size: [0.95, 0.75]},
  ];
  return (
    <group ref={group}>
      {frames.map((f, i) => (
        <PhotoFrame key={i} position={f.pos} rotation={f.rot} color={f.color} size={f.size} />
      ))}
    </group>
  );
}

export function GalleryScene() {
  return (
    <Canvas dpr={[1, 1.5]} camera={{ position: [0, 0, 3.8], fov: 48 }}
      gl={{ antialias: true, alpha: true }} style={{ background: 'transparent', width: '100%', height: '100%' }}>
      <Lights warm={false} />
      <Suspense fallback={null}><GalleryFrames /></Suspense>
    </Canvas>
  );
}

// ─── MEMORIES — an open book with cotton petals floating out ──────────────
function OpenBook() {
  const ref = useRef();
  const pageL = useRef();
  const pageR = useRef();
  useFrame((state) => {
    if (!ref.current) return;
    ref.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.2) * 0.12;
    // gentle page flutter
    if (pageL.current) pageL.current.rotation.y = -Math.PI / 2 + Math.sin(state.clock.elapsedTime * 0.5) * 0.06;
    if (pageR.current) pageR.current.rotation.y = Math.PI / 2 + Math.sin(state.clock.elapsedTime * 0.5 + 0.3) * 0.06;
  });
  return (
    <group ref={ref} position={[0, -0.1, 0]}>
      {/* book spine */}
      <mesh>
        <boxGeometry args={[0.12, 1.4, 1.1]} />
        <meshStandardMaterial color="#2E2822" roughness={0.6} />
      </mesh>
      {/* left page */}
      <group ref={pageL} position={[-0.06, 0, 0]}>
        <mesh position={[-0.65, 0, 0]}>
          <boxGeometry args={[1.3, 1.36, 0.02]} />
          <meshStandardMaterial color="#FBF7F0" roughness={0.9} />
        </mesh>
        {/* lines */}
        {Array.from({ length: 8 }, (_, i) => (
          <mesh key={i} position={[-0.65, 0.5 - i * 0.14, 0.012]}>
            <boxGeometry args={[1.1, 0.012, 0.001]} />
            <meshStandardMaterial color="#DDD5C8" />
          </mesh>
        ))}
      </group>
      {/* right page */}
      <group ref={pageR} position={[0.06, 0, 0]}>
        <mesh position={[0.65, 0, 0]}>
          <boxGeometry args={[1.3, 1.36, 0.02]} />
          <meshStandardMaterial color="#F8F4ED" roughness={0.9} />
        </mesh>
        {Array.from({ length: 8 }, (_, i) => (
          <mesh key={i} position={[0.65, 0.5 - i * 0.14, 0.012]}>
            <boxGeometry args={[1.1, 0.012, 0.001]} />
            <meshStandardMaterial color="#DDD5C8" />
          </mesh>
        ))}
      </group>
      {/* floating bolls rising from book */}
      {[[-0.6, 1.0, 0.3], [0, 1.4, 0.1], [0.7, 1.1, 0.2], [-0.3, 1.7, -0.1]].map(([x, y, z], i) => (
        <Float key={i} speed={0.8 + i * 0.2} floatIntensity={0.4}>
          <CottonBoll position={[x, y, z]} scale={0.35 + i * 0.08} seed={i * 11} animate />
        </Float>
      ))}
    </group>
  );
}

export function MemoriesScene() {
  return (
    <Canvas dpr={[1, 1.5]} camera={{ position: [0, 0.2, 4.0], fov: 44 }}
      gl={{ antialias: true, alpha: true }} style={{ background: 'transparent', width: '100%', height: '100%' }}>
      <Lights warm />
      <Suspense fallback={null}><OpenBook /></Suspense>
    </Canvas>
  );
}

// ─── CONTACT — cotton plant sprouting from envelope ───────────────────────
function Envelope() {
  const ref = useRef();
  useFrame((state) => {
    if (!ref.current) return;
    ref.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.3) * 0.2;
    ref.current.position.y = Math.sin(state.clock.elapsedTime * 0.5) * 0.05;
  });
  return (
    <group ref={ref} position={[0, -0.3, 0]}>
      {/* envelope body */}
      <mesh>
        <boxGeometry args={[2.0, 1.4, 0.08]} />
        <meshStandardMaterial color="#F5EDE0" roughness={0.85} />
      </mesh>
      {/* envelope flap (triangle) */}
      <mesh position={[0, 0.7, 0.01]} rotation={[0, 0, 0]}>
        <coneGeometry args={[Math.sqrt(2), 1.0, 4]} />
        <meshStandardMaterial color="#EAD8C0" roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      {/* V fold lines */}
      <mesh position={[0, -0.1, 0.045]} rotation={[0, 0, Math.PI / 5.5]}>
        <boxGeometry args={[2.3, 0.015, 0.001]} />
        <meshStandardMaterial color="#D4C4A8" />
      </mesh>
      <mesh position={[0, -0.1, 0.045]} rotation={[0, 0, -Math.PI / 5.5]}>
        <boxGeometry args={[2.3, 0.015, 0.001]} />
        <meshStandardMaterial color="#D4C4A8" />
      </mesh>
      {/* cotton plant sprouting out */}
      {[[-0.3, 1.4, 0], [0, 1.8, 0.1], [0.4, 1.5, -0.1]].map(([x, y, z], i) => (
        <Float key={i} speed={0.9 + i * 0.3} floatIntensity={0.35}>
          <CottonBoll position={[x, y, z]} scale={0.45 + i * 0.1} seed={i * 13} animate />
        </Float>
      ))}
      {/* stem */}
      <mesh position={[0, 0.95, 0.04]}>
        <cylinderGeometry args={[0.025, 0.025, 1.0, 6]} />
        <meshStandardMaterial color="#6B9B5A" roughness={0.8} />
      </mesh>
    </group>
  );
}

export function ContactScene() {
  return (
    <Canvas dpr={[1, 1.5]} camera={{ position: [0, 0.3, 4.2], fov: 44 }}
      gl={{ antialias: true, alpha: true }} style={{ background: 'transparent', width: '100%', height: '100%' }}>
      <Lights warm />
      <Suspense fallback={null}><Envelope /></Suspense>
    </Canvas>
  );
}
