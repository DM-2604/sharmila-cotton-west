// Full-screen hero 3D canvas: cotton bolls floating in deep forest-sage space.
// Mouse interaction tilts the camera. Scroll drives a subtle parallax.
// Falls back gracefully to a CSS background if WebGL is unavailable.
import { Suspense, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Float, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { Boll, useAssets } from './CottonScene.jsx';

// ── deterministic positions so layout is stable across renders ──────────────
const BOLLS = [
  { seed: 1, pos: [2.2, 0.4, -1.0], scale: 1.15, speed: 0.9, floatSpeed: 1.2 },
  { seed: 2, pos: [-2.0, -0.5, -0.6], scale: 0.85, speed: 0.6, floatSpeed: 0.9 },
  { seed: 3, pos: [0.3, 1.5, -1.8], scale: 0.75, speed: 1.1, floatSpeed: 1.5 },
  { seed: 4, pos: [-1.2, 1.0, -0.4], scale: 0.6, speed: 0.75, floatSpeed: 1.1 },
  { seed: 5, pos: [3.1, -0.8, -2.2], scale: 0.95, speed: 0.5, floatSpeed: 0.8 },
  { seed: 6, pos: [-3.0, 0.2, -1.5], scale: 0.7, speed: 1.0, floatSpeed: 1.3 },
  { seed: 7, pos: [1.0, -1.8, -0.8], scale: 0.5, speed: 0.8, floatSpeed: 1.0 },
  { seed: 8, pos: [-0.4, -1.3, -2.5], scale: 1.0, speed: 0.65, floatSpeed: 0.95 },
  { seed: 9, pos: [2.6, 1.4, -3.0], scale: 0.65, speed: 0.9, floatSpeed: 1.4 },
  { seed: 10, pos: [-1.8, -1.6, -3.2], scale: 0.8, speed: 0.55, floatSpeed: 1.0 },
];

// tiny cotton seed particles
const SEEDS = Array.from({ length: 28 }, (_, i) => {
  const ang = (i / 28) * Math.PI * 2;
  const r = 2.5 + (i % 5) * 0.6;
  return { x: Math.cos(ang) * r, y: (i % 7 - 3) * 0.55, z: -1.5 - (i % 4) * 0.9 };
});

function Seeds() {
  const ref = useRef();
  const geo = new THREE.SphereGeometry(0.025, 6, 6);
  const mat = new THREE.MeshBasicMaterial({ color: '#FFF8EE', transparent: true, opacity: 0.72 });
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.elapsedTime;
    ref.current.children.forEach((m, i) => {
      m.position.y += Math.sin(t * 0.4 + i * 0.7) * 0.0004;
      m.position.x += Math.cos(t * 0.3 + i * 0.5) * 0.0003;
    });
  });
  return (
    <group ref={ref}>
      {SEEDS.map((s, i) => (
        <mesh key={i} geometry={geo} material={mat} position={[s.x, s.y, s.z]} />
      ))}
    </group>
  );
}

// Soft glowing ring in the background
function BackRing() {
  const mesh = useRef();
  useFrame(({ clock }) => {
    if (mesh.current) {
      mesh.current.rotation.z = clock.elapsedTime * 0.04;
      mesh.current.rotation.y = clock.elapsedTime * 0.02;
    }
  });
  return (
    <mesh ref={mesh} position={[0.5, 0, -4]} rotation={[Math.PI / 6, 0, 0]}>
      <torusGeometry args={[3.2, 0.03, 8, 80]} />
      <meshBasicMaterial color="#D9A85B" transparent opacity={0.18} />
    </mesh>
  );
}

function CameraRig({ reduced }) {
  const { camera } = useThree();
  const mouse = useRef({ x: 0, y: 0 });
  const scroll = useRef(0);

  useEffect(() => {
    if (reduced) return;
    const onMove = e => {
      mouse.current.x = (e.clientX / window.innerWidth - 0.5) * 2;
      mouse.current.y = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    const onScroll = () => { scroll.current = window.scrollY; };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('scroll', onScroll);
    };
  }, [reduced]);

  useFrame((_, dt) => {
    if (reduced) return;
    const mx = mouse.current.x, my = mouse.current.y;
    camera.position.x += (mx * 0.35 - camera.position.x) * (1 - Math.exp(-2.5 * dt));
    camera.position.y += (-my * 0.2 - scroll.current * 0.0012 - camera.position.y) * (1 - Math.exp(-2.5 * dt));
    camera.lookAt(0, 0, 0);
  });
  return null;
}

function Scene({ reduced, mobile }) {
  const assets = useAssets(mobile);
  return (
    <>
      <CameraRig reduced={reduced} />
      <ambientLight intensity={0.35} color="#E8F0EB" />
      <directionalLight position={[4, 7, 5]} intensity={1.6} color="#FFF5E6" castShadow={false} />
      <directionalLight position={[-5, 2, -3]} intensity={0.5} color="#C9E6DA" />
      <directionalLight position={[0, -4, 4]} intensity={0.25} color="#FAEBD4" />
      <pointLight position={[-2, 3, 2]} intensity={0.7} color="#FFFDF7" distance={10} decay={2} />
      <BackRing />
      <Seeds />
      {BOLLS.map(b => (
        <Float
          key={b.seed}
          speed={b.floatSpeed * (reduced ? 0.3 : 1)}
          rotationIntensity={reduced ? 0.1 : 0.3}
          floatIntensity={reduced ? 0.2 : 0.55}
        >
          <group position={b.pos} scale={b.scale}>
            <Boll seed={b.seed} assets={assets} spin={reduced ? 0 : b.speed * 0.18} />
          </group>
        </Float>
      ))}
    </>
  );
}

function Fallback() {
  // shown while Scene is loading — just the background
  return null;
}

export default function HeroCanvas() {
  const [reduced, setReduced] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const handler = e => setReduced(e.matches);
    mq.addEventListener('change', handler);
    setMobile(window.innerWidth < 700);
    setReady(true);
    return () => mq.removeEventListener('change', handler);
  }, []);

  if (!ready) return null;

  return (
    <div className="hero-canvas" aria-hidden="true">
      <Canvas
        camera={{ position: [0, 0, 6], fov: 42 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        dpr={[1, mobile ? 1.5 : 2]}
        style={{ position: 'absolute', inset: 0 }}
      >
        <Suspense fallback={<Fallback />}>
          <Scene reduced={reduced} mobile={mobile} />
        </Suspense>
      </Canvas>
    </div>
  );
}
