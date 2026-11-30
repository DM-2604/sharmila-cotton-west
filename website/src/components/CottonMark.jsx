// Cotton boll mark (same artwork as the bill logo)
export default function CottonMark({ size = 28, title }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <path d="M32 40 L22 56 M32 40 L42 56 M32 40 V58" stroke="#3F7D6B" strokeWidth="3" strokeLinecap="round" fill="none" />
      <circle cx="22" cy="28" r="11" fill="#fff" stroke="#DDE6E1" />
      <circle cx="42" cy="28" r="11" fill="#fff" stroke="#DDE6E1" />
      <circle cx="32" cy="18" r="12" fill="#fff" stroke="#DDE6E1" />
      <circle cx="32" cy="34" r="10" fill="#fff" stroke="#DDE6E1" />
      <path d="M18 42 Q32 50 46 42" stroke="#7A5A43" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  );
}

// Static illustrations shown in 3D slots while three.js loads, or when WebGL is unavailable.
const Boll = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M0 26 L-12 40 M0 26 L12 40" stroke="#7A5A43" strokeWidth="4" strokeLinecap="round" />
    <circle cx="-14" cy="6" r="15" fill="#fff" /><circle cx="14" cy="6" r="15" fill="#fff" />
    <circle cx="0" cy="-8" r="16" fill="#fff" /><circle cx="0" cy="16" r="14" fill="#fff" />
  </g>
);

function Mattress() {
  return (
    <g>
      <ellipse cx="200" cy="232" rx="170" ry="20" fill="#1E3D34" opacity=".10" />
      <path d="M48 170 L300 150 L352 182 L100 206 Z" fill="#E7D3AE" />
      <path d="M48 170 L100 206 L100 222 L48 186 Z" fill="#D8C097" /><path d="M100 206 L352 182 L352 198 L100 222 Z" fill="#E2CBA2" />
      <path d="M52 140 Q50 128 64 126 L292 108 Q306 107 312 116 L352 150 Q358 160 344 162 L110 184 Q96 186 88 176 Z" fill="url(#sa-g)" />
      <path d="M88 176 L110 184 L344 162 L352 150 L352 168 Q352 176 340 178 L108 200 Q96 201 90 194 L52 160 L52 140 Z" fill="#356B5C" />
      {[0, 1, 2, 3, 4].map(i => [0, 1].map(j => <circle key={`${i}${j}`} cx={110 + i * 46 + j * 22} cy={134 + j * 20 - i * 4} r="3.2" fill="#F6EBD6" />))}
      <g transform="translate(258 70) rotate(8)">
        <path d="M6 8 Q40 -4 74 8 Q66 40 74 72 Q40 60 6 72 Q14 40 6 8 Z" fill="#F4EEE2" stroke="#D9A85B" strokeWidth="4" />
        <circle cx="40" cy="40" r="5" fill="#D9A85B" />
      </g>
    </g>
  );
}

function Cushions() {
  return (
    <g>
      <ellipse cx="200" cy="232" rx="150" ry="18" fill="#1E3D34" opacity=".10" />
      <path d="M70 150 Q130 132 250 140 Q300 146 330 168 Q300 196 220 200 Q110 204 70 184 Q58 166 70 150 Z" fill="#FBF8F2" stroke="#D9A85B" strokeWidth="3" />
      <g transform="translate(96 54) rotate(-8)">
        <path d="M6 8 Q60 -6 114 8 Q102 60 114 112 Q60 98 6 112 Q18 60 6 8 Z" fill="url(#sa-g)" stroke="#D9A85B" strokeWidth="4" />
        <circle cx="60" cy="60" r="6" fill="#F6EBD6" />
      </g>
      <g transform="translate(206 70) rotate(10)">
        <path d="M6 8 Q50 -4 94 8 Q84 50 94 92 Q50 80 6 92 Q16 50 6 8 Z" fill="#E6C48B" stroke="#3F7D6B" strokeWidth="4" />
        <circle cx="50" cy="50" r="5" fill="#3F7D6B" />
      </g>
    </g>
  );
}

function Bolls() {
  return (
    <g>
      <ellipse cx="200" cy="228" rx="120" ry="14" fill="#1E3D34" opacity=".08" />
      <Boll x={140} y={130} s={1.5} /><Boll x={262} y={110} s={1.15} /><Boll x={230} y={190} s={0.8} />
    </g>
  );
}

const KIND = {
  hero: Mattress, contact: Mattress, showcase: Mattress, 'page-products': Mattress, 'page-contact': Mattress,
  cotton: Bolls, transform: Bolls, 'page-about': Bolls,
  memories: Cushions, 'page-memories': Cushions, 'page-gallery': Cushions, 'page-404': Cushions,
};

export function SceneArt({ kind }) {
  const Art = KIND[kind] || Bolls;
  return (
    <svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="sa-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3F7D6B" /><stop offset="1" stopColor="#D9A85B" /></linearGradient>
      </defs>
      <Art />
    </svg>
  );
}
