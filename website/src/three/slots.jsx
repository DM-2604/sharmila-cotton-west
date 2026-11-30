// 3D "slots": any section places <Art3D variant="…" /> where a 3D scene should appear.
// Slots are plain divs (no three.js in the main bundle). One shared, click-through WebGL
// canvas, loaded lazily after first paint, draws a scene into every slot (drei <View track>),
// so many sections get 3D from a single WebGL context.
// Until the canvas has drawn (or without WebGL) each slot shows a static illustration.
import { Component, Suspense, createContext, lazy, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { SceneArt } from '../components/CottonMark.jsx';

const Ctx = createContext(null);

export function SlotsProvider({ children }) {
  const [slots, setSlots] = useState([]);
  const nextId = useRef(1);
  const add = useCallback(slot => { const id = nextId.current++; setSlots(s => [...s, { ...slot, id }]); return id; }, []);
  const remove = useCallback(id => setSlots(s => s.filter(x => x.id !== id)), []);
  const value = useMemo(() => ({ slots, add, remove }), [slots, add, remove]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useSlots = () => useContext(Ctx)?.slots || [];

/**
 * A place for a 3D scene.
 * variant: hero | cotton | showcase | transform | memories | contact |
 *          page-products | page-gallery | page-memories | page-about | page-contact | page-404
 * progress: optional ref to an element whose scroll position drives the scene (pinned stories).
 * art: which static illustration to show while loading / without WebGL (defaults by variant).
 */
export function Art3D({ variant = 'cotton', progress, art, className = '', style }) {
  const ref = useRef(null);
  const ctx = useContext(Ctx);
  useEffect(() => {
    if (!ctx) return undefined;
    const id = ctx.add({ ref, variant, progress });
    return () => ctx.remove(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variant]);
  return (
    <div ref={ref} className={`art3d ${className}`} style={style} aria-hidden="true">
      <div className="art-fallback"><SceneArt kind={art || variant} /></div>
    </div>
  );
}

// ---------- lazy loader for the shared canvas ----------
const SectionViews = lazy(() => import('./SectionViews.jsx'));

function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); }
  catch { return false; }
}

class Boundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { document.documentElement.classList.remove('has-3d'); }
  render() { return this.state.failed ? null : this.props.children; }
}

export function SectionViewsLoader() {
  const slots = useSlots();
  const [mount, setMount] = useState(false);
  useEffect(() => {
    if (!hasWebGL()) return undefined;
    // after first paint and idle time, so text and layout come first
    const go = () => setMount(true);
    const id = 'requestIdleCallback' in window ? window.requestIdleCallback(go, { timeout: 1200 }) : setTimeout(go, 350);
    return () => ('cancelIdleCallback' in window ? window.cancelIdleCallback(id) : clearTimeout(id));
  }, []);
  if (!mount) return null;
  return <Boundary><Suspense fallback={null}><SectionViews slots={slots} /></Suspense></Boundary>;
}
