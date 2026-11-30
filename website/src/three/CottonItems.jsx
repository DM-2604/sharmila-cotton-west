// Cotton-trade objects for the hero scene, all built in code (no model files to download):
// yarn cone with wound thread, strapped cotton bale, printed fabric roll, thread spool,
// cotton leaf and floating cotton seeds. Colours follow the brand palette.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// ---------- canvas textures (generated once) ----------
function canvasTexture(w, h, draw, repeat = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// Woven jute/cotton wrap for bales
const weave = () => canvasTexture(256, 256, (g, w, h) => {
  g.fillStyle = '#EDE3CC'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 8) { g.fillStyle = y % 16 ? 'rgba(107,78,61,.10)' : 'rgba(255,255,255,.35)'; g.fillRect(0, y, w, 4); }
  for (let x = 0; x < w; x += 8) { g.fillStyle = x % 16 ? 'rgba(107,78,61,.08)' : 'rgba(255,255,255,.25)'; g.fillRect(x, 0, 4, h); }
}, [2, 2]);

// Printed cover fabric (rose + indigo floral, like the company's bale covers)
const printed = () => canvasTexture(256, 256, (g, w, h) => {
  g.fillStyle = '#F6EFE6'; g.fillRect(0, 0, w, h);
  const flower = (x, y, r, petal, centre) => {
    g.fillStyle = petal;
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.beginPath(); g.ellipse(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.75, r * 0.45, a, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = centre; g.beginPath(); g.arc(x, y, r * 0.55, 0, Math.PI * 2); g.fill();
  };
  for (let y = 0; y < h; y += 64) for (let x = 0; x < w; x += 64) {
    const off = (y / 64) % 2 ? 32 : 0;
    flower(x + off + 32, y + 32, 11, '#B5485F', '#C8963E');
    g.fillStyle = '#1F3A5F'; for (const [dx, dy] of [[0, 0], [64, 0], [0, 64]]) { g.beginPath(); g.arc(x + off + dx, y + dy, 4, 0, Math.PI * 2); g.fill(); }
  }
  g.strokeStyle = 'rgba(31,58,95,.35)'; g.lineWidth = 2;
  for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
}, [3, 1.5]);

// Fine thread lines for spools
const threadLines = colour => canvasTexture(64, 256, (g, w, h) => {
  g.fillStyle = colour; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 3) { g.fillStyle = `rgba(0,0,0,${0.06 + (y % 9 ? 0 : 0.08)})`; g.fillRect(0, y, w, 1); }
}, [4, 6]);

// ---------- shared assets ----------
export function useItemAssets(mobile) {
  const assets = useMemo(() => ({
    weave: weave(), printed: printed(), goldThread: threadLines('#C8963E'), roseThread: threadLines('#B5485F'),
    steel: new THREE.MeshStandardMaterial({ color: '#4A5568', metalness: 0.7, roughness: 0.35 }),
    wood: new THREE.MeshStandardMaterial({ color: '#A0764F', roughness: 0.7 }),
    core: new THREE.MeshStandardMaterial({ color: '#8B6A4E', roughness: 0.9 }),
    leaf: new THREE.MeshStandardMaterial({ color: '#4F7A4A', roughness: 0.65, side: THREE.DoubleSide }),
    seed: new THREE.MeshStandardMaterial({ color: '#3B2A20', roughness: 0.55 }),
    tubeSegs: mobile ? 260 : 700,
  }), [mobile]);
  useEffect(() => () => Object.values(assets).forEach(a => a?.dispose?.()), [assets]);
  return assets;
}

// ---------- Yarn cone: paper cone + thread wound in a helix ----------
class ConeHelix extends THREE.Curve {
  constructor(turns, h, r0, r1) { super(); Object.assign(this, { turns, h, r0, r1 }); }
  getPoint(t, out = new THREE.Vector3()) {
    // cross-wound: the thread climbs up and down the cone several times
    const pass = Math.floor(t * 6), local = t * 6 - pass;
    const v = pass % 2 ? 1 - local : local;
    const a = t * this.turns * Math.PI * 2;
    const r = THREE.MathUtils.lerp(this.r0, this.r1, v) + 0.018;
    return out.set(Math.cos(a) * r, -this.h / 2 + v * this.h, Math.sin(a) * r);
  }
}

export function YarnCone({ colour = '#1F3A5F', assets }) {
  const tube = useMemo(() => new THREE.TubeGeometry(new ConeHelix(90, 1.1, 0.42, 0.2), assets.tubeSegs, 0.016, 5, false), [assets.tubeSegs]);
  const yarnMat = useMemo(() => new THREE.MeshStandardMaterial({ color: colour, roughness: 0.75 }), [colour]);
  useEffect(() => () => { tube.dispose(); yarnMat.dispose(); }, [tube, yarnMat]);
  return (
    <group>
      <mesh material={yarnMat}><cylinderGeometry args={[0.2, 0.42, 1.1, 32, 1, true]} /></mesh>
      <mesh geometry={tube} material={yarnMat} />
      {/* paper tube sticking out top and bottom */}
      <mesh position={[0, 0.06, 0]} material={assets.core}><cylinderGeometry args={[0.1, 0.17, 1.42, 24, 1, true]} /></mesh>
    </group>
  );
}

// ---------- Cotton bale: wrapped block with steel straps ----------
export function Bale({ assets }) {
  return (
    <group>
      <RoundedBox args={[1.5, 0.95, 0.95]} radius={0.14} smoothness={4}>
        <meshStandardMaterial map={assets.weave} roughness={0.95} />
      </RoundedBox>
      {[-0.5, 0, 0.5].map(x => (
        <group key={x} position={[x, 0, 0]}>
          <mesh material={assets.steel}><boxGeometry args={[0.05, 0.99, 0.99]} /></mesh>
        </group>
      ))}
      {/* cotton peeking out of a corner */}
      <mesh position={[0.72, 0.38, 0.36]} scale={[0.16, 0.12, 0.14]}>
        <sphereGeometry args={[1, 16, 12]} /><meshStandardMaterial color="#FFFDF7" roughness={1} />
      </mesh>
    </group>
  );
}

// ---------- Printed fabric roll ----------
export function FabricRoll({ assets }) {
  return (
    <group rotation={[0, 0, Math.PI / 2]}>
      <mesh><cylinderGeometry args={[0.3, 0.3, 1.5, 40]} /><meshStandardMaterial map={assets.printed} roughness={0.85} /></mesh>
      <mesh material={assets.core}><cylinderGeometry args={[0.07, 0.07, 1.62, 16]} /></mesh>
    </group>
  );
}

// ---------- Thread spool ----------
export function Spool({ assets, rose = false }) {
  return (
    <group>
      <mesh><cylinderGeometry args={[0.2, 0.2, 0.62, 32]} /><meshStandardMaterial map={rose ? assets.roseThread : assets.goldThread} roughness={0.7} /></mesh>
      {[-0.33, 0.33].map(y => <mesh key={y} position={[0, y, 0]} material={assets.wood}><cylinderGeometry args={[0.28, 0.28, 0.05, 32]} /></mesh>)}
    </group>
  );
}

// ---------- Cotton leaf: 3-lobed, gently curved ----------
export function Leaf({ assets }) {
  const geo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, -0.5);
    s.bezierCurveTo(0.35, -0.35, 0.55, -0.05, 0.42, 0.15);   // right lobe
    s.bezierCurveTo(0.5, 0.35, 0.25, 0.42, 0.14, 0.32);
    s.bezierCurveTo(0.12, 0.55, -0.12, 0.55, -0.14, 0.32);   // middle lobe
    s.bezierCurveTo(-0.25, 0.42, -0.5, 0.35, -0.42, 0.15);   // left lobe
    s.bezierCurveTo(-0.55, -0.05, -0.35, -0.35, 0, -0.5);
    const g = new THREE.ShapeGeometry(s, 16);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, 0.35 * x * x - 0.12 * y * y); }
    g.computeVertexNormals();
    return g;
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <group>
      <mesh geometry={geo} material={assets.leaf} />
      <mesh position={[0, -0.55, 0.02]} material={assets.leaf}><cylinderGeometry args={[0.012, 0.016, 0.2, 6]} /></mesh>
    </group>
  );
}

// ---------- Floating cotton seeds (one instanced mesh) ----------
export function Seeds({ count, assets }) {
  const ref = useRef();
  const geo = useMemo(() => new THREE.SphereGeometry(1, 10, 8), []);
  const data = useMemo(() => {
    const r = rng(4242);
    return Array.from({ length: count }, () => ({
      p: new THREE.Vector3(1 + r() * 8, (r() - 0.5) * 8, -1 - r() * 5),
      rot: new THREE.Euler(r() * 6, r() * 6, r() * 6), s: 0.045 + r() * 0.03, sp: 0.2 + r() * 0.4,
    }));
  }, [count]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.elapsedTime;
    data.forEach((d, i) => {
      dummy.position.set(d.p.x, d.p.y + Math.sin(t * d.sp + i) * 0.15, d.p.z);
      dummy.rotation.set(d.rot.x + t * d.sp, d.rot.y, d.rot.z);
      dummy.scale.set(d.s, d.s * 1.5, d.s);
      dummy.updateMatrix(); ref.current.setMatrixAt(i, dummy.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
  });
  useEffect(() => () => geo.dispose(), [geo]);
  return <instancedMesh ref={ref} args={[geo, assets.seed, count]} frustumCulled={false} />;
}
