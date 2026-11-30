import { useEffect, useRef } from 'react';

// One shared IntersectionObserver for all scroll-reveal elements.
let io = null;
function observer() {
  if (io || typeof IntersectionObserver === 'undefined') return io;
  io = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  return io;
}

export default function Reveal({ as: Tag = 'div', delay = 0, className = '', style, children, ...rest }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current; const o = observer();
    if (!el) return;
    if (!o) { el.classList.add('in'); return; }
    o.observe(el);
    return () => o.unobserve(el);
  }, []);
  return <Tag ref={ref} className={`reveal ${className}`} style={{ '--d': `${delay}ms`, ...style }} {...rest}>{children}</Tag>;
}
