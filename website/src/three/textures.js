// Procedural canvas textures: printed covers, fabric weave, foam pores, quilting, soft shadows.
// All textures are cached by their parameters, so many models share one GPU texture.
import * as THREE from 'three';

const cache = new Map();
const cached = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };

let SIZE = 1024;
/** Lower texture resolution on small screens (call once before textures are made). */
export function setTextureQuality(mobile) { SIZE = mobile ? 512 : 1024; }

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function toTexture(c, { repeat = 1, srgb = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function flower(g, x, y, r, ink, centre) {
  g.fillStyle = ink;
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    g.beginPath(); g.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.42, r * 0.26, a, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = centre; g.beginPath(); g.arc(x, y, r * 0.22, 0, Math.PI * 2); g.fill();
}

/** Draw one pattern tile. p = { type, base, ink, accent } */
function drawPattern(g, S, p) {
  g.fillStyle = p.base; g.fillRect(0, 0, S, S);
  const u = S / 16;
  switch (p.type) {
    case 'gadla': {
      // broad ink band, pin stripes in accent, a row of flower buttis on the cream ground
      g.fillStyle = p.ink; g.fillRect(0, u * 1, S, u * 2.2);
      g.fillStyle = p.accent; g.fillRect(0, u * 3.7, S, u * 0.35); g.fillRect(0, u * 0.35, S, u * 0.35);
      g.fillStyle = p.ink; g.fillRect(0, u * 4.5, S, u * 0.18);
      for (let i = 0; i < 4; i++) flower(g, (i + 0.5) * (S / 4), u * 9.4, u * 1.5, p.ink, p.accent);
      for (let i = 0; i < 8; i++) { g.fillStyle = p.accent; g.beginPath(); g.arc((i + 0.25) * (S / 8), u * 12.6, u * 0.32, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = p.ink; g.fillRect(0, u * 14.6, S, u * 0.18);
      // small dashes inside the broad band (printed look)
      g.fillStyle = p.base;
      for (let i = 0; i < 16; i++) { g.beginPath(); g.ellipse((i + 0.5) * u, u * 2.1, u * 0.28, u * 0.12, 0, 0, Math.PI * 2); g.fill(); }
      break;
    }
    case 'lattice': {
      g.strokeStyle = p.ink; g.lineWidth = u * 0.28; g.globalAlpha = 0.85;
      for (let i = -1; i <= 2; i++) {
        g.beginPath(); g.moveTo(i * S / 2, 0); g.lineTo(i * S / 2 + S, S); g.stroke();
        g.beginPath(); g.moveTo(i * S / 2 + S, 0); g.lineTo(i * S / 2, S); g.stroke();
      }
      g.globalAlpha = 1; g.fillStyle = p.accent;
      for (const [x, y] of [[S / 2, 0], [0, S / 2], [S, S / 2], [S / 2, S], [0, 0], [S, 0], [0, S], [S, S]]) { g.beginPath(); g.arc(x, y, u * 0.8, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = p.ink; g.beginPath(); g.arc(S / 2, S / 2, u * 0.9, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(S / 4, S / 4, u * 0.35, 0, Math.PI * 2); g.arc(S * 0.75, S * 0.75, u * 0.35, 0, Math.PI * 2); g.fill();
      break;
    }
    case 'stripes': {
      g.fillStyle = p.ink; g.fillRect(0, 0, S, S / 2);
      g.fillStyle = p.accent; g.globalAlpha = 0.7; g.fillRect(0, S / 2 + u * 0.6, S, u * 0.3); g.fillRect(0, S - u * 0.9, S, u * 0.3); g.globalAlpha = 1;
      break;
    }
    case 'floral': {
      const pts = [[0.25, 0.25], [0.75, 0.75], [0.75, 0.25, 0.6], [0.25, 0.75, 0.6]];
      for (const [x, y, s = 1] of pts) flower(g, x * S, y * S, u * 2.2 * s, s < 1 ? p.accent : p.ink, s < 1 ? p.ink : p.accent);
      g.fillStyle = p.ink; g.globalAlpha = 0.5;
      for (const [x, y] of [[0.5, 0.5], [0, 0.5], [0.5, 0], [0, 0]]) { g.beginPath(); g.arc(x * S, y * S, u * 0.35, 0, Math.PI * 2); g.fill(); }
      g.globalAlpha = 1;
      break;
    }
    case 'lattice-rosette': {
      // The client's real gadla print (design/product-photos/mattress-cover-print.jpg):
      // periwinkle ground, navy diamond lattice; cells alternate between an
      // orange/peach rosette with a white centre and concentric navy/maroon diamonds.
      const lineW = S * 0.035;
      g.fillStyle = p.line || '#B7BBEA'; g.fillRect(0, 0, S, S);
      const diamond = (cx, cy, r) => { g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx + r, cy); g.lineTo(cx, cy + r); g.lineTo(cx - r, cy); g.closePath(); };
      const cells = [];
      for (let i = -1; i <= 3; i++) for (let j = -1; j <= 3; j++) if (((i + j) % 2 + 2) % 2 === 0) cells.push([i * S / 2, j * S / 2, ((i % 2) + 2) % 2 === 0]);
      for (const [cx, cy, rosette] of cells) {
        const r = S / 2 - lineW;
        diamond(cx, cy, r); g.fillStyle = p.ink; g.fill();                      // navy border
        diamond(cx, cy, r - S * 0.022); g.fillStyle = p.base; g.fill();        // periwinkle cell
        if (rosette) {
          const pr = S * 0.13;
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
            g.fillStyle = k % 2 ? p.accent : (p.accent2 || '#F4C29C');
            g.beginPath(); g.ellipse(cx + Math.cos(a) * pr * 0.62, cy + Math.sin(a) * pr * 0.62, pr * 0.42, pr * 0.27, a, 0, Math.PI * 2); g.fill();
          }
          g.fillStyle = p.ink; g.beginPath(); g.arc(cx, cy, pr * 0.34, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(cx, cy, pr * 0.2, 0, Math.PI * 2); g.fill();
        } else {
          diamond(cx, cy, r * 0.62); g.fillStyle = p.ink; g.fill();
          diamond(cx, cy, r * 0.5); g.fillStyle = p.maroon || '#7C3A48'; g.fill();
          diamond(cx, cy, r * 0.38); g.fillStyle = p.base; g.fill();
          diamond(cx, cy, r * 0.2); g.fillStyle = p.ink; g.fill();
        }
      }
      break;
    }
    default: break; // plain
  }
}

/** Printed cover texture. repeat = pattern repeats across the UV range ([x, y] or one number). */
export function coverTexture(p, repeat = 2) {
  const [rx, ry] = Array.isArray(repeat) ? repeat : [repeat, repeat];
  return cached(`cover:${JSON.stringify(p)}:${rx}:${ry}:${SIZE}`, () => {
    const [c, g] = canvas(SIZE, SIZE);
    drawPattern(g, SIZE, p);
    // faint fabric mottling so flat colours don't look plastic
    const r = rng(7); g.globalAlpha = 0.05;
    for (let i = 0; i < SIZE * 3; i++) { g.fillStyle = r() > 0.5 ? '#000' : '#fff'; g.fillRect(r() * SIZE, r() * SIZE, 2, 2); }
    g.globalAlpha = 1;
    const t = toTexture(c); t.repeat.set(rx, ry); return t;
  });
}

/** Fine plain-weave bump map, tiled many times over a cover. */
export function weaveTexture(repeat = 40) {
  return cached(`weave:${repeat}`, () => {
    const N = 64; const [c, g] = canvas(N, N);
    g.fillStyle = '#808080'; g.fillRect(0, 0, N, N);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
      const on = (i + j) % 2 === 0;
      const grd = on ? g.createLinearGradient(i * 8, 0, i * 8 + 8, 0) : g.createLinearGradient(0, j * 8, 0, j * 8 + 8);
      grd.addColorStop(0, '#5a5a5a'); grd.addColorStop(0.5, '#d0d0d0'); grd.addColorStop(1, '#5a5a5a');
      g.fillStyle = grd; g.fillRect(i * 8 + 0.5, j * 8 + 0.5, 7, 7);
    }
    return toTexture(c, { repeat, srgb: false });
  });
}

/** Open-cell foam: pores as a bump map (also used as a subtle colour map). */
export function foamTexture() {
  return cached(`foam:${SIZE}`, () => {
    const N = 256; const [c, g] = canvas(N, N); const r = rng(3);
    g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, N, N);
    for (let i = 0; i < N * 6; i++) {
      const x = r() * N, y = r() * N, s = 0.6 + r() * 1.8;
      g.fillStyle = `rgba(90,90,90,${0.25 + r() * 0.4})`; g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.fill();
    }
    return toTexture(c, { repeat: 3, srgb: false });
  });
}

/** Quilting stitch pattern (diamonds) for the foam mattress top. */
export function quiltTexture(line = '#DDE6E1') {
  return cached(`quilt:${line}`, () => {
    const N = 256; const [c, g] = canvas(N, N);
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, N, N);
    g.strokeStyle = line; g.lineWidth = 3; g.setLineDash([7, 5]);
    for (let i = -1; i <= 1; i++) {
      g.beginPath(); g.moveTo(i * N, 0); g.lineTo(i * N + N, N); g.stroke();
      g.beginPath(); g.moveTo(i * N + N, 0); g.lineTo(i * N, N); g.stroke();
    }
    return toTexture(c, { repeat: 4 });
  });
}

/** Quilting bump (dark stitch lines). */
export function quiltBump() {
  return cached(`quiltbump`, () => {
    const N = 256; const [c, g] = canvas(N, N);
    const grd = g.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N * 0.7);
    grd.addColorStop(0, '#ffffff'); grd.addColorStop(1, '#808080');
    g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, N, N);
    // pillowed diamonds: bright centres, dark seams
    g.save(); g.translate(N / 2, N / 2); g.rotate(Math.PI / 4); g.scale(1, 1);
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      const s = N * 0.7071; const x = i * s, y = j * s;
      const rg = g.createRadialGradient(x, y, 0, x, y, s * 0.62);
      rg.addColorStop(0, '#ffffff'); rg.addColorStop(1, '#5a5a5a');
      g.fillStyle = rg; g.fillRect(x - s / 2 + 1, y - s / 2 + 1, s - 2, s - 2);
    }
    g.restore();
    return toTexture(c, { repeat: 4, srgb: false });
  });
}

/** Soft round shadow for "blob" shadows under objects. */
export function shadowTexture() {
  return cached('shadow', () => {
    const N = 128; const [c, g] = canvas(N, N);
    const grd = g.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
    grd.addColorStop(0, 'rgba(15,40,32,0.55)'); grd.addColorStop(0.45, 'rgba(15,40,32,0.22)'); grd.addColorStop(1, 'rgba(15,40,32,0)');
    g.fillStyle = grd; g.fillRect(0, 0, N, N);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  });
}
