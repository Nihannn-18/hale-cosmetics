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

// The splash's cover is graphite (the v2 board's graphite halves, the graphite token), so the scene behind the bottle is graphite too: a wall that is the
// cover's own colour at its middle and a little lighter above and darker below, a ground drawn unlit (a lit one reads as a grey table, lighter than the cover), as light as the top of the wall so that it reads as a surface, and a ripple
// light enough to be seen on it. The bottle, its lights and its motion are the same as everywhere. The login pages' panel keeps the sand
// scene above until the redesign reaches it (step 12).
export const splashPalette = {
  backdropTop: 0x2c2c2c,
  backdropMiddle: 0x242424,
  backdropBottom: 0x1d1d1d,
  ground: 0x2c2c2c,
  ripple: 0xcfc6b6,
  // A soft pool of warm light on the wall where the bottle stands. The amber glass shows what is behind it, so on plain graphite it would
  // read as black; this is the light it needs, and the wall stays graphite at its edges.
  glow: "176, 130, 78",
} as const;
