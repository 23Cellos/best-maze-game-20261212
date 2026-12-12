// Lantern Labyrinth tuning: five levels, one palette, every number that shapes a run in one file.
// The maze itself is drawn in tile units and scaled to the window, so nothing here depends on screen size.

export const STEP = 1 / 60;
export const MAX_FRAME = 0.25;

export const PLAYER = {
  radius: 0.30,
  speed: 3.45,
  acceleration: 14,
  invulnerableSeconds: 2.2,
};

export const RUN = {
  hearts: 3,
  hintsPerLevel: 3,
  hintSeconds: 4,
  gemPoints: 25,
  keyPoints: 150,
  doorPoints: 200,
  doorBonusMax: 250,
  doorBonusPerSecond: 2,
  doorBonusMin: 50,
};

export const PORTAL = { cooldownSeconds: 1.2, reach: 0.45 };

export const LEVELS = [
  { name: 'Ember Entry', cols: 9, rows: 7, ghosts: 1, ghostSpeed: 1.45, gems: 6, braid: 0.08, portalPairs: 0, lantern: 5.2 },
  { name: 'Whispering Loops', cols: 13, rows: 9, ghosts: 2, ghostSpeed: 1.65, gems: 9, braid: 0.16, portalPairs: 0, lantern: 5.0 },
  { name: 'Mirror Vaults', cols: 15, rows: 11, ghosts: 2, ghostSpeed: 1.85, gems: 11, braid: 0.24, portalPairs: 1, lantern: 4.8 },
  { name: 'Lanterndeep', cols: 17, rows: 13, ghosts: 3, ghostSpeed: 2.05, gems: 13, braid: 0.30, portalPairs: 1, lantern: 4.6 },
  { name: 'The Brass Crown', cols: 19, rows: 15, ghosts: 4, ghostSpeed: 2.25, gems: 15, braid: 0.36, portalPairs: 2, lantern: 4.4 },
];

export const PALETTE = {
  nightTop: '#0a0e24',
  nightBottom: '#132033',
  floorA: '#1c2340',
  floorB: '#181f38',
  floorLine: '#232c52',
  wallTop: '#55639f',
  wallLight: '#6d7fc4',
  wallMid: '#3d4780',
  wallDark: '#2b335f',
  wallShadow: 'rgba(3,5,16,0.55)',
  darkness: 'rgba(2,4,14,0.92)',
  lanternGlow: 'rgba(255,183,71,0.20)',
  lanternCore: 'rgba(255,214,130,0.35)',
  gemCyan: '#57e6ff',
  gemPink: '#ff7ad9',
  keyGold: '#ffc94d',
  doorBrass: '#c99635',
  doorOpen: '#7dffb0',
  portalA: '#d97bff',
  portalB: '#4dd8ff',
  playerCloak: '#1fa88a',
  playerCloakDark: '#12705d',
  playerSkin: '#ffd9b3',
  ghostViolet: '#b49aff',
  ghostTeal: '#6ff2d4',
  ghostRose: '#ff9db1',
  ghostAmber: '#ffd27a',
  text: '#eef1ff',
  muted: '#9aa7d0',
  accent: '#ffb347',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
export const BEST_KEY = 'lantern-labyrinth.best';
