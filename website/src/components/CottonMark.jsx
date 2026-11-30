import { useId } from 'react';

// Cotton boll mark (same artwork as the bill logo)
export default function CottonMark({ size = 28, title, color = '#3F7D6B' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <path d="M32 40 L22 56 M32 40 L42 56 M32 40 V58" stroke={color} strokeWidth="3" strokeLinecap="round" fill="none" />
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
    <path d="M-20 22 Q0 34 20 22 L12 30 Q0 36 -12 30 Z" fill="#6B4E3D" />
    <circle cx="-14" cy="6" r="15" fill="#fff" /><circle cx="14" cy="6" r="15" fill="#fff" />
    <circle cx="0" cy="-8" r="16" fill="#fff" /><circle cx="0" cy="16" r="14" fill="#fff" />
  </g>
);

function Mattress({ pid }) {
  return (
    <g>
      <ellipse cx="200" cy="226" rx="160" ry="16" fill="#1A1714" opacity=".12" />
      {/* body: periwinkle print with navy piping, like the client's gadla */}
      <path d="M40 150 Q38 130 58 128 L300 104 Q318 102 328 112 L362 146 Q370 156 362 168 L354 196 Q350 206 336 208 L96 222 Q78 224 70 212 L44 176 Q38 166 40 150 Z" fill={`url(#${pid})`} />
      <path d="M58 128 L300 104 Q318 102 328 112 L362 146 Q366 154 352 156 L110 180 Q94 182 86 172 L48 140 Q44 130 58 128 Z" fill={`url(#${pid})`} stroke="#272B6C" strokeWidth="3" />
      <path d="M86 172 Q94 182 110 180 L352 156 M70 212 L44 176" stroke="#272B6C" strokeWidth="3" fill="none" />
      {[0, 1, 2, 3, 4, 5].map(i => [0, 1].map(j => <circle key={`${i}${j}`} cx={102 + i * 40 + j * 22} cy={140 + j * 16 - i * 4} r="3.4" fill="#F4EFE6" />))}
      <g transform="translate(250 66) rotate(8)">
        <path d="M6 8 Q40 -4 74 8 Q66 40 74 72 Q40 60 6 72 Q14 40 6 8 Z" fill="#F4EEE2" stroke="#5C7A6B" strokeWidth="4" />
        <circle cx="40" cy="40" r="5" fill="#5C7A6B" />
      </g>
    </g>
  );
}

function Foam() {
  return (
    <g>
      <ellipse cx="200" cy="226" rx="160" ry="16" fill="#1A1714" opacity=".12" />
      <path d="M50 170 L300 146 L352 178 L102 204 Z" fill="#E7D3AE" /><path d="M50 170 L102 204 L102 224 L50 190 Z" fill="#D8C097" /><path d="M102 204 L352 178 L352 198 L102 224 Z" fill="#E2CBA2" />
      <path d="M50 150 L300 126 L352 158 L102 184 Z" fill="#F7F3EA" /><path d="M102 184 L352 158 L352 178 L102 204 Z" fill="#EFE8DA" /><path d="M50 150 L102 184 L102 204 L50 170 Z" fill="#E8E0D0" />
      <path d="M50 128 L300 104 L352 136 L102 162 Z" fill="#CFDCD3" /><path d="M102 162 L352 136 L352 158 L102 184 Z" fill="#BFCFC4" /><path d="M50 128 L102 162 L102 184 L50 150 Z" fill="#B5C7BB" />
      <path d="M50 112 L300 88 L352 120 L102 146 Z" fill="#FFFFFF" stroke="#E2DDD6" strokeWidth="2" /><path d="M102 146 L352 120 L352 136 L102 162 Z" fill="#F4F2EE" /><path d="M50 112 L102 146 L102 162 L50 128 Z" fill="#ECE9E3" />
    </g>
  );
}

function Cushions({ pid }) {
  return (
    <g>
      <ellipse cx="200" cy="226" rx="150" ry="16" fill="#1A1714" opacity=".12" />
      <path d="M70 150 Q130 132 250 140 Q300 146 330 168 Q300 196 220 200 Q110 204 70 184 Q58 166 70 150 Z" fill="#FBF8F2" stroke="#C8954A" strokeWidth="3" />
      <g transform="translate(96 50) rotate(-8)">
        <path d="M6 8 Q60 -6 114 8 Q102 60 114 112 Q60 98 6 112 Q18 60 6 8 Z" fill={`url(#${pid})`} stroke="#272B6C" strokeWidth="4" />
        <circle cx="60" cy="60" r="6" fill="#F4EFE6" />
      </g>
      <g transform="translate(206 70) rotate(10)">
        <path d="M6 8 Q50 -4 94 8 Q84 50 94 92 Q50 80 6 92 Q16 50 6 8 Z" fill="#5C7A6B" stroke="#C8954A" strokeWidth="4" />
        <circle cx="50" cy="50" r="5" fill="#C8954A" />
      </g>
    </g>
  );
}

function Bolls() {
  return (
    <g>
      <ellipse cx="200" cy="226" rx="120" ry="14" fill="#1A1714" opacity=".1" />
      <Boll x={140} y={130} s={1.5} /><Boll x={262} y={110} s={1.15} /><Boll x={230} y={190} s={0.8} />
    </g>
  );
}

const KIND = {
  hero: Mattress, 'block-mattress': Mattress, 'page-products': Mattress, 'page-contact': Mattress,
  foam: Foam, 'block-foam': Foam,
  cotton: Bolls, 'page-about': Bolls,
  memories: Cushions, 'block-cushion': Cushions, 'page-memories': Cushions, 'page-gallery': Cushions, 'page-404': Cushions,
};

export function SceneArt({ kind }) {
  const Art = KIND[kind] || Bolls;
  const pid = 'sa' + useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
      <defs>
        <pattern id={pid} width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="22" height="22" fill="#B4B8EA" />
          <rect x="1.5" y="1.5" width="19" height="19" fill="#272B6C" />
          <rect x="3" y="3" width="16" height="16" fill="#959BDA" />
          <circle cx="11" cy="11" r="4.6" fill="#DB6E3A" /><circle cx="11" cy="11" r="1.6" fill="#FFFFFF" />
        </pattern>
      </defs>
      <Art pid={pid} />
    </svg>
  );
}
