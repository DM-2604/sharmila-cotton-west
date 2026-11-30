// One fixed, click-through WebGL canvas that renders a 3D scene into every <Art3D> slot
// (drei <View track>). Each slot gets its own scene, camera and studio lighting.
//  - Scenes enter with a soft spring from depth the first time their section is seen,
//    then react to scroll position and the pointer.
//  - "Story" scenes (hero, showcase, transform) read their progress from a tall, pinned
//    section element passed as `progress`.
//  - Scenes outside the viewport are not rendered (View) and skip their per-frame work.
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { View, PerspectiveCamera, ContactShadows } from '@react-three/drei';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Boll, useAssets, rng } from './CottonScene.jsx';
import { Mattress, Cushion, Pillow, FoamMattress, FoamSlab, BlobShadow, plainMaterial } from './Models.jsx';
import { MATTRESS, FOAM, CUSHIONS, PILLOW } from './products.config.js';
import { setGeometryQuality } from './geometry.js';
import { setTextureQuality } from './textures.js';

// ------------------------------------------------------------------ helpers
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const range = (p, a, b) => clamp01((p - a) / (b - a));
const lerp = THREE.MathUtils.lerp;
const damp = THREE.MathUtils.damp;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeBack = (t, s = 1.3) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);
const bell = (t, c, w) => Math.exp(-((t - c) * (t - c)) / (w * w));

// shared pointer (−1..1), smoothed per scene
const input = { x: 0, y: 0 };
function usePointer() {
  useEffect(() => {
    const move = e => { input.x = (e.clientX / window.innerWidth) * 2 - 1; input.y = (e.clientY / window.innerHeight) * 2 - 1; };
    window.addEventListener('pointermove', move, { passive: true });
    return () => window.removeEventListener('pointermove', move);
  }, []);
}

// ------------------------------------------------------------------ stage (per slot)
const StageCtx = createContext(null);
const useStage = () => useContext(StageCtx);

/**
 * Measures its slot every frame and exposes { visible, seen, p, story, e, px, py, t } to children.
 *  p     – 0 when the slot enters at the bottom, 1 when it leaves at the top
 *  story – 0..1 progress through the pinned `progress` element (damped)
 *  e     – entrance spring 0→1 (slight overshoot)
 */
function Stage({ track, progress, env, reduced, mobile, enter = true, react = 1, children }) {
  const root = useRef();
  const st = useRef({ visible: false, seen: false, p: 0.5, story: reduced ? 1 : 0, storyRaw: 0, e: reduced || !enter ? 1 : 0, v: 0, px: 0, py: 0, t: 0, aspect: 1, reduced, mobile });
  const scene = useThree(s => s.scene);
  useEffect(() => { scene.environment = env; scene.environmentIntensity = 0.85; }, [scene, env]);
  useFrame((state, delta) => {
    const s = st.current, el = track.current, g = root.current;
    if (!el || !g) return;
    const dt = Math.min(delta, 1 / 20);
    const r = el.getBoundingClientRect(), vh = window.innerHeight;
    s.visible = r.bottom > -40 && r.top < vh + 40 && r.width > 0;
    if (!s.visible) return;
    s.aspect = r.width / Math.max(1, r.height);
    if (r.top < vh * 0.86) s.seen = true;
    s.p = clamp01((vh - r.top) / (vh + r.height));
    const pe = progress?.current;
    if (pe) { const pr = pe.getBoundingClientRect(); s.storyRaw = clamp01(-pr.top / Math.max(1, pr.height - vh)); }
    s.t += reduced ? 0 : dt;
    if (reduced) { s.story = pe ? s.storyRaw : 1; s.e = 1; s.px = s.py = 0; }
    else {
      s.story = damp(s.story, s.storyRaw, 4.2, dt);
      const target = s.seen ? 1 : 0;                       // under-damped spring
      s.v += (target - s.e) * 70 * dt; s.v *= Math.exp(-9.5 * dt); s.e += s.v * dt;
      s.px = damp(s.px, input.x, 2.5, dt); s.py = damp(s.py, input.y, 2.5, dt);
    }
    const e = s.e, m = reduced ? 0 : react;
    g.position.z = (1 - e) * -2.2;
    g.position.y = (0.5 - s.p) * 0.35 * m;
    g.scale.setScalar(Math.max(0.001, 0.55 + 0.45 * e));
    g.rotation.y = (1 - e) * 0.9 + ((s.p - 0.5) * 0.7 + s.px * 0.3) * m;
    g.rotation.x = (s.py * 0.08) * m;
  });
  return (
    <StageCtx.Provider value={st}>
      <Studio />
      <group ref={root}>{children}</group>
    </StageCtx.Provider>
  );
}

function Studio() {
  return (
    <>
      <ambientLight intensity={0.12} />
      <directionalLight position={[3, 6, 4]} intensity={1.35} color="#FFF3E0" />
      <directionalLight position={[-5, 2.5, -2]} intensity={0.45} color="#DCEBE4" />
      <directionalLight position={[0, -3, 3]} intensity={0.18} color="#F6EBD6" />
    </>
  );
}

/** Gentle bobbing. */
function Bob({ amp = 0.06, speed = 1, phase = 0, rot = 0.08, children, ...props }) {
  const ref = useRef(); const st = useStage();
  useFrame(() => {
    const s = st.current; if (!ref.current || !s.visible) return;
    const t = s.t * speed + phase;
    ref.current.position.y = Math.sin(t * 1.3) * amp;
    ref.current.rotation.z = Math.sin(t * 0.9) * rot;
    ref.current.rotation.x = Math.cos(t * 0.7) * rot * 0.6;
  });
  return <group {...props}><group ref={ref}>{children}</group></group>;
}

/** Turntable spin. */
function Spin({ speed = 0.25, children, ...props }) {
  const ref = useRef(); const st = useStage();
  useFrame(() => { const s = st.current; if (ref.current && s.visible) ref.current.rotation.y = s.t * speed; });
  return <group {...props}><group ref={ref}>{children}</group></group>;
}

function Cam({ position, target = [0, 0, 0], fov = 32, fit = 1.25 }) {
  // pulls back on narrow slots so the subject always fits
  const ref = useRef(); const st = useStage();
  const base = useMemo(() => new THREE.Vector3(...position), [position]);
  const tgt = useMemo(() => new THREE.Vector3(...target), [target]);
  useFrame(() => {
    const c = ref.current; if (!c || !st.current.visible) return;
    const k = Math.max(1, fit / st.current.aspect);
    c.position.copy(base).sub(tgt).multiplyScalar(k).add(tgt);
    c.lookAt(tgt);
  });
  return <PerspectiveCamera ref={ref} makeDefault fov={fov} near={0.1} far={60} position={position} />;
}

// ------------------------------------------------------------------ cotton fluff (instanced)
function useFluff(count, seed, spread) {
  return useMemo(() => {
    const r = rng(seed); const out = [];
    for (let i = 0; i < count; i++) {
      const a = r() * Math.PI * 2, rad = spread[0] + r() * (spread[1] - spread[0]);
      out.push({ a, rad, y: (r() - 0.5) * spread[2], s: 0.07 + r() * 0.08, sp: 0.2 + r() * 0.5, ph: r() * 6, d: r() });
    }
    return out;
  }, [count, seed, spread]);
}

/** Loose fluff orbiting in a ring. */
function FluffCloud({ assets, count = 16, seed = 5, spread = [0.7, 1.4, 1.2], scale = 1 }) {
  const ref = useRef(); const st = useStage();
  const pts = useFluff(count, seed, spread);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useFrame(() => {
    const s = st.current, m = ref.current; if (!m || !s.visible) return;
    pts.forEach((p, i) => {
      const a = p.a + s.t * p.sp * 0.4 + s.p * 1.2;
      dummy.position.set(Math.cos(a) * p.rad, p.y + Math.sin(s.t * p.sp + p.ph) * 0.08, Math.sin(a) * p.rad);
      dummy.rotation.set(p.ph, s.t * 0.3 + p.ph, 0);
      dummy.scale.set(p.s * scale, p.s * scale * 0.85, p.s * scale);
      dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[assets.fluffGeo, assets.fluffMat, count]} frustumCulled={false} />;
}

// ================================================================== HERO STORY
// story progress s (0..1 over the pinned hero):
//  0.04–0.32 foam layers stack   0.28–0.52 cotton fluff fills in   0.48–0.68 printed cover settles
//  0.64–0.86 pillow + cushions drop   0.78–1 camera dollies to a beauty shot
const H_L = MATTRESS.size.length, H_W = MATTRESS.size.width, H_H = MATTRESS.size.thickness;
const SLAB_T = 0.07;
const SLABS = [0, 1, 2].map(i => ({ color: (FOAM.layers[i] || FOAM.layers[0]).color, y: 0.025 + SLAB_T / 2 + i * SLAB_T, a: 0.04 + i * 0.075 }));
const TOP_Y = H_H + MATTRESS.bulge * 0.6;
// pillow and cushions: final pose on the mattress, start offset, timing window
const DROPS = [
  { kind: 'pillow', pos: [-0.8, TOP_Y + 0.08, 0], rot: [0.05, Math.PI / 2, 0], a: 0.62, b: 0.76 },
  { kind: 'cushion', v: 'sage', pos: [-0.44, TOP_Y + 0.27, -0.24], rot: [0, -0.12, 1.12], a: 0.67, b: 0.81 },
  { kind: 'cushion', v: 'cream', pos: [-0.4, TOP_Y + 0.25, 0.27], rot: [0, 0.18, 1.02], a: 0.71, b: 0.85 },
  { kind: 'cushion', v: 'sand', pos: [0.62, TOP_Y + 0.09, 0.2], rot: [0.06, 0.55, 0.04], a: 0.75, b: 0.89 },
];

function HeroFoam({ i, slab }) {
  const ref = useRef(); const st = useStage();
  useFrame(() => {
    const s = st.current, g = ref.current; if (!g || !s.visible) return;
    const t = range(s.story, slab.a, slab.a + 0.15);
    const k = easeBack(t, 1.1);
    const hover = (1 - t) * Math.sin(s.t * 0.9 + i * 1.7) * 0.05;
    g.position.set(lerp(0.15 * (i - 1), 0, k), lerp(1.05 + i * 0.42, slab.y, k) + hover, 0);
    g.rotation.set(lerp(0.18 - i * 0.08, 0, k), lerp(0.35 - i * 0.22, 0, k), lerp(-0.08 + i * 0.06, 0, k));
    const squash = 1 - 0.25 * bell(t, 0.82, 0.1);
    g.scale.set(1 + (1 - squash) * 0.25, squash, 1 + (1 - squash) * 0.25);
    g.visible = s.story < 0.67;
  });
  return <group ref={ref}><FoamSlab l={H_L - 0.12} w={H_W - 0.12} t={SLAB_T} color={slab.color} /></group>;
}

function HeroFluff({ assets, count }) {
  const ref = useRef(); const st = useStage();
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const pts = useMemo(() => {
    const r = rng(42); const cols = Math.ceil(Math.sqrt(count * (H_L / H_W))), rows = Math.ceil(count / cols);
    return Array.from({ length: count }, (_, i) => {
      const cx = (i % cols + 0.5) / cols - 0.5, cz = (Math.floor(i / cols) + 0.5) / rows - 0.5;
      const a = r() * Math.PI * 2, rad = 1.3 + r() * 1.2;
      return {
        from: new THREE.Vector3(Math.cos(a) * rad, 0.7 + r() * 1.3, Math.sin(a) * rad * 0.7),
        to: new THREE.Vector3(cx * (H_L - 0.3) + (r() - 0.5) * 0.08, 0.27 + r() * 0.03, cz * (H_W - 0.3) + (r() - 0.5) * 0.08),
        s: (0.1 + r() * 0.05) * (count < 30 ? 1.3 : 1), d: r(), ph: r() * 6,
      };
    });
  }, [count]);
  const last = useRef(-1);
  useFrame(() => {
    const s = st.current, m = ref.current; if (!m || !s.visible) return;
    const show = s.story > 0.24 && s.story < 0.66;
    m.visible = show;
    if (!show || Math.abs(s.story - last.current) < 1e-4) return;
    last.current = s.story;
    pts.forEach((p, i) => {
      const t = range(s.story, 0.28 + p.d * 0.1, 0.4 + p.d * 0.1), k = easeOut(t);
      dummy.position.lerpVectors(p.from, p.to, k);
      dummy.position.y += Math.sin(k * Math.PI) * 0.35;
      dummy.rotation.set(p.ph * (1 - k), p.ph, 0);
      const sc = p.s * Math.min(1, t * 4) * lerp(1, 1.25, k);
      dummy.scale.set(sc, sc * lerp(1, 0.55, k), sc);
      dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[assets.fluffGeo, assets.fluffMat, count]} frustumCulled={false} />;
}

function HeroCover() {
  const ref = useRef(); const st = useStage();
  useFrame(() => {
    const s = st.current, g = ref.current; if (!g || !s.visible) return;
    const t = range(s.story, 0.48, 0.68), k = easeOut(t);
    g.visible = t > 0;
    const squash = 1 - 0.1 * bell(t, 0.9, 0.08);
    g.position.y = H_H / 2 + (1 - k) * 1.7;
    g.scale.set(lerp(1.08, 1, k) / Math.sqrt(squash), lerp(0.7, 1, k) * squash, lerp(1.1, 1, k) / Math.sqrt(squash));
    g.rotation.y = (1 - k) * -0.25;
  });
  return <group ref={ref} visible={false}><Mattress /></group>;
}

function HeroDrop({ d, i }) {
  const ref = useRef(); const st = useStage();
  useFrame(() => {
    const s = st.current, g = ref.current; if (!g || !s.visible) return;
    const t = range(s.story, d.a, d.b);
    g.visible = t > 0;
    const k = easeBack(t, 1.0), squash = 1 - 0.14 * bell(t, 0.8, 0.09);
    g.position.set(d.pos[0], d.pos[1] + (1 - k) * 1.9, d.pos[2]);
    g.rotation.set(d.rot[0] + (1 - k) * 0.7, d.rot[1] + (1 - k) * (i % 2 ? -1.2 : 1.2), d.rot[2] + (1 - k) * 0.35);
    g.scale.set(1, squash, 1);
  });
  return <group ref={ref} visible={false}>{d.kind === 'pillow' ? <Pillow /> : <Cushion variant={d.v} />}</group>;
}

function HeroBolls({ assets }) {
  // two bolls float beside the layers at the start and come to rest by the mattress
  const refs = [useRef(), useRef()]; const st = useStage();
  const P = [{ from: [1.45, 1.35, 0.4], to: [1.55, 0.2, 0.7], s: 0.42 }, { from: [-1.5, 0.9, -0.3], to: [1.32, 0.16, 1.05], s: 0.3 }];
  useFrame(() => {
    const s = st.current; if (!s.visible) return;
    refs.forEach((r, i) => {
      const g = r.current; if (!g) return;
      const k = easeInOut(range(s.story, 0.3 + i * 0.1, 0.92));
      const f = P[i].from, to = P[i].to;
      g.position.set(lerp(f[0], to[0], k), lerp(f[1], to[1], k) + (1 - k) * Math.sin(s.t * 1.2 + i) * 0.08, lerp(f[2], to[2], k));
      g.rotation.set((1 - k) * 0.4, s.t * 0.25 * (1 - k) + i, (1 - k) * 0.3);
    });
  });
  return P.map((p, i) => <group key={i} ref={refs[i]} scale={p.s}><Boll seed={11 + i * 26} assets={assets} spin={0} /></group>);
}

function HeroCamera({ mobile }) {
  const ref = useRef(); const st = useStage();
  const tgt = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    const s = st.current, c = ref.current; if (!c || !s.visible) return;
    const p = s.story;
    const a = easeInOut(range(p, 0.0, 0.5)), b = easeInOut(range(p, 0.74, 1));
    let az = lerp(lerp(0.9, 0.45, a), -0.42, b);
    let el = lerp(lerp(0.5, 0.42, a), 0.3, b);
    let dist = lerp(lerp(6.6, 5.6, a), 4.5, b);
    az += Math.sin(s.t * 0.25) * 0.06 + s.px * 0.16;
    el += s.py * -0.04;
    const fit = Math.max(1, (mobile ? 1.05 : 1.35) / s.aspect);
    dist *= fit;
    tgt.set(0, lerp(lerp(0.95, 0.5, a), 0.32, b), 0);
    c.position.set(Math.sin(az) * Math.cos(el) * dist, tgt.y + Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist);
    c.lookAt(tgt);
    // desktop: nudge the subject right while the story captions sit on the left
    const side = mobile ? 0 : lerp(0, 1, range(p, 0.04, 0.12)) * (1 - range(p, 0.9, 1));
    c.filmOffset = -side * 4.5;
    c.updateProjectionMatrix();
  });
  return <PerspectiveCamera ref={ref} makeDefault fov={30} near={0.1} far={60} position={[4, 3, 5]} />;
}

function HeroScene({ assets, mobile }) {
  const st = useStage();
  const [shadows, setShadows] = useState(false);
  useFrame(() => { const v = st.current.visible; if (v !== shadows) setShadows(v); });
  return (
    <>
      <HeroCamera mobile={mobile} />
      {SLABS.map((sl, i) => <HeroFoam key={i} i={i} slab={sl} />)}
      <HeroFluff assets={assets} count={mobile ? 26 : 48} />
      <HeroCover />
      {DROPS.map((d, i) => <HeroDrop key={i} d={d} i={i} />)}
      <HeroBolls assets={assets} />
      {shadows
        ? <ContactShadows position={[0, 0.001, 0]} scale={7} far={2.2} blur={2.6} opacity={0.42} resolution={mobile ? 256 : 512} color="#1E3D34" />
        : null}
    </>
  );
}

// ================================================================== SHOWCASE TURNTABLE
const SHOW = [
  { key: 'mattress', node: () => <Mattress position={[0, H_H / 2, 0]} rotation={[0, 0.3, 0]} />, scale: 0.92 },
  { key: 'foam', node: () => <FoamMattress position={[0, 0.17, 0]} rotation={[0, 0.3, 0]} />, scale: 0.98 },
  { key: 'cushion', node: () => (
    <group>
      <Cushion variant="sage" position={[-0.1, 0.36, -0.12]} rotation={[-1.2, 0, 0.08]} />
      <Cushion variant="cream" position={[0.22, 0.13, 0.28]} rotation={[0.1, 0.5, 0]} scale={0.85} />
    </group>), scale: 1.65 },
  { key: 'pillow', node: () => (
    <group>
      <Pillow position={[0, 0.12, 0]} rotation={[0, 0.25, 0]} />
      <Pillow position={[0.05, 0.3, -0.04]} rotation={[0.06, -0.15, 0.02]} scale={0.96} />
    </group>), scale: 1.45 },
];

function ShowItem({ i, item, progress }) {
  const ref = useRef(); const st = useStage();
  const sp = useRef({ s: i === 0 ? 1 : 0, v: 0 });
  useFrame((_, delta) => {
    const s = st.current, g = ref.current; if (!g || !s.visible) return;
    const dt = Math.min(delta, 1 / 20);
    const active = Number(progress?.current?.dataset.active || 0);
    const target = active === i ? 1 : 0;
    const q = sp.current;
    if (s.reduced) q.s = target;
    else { q.v += (target - q.s) * (target ? 80 : 140) * dt; q.v *= Math.exp(-(target ? 9 : 16) * dt); q.s += q.v * dt; }
    const k = Math.max(0, q.s);
    g.visible = k > 0.01;
    g.scale.setScalar(item.scale * k);
    g.position.y = (1 - Math.min(k, 1)) * 0.6;
    g.rotation.y = s.t * 0.32 + (1 - Math.min(k, 1)) * 2.2 + s.px * 0.3;
  });
  return <group ref={ref}>{item.node()}</group>;
}

function ShowcaseScene({ progress }) {
  return (
    <>
      <Cam position={[0, 1.7, 4.6]} target={[0, 0.35, 0]} fov={30} fit={1.1} />
      <mesh position={[0, -0.05, 0]} material={plainMaterial('#E6EEEA', { roughness: 0.35, sheen: 0.3 })}>
        <cylinderGeometry args={[1.45, 1.5, 0.1, 72]} />
      </mesh>
      <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} material={plainMaterial('#FFFFFF', { roughness: 0.5 })}>
        <ringGeometry args={[1.32, 1.36, 72]} />
      </mesh>
      <BlobShadow position={[0, -0.11, 0]} scale={[4, 4]} opacity={0.7} />
      {SHOW.map((it, i) => <ShowItem key={it.key} i={i} item={it} progress={progress} />)}
    </>
  );
}

// ================================================================== RAW COTTON → MATTRESS
function TransformScene({ assets, mobile }) {
  const st = useStage();
  const bolls = useRef(), fluff = useRef(), bed = useRef();
  const count = mobile ? 22 : 40;
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const pts = useMemo(() => {
    const r = rng(9);
    return Array.from({ length: count }, (_, i) => ({ a: r() * Math.PI * 2, rad: 0.3 + r() * 0.5, y: 0.4 + r() * 0.5,
      tx: (r() - 0.5) * (H_L - 0.3), tz: (r() - 0.5) * (H_W - 0.3), s: 0.1 + r() * 0.06, src: i % 3 }));
  }, [count]);
  const BP = [[-0.75, 0.55, 0], [0.7, 0.6, -0.2], [0, 0.8, 0.45]];
  useFrame(() => {
    const s = st.current; if (!s.visible) return;
    const p = s.story;
    const a = easeInOut(range(p, 0.28, 0.55)), b = easeInOut(range(p, 0.58, 0.88));
    if (bolls.current) {
      bolls.current.scale.setScalar(Math.max(0.001, 1 - a));
      bolls.current.visible = a < 0.999;
      bolls.current.rotation.y = s.t * 0.2 + a * 2;
    }
    const m = fluff.current;
    if (m) {
      m.visible = a > 0 && b < 0.999;
      if (m.visible) pts.forEach((q, i) => {
        const o = BP[q.src];
        const ang = q.a + s.t * 0.6 * (1 - b);
        const cx = lerp(o[0] + Math.cos(ang) * q.rad * 0.6, Math.cos(ang) * q.rad * 1.8, a);
        const cz = lerp(o[2] + Math.sin(ang) * q.rad * 0.6, Math.sin(ang) * q.rad * 1.1, a);
        const cy = lerp(o[1], q.y, a);
        dummy.position.set(lerp(cx, q.tx, b), lerp(cy, 0.22, b), lerp(cz, q.tz, b));
        const sc = q.s * Math.min(1, a * 3) * (1 - b * 0.6);
        dummy.scale.set(sc, sc * lerp(1, 0.5, b), sc);
        dummy.rotation.set(q.a, q.a + s.t * 0.2, 0);
        dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
    }
    if (bed.current) {
      const k = easeBack(b, 1.0);
      bed.current.visible = b > 0.001;
      bed.current.scale.set(lerp(0.6, 1, k), Math.max(0.001, lerp(0.1, 1, k)), lerp(0.6, 1, k));
      bed.current.rotation.y = 0.35 + (1 - b) * -0.6;
    }
  });
  return (
    <>
      <Cam position={[0, 1.6, 4.4]} target={[0, 0.4, 0]} fov={32} fit={1.15} />
      <group ref={bolls}>
        {BP.map((o, i) => <Bob key={i} position={o} phase={i * 2} amp={0.05}><group scale={[0.62, 0.5, 0.55][i]}><Boll seed={7 + i * 31} assets={assets} spin={0.15} /></group></Bob>)}
      </group>
      <instancedMesh ref={fluff} args={[assets.fluffGeo, assets.fluffMat, count]} frustumCulled={false} />
      <group ref={bed} visible={false}><Mattress position={[0, H_H / 2, 0]} /></group>
      <BlobShadow position={[0, 0, 0]} scale={[3.6, 2.4]} opacity={0.85} />
    </>
  );
}

// ================================================================== small compositions
function CottonCluster({ assets, mobile }) {
  return (
    <>
      <Cam position={[0, 0.5, 4.2]} target={[0, 0.1, 0]} fov={32} fit={1} />
      <Bob position={[-0.35, 0.15, 0]} amp={0.07}><group scale={0.85} rotation={[0.3, 0, 0.1]}><Boll seed={11} assets={assets} spin={0.18} /></group></Bob>
      <Bob position={[0.65, 0.5, -0.5]} amp={0.06} phase={2}><group scale={0.58} rotation={[0.5, 1, -0.2]}><Boll seed={23} assets={assets} spin={0.22} /></group></Bob>
      <Bob position={[0.45, -0.5, 0.3]} amp={0.05} phase={4}><group scale={0.48} rotation={[0.2, 2, 0.3]}><Boll seed={37} assets={assets} spin={0.16} /></group></Bob>
      <FluffCloud assets={assets} count={mobile ? 10 : 18} spread={[0.9, 1.5, 1.4]} />
      <BlobShadow position={[0, -1.05, 0]} scale={[2.4, 1.4]} opacity={0.6} />
    </>
  );
}

function Pile() {
  return (
    <group>
      <Pillow position={[0, 0.1, 0]} rotation={[0, 0.2, 0]} />
      <Cushion variant="sage" position={[-0.18, 0.45, -0.08]} rotation={[-1.05, 0.25, 0.05]} />
      <Cushion variant="sand" position={[0.32, 0.28, 0.12]} rotation={[0.12, -0.4, 0.1]} scale={0.85} />
      <Cushion variant="cream" position={[0.38, 0.52, -0.22]} rotation={[-1.15, -0.45, 0]} scale={0.8} />
    </group>
  );
}

function MemoriesScene() {
  return (
    <>
      <Cam position={[0, 1.15, 3.1]} target={[0, 0.3, 0]} fov={32} fit={1} />
      <Bob amp={0.04} rot={0.03}><Spin speed={0.12}><Pile /></Spin></Bob>
      <BlobShadow position={[0, -0.06, 0]} scale={[2.2, 1.6]} opacity={0.7} />
    </>
  );
}

function ContactScene({ assets }) {
  return (
    <>
      <Cam position={[0, 1.5, 4.6]} target={[0, 0.25, 0]} fov={30} fit={1.2} />
      <Bob amp={0.05} rot={0.025}>
        <group rotation={[0, -0.5, 0]}>
          <Mattress position={[0, H_H / 2, 0]} />
          <Cushion variant="sage" position={[-0.55, TOP_Y + 0.25, 0]} rotation={[0, 0, 1.1]} />
          <Cushion variant="sand" position={[0.25, TOP_Y + 0.09, 0.15]} rotation={[0.05, 0.6, 0]} scale={0.9} />
        </group>
      </Bob>
      <Bob position={[1.35, 0.35, 0.55]} amp={0.08} phase={1}><group scale={0.42}><Boll seed={5} assets={assets} spin={0.25} /></group></Bob>
      <Bob position={[-1.4, 0.55, 0.2]} amp={0.07} phase={3}><group scale={0.32}><Boll seed={19} assets={assets} spin={0.2} /></group></Bob>
      <BlobShadow position={[0, -0.02, 0]} scale={[3.4, 2.2]} opacity={0.6} />
    </>
  );
}

function MiniBed() {
  return (
    <>
      <Cam position={[0, 1.7, 4.5]} target={[0, 0.25, 0]} fov={30} fit={1.2} />
      <Bob amp={0.04} rot={0.02}>
        <Spin speed={0.14}>
          <Mattress position={[0, H_H / 2, 0]} />
          <Pillow position={[-0.8, TOP_Y + 0.08, 0]} rotation={[0.05, Math.PI / 2, 0]} />
          <Cushion variant="sage" position={[-0.42, TOP_Y + 0.27, -0.2]} rotation={[0, -0.1, 1.1]} />
          <Cushion variant="sand" position={[0.6, TOP_Y + 0.09, 0.15]} rotation={[0.05, 0.5, 0]} />
        </Spin>
      </Bob>
      <BlobShadow position={[0, -0.02, 0]} scale={[3.2, 3.2]} opacity={0.6} />
    </>
  );
}

function CushionFan() {
  return (
    <>
      <Cam position={[0, 0.6, 3.2]} target={[0, 0.3, 0]} fov={32} fit={1.1} />
      {['sage', 'cream', 'sand'].map((v, i) => (
        <Bob key={v} position={[(i - 1) * 0.62, 0.35 + (i === 1 ? 0.06 : 0), i === 1 ? 0.15 : -0.1]} phase={i * 1.7} amp={0.05}>
          <Cushion variant={v} rotation={[-1.35, (1 - i) * 0.3, (i - 1) * 0.12]} />
        </Bob>
      ))}
      <BlobShadow position={[0, -0.05, 0]} scale={[2.6, 1.2]} opacity={0.55} />
    </>
  );
}

function CushionAndBoll({ assets }) {
  return (
    <>
      <Cam position={[0, 0.7, 3.2]} target={[0, 0.3, 0]} fov={32} fit={1.1} />
      <Bob position={[-0.25, 0.38, 0]} amp={0.05}><Cushion variant="sage" rotation={[-1.25, 0.35, 0.08]} /></Bob>
      <Bob position={[0.55, 0.2, 0.25]} amp={0.06} phase={2}><group scale={0.42}><Boll seed={13} assets={assets} spin={0.25} /></group></Bob>
      <Bob position={[0.45, 0.68, -0.3]} amp={0.05} phase={4}><Cushion variant="sand" rotation={[-1.1, -0.4, -0.1]} scale={0.6} /></Bob>
      <BlobShadow position={[0, -0.05, 0]} scale={[2.2, 1.2]} opacity={0.55} />
    </>
  );
}

function SingleCushion() {
  return (
    <>
      <Cam position={[0, 0.5, 2.6]} target={[0, 0.3, 0]} fov={32} fit={1} />
      <Bob position={[0, 0.35, 0]} amp={0.07}><Spin speed={0.3}><Cushion variant="cream" rotation={[-1.3, 0, 0]} /></Spin></Bob>
      <BlobShadow position={[0, -0.05, 0]} scale={[1.2, 0.8]} opacity={0.5} />
    </>
  );
}

// ------------------------------------------------------------------ registry
const SCENES = {
  hero: { C: HeroScene, enter: false, react: 0 },
  cotton: { C: CottonCluster },
  showcase: { C: ShowcaseScene, enter: true, react: 0.25 },
  transform: { C: TransformScene, react: 0.2 },
  memories: { C: MemoriesScene },
  contact: { C: ContactScene },
  'page-products': { C: MiniBed },
  'page-gallery': { C: CushionFan },
  'page-memories': { C: MemoriesScene },
  'page-about': { C: CottonCluster },
  'page-contact': { C: CushionAndBoll },
  'page-404': { C: SingleCushion },
};

function SlotScene({ slot, env, assets, reduced, mobile }) {
  const def = SCENES[slot.variant] || SCENES.cotton;
  const C = def.C;
  return (
    <Stage track={slot.ref} progress={slot.progress} env={env} reduced={reduced} mobile={mobile} enter={def.enter !== false} react={def.react ?? 1}>
      <C assets={assets} mobile={mobile} reduced={reduced} progress={slot.progress} />
    </Stage>
  );
}

function useEnvMap() {
  const gl = useThree(s => s.gl);
  return useMemo(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const tex = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    return tex;
  }, [gl]);
}

function Views({ slots, reduced, mobile }) {
  const env = useEnvMap();
  const assets = useAssets(mobile);
  const first = useRef(false);
  useFrame(() => {
    if (first.current) return;
    first.current = true;
    requestAnimationFrame(() => document.documentElement.classList.add('has-3d'));
  });
  return slots.map(s => (
    <View key={s.id} track={s.ref}>
      <SlotScene slot={s} env={env} assets={assets} reduced={reduced} mobile={mobile} />
    </View>
  ));
}

export default function SectionViews({ slots }) {
  usePointer();
  const mobile = window.matchMedia('(max-width: 700px)').matches;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  useMemo(() => { setGeometryQuality(mobile ? 0.55 : 1); setTextureQuality(mobile); }, [mobile]);
  useEffect(() => () => document.documentElement.classList.remove('has-3d'), []);
  return (
    <Canvas
      className="views-canvas"
      style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 5 }}
      dpr={mobile ? [1, 1.5] : [1, 1.75]}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => { gl.setClearColor(0x000000, 0); gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.05; }}
    >
      <Views slots={slots} reduced={reduced} mobile={mobile} />
    </Canvas>
  );
}
