// One fixed, click-through WebGL canvas that renders a 3D scene into every <Art3D> slot
// (drei <View track>). Each slot gets its own scene, camera and studio lighting.
//  - Scenes enter with a soft spring from depth the first time their section is seen,
//    then react to scroll position and the pointer.
//  - The hero plays an assembly story on load (foam layers stack, cotton fills in, the
//    printed cover settles, cushions and pillow drop on, camera moves to a beauty shot).
//  - Cameras frame each subject by its bounding radius, so nothing is cut off at any slot size.
//  - Scenes outside the viewport are not rendered (View) and skip their per-frame work.
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { View, PerspectiveCamera, ContactShadows } from '@react-three/drei';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Boll, useAssets, rng } from './CottonScene.jsx';
import { Mattress, Cushion, Pillow, FoamMattress, FoamSlab } from './Models.jsx';
import { MATTRESS, FOAM } from './products.config.js';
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
function Stage({ track, progress, env, reduced, mobile, enter = true, react = 1, intro = 0, dark = false, children }) {
  const root = useRef();
  const st = useRef({ visible: false, seen: false, p: 0.5, story: reduced ? 1 : 0, storyRaw: 0, e: reduced || !enter ? 1 : 0, v: 0, px: 0, py: 0, t: 0, aspect: 1, reduced, mobile, dark });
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
    s.wall = (s.wall || 0) + delta;                     // real time (intro must not slow down on slow GPUs)
    if (intro) s.storyRaw = clamp01((s.wall - 0.35) / intro);
    if (reduced) { s.story = 1; s.e = 1; s.px = s.py = 0; }
    else {
      s.story = intro ? s.storyRaw : damp(s.story, s.storyRaw, 4.2, dt);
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

/**
 * Camera that frames a subject from direction `dir` around `target`, for any slot aspect.
 * rx / ry = half-width / half-height the subject can take on screen (incl. rotation), rz = depth.
 */
function Cam({ dir = [0, 0.35, 1], target = [0, 0, 0], rx = 1, ry = 1, rz, fov = 30, margin = 1.08 }) {
  const ref = useRef(); const st = useStage();
  const d = useMemo(() => new THREE.Vector3(...dir).normalize(), [dir]);
  const tgt = useMemo(() => new THREE.Vector3(...target), [target]);
  useFrame(() => {
    const c = ref.current; if (!c || !st.current.visible) return;
    c.position.copy(d).multiplyScalar(fitDistance(rx * margin, ry * margin, rz ?? rx * 0.8, fov, st.current.aspect)).add(tgt);
    c.lookAt(tgt);
  });
  return <PerspectiveCamera ref={ref} makeDefault fov={fov} near={0.05} far={80} position={[0, 0, 5]} />;
}

/** Camera distance so a box of half-extents rx (screen x) × ry (screen y), depth rz, fits the view. */
function fitDistance(rx, ry, rz, fov, aspect) {
  const v = THREE.MathUtils.degToRad(fov) / 2;
  const h = Math.atan(Math.tan(v) * aspect);
  return Math.max(rx / Math.tan(h), ry / Math.tan(v)) + rz * 1.6;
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
  const P = [{ from: [1.2, 1.3, 0.4], to: [0.95, 0.15, 0.98], s: 0.34 }, { from: [-1.2, 0.95, -0.3], to: [0.5, 0.12, 1.08], s: 0.25 }];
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
    const a = easeInOut(range(p, 0.0, 0.5)), b = easeInOut(range(p, 0.72, 1));
    let az = lerp(lerp(0.85, 0.5, a), -0.5, b);
    const el = lerp(lerp(0.42, 0.36, a), 0.3, b) - s.py * 0.04;
    az += Math.sin(s.t * 0.22) * 0.07 * b + s.px * 0.18 + (s.p - 0.45) * 0.9;
    // bounding radius of what is on screen: exploded stack early, finished bed at the end
    const rx = lerp(lerp(1.75, 1.6, a), 1.62, b), ry = lerp(lerp(1.25, 0.95, a), 0.78, b);
    tgt.set(0, lerp(lerp(0.95, 0.55, a), 0.36, b), 0);
    const dist = fitDistance(rx * 1.08, ry * 1.1, 0.9, 30, s.aspect);
    c.position.set(Math.sin(az) * Math.cos(el) * dist, tgt.y + Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist);
    c.lookAt(tgt);
  });
  return <PerspectiveCamera ref={ref} makeDefault fov={30} near={0.05} far={80} position={[4, 3, 5]} />;
}

function HeroScene({ assets, mobile }) {
  const st = useStage();
  const [shadows, setShadows] = useState(false);
  useFrame(() => { const v = st.current.visible; if (v !== shadows) setShadows(v); });
  return (
    <>
      <HeroCamera mobile={mobile} />
      {SLABS.map((sl, i) => <HeroFoam key={i} i={i} slab={sl} />)}
      <HeroFluff assets={assets} count={mobile ? 24 : 46} />
      <HeroCover />
      {DROPS.map((d, i) => <HeroDrop key={i} d={d} i={i} />)}
      <HeroBolls assets={assets} />
      {shadows
        ? <ContactShadows position={[0, 0.001, 0]} scale={6} far={1.6} blur={2.4} opacity={0.75} resolution={mobile ? 256 : 512} color="#000000" />
        : null}
    </>
  );
}

// ================================================================== product blocks (home)
function Studio3({ children, rx = 1, ry = 0.6, rz, target = [0, 0.2, 0], dir = [0.9, 0.55, 1.4], floor = 0, shadowScale = 3.2 }) {
  const st = useStage();
  const dark = st.current.dark;
  const [shadows, setShadows] = useState(false);
  useFrame(() => { const v = st.current.visible; if (v !== shadows) setShadows(v); });
  return (
    <>
      <Cam dir={dir} target={target} rx={rx} ry={ry} rz={rz} fov={28} />
      {children}
      {shadows && !dark
        ? <ContactShadows position={[0, floor + 0.001, 0]} scale={shadowScale} far={1.2} blur={2.2} opacity={0.5} resolution={256} frames={st.current.reduced ? 1 : Infinity} color="#2A2A1E" />
        : null}
    </>
  );
}

function BlockMattress() {
  return (
    <Studio3 rx={1.2} ry={0.5} rz={0.7} target={[0, 0.2, 0]}>
      <Spin speed={0.12}><Bob amp={0.02} rot={0.01}><Mattress position={[0, H_H / 2 + 0.03, 0]} /></Bob></Spin>
    </Studio3>
  );
}

function BlockFoam() {
  return (
    <Studio3 rx={1.32} ry={0.5} rz={0.7} target={[0, 0.17, 0]}>
      <Spin speed={0.12}><Bob amp={0.02} rot={0.01}><FoamMattress position={[0, 0.2, 0]} /></Bob></Spin>
    </Studio3>
  );
}

function BlockCushions() {
  return (
    <Studio3 rx={0.66} ry={0.48} rz={0.45} target={[0, 0.32, 0]} dir={[0.4, 0.45, 1.4]} shadowScale={2.4}>
      <Spin speed={0.1}>
        <Pillow position={[0, 0.12, -0.05]} rotation={[0, 0.15, 0]} />
        <Bob amp={0.02} rot={0.015}><Cushion variant="print" position={[-0.2, 0.46, -0.12]} rotation={[-1.12, 0.2, 0.06]} /></Bob>
        <Bob amp={0.02} rot={0.015} phase={2}><Cushion variant="sage" position={[0.28, 0.41, 0.0]} rotation={[-1.2, -0.35, -0.05]} scale={0.85} /></Bob>
        <Cushion variant="cream" position={[0.25, 0.3, 0.3]} rotation={[0.1, 0.6, 0]} scale={0.7} />
      </Spin>
    </Studio3>
  );
}

// ================================================================== small compositions
/** Raw cotton: bolls (the kept Boll model) with loose fluff drifting around them. */
function CottonCluster({ assets, mobile }) {
  return (
    <>
      <Cam dir={[0, 0.3, 1]} target={[0.05, 0.02, 0]} rx={1.25} ry={1.05} rz={0.6} fov={30} />
      <Bob position={[-0.3, 0.12, 0.1]} amp={0.07}><group scale={0.72} rotation={[0.35, 0, 0.1]}><Boll seed={11} assets={assets} spin={0.18} /></group></Bob>
      <Bob position={[0.66, 0.5, -0.4]} amp={0.06} phase={2}><group scale={0.48} rotation={[0.5, 1, -0.2]}><Boll seed={23} assets={assets} spin={0.22} /></group></Bob>
      <Bob position={[0.55, -0.52, 0.2]} amp={0.05} phase={4}><group scale={0.4} rotation={[0.2, 2, 0.3]}><Boll seed={37} assets={assets} spin={0.16} /></group></Bob>
      <FluffCloud assets={assets} count={mobile ? 6 : 9} spread={[0.85, 1.15, 1.2]} scale={0.8} />
    </>
  );
}

/** Pillow with cushions piled on it (memories page). */
function PileScene() {
  return (
    <Studio3 rx={0.62} ry={0.45} rz={0.45} target={[0, 0.3, 0]} dir={[0.35, 0.5, 1.4]} shadowScale={2.2}>
      <Spin speed={0.1}>
        <Pillow position={[0, 0.1, 0]} rotation={[0, 0.2, 0]} />
        <Cushion variant="print" position={[-0.16, 0.44, -0.1]} rotation={[-1.08, 0.25, 0.05]} />
        <Cushion variant="sand" position={[0.3, 0.26, 0.14]} rotation={[0.12, -0.4, 0.1]} scale={0.8} />
      </Spin>
    </Studio3>
  );
}

/** Mattress with a pillow and cushions (products + contact pages). */
function BedScene({ assets, bolls = false }) {
  return (
    <Studio3 rx={bolls ? 1.32 : 1.2} ry={0.62} rz={0.7} target={[0, 0.3, 0]} dir={[0.9, 0.62, 1.4]}>
      <Spin speed={0.1}>
        <Mattress position={[0, H_H / 2, 0]} />
        <Pillow position={[-0.76, TOP_Y + 0.08, 0]} rotation={[0.05, Math.PI / 2, 0]} />
        <Cushion variant="sage" position={[-0.4, TOP_Y + 0.27, -0.22]} rotation={[0, -0.1, 1.1]} />
        <Cushion variant="sand" position={[0.55, TOP_Y + 0.1, 0.15]} rotation={[0.05, 0.5, 0]} />
        {bolls && <group position={[1.2, 0.2, 0.62]} scale={0.34}><Boll seed={5} assets={assets} spin={0} /></group>}
      </Spin>
    </Studio3>
  );
}

/** Stack of cushions with a boll (gallery page). */
function CushionStack({ assets }) {
  return (
    <Studio3 rx={0.6} ry={0.52} rz={0.45} target={[0, 0.32, 0]} dir={[0.5, 0.55, 1.4]} shadowScale={2}>
      <Spin speed={0.12}>
        <Cushion variant="sage" position={[0, 0.12, 0]} rotation={[0, 0.2, 0]} />
        <Cushion variant="cream" position={[0.02, 0.33, 0.01]} rotation={[0.04, -0.35, 0.02]} scale={0.94} />
        <Cushion variant="print" position={[-0.01, 0.53, 0]} rotation={[-0.05, 0.6, 0]} scale={0.88} />
        <group position={[0.5, 0.17, 0.38]} scale={0.3}><Boll seed={13} assets={assets} spin={0} /></group>
      </Spin>
    </Studio3>
  );
}

function SingleCushion() {
  return (
    <Studio3 rx={0.42} ry={0.45} rz={0.3} target={[0, 0.38, 0]} dir={[0.2, 0.3, 1.4]} shadowScale={1.6}>
      <Bob position={[0, 0.38, 0]} amp={0.04}><Spin speed={0.3}><Cushion variant="print" rotation={[-1.3, 0, 0]} /></Spin></Bob>
    </Studio3>
  );
}

// ------------------------------------------------------------------ registry
const SCENES = {
  hero: { C: HeroScene, enter: false, react: 0, intro: 4.6 },
  'block-mattress': { C: BlockMattress, react: 0.4 },
  'block-foam': { C: BlockFoam, react: 0.4 },
  'block-cushion': { C: BlockCushions, react: 0.4 },
  cotton: { C: CottonCluster },
  'page-products': { C: BedScene, react: 0.3 },
  'page-gallery': { C: CushionStack, react: 0.3 },
  'page-memories': { C: PileScene, react: 0.3 },
  'page-about': { C: CottonCluster, react: 0.5 },
  'page-contact': { C: p => <BedScene {...p} bolls />, react: 0.3 },
  'page-404': { C: SingleCushion, react: 0.3 },
};

function SlotScene({ slot, env, assets, reduced, mobile }) {
  const def = SCENES[slot.variant] || SCENES.cotton;
  const C = def.C;
  return (
    <Stage track={slot.ref} progress={slot.progress} env={env} reduced={reduced} mobile={mobile} enter={def.enter !== false} react={def.react ?? 1} intro={def.intro || 0} dark={slot.variant.startsWith('page-')}>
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
