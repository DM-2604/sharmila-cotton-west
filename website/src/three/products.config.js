// ============================================================================
//  PRODUCT LOOK CONFIG: tune the 3D products to the client's real photos here.
// ============================================================================
// Units are scene units (about 1 unit = 1 metre-ish; only proportions matter).
// Colours are CSS hex strings. Every product model in Models.jsx reads only from
// this file, so changing a value here updates the hero story, the showcase
// turntable and every section scene at once.
//
// Cover patterns (see textures.js > drawPattern):
//   'lattice-rosette' – the client's real gadla print: periwinkle ground, navy diamond
//                       lattice, orange/peach rosettes with white centres
//                       (reference: design/product-photos/mattress-cover-print.jpg)
//   'gadla'   – cream ground, broad stripes + pin stripes + small flower buttis
//   'lattice' – diamond lattice with dots
//   'stripes' – even two-colour stripes
//   'floral'  – block-print style flower repeat
//   'plain'   – solid colour (weave texture only)
// pattern.scale = how many pattern repeats along the longest side (the other side
// is scaled automatically so the print is never stretched).

export const MATTRESS = {
  // Traditional cotton "gadla": thick, soft, tufted, printed cotton cover, piped top and bottom edges.
  size: { length: 2.2, width: 1.2, thickness: 0.36 },
  cornerRadius: 0.13,          // roundness of edges (bigger = softer, more stuffed)
  bulge: 0.07,                 // how much the top puffs up between edges
  sideBulge: 0.035,            // how much the sides bow outwards at mid-height
  cover: { type: 'lattice-rosette', base: '#7C83CC', ink: '#1E2262', accent: '#D8622E', accent2: '#F4B58A', line: '#A3A8E0', maroon: '#6E2C40', scale: 11 },
  sheen: 0.5,                  // fabric sheen 0..1
  tufting: { rows: 3, cols: 7, depth: 0.07, radius: 0.08, buttonColor: '#F4EFE6', inset: 0.24 },
  piping: { color: '#1E2262', radius: 0.019 },
};

export const CUSHIONS = {
  // Square, puffy, piped edges, one centre button. Several cover variants.
  size: { width: 0.62, depth: 0.62, thickness: 0.12 },
  puff: 0.12,                  // extra loft in the middle
  pinch: 0.07,                 // how much the sides curve inwards (0 = straight)
  sheen: 0.7,
  button: { color: '#D9A85B', depth: 0.06, radius: 0.09 },
  piping: { radius: 0.014 },
  variants: {
    sage:  { cover: { type: 'lattice', base: '#5C7A6B', ink: '#F3E8D4', accent: '#C8954A', scale: 3 }, piping: '#C8954A', button: '#C8954A' },
    print: { cover: { type: 'lattice-rosette', base: '#7C83CC', ink: '#1E2262', accent: '#D8622E', accent2: '#F4B58A', line: '#A3A8E0', maroon: '#6E2C40', scale: 3 }, piping: '#1E2262', button: '#F4EFE6' },
    sand:  { cover: { type: 'stripes', base: '#DDBB86', ink: '#F3E8D4', accent: '#5C7A6B', scale: 5 }, piping: '#5C7A6B', button: '#5C7A6B' },
    cream: { cover: { type: 'floral', base: '#F4EEE2', ink: '#5C7A6B', accent: '#C8954A', scale: 3 }, piping: '#5C7A6B', button: '#5C7A6B' },
    forest:{ cover: { type: 'plain', base: '#3E5548', ink: '#3E5548', accent: '#C8954A', scale: 1 }, piping: '#C8954A', button: '#C8954A' },
  },
};

export const PILLOW = {
  size: { width: 0.95, depth: 0.55, thickness: 0.08 },
  puff: 0.1,
  pinch: 0.05,
  sheen: 0.8,
  cover: { type: 'stripes', base: '#FBF8F2', ink: '#ECEFEA', accent: '#C8954A', scale: 9 },
  piping: { color: '#C8954A', radius: 0.012 },
};

export const FOAM = {
  // Layered foam slab with a quilted top cover; `cutaway` removes one corner to show the layers.
  size: { length: 2.1, width: 1.2 },
  cutaway: { length: 0.62, width: 0.42 },     // size of the removed corner
  layers: [                                   // bottom → top
    { thickness: 0.14, color: '#E6C995' },    // firm base
    { thickness: 0.05, color: '#F7F3EA' },    // transition
    { thickness: 0.1,  color: '#BCD3C5' },    // comfort layer
  ],
  topCover: { thickness: 0.05, color: '#FFFFFF', quilt: '#DDE6E1' },
  sidePanel: '#5C7A6B',                        // thin band colour around the quilted top
};

export const COTTON = {
  fluff: '#FFFDF7',            // raw cotton colour (also the Boll model)
  sheen: '#FFF0D6',
};
