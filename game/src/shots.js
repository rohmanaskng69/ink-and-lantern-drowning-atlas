// Screenshot staging for Ink & Lantern (?shot=cover|level2|gate|finish).
//
// Each staged frame is a real run walked through the game's own state
// code: the cartographer pathfinds to brass keys and through corridors
// cell by cell, inking the map and counting steps exactly as in play.
// Only the clock and flood are set to the values that run would have
// reached, then everything freezes so the frame is deterministic.

(function () {
  'use strict';
  var IL = (window.IL = window.IL || {});

  // Walk the shortest route to a target, entering every cell for real.
  function walkRoute(state, targetCell, maxSteps) {
    var blocked = new Set();
    if (!state.gateOpen) blocked.add(state.maze.exit);
    var path = IL.findPathAStar(state.maze, state.playerCell, targetCell, blocked);
    if (!path) return 0;
    var walked = 0;
    for (var i = 1; i < path.length; i++) {
      if (maxSteps !== undefined && walked >= maxSteps) break;
      state.steps++;
      IL.enterCell(state, path[i], true);
      walked++;
      if (state.screen === 'finished') break;
    }
    state.playerFrom = state.playerCell;
    state.playerTo = state.playerCell;
    state.moveProgress = 1;
    return walked;
  }

  function nearestRemainingKey(state) {
    var best = null;
    var bestDist = Infinity;
    var dist = IL.bfsFrom(state.maze, state.playerCell).dist;
    IL.remainingKeyCells(state).forEach(function (cell) {
      if (dist[cell] !== -1 && dist[cell] < bestDist) {
        bestDist = dist[cell];
        best = cell;
      }
    });
    return best;
  }

  // A deep dead end without a key: the detour that proves exploration.
  function deepestPlainDeadEnd(state) {
    var dist = IL.bfsFrom(state.maze, state.playerCell).dist;
    var best = null;
    var bestDist = -1;
    for (var i = 0; i < state.maze.walls.length; i++) {
      if (IL.openNeighbours(state.maze, i).length !== 1) continue;
      if (state.maze.keys.indexOf(i) !== -1) continue;
      if (i === state.maze.entrance || i === state.maze.exit) continue;
      if (dist[i] > bestDist) {
        bestDist = dist[i];
        best = i;
      }
    }
    return best;
  }

  function settleClockAndFlood(state, seconds) {
    state.timerSeconds = seconds;
    state.timerRunning = true;
    state.waterLevel = IL.clamp(seconds / state.level.floodSeconds, 0, 1);
  }

  // Cover: mid-run on floor I — two keys held, ink map about half full,
  // flood visibly rising, compass hint showing the way onward.
  function stageCover(state) {
    state.screen = 'playing';
    walkRoute(state, nearestRemainingKey(state));
    var detour = deepestPlainDeadEnd(state);
    if (detour !== null) walkRoute(state, detour);
    walkRoute(state, nearestRemainingKey(state));
    // Head toward the last key but stop mid-corridor country.
    var lastKey = nearestRemainingKey(state);
    if (lastKey !== null) walkRoute(state, lastKey, 9);
    settleClockAndFlood(state, 96);
    IL.useCompassHint(state);
    state.penaltySeconds = IL.HINT_PENALTY_SECONDS;
    state.message = '';
    state.messageSecondsLeft = 0;
    IL.showMessage(state, 'Two keys inked — the last one glints in the stacks', 99);
  }

  // Floor II: bigger, indigo, one key down, water higher.
  function stageLevelTwo(state) {
    state.screen = 'playing';
    walkRoute(state, nearestRemainingKey(state));
    var detour = deepestPlainDeadEnd(state);
    if (detour !== null) walkRoute(state, detour);
    var nextKey = nearestRemainingKey(state);
    if (nextKey !== null) walkRoute(state, nextKey, 18);
    settleClockAndFlood(state, 118);
    IL.showMessage(state, 'The Flooded Stacks — wading slows you down', 99);
  }

  // The payoff moment: third key taken, GATE UNLOCKED banner up, hint
  // line running to the open gate a few corridors away.
  function stageGate(state) {
    state.screen = 'playing';
    for (var k = 0; k < IL.KEYS_TO_OPEN_GATE; k++) {
      var key = nearestRemainingKey(state);
      if (key === null) break;
      walkRoute(state, key);
    }
    // Stand a few steps short of the gate so both hero and EXIT show.
    var path = IL.findPathAStar(state.maze, state.playerCell, state.maze.exit, null);
    if (path && path.length > 6) {
      walkRoute(state, path[path.length - 5]);
    }
    settleClockAndFlood(state, 132);
    IL.showBanner(state, 'GATE UNLOCKED', 'The brass gate swings open — reach the EXIT', 99);
    var hint = IL.compassHint(state.maze, state.playerCell, [], true);
    if (hint) {
      state.hintPath = hint.fullPath;
      state.hintSecondsLeft = 99;
    }
    state.message = '';
    state.messageSecondsLeft = 0;
  }

  // Finish: a complete charted run — all keys, through the gate, stars,
  // steps against optimal, ink confetti frozen mid-fall.
  function stageFinish(state) {
    state.screen = 'playing';
    for (var k = 0; k < IL.KEYS_TO_OPEN_GATE; k++) {
      var key = nearestRemainingKey(state);
      if (key === null) break;
      walkRoute(state, key);
    }
    settleClockAndFlood(state, 58);
    walkRoute(state, state.maze.exit);
    // Freeze the confetti mid-air at a photogenic moment.
    for (var i = 0; i < 46; i++) {
      state.confetti.forEach(function (c) {
        c.x += c.vx / 60;
        c.y += c.vy / 60;
        c.rot += c.vr / 60;
      });
    }
  }

  // Returns the staged state, or null when no ?shot= is present.
  IL.stageScreenshot = function stageScreenshot(params) {
    var shot = params.get('shot');
    if (!shot) return null;
    var seedParam = parseInt(params.get('seed'), 10);
    var baseSeed = Number.isFinite(seedParam) ? seedParam : IL.DEFAULT_SEED;
    var levelIndex = shot === 'level2' ? 1 : 0;
    var state = IL.newGameState(levelIndex, baseSeed);
    state.shotMode = true;
    if (shot === 'cover') stageCover(state);
    else if (shot === 'level2') stageLevelTwo(state);
    else if (shot === 'gate') stageGate(state);
    else if (shot === 'finish') stageFinish(state);
    else if (shot === 'title') state.screen = 'title';
    else return null;
    // Fixed animation phase: pulses and waves render identically always.
    state.animTime = 1.35;
    // Let key/gate sparkles exist in frame without ageing away.
    state.particles.forEach(function (p) {
      p.age = p.life * 0.35;
    });
    return state;
  };
})();
