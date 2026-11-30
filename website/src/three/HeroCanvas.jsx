// HeroCanvas.jsx — Sharmila Cotton West 3D hero
// Cotton mattress + cushions + bolls with cinematic lighting and mouse tracking.
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Float, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { HeroProductScene, CottonBoll } from './MattressScene.jsx';

// Environment probe for realistic cotton-fabric lighting
function StudioLights() {
  return (
    <>
      {/* Key light — warm golden from upper-left */}
      <directionalLight
        position={[-3, 5, 3]}
        intensity={2.6}
        color="#FFE8C4"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={0.5}
        shadow-camera-far={20}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={4}
        shadow-camera-bottom={-4}
        shadow-bias={-0.001}
      />
      {/* Fill light — cool sage from right */}
      <directionalLight position={[4, 2, -2]} intensity={1.1} color="#C8DFD0" />
      {/* Rim light — subtle warm from behind */}
      <directionalLight position={[0, -1, -4]} intensity={0.6} color="#F5E8D0" />
      {/* Ambient */}
      <ambientLight intensity={0.55} color="#EEF4F0" />
    </>
  );
}

// Ground shadow catcher
function ShadowPlane() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.52, 0]} receiveShadow>
      <planeGeometry args={[12, 12]} />
      <shadowMaterial opacity={0.18} />
    </mesh>
  );
}

// Camera rig that follows the mouse smoothly
function CameraRig({ mouse }) {
  const { camera } = useThree();
  const targetPos = useRef(new THREE.Vector3(0, 0.3, 4.2));
  const currentPos = useRef(new THREE.Vector3(0, 0.3, 4.2));
  const lookAt = new THREE.Vector3(0, 0, 0);

  useFrame((_, delta) => {
    // Offset camera based on mouse, within tight bounds
    targetPos.current.set(
      mouse.current.x * 0.4,
      0.3 + mouse.current.y * -0.2,
      4.2,
    );
    currentPos.current.lerp(targetPos.current, Math.min(1, delta * 2.5));
    camera.position.copy(currentPos.current);
    camera.lookAt(lookAt);
  });

  return null;
}

// Particle dust floating in the air
function CottonDust({ count = 40 }) {
  const ref = useRef();
  const positions = useMemo(() => {
    const p = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      p[i * 3] = (Math.random() - 0.5) * 5;
      p[i * 3 + 1] = (Math.random() - 0.5) * 2;
      p[i * 3 + 2] = (Math.random() - 0.5) * 3;
    }
    return p;
  }, [count]);

  useFrame((state) => {
    if (!ref.current) return;
    const t = state.clock.elapsedTime * 0.12;
    const p = ref.current.geometry.attributes.position.array;
    for (let i = 0; i < count; i++) {
      p[i * 3 + 1] += 0.004;
      if (p[i * 3 + 1] > 1.5) p[i * 3 + 1] = -1.5;
    }
    ref.current.geometry.attributes.position.needsUpdate = true;
    ref.current.rotation.y = t * 0.1;
  });

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.022} color="#D9C9A8" transparent opacity={0.55} sizeAttenuation />
    </points>
  );
}

// Need useMemo in the component that uses it
import { useMemo } from 'react';

function SceneContent({ mouseRef }) {
  return (
    <>
      <StudioLights />
      <ShadowPlane />
      <CameraRig mouse={mouseRef} />

      {/* Main product group — slightly elevated */}
      <group position={[0, 0.1, 0]}>
        <HeroProductScene mouse={mouseRef.current || { x: 0, y: 0 }} />
      </group>

      {/* Floating individual bolls in background */}
      <Float speed={1.2} rotationIntensity={0.4} floatIntensity={0.4}>
        <CottonBoll position={[-2.2, 0.8, -1.2]} scale={0.7} seed={10} animate />
      </Float>
      <Float speed={0.9} rotationIntensity={0.3} floatIntensity={0.5}>
        <CottonBoll position={[2.2, 0.6, -1.0]} scale={0.65} seed={20} animate />
      </Float>
      <Float speed={1.4} rotationIntensity={0.5} floatIntensity={0.3}>
        <CottonBoll position={[0, 1.5, -1.8]} scale={0.55} seed={30} animate />
      </Float>

      <CottonDust count={35} />
    </>
  );
}

export default function HeroCanvas() {
  const mouseRef = useRef({ x: 0, y: 0 });
  const containerRef = useRef(null);

  const handleMouseMove = useCallback((e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    mouseRef.current = {
      x: ((e.clientX - rect.left) / rect.width - 0.5) * 2,
      y: ((e.clientY - rect.top) / rect.height - 0.5) * 2,
    };
  }, []);

  const handleMouseLeave = useCallback(() => {
    mouseRef.current = { x: 0, y: 0 };
  }, []);

  // Touch support
  const handleTouchMove = useCallback((e) => {
    const touch = e.touches[0];
    const rect = e.currentTarget.getBoundingClientRect();
    mouseRef.current = {
      x: ((touch.clientX - rect.left) / rect.width - 0.5) * 2,
      y: ((touch.clientY - rect.top) / rect.height - 0.5) * 2,
    };
  }, []);

  return (
    <div
      className="hero-canvas"
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onTouchMove={handleTouchMove}
      aria-hidden="true"
    >
      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{ position: [0, 0.3, 4.2], fov: 42, near: 0.1, far: 30 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        style={{ background: 'transparent' }}
      >
        <Suspense fallback={null}>
          <SceneContent mouseRef={mouseRef} />
        </Suspense>
      </Canvas>
    </div>
  );
}
