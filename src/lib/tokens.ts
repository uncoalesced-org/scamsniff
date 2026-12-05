// Engineered by uncoalesced
export const PALETTE = {
  graphite: '#333333',
  groundDark: '#262626',
  borderDark: '#4B4B4B',
  mutedDark: '#9A9B99',
  porcelain: '#FDFFFC',
  surfaceLight: '#F1F3F0',
  borderLight: '#DFE0DE',
  mutedLight: '#767976',
  palmLeaf: '#748E54',
  palmLeafShade: '#5D6E48',
  palmLeafTint: '#A5B590',
  sandyBrown: '#F19143',
  sandyBrownShade: '#AE703D',
  sandyBrownTint: '#F6B884',
  watermelon: '#EF2D56',
  watermelonShade: '#AD2F4A',
  watermelonTint: '#F47790',
  moss: '#B28F4B',
} as const;

export const SWATCH_LIST = [
  { name: 'Graphite', token: '--color-graphite', hex: PALETTE.graphite, role: 'Primary field & surface' },
  { name: 'Porcelain', token: '--color-porcelain', hex: PALETTE.porcelain, role: 'Primary ink' },
  { name: 'Palm Leaf', token: '--color-palm-leaf', hex: PALETTE.palmLeaf, role: 'Verified / safe state' },
  { name: 'Sandy Brown', token: '--color-sandy-brown', hex: PALETTE.sandyBrown, role: 'Caution / latency flag' },
  { name: 'Watermelon', token: '--color-watermelon', hex: PALETTE.watermelon, role: 'Alert mark / threat flag' },
  { name: 'Moss', token: '--color-moss', hex: PALETTE.moss, role: 'Blend accent / metadata' },
] as const;
