// Ink & Lantern: The Drowning Atlas — level definitions, palettes, and tuning.
//
// Three archive floors, each harder for a stated reason: the growing-tree
// generator's newest-cell probability p rises (longer, snakier solutions),
// braiding falls (fewer loop shortcuts out of dead ends), the grid grows,
// and the flood rises faster. The exit gate is always the brightest object
// on screen so it stays findable in every palette.

(function () {
  'use strict';
  var IL = (window.IL = window.IL || {});

  IL.CANVAS_W = 1280;
  IL.CANVAS_H = 720;
  IL.DEFAULT_SEED = 20261212;
  IL.KEYS_TO_OPEN_GATE = 3;
  IL.HINT_PENALTY_SECONDS = 5;
  IL.WALK_CELLS_PER_SECOND = 5.2;
  IL.SPRINT_CELLS_PER_SECOND = 7.6;
  IL.FLOODED_SPEED_FACTOR = 0.55; // wading through archive water is slow

  IL.LEVELS = [
    {
      name: 'The Reading Room',
      subtitle: 'Floor I — learn the ink',
      cols: 17,
      rows: 13,
      newestProbability: 0.55, // growing-tree dial: 0 = Prim-like, 1 = DFS river
      braidFraction: 0.5, // half the dead ends get a loop carved out of them
      floodSeconds: 260, // time for the water to cover the lowest shelves
      palette: {
        deep: '#06231f',
        floorA: '#0d3b34',
        floorB: '#0a322c',
        inkTrail: '#14665a',
        wall: '#c8a15a',
        wallShadow: '#7a5c2e',
        wallTop: '#e8c887',
        water: 'rgba(56,150,220,0.42)',
        waterEdge: 'rgba(140,210,255,0.75)',
        parchment: '#f2e3c2',
        parchmentDim: '#b8a67f',
        accent: '#ffb84d',
        gate: '#ffd76a',
        key: '#ffcf5c',
        danger: '#ff7a5c',
        panel: 'rgba(8,34,30,0.92)',
        panelEdge: '#c8a15a',
      },
    },
    {
      name: 'The Flooded Stacks',
      subtitle: 'Floor II — the water remembers',
      cols: 21,
      rows: 15,
      newestProbability: 0.75,
      braidFraction: 0.4,
      floodSeconds: 215,
      palette: {
        deep: '#0a1030',
        floorA: '#16204e',
        floorB: '#121a42',
        inkTrail: '#27357e',
        wall: '#d9b45c',
        wallShadow: '#8a6d2a',
        wallTop: '#f4d98c',
        water: 'rgba(64,170,255,0.44)',
        waterEdge: 'rgba(160,225,255,0.8)',
        parchment: '#f4e8c8',
        parchmentDim: '#aab3d9',
        accent: '#ffc857',
        gate: '#ffe27a',
        key: '#ffd166',
        danger: '#ff8a66',
        panel: 'rgba(10,16,48,0.92)',
        panelEdge: '#d9b45c',
      },
    },
    {
      name: 'The Sunken Vault',
      subtitle: 'Floor III — chart it or drown in it',
      cols: 25,
      rows: 17,
      newestProbability: 0.9,
      braidFraction: 0.3,
      floodSeconds: 180,
      palette: {
        deep: '#220a26',
        floorA: '#38143e',
        floorB: '#2e1034',
        inkTrail: '#57245e',
        wall: '#e09a52',
        wallShadow: '#8a5326',
        wallTop: '#f7c489',
        water: 'rgba(80,180,255,0.46)',
        waterEdge: 'rgba(170,230,255,0.85)',
        parchment: '#f7e7c9',
        parchmentDim: '#c9a8c4',
        accent: '#ffb35c',
        gate: '#ffe27a',
        key: '#ffd166',
        danger: '#ff8a66',
        panel: 'rgba(34,10,38,0.92)',
        panelEdge: '#e09a52',
      },
    },
  ];

  // Maze panel geometry: the board takes the left of the frame, the
  // cartographer's desk (timer, keys, flood gauge, ink map) the right rail.
  IL.BOARD = { x: 26, y: 26, w: 928, h: 668 };
  IL.RAIL = { x: 978, y: 26, w: 276, h: 668 };

  IL.formatClock = function formatClock(totalSeconds) {
    var s = Math.max(0, totalSeconds);
    var minutes = Math.floor(s / 60);
    var seconds = Math.floor(s % 60);
    var tenths = Math.floor((s * 10) % 10);
    return (
      (minutes < 10 ? '0' : '') + minutes + ':' +
      (seconds < 10 ? '0' : '') + seconds + '.' + tenths
    );
  };
})();
