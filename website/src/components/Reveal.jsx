import { useEffect, useRef } from 'react';

// Shared IntersectionObserver for scroll-reveal.
// Once an element becomes visible it stays visible (unobserved immediately).
let io = null;
function getObserver() {
  if (io || typeof IntersectionObserver === 'undefined') return io;
  io = new IntersectionObserver(
    entries => {
      for (const e of entries) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      }
    },
    { rootMargin: '0px 0px -6% 0px', threshold: 0.06 },
  );
  return io;
}

export default function Reveal({ as: Tag = 'div', delay = 0, className = '', style, children, ...rest }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const obs = getObserver();
    if (!obs) { el.classList.add('in'); return undefined; }
    // Already in view on mount (e.g. top of the page): show straight away
    if (el.getBoundingClientRect().top < window.innerHeight * 0.95) {
      requestAnimationFrame(() => el.classList.add('in'));
      return undefined;
    }
    obs.observe(el);
    return () => obs.unobserve(el);
  }, []);
  return (
    <Tag ref={ref} className={`reveal ${className}`} style={{ '--d': `${delay}ms`, ...style }} {...rest}>
      {children}
    </Tag>
  );
}

/**
 * Headline text that animates in word by word (slide up + un-blur, staggered).
 * Splits on spaces only, so Gujarati conjuncts are never broken apart.
 */
export function SplitText({ text, className = '', start = 0, step = 80, base = 120 }) {
  const words = String(text).split(/\s+/).filter(Boolean);
  return (
    <span className={`split ${className}`}>
      {words.map((w, i) => (
        <span key={i} className="split__w" style={{ '--wd': `${base + (start + i) * step}ms` }}>
          {w}{i < words.length - 1 ? ' ' : ''}
        </span>
      ))}
    </span>
  );
}
