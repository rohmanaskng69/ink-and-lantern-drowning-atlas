// Deterministic randomness for Ink & Lantern.
//
// Every maze, key placement, decoration and particle burst is derived from
// a seeded mulberry32 stream, so a seed shown in the HUD always rebuilds
// the exact same archive floor — screenshots, replays and best times all
// refer to the same maze.

(function () {
  'use strict';
  var IL = (window.IL = window.IL || {});

  // mulberry32: tiny, fast, good enough distribution for maze carving.
  IL.makeRng = function makeRng(seed) {
    var state = seed | 0;
    return function nextRandom() {
      state = (state + 0x6d2b79f5) | 0;
      var t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  IL.rngInt = function rngInt(rng, exclusiveMax) {
    return Math.floor(rng() * exclusiveMax);
  };

  IL.rngShuffle = function rngShuffle(rng, list) {
    for (var i = list.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var tmp = list[i];
      list[i] = list[j];
      list[j] = tmp;
    }
    return list;
  };

  // Stable per-cell hash for decoration (shelf marks, puddle glints):
  // the same cell decorates identically on every frame without storing it.
  IL.cellHash = function cellHash(seed, index, salt) {
    var h = (seed ^ Math.imul(index + 1, 0x9e3779b1) ^ Math.imul(salt + 7, 0x85ebca6b)) | 0;
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };

  IL.clamp = function clamp(value, low, high) {
    return value < low ? low : value > high ? high : value;
  };

  IL.lerp = function lerp(a, b, t) {
    return a + (b - a) * t;
  };
})();
