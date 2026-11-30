// Cotton boll mark (same artwork as the bill logo)
export default function CottonMark({ size = 28, title }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <path d="M32 40 L22 56 M32 40 L42 56 M32 40 V58" stroke="#4F7A4A" strokeWidth="3" strokeLinecap="round" fill="none" />
      <circle cx="22" cy="28" r="11" fill="#fff" stroke="#E3DCCB" />
      <circle cx="42" cy="28" r="11" fill="#fff" stroke="#E3DCCB" />
      <circle cx="32" cy="18" r="12" fill="#fff" stroke="#E3DCCB" />
      <circle cx="32" cy="34" r="10" fill="#fff" stroke="#E3DCCB" />
      <path d="M18 42 Q32 50 46 42" stroke="#6B4E3D" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  );
}
