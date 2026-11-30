// ============================================================================
//  PRODUCT LOOK CONFIG: tune the 3D products to the client's real photos here.
// ============================================================================
// Units are scene units (about 1 unit = 1 metre-ish; only proportions matter).
// Colours are CSS hex strings. Every product model in Models.jsx reads only from
// this file, so changing a value here updates the hero story, the showcase
// turntable and every section scene at once.
//
// Cover patterns (see textures.js > drawPattern):
//   'gadla'   – cream ground, broad stripes + pin stripes + small flower buttis
//   'lattice' – diamond lattice with dots
//   'stripes' – even two-colour stripes
//   'floral'  – block-print style flower repeat
//   'plain'   – solid colour (weave texture only)
// pattern.scale = how many pattern repeats across the longest side.

export const MATTRESS = {
  // Traditional cotton "gadla": flat, tufted, printed cotton cover, piped top and bottom edges.
  size: { length: 2.3, width: 1.25, thickness: 0.34 },
  cornerRadius: 0.07,          // roundness of edges
  bulge: 0.035,                // how much the top puffs up between edges
  cover: { type: 'gadla', base: '#F3EADB', ink: '#3F7D6B', accent: '#D9A85B', scale: 2.2 },
  sheen: 0.55,                 // fabric sheen 0..1
  tufting: { rows: 3, cols: 7, depth: 0.045, radius: 0.07, buttonColor: '#F3EADB', inset: 0.2 },
  piping: { color: '#3F7D6B', radius: 0.016 },
};

export const CUSHIONS = {
  // Square, puffy, piped edges, one centre button. Several cover variants.
  size: { width: 0.62, depth: 0.62, thickness: 0.1 },
  puff: 0.11,                  // extra loft in the middle
  pinch: 0.07,                 // how much the sides curve inwards (0 = straight)
  sheen: 0.7,
  button: { color: '#D9A85B', depth: 0.06, radius: 0.09 },
  piping: { radius: 0.014 },
  variants: {
    sage:  { cover: { type: 'lattice', base: '#3F7D6B', ink: '#F6EBD6', accent: '#D9A85B', scale: 3 }, piping: '#D9A85B', button: '#D9A85B' },
    sand:  { cover: { type: 'stripes', base: '#E6C48B', ink: '#F6EBD6', accent: '#3F7D6B', scale: 5 }, piping: '#3F7D6B', button: '#3F7D6B' },
    cream: { cover: { type: 'floral', base: '#F4EEE2', ink: '#3F7D6B', accent: '#D9A85B', scale: 3 }, piping: '#3F7D6B', button: '#3F7D6B' },
    forest:{ cover: { type: 'plain', base: '#2E5E50', ink: '#2E5E50', accent: '#D9A85B', scale: 1 }, piping: '#D9A85B', button: '#D9A85B' },
  },
};

export const PILLOW = {
  size: { width: 0.95, depth: 0.55, thickness: 0.08 },
  puff: 0.1,
  pinch: 0.05,
  sheen: 0.8,
  cover: { type: 'stripes', base: '#FBF8F2', ink: '#E6EEEA', accent: '#D9A85B', scale: 9 },
  piping: { color: '#D9A85B', radius: 0.011 },
};

export const FOAM = {
  // Layered foam slab with a quilted top cover; `cutaway` removes one corner to show the layers.
  size: { length: 2.1, width: 1.2 },
  cutaway: { length: 0.62, width: 0.42 },     // size of the removed corner
  layers: [                                   // bottom → top
    { thickness: 0.14, color: '#E7D3AE' },    // firm base
    { thickness: 0.05, color: '#F7F3EA' },    // transition
    { thickness: 0.1,  color: '#C9DED4' },    // comfort layer
  ],
  topCover: { thickness: 0.05, color: '#FFFFFF', quilt: '#DDE6E1' },
  sidePanel: '#3F7D6B',                        // thin band colour around the quilted top
};

export const COTTON = {
  fluff: '#FFFDF7',            // raw cotton colour (also the Boll model)
  sheen: '#FFF0D6',
};
