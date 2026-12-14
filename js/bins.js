// The five places an item can go in New York City.
// Colors follow DSNY's labels: blue for metal, glass, plastic and cartons,
// green for paper and cardboard, brown for compost.
export const BINS = {
  mgpc: {
    id: 'mgpc',
    name: 'Blue bin',
    full: 'Metal, glass, plastic & cartons',
    emoji: '🔵',
    color: '#1f6feb',
    short: 'Empty it and give it a quick rinse. Caps can stay on.',
    diverted: true,
  },
  paper: {
    id: 'paper',
    name: 'Green bin',
    full: 'Paper & cardboard',
    emoji: '🟢',
    color: '#1a7f37',
    short: 'Keep it dry and clean. Flatten boxes.',
    diverted: true,
  },
  compost: {
    id: 'compost',
    name: 'Brown bin',
    full: 'Food scraps, food-soiled paper & yard waste',
    emoji: '🟤',
    color: '#8a5a2b',
    short: 'No plastic bags in the brown bin. Paper or compostable bags only.',
    diverted: true,
  },
  trash: {
    id: 'trash',
    name: 'Trash',
    full: 'Trash (in a bin with a lid)',
    emoji: '⚫',
    color: '#57606a',
    short: 'Use a bin with a tight lid. It keeps rats out.',
    diverted: false,
  },
  special: {
    id: 'special',
    name: 'Drop-off',
    full: 'Special drop-off, not the curb',
    emoji: '📍',
    color: '#bf3989',
    short: 'Don’t put this at the curb. Take it to a drop-off spot.',
    diverted: true,
  },
};

export const BIN_ORDER = ['mgpc', 'paper', 'compost', 'trash', 'special'];

// Rough weights (kg) for one typical item, used only for the "My week" estimate.
export const DEFAULT_WEIGHT_KG = 0.05;
