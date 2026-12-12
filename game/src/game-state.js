// Game state for Ink & Lantern: the run, the flood, the keys, the gate.
//
// One state object owns everything a run needs — player cell and tween,
// timer and step counter, visited ink, collected brass keys, rising
// water, hint highlight, particles and banners. Rendering only reads it;
// input only asks it to move. That separation is what lets the screenshot
// staging walk a real run through the same code a player uses.

(function () {
  'use strict';
  var IL = (window.IL = window.IL || {});

  IL.newGameState = function newGameState(levelIndex, baseSeed) {
    var level = IL.LEVELS[levelIndex];
    var seed = (baseSeed + levelIndex * 1013904223) | 0;
    var maze = IL.generateMaze(level, seed);
    var state = {
      screen: 'title', // title | playing | paused | finished
      levelIndex: levelIndex,
      level: level,
      baseSeed: baseSeed,
      seed: seed,
      maze: maze,
      playerCell: maze.entrance,
      playerFrom: maze.entrance,
      playerTo: maze.entrance,
      moveProgress: 1, // 1 = standing on playerCell
      facing: 1, // dir index the lantern points
      heldDirection: -1,
      sprintHeld: false,
      autoPath: [],
      steps: 0,
      timerSeconds: 0,
      penaltySeconds: 0,
      timerRunning: false,
      keysHeld: 0,
      keysTaken: {}, // cell index -> true
      gateOpen: false,
      visited: new Set([maze.entrance]),
      waterLevel: 0, // 0..1 of the flood gauge
      hintPath: [],
      hintSecondsLeft: 0,
      banner: null, // { text, sub, secondsLeft }
      bumpShake: 0,
      particles: [],
      confetti: [],
      animTime: 0,
      finishStars: 0,
      finishTime: 0,
      isNewBest: false,
      message: '',
      messageSecondsLeft: 0,
      shotMode: false,
    };
    return state;
  };

  IL.remainingKeyCells = function remainingKeyCells(state) {
    return state.maze.keys.filter(function (cell) {
      return !state.keysTaken[cell];
    });
  };

  IL.mapPercent = function mapPercent(state) {
    return Math.round((state.visited.size / state.maze.metrics.cells) * 100);
  };

  IL.cellIsFlooded = function cellIsFlooded(state, cell) {
    return state.maze.elevation[cell] < state.waterLevel * 0.92;
  };

  IL.showBanner = function showBanner(state, text, sub, seconds) {
    state.banner = { text: text, sub: sub || '', secondsLeft: seconds || 2.4 };
  };

  IL.showMessage = function showMessage(state, text, seconds) {
    state.message = text;
    state.messageSecondsLeft = seconds || 2.6;
  };

  IL.burstParticles = function burstParticles(state, cell, colour, count, speed) {
    var maze = state.maze;
    var cx = cell % maze.cols;
    var cy = Math.floor(cell / maze.cols);
    var rng = IL.makeRng((state.seed ^ (cell * 7919) ^ (state.steps * 131)) | 0);
    for (var i = 0; i < count; i++) {
      var angle = rng() * Math.PI * 2;
      var velocity = (0.4 + rng() * 0.9) * (speed || 1.6);
      state.particles.push({
        x: cx + 0.5,
        y: cy + 0.5,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity - 0.7,
        life: 0.7 + rng() * 0.7,
        age: 0,
        colour: colour,
        size: 0.05 + rng() * 0.09,
      });
    }
  };

  function launchInkConfetti(state) {
    var rng = IL.makeRng((state.seed ^ 0x51ab) | 0);
    var colours = ['#ffd76a', '#ffb84d', '#7fe3c3', '#8ecbff', '#f2e3c2', '#ff9d7a'];
    for (var i = 0; i < 190; i++) {
      state.confetti.push({
        x: rng(),
        y: -0.08 - rng() * 0.35,
        vx: (rng() - 0.5) * 0.06,
        vy: 0.16 + rng() * 0.22,
        rot: rng() * Math.PI,
        vr: (rng() - 0.5) * 7,
        w: 5 + rng() * 7,
        h: 3 + rng() * 5,
        colour: colours[i % colours.length],
      });
    }
  }

  // Arriving on a cell: ink it, count it, pick up a key, open the gate,
  // or finish the run. Used by live movement and screenshot staging alike.
  IL.enterCell = function enterCell(state, cell, quiet) {
    state.playerCell = cell;
    state.visited.add(cell);
    if (state.maze.keys.indexOf(cell) !== -1 && !state.keysTaken[cell]) {
      state.keysTaken[cell] = true;
      state.keysHeld++;
      IL.burstParticles(state, cell, state.level.palette.key, 34, 2.1);
      if (!quiet) IL.soundKeyPickup(state.keysHeld);
      if (state.keysHeld >= IL.KEYS_TO_OPEN_GATE && !state.gateOpen) {
        state.gateOpen = true;
        IL.burstParticles(state, state.maze.exit, state.level.palette.gate, 60, 2.6);
        IL.showBanner(state, 'GATE UNLOCKED', 'The brass gate swings open — reach the EXIT', 3.2);
        if (!quiet) IL.soundGateUnlocked();
      } else {
        IL.showMessage(
          state,
          'Brass chart-key ' + state.keysHeld + ' of ' + IL.KEYS_TO_OPEN_GATE + ' inked in',
          2.6
        );
      }
    }
    if (cell === state.maze.exit && state.gateOpen && state.screen === 'playing') {
      finishRun(state, quiet);
    }
  };

  function bestTimeKey(levelIndex) {
    return 'ink-lantern-best-' + levelIndex;
  }

  IL.bestTimeForLevel = function bestTimeForLevel(levelIndex) {
    try {
      var raw = window.localStorage.getItem(bestTimeKey(levelIndex));
      return raw ? parseFloat(raw) : null;
    } catch (err) {
      return null;
    }
  };

  function finishRun(state, quiet) {
    state.screen = 'finished';
    state.finishTime = state.timerSeconds + state.penaltySeconds;
    var optimal = state.maze.metrics.optimalRunSteps;
    var stepRatio = state.steps / Math.max(1, optimal);
    var parTime = optimal / 3.4 + 26;
    var stars = 1;
    if (stepRatio <= 1.45 && state.finishTime <= parTime * 1.5) stars = 2;
    if (stepRatio <= 1.18 && state.finishTime <= parTime) stars = 3;
    state.finishStars = stars;
    launchInkConfetti(state);
    var previousBest = IL.bestTimeForLevel(state.levelIndex);
    state.isNewBest = previousBest === null || state.finishTime < previousBest;
    if (state.isNewBest) {
      try {
        window.localStorage.setItem(bestTimeKey(state.levelIndex), String(state.finishTime));
      } catch (err) {
        /* private mode: best times simply do not persist */
      }
    }
    if (!quiet) IL.soundFinish(stars);
  }

  // Try to step one cell in a direction. Returns true when a step began.
  IL.tryStep = function tryStep(state, dirIndex) {
    if (state.screen !== 'playing' || state.moveProgress < 1) return false;
    state.facing = dirIndex;
    var maze = state.maze;
    if (!IL.canMove(maze, state.playerCell, dirIndex)) {
      state.bumpShake = 1;
      IL.soundBump();
      return false;
    }
    var dir = IL.DIRS[dirIndex];
    var target =
      (Math.floor(state.playerCell / maze.cols) + dir.dy) * maze.cols +
      (state.playerCell % maze.cols) +
      dir.dx;
    if (target === maze.exit && !state.gateOpen) {
      state.bumpShake = 1;
      IL.soundLockedGate();
      IL.showMessage(
        state,
        'Gate locked — ' + (IL.KEYS_TO_OPEN_GATE - state.keysHeld) + ' brass key(s) still in the stacks',
        2.8
      );
      return false;
    }
    state.playerFrom = state.playerCell;
    state.playerTo = target;
    state.moveProgress = 0;
    state.timerRunning = true;
    return true;
  };

  // Click-to-walk: queue the A* route; the update loop steps along it.
  IL.walkToCell = function walkToCell(state, targetCell) {
    if (state.screen !== 'playing') return false;
    var blocked = new Set();
    var goal = targetCell;
    if (!state.gateOpen) {
      blocked.add(state.maze.exit);
      if (goal === state.maze.exit) {
        // Walk to the gate's threshold so the player sees it is locked.
        var neighbours = IL.openNeighbours(state.maze, state.maze.exit);
        goal = neighbours.length ? neighbours[0] : state.playerCell;
        IL.showMessage(state, 'The gate needs ' + IL.KEYS_TO_OPEN_GATE + ' brass chart-keys', 2.6);
      }
    }
    var path = IL.findPathAStar(state.maze, state.playerCell, goal, blocked);
    if (!path || path.length < 2) return false;
    state.autoPath = path.slice(1);
    state.timerRunning = true;
    return true;
  };

  IL.useCompassHint = function useCompassHint(state) {
    if (state.screen !== 'playing') return false;
    var hint = IL.compassHint(
      state.maze,
      state.playerCell,
      IL.remainingKeyCells(state),
      state.gateOpen
    );
    if (!hint) return false;
    state.hintPath = hint.path;
    state.hintSecondsLeft = 3.2;
    state.penaltySeconds += IL.HINT_PENALTY_SECONDS;
    IL.showMessage(state, 'Compass consulted  +' + IL.HINT_PENALTY_SECONDS + 's', 2.2);
    IL.soundHint();
    return true;
  };

  function currentMoveSpeed(state) {
    var speed = state.sprintHeld ? IL.SPRINT_CELLS_PER_SECOND : IL.WALK_CELLS_PER_SECOND;
    if (IL.cellIsFlooded(state, state.playerTo)) speed *= IL.FLOODED_SPEED_FACTOR;
    return speed;
  }

  // Fixed-step update: movement tween, timer, flood, particles, banners.
  IL.updateGame = function updateGame(state, dt) {
    state.animTime += dt;
    if (state.bumpShake > 0) state.bumpShake = Math.max(0, state.bumpShake - dt * 6);
    if (state.banner) {
      state.banner.secondsLeft -= dt;
      if (state.banner.secondsLeft <= 0) state.banner = null;
    }
    if (state.messageSecondsLeft > 0) state.messageSecondsLeft -= dt;
    if (state.hintSecondsLeft > 0) state.hintSecondsLeft -= dt;

    // Particles and confetti always settle, even on the finish screen.
    state.particles = state.particles.filter(function (p) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 2.4 * dt;
      p.vx *= 0.96;
      return p.age < p.life;
    });
    state.confetti.forEach(function (c) {
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.vr * dt;
      if (c.y > 1.05) c.y = -0.05;
    });

    if (state.screen !== 'playing') return;

    if (state.timerRunning) {
      state.timerSeconds += dt;
      state.waterLevel = IL.clamp(state.timerSeconds / state.level.floodSeconds, 0, 1);
    }

    if (state.moveProgress < 1) {
      state.moveProgress = Math.min(1, state.moveProgress + dt * currentMoveSpeed(state));
      if (state.moveProgress >= 1) {
        state.steps++;
        IL.enterCell(state, state.playerTo, false);
        IL.soundStep(IL.cellIsFlooded(state, state.playerCell));
      }
      return;
    }

    // Standing still: follow a queued click-route first, then held keys.
    if (state.autoPath.length > 0) {
      var nextCell = state.autoPath[0];
      var dx = (nextCell % state.maze.cols) - (state.playerCell % state.maze.cols);
      var dy =
        Math.floor(nextCell / state.maze.cols) - Math.floor(state.playerCell / state.maze.cols);
      for (var d = 0; d < 4; d++) {
        if (IL.DIRS[d].dx === dx && IL.DIRS[d].dy === dy) {
          state.autoPath.shift();
          if (!IL.tryStep(state, d)) state.autoPath = [];
          break;
        }
      }
    } else if (state.heldDirection >= 0) {
      IL.tryStep(state, state.heldDirection);
    }
  };

  // Interpolated player position in cell coordinates, for rendering.
  IL.playerRenderPos = function playerRenderPos(state) {
    var maze = state.maze;
    var fromX = state.playerFrom % maze.cols;
    var fromY = Math.floor(state.playerFrom / maze.cols);
    var toX = state.playerTo % maze.cols;
    var toY = Math.floor(state.playerTo / maze.cols);
    var t = state.moveProgress;
    var eased = t * t * (3 - 2 * t); // smoothstep: steps land softly
    return {
      x: IL.lerp(fromX, toX, eased) + 0.5,
      y: IL.lerp(fromY, toY, eased) + 0.5,
      moving: state.moveProgress < 1,
    };
  };
})();
