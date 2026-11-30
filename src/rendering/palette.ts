/**
 * The only colours the game uses (ART_BIBLE.md §4). Scene code imports from
 * here instead of writing hex values inline.
 */
export const palette = {
  cream: 0xefe6d2,
  creamShade: 0xd8ccb2,
  orange: 0xd4622a,
  orangeDark: 0xa5461c,
  petrol: 0x2f5d62,
  petrolDark: 0x1e3b40,
  mustard: 0xe0a83a,
  ink: 0x2a2622,
  inkSoft: 0x47413a,
  signalRed: 0xc8382b,
  regolithLight: 0xcdc9bf,
  regolithMid: 0xa3a199,
  regolithShadow: 0x6a6964,
  rock: 0x8a877f,
  metal: 0x9a968c,
  visorGold: 0x8a6a2e,
  sky: 0x0e1424,
  starWarm: 0xf3e9d2,
  /** Living green, muted to sit in the palette: the Earth's land and the greenhouse plants. */
  leaf: 0x7b8350,
} as const;

/** CSS versions for canvas-drawn textures. */
export const css = {
  cream: '#efe6d2',
  creamShade: '#d8ccb2',
  orange: '#d4622a',
  petrol: '#2f5d62',
  petrolDark: '#1e3b40',
  mustard: '#e0a83a',
  ink: '#2a2622',
  signalRed: '#c8382b',
  // The burning Earth only (sky set piece): scorched land and molten light.
  scorched: '#4a3f35',
  ember: '#ffd27a',
  emberCore: '#ffe2a0',
  // Earth's surface on the poster: muted olive land and ochre deserts.
  earthLand: '#7b8350',
  earthDry: '#b08a52',
} as const;
