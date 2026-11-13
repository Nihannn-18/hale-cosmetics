// Material and light colours for the 3D bottle, as numbers three.js reads. They are the colours the design's
// hale-scene.js draws with; scene-palette.test.ts checks each one against that file. They are scene colours, not
// interface colours, so the Tailwind tokens do not apply here.
export const scenePalette = {
  // The glass is clear; this is the amber it takes on where it is thick.
  amberGlass: 0xa8701e,
  liquid: 0x7d4a10,
  rubber: 0xf4f0e8,
  gold: 0xb8934a,
  keyLight: 0xfff3e2,
  fillLight: 0xdfe7e2,
  ground: 0xf0e7da,
  ripple: 0x8a7a63,
  // The soft wall behind the bottle, light at the top and sand at the bottom.
  backdropTop: 0xfaf6ef,
  backdropMiddle: 0xf1e8da,
  backdropBottom: 0xe3d6c2,
} as const;
