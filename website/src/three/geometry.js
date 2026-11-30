// Procedural soft-goods geometry: one "soft box" generator covers mattresses, cushions, pillows
// and foam slabs; piping is a tube that follows the same outline; foam cutaway layers are
// extruded L-shapes.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const cache = new Map();
const cached = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };
let QUALITY = 1;
/** 1 = desktop, ~0.55 = mobile (fewer vertices). */
export function setGeometryQuality(q) { QUALITY = q; }

// Grid coordinate f (0..1 from centre to edge) → distance from centre, with extra
// vertices in the rounded band so edges stay smooth.
function spread(f, half, r, k = 0.22) {
  return f < 1 - k ? (f / (1 - k)) * (half - r) : (half - r) + ((f - (1 - k)) / k) * r;
}

/**
 * Soft box: rounded box whose top/bottom can puff up, sides can pinch inwards and
 * top can be tufted (dimples at given points).
 * opts: { w, h, d, r, bulge, bulgeBottom, pinch, sideBulge, tufts: [[x,z]], tuftDepth, tuftRadius, tuftBottom, density }
 * UVs are planar (top view) in 0..1, so a cover texture prints straight across.
 */
export function softBoxGeometry(opts) {
  const key = JSON.stringify(opts) + QUALITY;
  return cached(key, () => {
    const { w, h, d, r = 0.05, bulge = 0, bulgeBottom = bulge, pinch = 0, sideBulge = 0, tufts = [], tuftDepth = 0,
      tuftRadius = 0.06, tuftBottom = false, density = 44 } = opts;
    const q = density * QUALITY;
    const nx = Math.max(10, Math.round(w * q)), nz = Math.max(10, Math.round(d * q)), ny = Math.max(6, Math.round(h * q * 1.2) + 4);
    let g = new THREE.BoxGeometry(1, 1, 1, nx, ny, nz);
    g.deleteAttribute('normal'); g.deleteAttribute('uv');
    g = mergeVertices(g);
    const pos = g.attributes.position;
    const hw = w / 2, hh = h / 2, hd = d / 2;
    const rr = Math.min(r, hh * 0.999, hw * 0.999, hd * 0.999);
    const uv = new Float32Array(pos.count * 2);
    const v = new THREE.Vector3(), inner = new THREE.Vector3(), n = new THREE.Vector3();
    const s2 = tuftRadius * tuftRadius;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      // distribute grid, then round the edges
      v.set(Math.sign(v.x) * spread(Math.abs(v.x) * 2, hw, rr), Math.sign(v.y) * spread(Math.abs(v.y) * 2, hh, rr), Math.sign(v.z) * spread(Math.abs(v.z) * 2, hd, rr));
      inner.set(THREE.MathUtils.clamp(v.x, -(hw - rr), hw - rr), THREE.MathUtils.clamp(v.y, -(hh - rr), hh - rr), THREE.MathUtils.clamp(v.z, -(hd - rr), hd - rr));
      n.subVectors(v, inner);
      if (n.lengthSq() > 1e-12) v.copy(inner).add(n.normalize().multiplyScalar(rr));
      let { x, y, z } = v;
      const fyy = Math.max(0, 1 - (y / hh) * (y / hh));   // 1 at mid-height, 0 at top/bottom
      const ox = THREE.MathUtils.clamp(x / hw, -1, 1), oz = THREE.MathUtils.clamp(z / hd, -1, 1);
      const fx = 1 - ox * ox, fz = 1 - oz * oz;
      // loft: top (and optionally bottom) rise towards the centre
      const loft = Math.pow(Math.max(fx * fz, 0), 0.62);
      const wy = Math.abs(y) / hh;
      y += (y > 0 ? bulge : -bulgeBottom) * loft * wy;
      // tufting dimples
      if (tuftDepth && (y > 0 || tuftBottom)) {
        let dip = 0;
        for (const [tx, tz] of tufts) { const dx = x - tx, dz = z - tz; dip += Math.exp(-(dx * dx + dz * dz) / s2); }
        y -= Math.sign(y) * tuftDepth * Math.min(dip, 1.2) * wy;
      }
      // pinch: sides curve inwards, corners stay out
      x *= 1 - pinch * fz; z *= 1 - pinch * fx;
      // sides bow outwards at mid-height (stuffed look)
      if (sideBulge) { x += ox * sideBulge * fyy * Math.sqrt(fz); z += oz * sideBulge * fyy * Math.sqrt(fx); }
      pos.setXYZ(i, x, y, z);
      // UVs: top view, with the sides "unfolded" outwards from the top/bottom edge
      // (like a box net) so a print continues over the sides instead of smearing.
      const down = Math.max(0, hh - Math.abs(v.y));
      const wx = Math.pow(Math.abs(ox), 10), wz = Math.pow(Math.abs(oz), 10);
      uv[i * 2] = (x + Math.sign(x) * down * wx) / w + 0.5;
      uv[i * 2 + 1] = (z + Math.sign(z) * down * wz) / d + 0.5;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  });
}

/** Tufting points on a rows × cols grid (cols along the length). */
export function tuftGrid(w, d, rows, cols, inset = 0.2) {
  const pts = [];
  const ax = w / 2 - inset * Math.min(w, d) * 0.9, az = d / 2 - inset * Math.min(w, d) * 0.9;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const x = cols === 1 ? 0 : -ax + (2 * ax * i) / (cols - 1);
    const z = rows === 1 ? 0 : -az + (2 * az * j) / (rows - 1);
    pts.push([x, z]);
  }
  return pts;
}

/**
 * Piping tube along a rounded-rectangle outline (pinched like the soft box).
 * opts: { hw, hd, rc, y, pinch, boxHw, boxHd, radius }
 */
export function pipingGeometry(opts) {
  const key = 'pipe' + JSON.stringify(opts) + QUALITY;
  return cached(key, () => {
    const { hw, hd, rc, y = 0, pinch = 0, boxHw = hw, boxHd = hd, radius = 0.015 } = opts;
    const pts = [];
    const N = Math.round(160 * Math.max(QUALITY, 0.6));
    // walk the outline by angle on a superellipse-like rounded rect
    const sx = hw - rc, sz = hd - rc;
    const perim = 4 * (sx + sz) + 2 * Math.PI * rc;
    for (let i = 0; i < N; i++) {
      let s = (i / N) * perim, x, z;
      const seg = [sz * 2, Math.PI * rc / 2, sx * 2, Math.PI * rc / 2, sz * 2, Math.PI * rc / 2, sx * 2, Math.PI * rc / 2];
      let k = 0; while (k < 7 && s > seg[k]) { s -= seg[k]; k++; }
      switch (k) {
        case 0: x = hw; z = -sz + s; break;
        case 1: { const a = s / rc; x = sx + Math.cos(a) * rc; z = sz + Math.sin(a) * rc; break; }
        case 2: x = sx - s; z = hd; break;
        case 3: { const a = Math.PI / 2 + s / rc; x = -sx + Math.cos(a) * rc; z = sz + Math.sin(a) * rc; break; }
        case 4: x = -hw; z = sz - s; break;
        case 5: { const a = Math.PI + s / rc; x = -sx + Math.cos(a) * rc; z = -sz + Math.sin(a) * rc; break; }
        case 6: x = -sx + s; z = -hd; break;
        default: { const a = Math.PI * 1.5 + s / rc; x = sx + Math.cos(a) * rc; z = -sz + Math.sin(a) * rc; }
      }
      const ox = THREE.MathUtils.clamp(x / boxHw, -1, 1), oz = THREE.MathUtils.clamp(z / boxHd, -1, 1);
      pts.push(new THREE.Vector3(x * (1 - pinch * (1 - oz * oz)), y, z * (1 - pinch * (1 - ox * ox))));
    }
    const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
    return new THREE.TubeGeometry(curve, N * 2, radius, QUALITY < 1 ? 6 : 8, true);
  });
}

/**
 * Foam layer as an extruded slab, optionally with one corner cut away (L-shape).
 * Origin at the bottom centre; returned geometry spans y = 0..t.
 */
export function foamLayerGeometry({ l, w, t, cutL = 0, cutW = 0, bevel = 0.012 }) {
  const key = 'foam' + JSON.stringify([l, w, t, cutL, cutW, bevel]) + QUALITY;
  return cached(key, () => {
    const hl = l / 2, hw = w / 2;
    const s = new THREE.Shape();
    s.moveTo(-hl, -hw); s.lineTo(hl, -hw);
    if (cutL > 0 && cutW > 0) { s.lineTo(hl, hw - cutW); s.lineTo(hl - cutL, hw - cutW); s.lineTo(hl - cutL, hw); }
    else s.lineTo(hl, hw);
    s.lineTo(-hl, hw); s.closePath();
    const b = Math.min(bevel, t * 0.3);
    const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(t - 2 * b, 0.001), bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 4 });
    // shape (x, y) → world (x, z); extrusion → up
    g.rotateX(Math.PI / 2);
    g.translate(0, t - b, 0);
    g.computeVertexNormals();
    return g;
  });
}
