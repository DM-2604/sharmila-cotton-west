// MattressScene.jsx — Sharmila Cotton West cotton product 3D models
// Products: cotton mattress (gadla), cushion (takiya), foam mattress, raw cotton boll
// Pure procedural Three.js, no GLTF files required.
import { useRef, useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// ─── Shared noise helper ───────────────────────────────────────────────────
function hash(n) { return (Math.sin(n * 127.1 + 311.7) * 43758.5453) % 1; }
function noise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash(ix + iy * 157 + iz * 113);
  const b = hash(ix + 1 + iy * 157 + iz * 113);
  const c = hash(ix + (iy + 1) * 157 + iz * 113);
  const d = hash(ix + 1 + (iy + 1) * 157 + iz * 113);
  return a + (b - a) * ux + (c - a) * uy + (d - c) * ux * uy;
}

// ─── Cotton fabric texture (canvas) ───────────────────────────────────────
function makeFabricCanvas(color1, color2, size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = color1;
  ctx.fillRect(0, 0, size, size);
  // woven stripe pattern
  ctx.globalAlpha = 0.18;
  for (let i = 0; i < size; i += 8) {
    ctx.fillStyle = i % 16 === 0 ? color2 : color1;
    ctx.fillRect(i, 0, 4, size);
  }
  for (let j = 0; j < size; j += 8) {
    ctx.fillStyle = j % 16 === 0 ? color2 : color1;
    ctx.fillRect(0, j, size, 4);
  }
  // subtle noise overlay
  ctx.globalAlpha = 0.07;
  for (let x = 0; x < size; x += 2) {
    for (let y = 0; y < size; y += 2) {
      const v = noise3(x / 20, y / 20, 0.5) * 255;
      ctx.fillStyle = `rgb(${v | 0},${v | 0},${v | 0})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  ctx.globalAlpha = 1;
  return c;
}

function useFabricTexture(c1, c2) {
  return useMemo(() => {
    if (typeof document === 'undefined') return null;
    const tex = new THREE.CanvasTexture(makeFabricCanvas(c1, c2));
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 2);
    return tex;
  }, [c1, c2]);
}

// ─── Cotton Mattress (Gadla) ──────────────────────────────────────────────
// A thick rectangular pad with rounded edges, quilted top, cotton-print cover,
// visible side gusset strip, and tufting buttons.
export function CottonMattress({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  width = 2.6, height = 0.28, depth = 1.4,
  coverColor = '#E8D8C4', stripeColor = '#7A9E7E',
  animate = true,
}) {
  const ref = useRef();
  const coverTex = useFabricTexture(coverColor, stripeColor);

  // Quilted top via bump map
  const bumpTex = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);
    // diamond quilt pattern
    ctx.strokeStyle = '#404040';
    ctx.lineWidth = 2;
    const step = 32;
    for (let x = -step; x < 280; x += step) {
      for (let y = -step; y < 280; y += step) {
        ctx.beginPath();
        ctx.moveTo(x + step / 2, y);
        ctx.lineTo(x + step, y + step / 2);
        ctx.lineTo(x + step / 2, y + step);
        ctx.lineTo(x, y + step / 2);
        ctx.closePath();
        ctx.stroke();
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(4, 2);
    return t;
  }, []);

  useFrame((_, delta) => {
    if (!animate || !ref.current) return;
    ref.current.rotation.y += delta * 0.3;
  });

  const mat = (
    <meshStandardMaterial
      map={coverTex}
      bumpMap={bumpTex}
      bumpScale={0.012}
      roughness={0.82}
      metalness={0.0}
    />
  );

  // Tuft positions on top face
  const tufts = useMemo(() => {
    const pts = [];
    const cols = 5, rows = 3;
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        pts.push([
          (c / (cols - 1) - 0.5) * (width - 0.3),
          height / 2 + 0.005,
          (r / (rows - 1) - 0.5) * (depth - 0.25),
        ]);
      }
    }
    return pts;
  }, [width, height, depth]);

  return (
    <group ref={ref} position={position} rotation={rotation}>
      {/* Main body */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[width, height, depth, 1, 1, 1]} />
        {mat}
      </mesh>
      {/* Top face slightly raised + quilted */}
      <mesh position={[0, height / 2 + 0.001, 0]} castShadow>
        <boxGeometry args={[width - 0.02, 0.012, depth - 0.02]} />
        <meshStandardMaterial map={coverTex} bumpMap={bumpTex} bumpScale={0.018} roughness={0.75} />
      </mesh>
      {/* Side gusset stripe */}
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[width + 0.004, height * 0.35, depth + 0.004]} />
        <meshStandardMaterial color={stripeColor} roughness={0.9} />
      </mesh>
      {/* Tuft buttons */}
      {tufts.map((p, i) => (
        <mesh key={i} position={p} castShadow>
          <sphereGeometry args={[0.016, 8, 8]} />
          <meshStandardMaterial color="#8B6C4A" roughness={0.6} metalness={0.1} />
        </mesh>
      ))}
    </group>
  );
}

// ─── Cushion / Pillow (Takiya) ─────────────────────────────────────────────
// A puffy pillow shape built with a subdivided plane displaced to create volume.
export function CottonCushion({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  size = [1.0, 0.22, 0.65],
  color = '#F5EDD8', accentColor = '#B5C8A0',
  animate = true,
}) {
  const ref = useRef();
  const coverTex = useFabricTexture(color, accentColor);

  const geo = useMemo(() => {
    const [w, h, d] = size;
    const g = new THREE.BoxGeometry(w, h, d, 12, 6, 8);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) / (w / 2);
      const y = pos.getY(i) / (h / 2);
      const z = pos.getZ(i) / (d / 2);
      // puff: push outward based on distance from edges
      const puff = Math.pow(1 - x * x, 0.4) * Math.pow(1 - z * z, 0.4);
      pos.setY(i, pos.getY(i) + y * puff * h * 0.35);
      pos.setX(i, pos.getX(i) + x * puff * w * 0.06);
      pos.setZ(i, pos.getZ(i) + z * puff * d * 0.06);
    }
    g.computeVertexNormals();
    return g;
  }, [size]);

  useFrame((_, delta) => {
    if (!animate || !ref.current) return;
    ref.current.rotation.y += delta * 0.35;
  });

  return (
    <group ref={ref} position={position} rotation={rotation}>
      <mesh geometry={geo} castShadow receiveShadow>
        <meshStandardMaterial map={coverTex} roughness={0.78} metalness={0} />
      </mesh>
      {/* seam piping around the perimeter */}
      {[[-size[0] / 2, 0, 0], [size[0] / 2, 0, 0]].map((p, i) => (
        <mesh key={i} position={p} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.012, 0.012, size[2] * 0.9, 8]} />
          <meshStandardMaterial color={accentColor} roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
}

// ─── Foam Mattress ────────────────────────────────────────────────────────
// Shows foam layers: base foam + comfort layer + topper, with visible cut section
export function FoamMattress({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  width = 2.5, depth = 1.3,
  animate = true,
}) {
  const ref = useRef();

  const layers = [
    { y: 0, h: 0.14, color: '#D4C5A9', label: 'base' },     // base support foam
    { y: 0.14, h: 0.09, color: '#E8D5BC', label: 'comfort' }, // comfort foam
    { y: 0.23, h: 0.055, color: '#F0E8D8', label: 'topper' }, // cotton topper
  ];
  const totalH = layers.reduce((s, l) => s + l.h, 0);

  const coverTex = useFabricTexture('#EDE0CC', '#8EB09A');

  useFrame((_, delta) => {
    if (!animate || !ref.current) return;
    ref.current.rotation.y += delta * 0.25;
  });

  return (
    <group ref={ref} position={position} rotation={rotation}>
      {layers.map((l, i) => (
        <mesh key={i} position={[0, l.y + l.h / 2 - totalH / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[width, l.h, depth]} />
          <meshStandardMaterial color={l.color} roughness={i === 2 ? 0.75 : 0.9} metalness={0} />
        </mesh>
      ))}
      {/* cover over entire top */}
      <mesh position={[0, totalH / 2 + 0.004, 0]} castShadow>
        <boxGeometry args={[width, 0.01, depth]} />
        <meshStandardMaterial map={coverTex} roughness={0.7} />
      </mesh>
      {/* edge piping */}
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[width + 0.01, totalH * 0.3, depth + 0.01]} />
        <meshStandardMaterial color="#8EB09A" roughness={0.9} />
      </mesh>
    </group>
  );
}

// ─── Raw Cotton Boll ──────────────────────────────────────────────────────
// A fluffy cotton boll: green base pod + white fibre tufts
export function CottonBoll({
  position = [0, 0, 0],
  scale = 1,
  animate = true,
  seed = 0,
}) {
  const ref = useRef();
  const r = useMemo(() => {
    const f = (n) => ((Math.sin(n * 127.1) * 43758.5453) % 1 + 1) % 1;
    return f;
  }, [seed]);

  const tufts = useMemo(() => {
    const pts = [];
    const count = 7;
    for (let i = 0; i < count; i++) {
      const theta = (i / count) * Math.PI * 2;
      const phi = Math.PI * 0.25 + r(i * 7 + seed) * Math.PI * 0.4;
      pts.push({
        x: Math.sin(phi) * Math.cos(theta) * 0.18,
        y: Math.cos(phi) * 0.18 + 0.1,
        z: Math.sin(phi) * Math.sin(theta) * 0.18,
        s: 0.09 + r(i * 3 + seed) * 0.07,
      });
    }
    // top
    pts.push({ x: 0, y: 0.26, z: 0, s: 0.1 });
    return pts;
  }, [seed, r]);

  useFrame((state) => {
    if (!animate || !ref.current) return;
    ref.current.rotation.y = state.clock.elapsedTime * 0.4 + seed;
    ref.current.position.y = (position[1] || 0) + Math.sin(state.clock.elapsedTime * 0.8 + seed) * 0.03;
  });

  return (
    <group ref={ref} position={position} scale={scale}>
      {/* seed pod base */}
      <mesh castShadow>
        <sphereGeometry args={[0.13, 10, 8]} />
        <meshStandardMaterial color="#8DB87A" roughness={0.8} />
      </mesh>
      {/* sepal leaves */}
      {[0, 72, 144, 216, 288].map((deg, i) => {
        const a = (deg * Math.PI) / 180;
        return (
          <mesh key={i} position={[Math.cos(a) * 0.11, -0.04, Math.sin(a) * 0.11]} rotation={[0.5, a, 0]}>
            <coneGeometry args={[0.04, 0.16, 5]} />
            <meshStandardMaterial color="#6B9B5A" roughness={0.9} side={THREE.DoubleSide} />
          </mesh>
        );
      })}
      {/* cotton tufts */}
      {tufts.map((t, i) => (
        <mesh key={i} position={[t.x, t.y, t.z]} castShadow>
          <sphereGeometry args={[t.s, 8, 7]} />
          <meshStandardMaterial color="#FAFAF5" roughness={0.95} metalness={0} />
        </mesh>
      ))}
    </group>
  );
}

// ─── Hero Product Scene ───────────────────────────────────────────────────
// The main hero: mattress centre stage, cushions on top, cotton bolls floating
export function HeroProductScene({ mouse = { x: 0, y: 0 } }) {
  const groupRef = useRef();
  const mouseRef = useRef({ x: 0, y: 0 });

  useEffect(() => { mouseRef.current = mouse; }, [mouse]);

  useFrame((state) => {
    if (!groupRef.current) return;
    const t = state.clock.elapsedTime;
    const mx = mouseRef.current.x;
    const my = mouseRef.current.y;
    // gentle sway following mouse
    groupRef.current.rotation.y = mx * 0.25 + Math.sin(t * 0.15) * 0.08;
    groupRef.current.rotation.x = -my * 0.12 + Math.sin(t * 0.1) * 0.04;
  });

  return (
    <group ref={groupRef}>
      {/* Main cotton mattress centre */}
      <CottonMattress
        position={[0, -0.1, 0]}
        width={2.8} height={0.3} depth={1.6}
        coverColor="#E8D8C4" stripeColor="#6B9B7A"
        animate={false}
      />
      {/* Cushion left */}
      <CottonCushion
        position={[-0.85, 0.22, 0.1]}
        rotation={[0.08, 0.3, 0.05]}
        size={[0.75, 0.2, 0.52]}
        color="#F0E4CC" accentColor="#9BC4A8"
        animate={false}
      />
      {/* Cushion right */}
      <CottonCushion
        position={[0.85, 0.22, 0.1]}
        rotation={[0.06, -0.25, -0.04]}
        size={[0.75, 0.2, 0.52]}
        color="#E8DDD0" accentColor="#7A9E7E"
        animate={false}
      />
      {/* Floating cotton bolls */}
      {[-1.6, 1.6, -1.3, 1.3].map((x, i) => (
        <CottonBoll
          key={i}
          position={[x, 0.4 + (i % 2) * 0.3, (i < 2 ? -0.6 : 0.6)]}
          scale={0.9 + (i % 3) * 0.15}
          seed={i * 5}
          animate={true}
        />
      ))}
    </group>
  );
}

// ─── Floating Products (for sections) ────────────────────────────────────
export function FloatingMattress({ position = [0, 0, 0], seed = 0 }) {
  const ref = useRef();
  useFrame((state) => {
    if (!ref.current) return;
    ref.current.rotation.y = state.clock.elapsedTime * 0.2 + seed;
    ref.current.position.y = position[1] + Math.sin(state.clock.elapsedTime * 0.6 + seed) * 0.07;
  });
  return (
    <group ref={ref} position={position}>
      <CottonMattress width={1.6} height={0.18} depth={0.9} animate={false} />
    </group>
  );
}

export function FloatingCushion({ position = [0, 0, 0], seed = 0 }) {
  const ref = useRef();
  useFrame((state) => {
    if (!ref.current) return;
    ref.current.rotation.y = state.clock.elapsedTime * 0.3 + seed;
    ref.current.position.y = position[1] + Math.sin(state.clock.elapsedTime * 0.7 + seed) * 0.06;
  });
  return (
    <group ref={ref} position={position}>
      <CottonCushion size={[0.9, 0.22, 0.6]} animate={false} />
    </group>
  );
}

export function FloatingFoam({ position = [0, 0, 0], seed = 0 }) {
  const ref = useRef();
  useFrame((state) => {
    if (!ref.current) return;
    ref.current.rotation.y = state.clock.elapsedTime * 0.18 + seed;
    ref.current.position.y = position[1] + Math.sin(state.clock.elapsedTime * 0.5 + seed) * 0.08;
  });
  return (
    <group ref={ref} position={position}>
      <FoamMattress width={1.5} depth={0.85} animate={false} />
    </group>
  );
}
