// Bootstrap and game loop for Ink & Lantern: The Drowning Atlas.
//
// Wires the canvas, the fixed-timestep update, menu actions and the
// screenshot staging mode. In ?shot= mode the staged run is rendered
// frozen (timer and flood held) and window.__shotReady is set after the
// first full frame, so captures are deterministic. Console errors are
// collected on window.__consoleErrors for the same tooling.

(function () {
  'use strict';
  var IL = (window.IL = window.IL || {});

  window.__consoleErrors = [];
  window.addEventListener('error', function (event) {
    window.__consoleErrors.push(String(event.message || event.error || 'unknown error'));
  });

  var canvas = document.getElementById('game-canvas');
  var ctx = canvas.getContext('2d');
  var params = new URLSearchParams(window.location.search);
  var seedParam = parseInt(params.get('seed'), 10);
  var baseSeed = Number.isFinite(seedParam) ? seedParam : IL.DEFAULT_SEED;

  var state = IL.stageScreenshot(params) || IL.newGameState(0, baseSeed);
  if (params.get('level')) {
    var levelParam = parseInt(params.get('level'), 10);
    if (levelParam >= 1 && levelParam <= IL.LEVELS.length && !state.shotMode) {
      state = IL.newGameState(levelParam - 1, baseSeed);
    }
  }

  function startRun(levelIndex) {
    var fresh = IL.newGameState(levelIndex, baseSeed);
    fresh.screen = 'playing';
    state = fresh;
    IL.showMessage(state, 'Find ' + IL.KEYS_TO_OPEN_GATE + ' brass chart-keys, then reach the EXIT', 3.4);
  }

  function handleAction(action) {
    if (state.shotMode) return; // staged frames never change
    if (action === 'start') {
      startRun(state.levelIndex);
    } else if (action.indexOf('level-') === 0) {
      var levelIndex = parseInt(action.slice('level-'.length), 10);
      state = IL.newGameState(levelIndex, baseSeed);
    } else if (action === 'next') {
      startRun(Math.min(state.levelIndex + 1, IL.LEVELS.length - 1));
    } else if (action === 'restart') {
      if (state.screen !== 'title') startRun(state.levelIndex);
    } else if (action === 'title') {
      state = IL.newGameState(state.levelIndex, baseSeed);
    } else if (action === 'pause') {
      if (state.screen === 'playing') state.screen = 'paused';
      else if (state.screen === 'paused') state.screen = 'playing';
    } else if (action === 'hint') {
      IL.useCompassHint(state);
    } else if (action === 'mute') {
      IL.soundMuted = !IL.soundMuted;
    }
  }

  IL.attachInput(
    canvas,
    function () {
      return state;
    },
    handleAction
  );

  // Fixed timestep: simulation advances in 1/120s slices regardless of
  // display refresh, so movement and the flood clock feel identical on
  // 60Hz and 144Hz screens. Rendering happens once per animation frame.
  var STEP = 1 / 120;
  var accumulator = 0;
  var lastTimestamp = null;
  var framesRendered = 0;

  function frame(timestamp) {
    if (lastTimestamp === null) lastTimestamp = timestamp;
    var elapsed = Math.min(0.1, (timestamp - lastTimestamp) / 1000);
    lastTimestamp = timestamp;
    if (!state.shotMode) {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        IL.updateGame(state, STEP);
        accumulator -= STEP;
      }
    }
    IL.renderFrame(ctx, state);
    framesRendered++;
    if (state.shotMode && framesRendered >= 2) {
      window.__shotReady = true;
    }
    window.requestAnimationFrame(frame);
  }

  // Exposed for play-testing tools; the game itself never reads it back.
  window.__GAME__ = {
    get state() {
      return state;
    },
    action: handleAction,
  };

  window.requestAnimationFrame(frame);
})();
