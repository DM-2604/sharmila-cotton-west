// Lazy-loads the three.js scene after first paint. Shows a static SVG until it is ready,
// and keeps the SVG when WebGL is unavailable.
import { Component, Suspense, lazy, useEffect, useState } from 'react';
import CottonMark from '../components/CottonMark.jsx';

const CottonScene = lazy(() => import('./CottonScene.jsx'));

function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); }
  catch { return false; }
}

class Boundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? null : this.props.children; }
}

export function HeroFallback({ hidden }) {
  return (
    <div className="hero-fallback" aria-hidden="true" style={{ opacity: hidden ? 0 : undefined, transition: 'opacity .8s' }}>
      <CottonMark size={420} />
    </div>
  );
}

export default function HeroCanvas() {
  const [mount, setMount] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!hasWebGL()) return;
    const go = () => setMount(true);
    const id = 'requestIdleCallback' in window ? window.requestIdleCallback(go, { timeout: 1200 }) : setTimeout(go, 300);
    return () => ('cancelIdleCallback' in window ? window.cancelIdleCallback(id) : clearTimeout(id));
  }, []);
  return (
    <>
      <HeroFallback hidden={ready} />
      {mount && (
        <Boundary>
          <Suspense fallback={null}><CottonScene onReady={() => setReady(true)} /></Suspense>
        </Boundary>
      )}
    </>
  );
}
