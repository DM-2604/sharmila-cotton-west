// 3D "slots": any section can place <Art3D variant="…" /> where a 3D scene should appear.
// The slots are plain divs (no three.js in the main bundle). One shared WebGL canvas, loaded
// lazily, draws a scene into every slot (drei <View track>), so many sections can have 3D
// without creating many WebGL contexts.
import { Component, Suspense, createContext, lazy, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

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

/** A place for a 3D scene. variant: bolls | carousel | yarn | bale | fabric | spools | leaves */
export function Art3D({ variant = 'bolls', className = '', style }) {
  const ref = useRef(null);
  const ctx = useContext(Ctx);
  useEffect(() => {
    if (!ctx) return undefined;
    const id = ctx.add({ ref, variant });
    return () => ctx.remove(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variant]);
  return <div ref={ref} className={`art3d ${className}`} style={style} aria-hidden="true" />;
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
  render() { return this.state.failed ? null : this.props.children; }
}

export function SectionViewsLoader() {
  const slots = useSlots();
  const [mount, setMount] = useState(false);
  useEffect(() => {
    if (!hasWebGL()) return undefined;
    const go = () => setMount(true);
    const id = 'requestIdleCallback' in window ? window.requestIdleCallback(go, { timeout: 1500 }) : setTimeout(go, 400);
    return () => ('cancelIdleCallback' in window ? window.cancelIdleCallback(id) : clearTimeout(id));
  }, []);
  if (!mount || !slots.length) return null;
  return <Boundary><Suspense fallback={null}><SectionViews slots={slots} /></Suspense></Boundary>;
}
