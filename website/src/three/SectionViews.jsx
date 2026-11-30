// One fixed, click-through WebGL canvas that renders a small 3D scene into every <Art3D> slot.
// Each scene: flies in from depth when its section first scrolls into view, then rotates and
// drifts with scroll position, scroll speed and the mouse.
import { useEffect, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { View, PerspectiveCamera } from '@react-three/drei';
import * as THREE from 'three';
import { Boll, useAssets } from './CottonScene.jsx';
import { useItemAssets, YarnCone, Bale, FabricRoll, Spool, Leaf, Seeds } from './CottonItems.jsx';

// ---- shared input (pointer + scroll speed), updated by window listeners ----
const input = { x: 0, y: 0, speed: 0, lastY: 0, lastT: 0 };
function useInput() {
  useEffect(() => {
    const move = e => { input.x = (e.clientX / window.innerWidth) * 2 - 1; input.y = (e.clientY / window.innerHeight) * 2 - 1; };
    const scroll = () => {
      const now = performance.now(), dy = window.scrollY - input.lastY, dt = Math.max(16, now - input.lastT);
      input.speed = Math.min(3, Math.abs(dy / dt)); input.lastY = window.scrollY; input.lastT = now;
    };
    input.lastY = window.scrollY; input.lastT = performance.now();
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('scroll', scroll, { passive: true });
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('scroll', scroll); };
  }, []);
}

const ease3 = e => 1 - Math.pow(1 - e, 3);
const clamp01 = v => Math.min(1, Math.max(0, v));

// ---- one section scene ----
function SectionScene({ variant, track, reduced, assets, items, mobile }) {
  const root = useRef();
  const st = useRef({ e: 0, seen: false, prog: 0.5, spin: 0 });
  useFrame((state, dt) => {
    const el = track.current, g = root.current;
    if (!el || !g) return;
    const r = el.getBoundingClientRect(), vh = window.innerHeight;
    if (r.top < vh * 0.9 && r.bottom > 0) st.current.seen = true;
    const target = st.current.seen ? 1 : 0;
    st.current.e = reduced ? target : THREE.MathUtils.damp(st.current.e, target, 2.4, dt);
    st.current.prog = clamp01((vh - r.top) / (vh + r.height));       // 0 = entering at bottom, 1 = leaving at top
    input.speed = THREE.MathUtils.damp(input.speed, 0, 3, dt);         // scroll speed decays
    st.current.spin += dt * (reduced ? 0 : 0.35 + input.speed * 2.2);  // spins faster while scrolling
    const e = ease3(st.current.e), p = st.current.prog, m = reduced ? 0 : 1;
    g.position.z = THREE.MathUtils.lerp(-8, 0, e);
    g.position.y = (0.5 - p) * 0.9 * m;
    g.rotation.y = (1 - e) * Math.PI * 1.5 + ((p - 0.5) * Math.PI * 0.9 + input.x * 0.4) * m;
    g.rotation.x = ((p - 0.5) * 0.45 - input.y * 0.18) * m;
    g.scale.setScalar((0.5 + 0.5 * e) * (mobile ? 0.9 : 1));
  });
  const V = VARIANTS[variant] || VARIANTS.bolls;
  return (
    <>
      <PerspectiveCamera makeDefault position={[0, 0, 4.8]} fov={36} />
      <ambientLight intensity={0.8} />
      <hemisphereLight args={['#FFFFFF', '#1F3A5F', 0.8]} />
      <directionalLight position={[3, 5, 4]} intensity={1.7} color="#FFF3DF" />
      <directionalLight position={[-4, -2, -3]} intensity={0.6} color="#C8963E" />
      <group ref={root}><V st={st} assets={assets} items={items} reduced={reduced} mobile={mobile} /></group>
    </>
  );
}

// ---- variants ----
function useT(reduced) { return s => (reduced ? 0 : s); }

function Ring({ st, radius, tilt = 0.3, speed = 0.12, children }) {
  const ref = useRef();
  useFrame(({ clock }) => { if (ref.current) ref.current.rotation.y = st.current.prog * Math.PI * 2.4 + clock.elapsedTime * speed + st.current.spin * 0.2; });
  const kids = Array.isArray(children) ? children : [children];
  return (
    <group rotation={[tilt, 0, 0]}>
      <group ref={ref}>
        {kids.map((c, i) => {
          const a = (i / kids.length) * Math.PI * 2;
          return <group key={i} position={[Math.cos(a) * radius, 0, Math.sin(a) * radius]}><Bob i={i}>{c}</Bob></group>;
        })}
      </group>
    </group>
  );
}

function Bob({ i, amp = 0.12, children }) {
  const ref = useRef();
  useFrame(({ clock }) => { if (ref.current) { ref.current.position.y = Math.sin(clock.elapsedTime * 1.3 + i * 1.7) * amp; ref.current.rotation.y += 0.004; } });
  return <group ref={ref}>{children}</group>;
}

function Spinning({ st, factor = 1, axis = 'y', children }) {
  const ref = useRef();
  useFrame(() => { if (ref.current) ref.current.rotation[axis] = st.current.spin * factor; });
  return <group ref={ref}>{children}</group>;
}

const VARIANTS = {
  // three cotton bolls orbiting
  bolls: ({ st, assets }) => (
    <Ring st={st} radius={1.05} tilt={0.35}>
      <group scale={0.95}><Boll seed={11} assets={assets} spin={0.2} /></group>
      <group scale={0.8}><Boll seed={23} assets={assets} spin={0.25} /></group>
      <group scale={0.88}><Boll seed={37} assets={assets} spin={0.18} /></group>
    </Ring>
  ),
  // the whole trade on a turning carousel
  carousel: ({ st, assets, items, mobile }) => (
    <Ring st={st} radius={mobile ? 1.3 : 1.45} tilt={0.32} speed={0.1}>
      <group scale={0.85}><Boll seed={5} assets={assets} spin={0.2} /></group>
      <group scale={0.68}><YarnCone colour="#1F3A5F" assets={items} /></group>
      <group scale={0.52}><Bale assets={items} /></group>
      <group scale={0.72}><Spool assets={items} /></group>
      <group scale={0.55} rotation={[0.3, 0, 0]}><FabricRoll assets={items} /></group>
      <group scale={0.68}><YarnCone colour="#C8963E" assets={items} /></group>
    </Ring>
  ),
  // yarn cones winding (spin with scroll speed) + spool
  yarn: ({ st, items }) => (
    <group>
      <group position={[-0.65, 0, 0]} rotation={[0, 0, 0.12]} scale={0.95}><Spinning st={st}><YarnCone colour="#1F3A5F" assets={items} /></Spinning></group>
      <group position={[0.7, 0.15, -0.6]} rotation={[0, 0, -0.1]} scale={0.8}><Spinning st={st} factor={-1.2}><YarnCone colour="#C8963E" assets={items} /></Spinning></group>
      <group position={[0.15, -0.75, 0.7]} rotation={[0.2, 0, 1.35]} scale={0.6}><Spinning st={st} factor={1.5}><Spool rose assets={items} /></Spinning></group>
    </group>
  ),
  // bales stacking up as the section arrives
  bale: ({ st, assets, items }) => {
    const top = useRef(), puff = useRef();
    useFrame(() => {
      const e = ease3(st.current.e);
      if (top.current) top.current.position.y = THREE.MathUtils.lerp(2.6, 0.46, e);
      if (puff.current) puff.current.position.y = THREE.MathUtils.lerp(4, 1.1, e);
    });
    return (
      <group scale={0.85} position={[0, -0.25, 0]}>
        <group position={[0, -0.46, 0]}><Bale assets={items} /></group>
        <group ref={top} rotation={[0, 0.5, 0]}><Bale assets={items} /></group>
        <group ref={puff} scale={0.55} position={[0.25, 1.1, 0.1]}><Boll seed={77} assets={assets} spin={0.3} /></group>
      </group>
    );
  },
  // printed fabric roll turning on its axis, with leaves
  fabric: ({ st, items }) => (
    <group>
      <group rotation={[0.25, -0.5, 0.1]} scale={1.05}><Spinning st={st} axis="x" factor={0.8}><FabricRoll assets={items} /></Spinning></group>
      <group position={[0.95, 0.75, 0.3]} scale={0.5}><Bob i={1}><Leaf assets={items} /></Bob></group>
      <group position={[-1.0, -0.6, 0.4]} scale={0.42} rotation={[0, 0, 0.8]}><Bob i={2}><Leaf assets={items} /></Bob></group>
      <group position={[0.8, -0.75, -0.3]} scale={0.5}><Bob i={3}><Spool assets={items} /></Bob></group>
    </group>
  ),
  // a row of spools in a wave
  spools: ({ st, items }) => {
    const refs = [useRef(), useRef(), useRef()];
    useFrame(({ clock }) => refs.forEach((r, i) => {
      if (!r.current) return;
      r.current.position.y = Math.sin(clock.elapsedTime * 1.6 + i * 1.1 + st.current.prog * 4) * 0.25;
      r.current.rotation.y = st.current.spin * (1 + i * 0.3);
    }));
    return (
      <group rotation={[0.15, 0, 0]}>
        {[-0.95, 0, 0.95].map((x, i) => (
          <group key={i} ref={refs[i]} position={[x, 0, i === 1 ? 0.4 : 0]} scale={0.85}>
            <Spool rose={i === 1} assets={items} />
          </group>
        ))}
      </group>
    );
  },
  // leaves and seeds swirling in a helix
  leaves: ({ st, items }) => {
    const ref = useRef();
    useFrame(({ clock }) => { if (ref.current) ref.current.rotation.y = clock.elapsedTime * 0.3 + st.current.prog * Math.PI * 2; });
    return (
      <group ref={ref}>
        {Array.from({ length: 6 }, (_, i) => {
          const a = (i / 6) * Math.PI * 2;
          return (
            <group key={i} position={[Math.cos(a) * 1.1, (i - 2.5) * 0.32, Math.sin(a) * 1.1]} rotation={[0.4, a, 0.3]} scale={0.48}>
              <Bob i={i}><Leaf assets={items} /></Bob>
            </group>
          );
        })}
        <group position={[-4, 0, 1]}><Seeds count={14} assets={items} /></group>
      </group>
    );
  },
};

export default function SectionViews({ slots }) {
  useInput();
  const mobile = typeof window !== 'undefined' && window.matchMedia('(max-width: 700px)').matches;
  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return (
    <Canvas
      className="views-canvas"
      style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 5 }}
      dpr={mobile ? [1, 1.25] : [1, 1.6]}
      gl={{ antialias: !mobile, alpha: true, powerPreference: 'high-performance' }}
      eventSource={document.getElementById('root')}
      onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
    >
      <Shared mobile={mobile}>
        {(assets, items) => slots.map(s => (
          <View key={s.id} track={s.ref}>
            <SectionScene variant={s.variant} track={s.ref} reduced={reduced} assets={assets} items={items} mobile={mobile} />
          </View>
        ))}
      </Shared>
    </Canvas>
  );
}

// Geometries/materials created once and shared by every view
function Shared({ mobile, children }) {
  const assets = useAssets(mobile);
  const items = useItemAssets(mobile);
  useEffect(() => () => Object.values(assets).forEach(a => a.dispose?.()), [assets]);
  return children(assets, items);
}
