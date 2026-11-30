// Product models built procedurally from products.config.js.
//   <Mattress />       cotton gadla: tufted, printed cover, piped top & bottom edges
//   <Cushion variant/> square, puffy, piped, centre button (variants in config)
//   <Pillow />         rectangular, lofty, piped
//   <FoamMattress />   layered foam with quilted top and optional cutaway corner
//   <BlobShadow />     cheap soft shadow under an object
// Every model accepts `cfg` to override its config (handy when matching photos).
import { useMemo } from 'react';
import * as THREE from 'three';
import { MATTRESS, CUSHIONS, PILLOW, FOAM } from './products.config.js';
import { softBoxGeometry, pipingGeometry, foamLayerGeometry, tuftGrid } from './geometry.js';
import { coverTexture, weaveTexture, foamTexture, quiltTexture, quiltBump, shadowTexture } from './textures.js';

const mats = new Map();
const mat = (key, make) => { if (!mats.has(key)) mats.set(key, make()); return mats.get(key); };
const merge = (a, b) => (b ? { ...a, ...b } : a);

/** Fabric cover material: printed pattern + fine weave bump + sheen. */
export function fabricMaterial(pattern, repeat, sheen = 0.6) {
  return mat(`fab:${JSON.stringify(pattern)}:${repeat}:${sheen}`, () => {
    const base = new THREE.Color(pattern.base);
    return new THREE.MeshPhysicalMaterial({
      map: coverTexture(pattern, repeat),
      bumpMap: weaveTexture(60), bumpScale: 0.3,
      roughness: 0.86, metalness: 0,
      sheen, sheenRoughness: 0.55, sheenColor: base.clone().lerp(new THREE.Color('#ffffff'), 0.6),
    });
  });
}
export function plainMaterial(color, { roughness = 0.6, sheen = 0 } = {}) {
  return mat(`plain:${color}:${roughness}:${sheen}`, () => new THREE.MeshPhysicalMaterial({ color, roughness, sheen, sheenColor: new THREE.Color('#ffffff'), sheenRoughness: 0.5 }));
}
const buttonGeo = () => mat('buttonGeo', () => new THREE.SphereGeometry(1, 14, 10));

function Buttons({ points, color, scale = [0.028, 0.013, 0.028] }) {
  const m = plainMaterial(color, { roughness: 0.45, sheen: 0.4 });
  return points.map(([x, y, z], i) => <mesh key={i} geometry={buttonGeo()} material={m} position={[x, y, z]} scale={scale} />);
}

// ---------------------------------------------------------------- Mattress (gadla)
export function Mattress({ cfg, ...props }) {
  const c = merge(MATTRESS, cfg);
  const { length: w, width: d, thickness: h } = c.size;
  const r = c.cornerRadius, sb = c.sideBulge || 0;
  const data = useMemo(() => {
    const tufts = tuftGrid(w, d, c.tufting.rows, c.tufting.cols, c.tufting.inset);
    const geo = softBoxGeometry({ w, h, d, r, bulge: c.bulge, bulgeBottom: c.bulge * 0.25, sideBulge: sb, tufts, tuftDepth: c.tufting.depth, tuftRadius: c.tufting.radius, tuftBottom: true, density: 50 });
    // piping sits on the rounded edge, 45° round from the top face
    const k = 1 - Math.SQRT1_2;
    const yEdge = h / 2 - r * k;
    const fy = Math.max(0, 1 - (yEdge / (h / 2)) ** 2);
    const grow = sb * fy;
    const pipe = { hw: w / 2 - r * k + grow, hd: d / 2 - r * k + grow, rc: r * Math.SQRT1_2 + 0.002, boxHw: w / 2, boxHd: d / 2, radius: c.piping.radius };
    // loft at each tuft (same formula as the geometry) → button height
    const loft = (x, z) => Math.pow(Math.max((1 - (x / (w / 2)) ** 2) * (1 - (z / (d / 2)) ** 2), 0), 0.62);
    return {
      geo,
      top: pipingGeometry({ ...pipe, y: yEdge }), bottom: pipingGeometry({ ...pipe, y: -yEdge }),
      buttons: tufts.map(([x, z]) => [x, h / 2 + c.bulge * loft(x, z) - c.tufting.depth * 0.98 + 0.004, z])
        .concat(tufts.map(([x, z]) => [x, -(h / 2 + c.bulge * 0.25 * loft(x, z) - c.tufting.depth * 0.98 + 0.004), z])),
    };
  }, [w, d, h, r, sb, c.bulge, c.tufting, c.piping.radius]);
  const repeat = [c.cover.scale, c.cover.scale * (d / w)];
  const cover = fabricMaterial(c.cover, repeat, c.sheen);
  const pipeMat = plainMaterial(c.piping.color, { roughness: 0.55, sheen: 0.6 });
  return (
    <group {...props}>
      <mesh geometry={data.geo} material={cover} />
      <mesh geometry={data.top} material={pipeMat} />
      <mesh geometry={data.bottom} material={pipeMat} />
      <Buttons points={data.buttons} color={c.tufting.buttonColor} scale={[0.03, 0.014, 0.03]} />
    </group>
  );
}

// ---------------------------------------------------------------- Cushion
export function Cushion({ variant = 'sage', cfg, ...props }) {
  const c = merge(CUSHIONS, cfg);
  const v = c.variants[variant] || Object.values(c.variants)[0];
  const { width: w, depth: d, thickness: h } = c.size;
  const r = h / 2;
  const data = useMemo(() => {
    const geo = softBoxGeometry({ w, h, d, r, bulge: c.puff, pinch: c.pinch, tufts: [[0, 0]], tuftDepth: c.button.depth, tuftRadius: c.button.radius, tuftBottom: true, density: 70 });
    const pipe = pipingGeometry({ hw: w / 2, hd: d / 2, rc: r, y: 0, pinch: c.pinch, radius: c.piping.radius });
    const by = h / 2 + c.puff - c.button.depth * 1.02;
    return { geo, pipe, buttons: [[0, by, 0], [0, -by, 0]] };
  }, [w, d, h, r, c.puff, c.pinch, c.button.depth, c.button.radius, c.piping.radius]);
  return (
    <group {...props}>
      <mesh geometry={data.geo} material={fabricMaterial(v.cover, v.cover.scale, c.sheen)} />
      <mesh geometry={data.pipe} material={plainMaterial(v.piping, { roughness: 0.5, sheen: 0.6 })} />
      <Buttons points={data.buttons} color={v.button} scale={[0.034, 0.016, 0.034]} />
    </group>
  );
}

// ---------------------------------------------------------------- Pillow
export function Pillow({ cfg, ...props }) {
  const c = merge(PILLOW, cfg);
  const { width: w, depth: d, thickness: h } = c.size;
  const r = h / 2;
  const data = useMemo(() => ({
    geo: softBoxGeometry({ w, h, d, r, bulge: c.puff, pinch: c.pinch, density: 60 }),
    pipe: pipingGeometry({ hw: w / 2, hd: d / 2, rc: r, y: 0, pinch: c.pinch, radius: c.piping.radius }),
  }), [w, d, h, r, c.puff, c.pinch, c.piping.radius]);
  return (
    <group {...props}>
      <mesh geometry={data.geo} material={fabricMaterial(c.cover, [c.cover.scale, c.cover.scale * (d / w)], c.sheen)} />
      <mesh geometry={data.pipe} material={plainMaterial(c.piping.color, { roughness: 0.5, sheen: 0.6 })} />
    </group>
  );
}

// ---------------------------------------------------------------- Foam mattress
export function foamMaterial(color) {
  return mat(`foam:${color}`, () => new THREE.MeshStandardMaterial({ color, roughness: 0.95, bumpMap: foamTexture(), bumpScale: 1.2 }));
}
export function FoamMattress({ cfg, cutaway = true, ...props }) {
  const c = merge(FOAM, cfg);
  const { length: l, width: w } = c.size;
  const cut = cutaway ? c.cutaway : { length: 0, width: 0 };
  const parts = useMemo(() => {
    let y = 0; const out = [];
    for (const L of c.layers) { out.push({ geo: foamLayerGeometry({ l, w, t: L.thickness, cutL: cut.length, cutW: cut.width }), y, color: L.color }); y += L.thickness; }
    const top = { geo: foamLayerGeometry({ l, w, t: c.topCover.thickness, cutL: cut.length, cutW: cut.width, bevel: 0.02 }), y };
    return { layers: out, top, height: y + c.topCover.thickness };
  }, [l, w, cut.length, cut.width, c.layers, c.topCover.thickness]);
  const topMat = mat(`foamtop:${c.topCover.color}:${c.topCover.quilt}`, () => new THREE.MeshPhysicalMaterial({
    color: c.topCover.color, map: quiltTexture(c.topCover.quilt), bumpMap: quiltBump(), bumpScale: 2.5, roughness: 0.9, sheen: 0.6, sheenColor: new THREE.Color('#ffffff'), sheenRoughness: 0.5 }));
  return (
    <group {...props}>
      <group position={[0, -parts.height / 2, 0]}>
        {parts.layers.map((p, i) => <mesh key={i} geometry={p.geo} material={foamMaterial(p.color)} position={[0, p.y, 0]} />)}
        <mesh geometry={parts.top.geo} material={topMat} position={[0, parts.top.y, 0]} />
        {/* thin piped band where the quilted top meets the foam */}
        <mesh geometry={pipingGeometry({ hw: l / 2, hd: w / 2, rc: 0.012, y: 0, radius: 0.008 })} position={[0, parts.top.y, 0]} material={plainMaterial(c.sidePanel)} visible={!cutaway} />
      </group>
    </group>
  );
}

/** Foam slab without a cutaway, used in the hero story (one per layer). */
export function FoamSlab({ l, w, t, color, ...props }) {
  const geo = useMemo(() => softBoxGeometry({ w: l, h: t, d: w, r: Math.min(0.025, t / 2.2), density: 26 }), [l, w, t]);
  return <mesh geometry={geo} material={foamMaterial(color)} {...props} />;
}

// ---------------------------------------------------------------- shadow
export function BlobShadow({ scale = [1, 1], opacity = 1, ...props }) {
  const m = useMemo(() => new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, opacity, toneMapped: false }), [opacity]);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} scale={[scale[0], scale[1], 1]} material={m} renderOrder={-1} {...props}>
      <planeGeometry args={[1, 1]} />
    </mesh>
  );
}
