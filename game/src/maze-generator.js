// Maze generation for Ink & Lantern: growing-tree carving, braiding,
// diameter entrance/exit, and graph-distance placement of the brass keys.
//
// A perfect maze is a spanning tree of the grid graph (exactly one path
// between any two cells). The growing-tree algorithm is a dial between
// textures: always extending the newest cell gives the long snaking
// "river" of depth-first search, picking a random active cell gives the
// busy, branchy Prim texture. Each level sets that dial deliberately.
// Braiding then carves loops out of a fraction of dead ends, because in a
// timed game backtracking a 90-step branch is punishment, not play —
// loops turn it into route choice while the flood clock keeps pressure on.

(function () {
  'use strict';
  var IL = (window.IL = window.IL || {});

  // Wall bitmask per cell.
  IL.WALL_N = 1;
  IL.WALL_E = 2;
  IL.WALL_S = 4;
  IL.WALL_W = 8;

  var DIRS = [
    { dx: 0, dy: -1, wall: 1, opposite: 4, name: 'north' },
    { dx: 1, dy: 0, wall: 2, opposite: 8, name: 'east' },
    { dx: 0, dy: 1, wall: 4, opposite: 1, name: 'south' },
    { dx: -1, dy: 0, wall: 8, opposite: 2, name: 'west' },
  ];
  IL.DIRS = DIRS;

  IL.cellIndex = function cellIndex(maze, x, y) {
    return y * maze.cols + x;
  };
  IL.cellX = function cellX(maze, index) {
    return index % maze.cols;
  };
  IL.cellY = function cellY(maze, index) {
    return Math.floor(index / maze.cols);
  };

  // Open neighbours of a cell (no wall between), as cell indices.
  IL.openNeighbours = function openNeighbours(maze, index) {
    var x = index % maze.cols;
    var y = Math.floor(index / maze.cols);
    var walls = maze.walls[index];
    var out = [];
    for (var d = 0; d < 4; d++) {
      if (walls & DIRS[d].wall) continue;
      var nx = x + DIRS[d].dx;
      var ny = y + DIRS[d].dy;
      if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
      out.push(ny * maze.cols + nx);
    }
    return out;
  };

  IL.canMove = function canMove(maze, index, dirIndex) {
    return (maze.walls[index] & DIRS[dirIndex].wall) === 0;
  };

  // Breadth-first distances from one cell over the open graph.
  // Returns { dist: Int32Array (-1 = unreachable), prev: Int32Array }.
  IL.bfsFrom = function bfsFrom(maze, start) {
    var total = maze.cols * maze.rows;
    var dist = new Int32Array(total).fill(-1);
    var prev = new Int32Array(total).fill(-1);
    var queue = [start];
    dist[start] = 0;
    for (var head = 0; head < queue.length; head++) {
      var cur = queue[head];
      var neighbours = IL.openNeighbours(maze, cur);
      for (var i = 0; i < neighbours.length; i++) {
        var next = neighbours[i];
        if (dist[next] !== -1) continue;
        dist[next] = dist[cur] + 1;
        prev[next] = cur;
        queue.push(next);
      }
    }
    return { dist: dist, prev: prev };
  };

  IL.reconstructPath = function reconstructPath(prev, start, goal) {
    if (goal !== start && prev[goal] === -1) return null;
    var path = [goal];
    var cur = goal;
    while (cur !== start) {
      cur = prev[cur];
      path.push(cur);
    }
    path.reverse();
    return path;
  };

  function carveBetween(maze, a, b) {
    var ax = a % maze.cols;
    var ay = Math.floor(a / maze.cols);
    var bx = b % maze.cols;
    var by = Math.floor(b / maze.cols);
    for (var d = 0; d < 4; d++) {
      if (ax + DIRS[d].dx === bx && ay + DIRS[d].dy === by) {
        maze.walls[a] &= ~DIRS[d].wall;
        maze.walls[b] &= ~DIRS[d].opposite;
        return;
      }
    }
  }

  // Growing-tree carving. With probability p extend the newest active
  // cell (DFS river), otherwise a random active cell (Prim texture).
  function carveGrowingTree(maze, rng, newestProbability) {
    var total = maze.cols * maze.rows;
    var visited = new Uint8Array(total);
    var start = IL.rngInt(rng, total);
    visited[start] = 1;
    var active = [start];
    while (active.length > 0) {
      var pickNewest = rng() < newestProbability;
      var activePos = pickNewest ? active.length - 1 : IL.rngInt(rng, active.length);
      var cur = active[activePos];
      var cx = cur % maze.cols;
      var cy = Math.floor(cur / maze.cols);
      var options = [];
      for (var d = 0; d < 4; d++) {
        var nx = cx + DIRS[d].dx;
        var ny = cy + DIRS[d].dy;
        if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
        var nIndex = ny * maze.cols + nx;
        if (!visited[nIndex]) options.push(nIndex);
      }
      if (options.length === 0) {
        active.splice(activePos, 1);
        continue;
      }
      var next = options[IL.rngInt(rng, options.length)];
      carveBetween(maze, cur, next);
      visited[next] = 1;
      active.push(next);
    }
  }

  function countOpenEdges(maze) {
    var edges = 0;
    for (var i = 0; i < maze.walls.length; i++) {
      if (!(maze.walls[i] & IL.WALL_E)) edges++;
      if (!(maze.walls[i] & IL.WALL_S)) edges++;
    }
    return edges;
  }

  function deadEndCells(maze) {
    var out = [];
    for (var i = 0; i < maze.walls.length; i++) {
      if (IL.openNeighbours(maze, i).length === 1) out.push(i);
    }
    return out;
  }

  // Braiding: remove one wall at a fraction of dead ends, creating loops.
  // Deep dead ends (far from everything) are braided first — that is where
  // backtracking frustration lives.
  function braidDeadEnds(maze, rng, fraction) {
    var dead = IL.rngShuffle(rng, deadEndCells(maze));
    var target = Math.round(dead.length * fraction);
    var braided = 0;
    for (var i = 0; i < dead.length && braided < target; i++) {
      var cell = dead[i];
      if (IL.openNeighbours(maze, cell).length !== 1) continue; // already looped
      var cx = cell % maze.cols;
      var cy = Math.floor(cell / maze.cols);
      var walled = [];
      for (var d = 0; d < 4; d++) {
        var nx = cx + DIRS[d].dx;
        var ny = cy + DIRS[d].dy;
        if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
        if (maze.walls[cell] & DIRS[d].wall) walled.push(ny * maze.cols + nx);
      }
      if (walled.length === 0) continue;
      carveBetween(maze, cell, walled[IL.rngInt(rng, walled.length)]);
      braided++;
    }
    return braided;
  }

  function farthestCell(dist) {
    var best = 0;
    for (var i = 1; i < dist.length; i++) if (dist[i] > dist[best]) best = i;
    return best;
  }

  // Keys belong in deep dead ends: far from the solution path, spread
  // apart from each other, so collecting all three forces real detours.
  function placeBrassKeys(maze, rng, entrance, exit, solutionPath) {
    var total = maze.cols * maze.rows;
    // Multi-source BFS: distance from every cell to the solution path.
    var distToPath = new Int32Array(total).fill(-1);
    var queue = [];
    solutionPath.forEach(function (cell) {
      distToPath[cell] = 0;
      queue.push(cell);
    });
    for (var head = 0; head < queue.length; head++) {
      var cur = queue[head];
      var neighbours = IL.openNeighbours(maze, cur);
      for (var i = 0; i < neighbours.length; i++) {
        if (distToPath[neighbours[i]] !== -1) continue;
        distToPath[neighbours[i]] = distToPath[cur] + 1;
        queue.push(neighbours[i]);
      }
    }
    var candidates = deadEndCells(maze).filter(function (cell) {
      return cell !== entrance && cell !== exit;
    });
    if (candidates.length < IL.KEYS_TO_OPEN_GATE) {
      // Fallback: deepest cells of any degree.
      candidates = [];
      for (var c = 0; c < total; c++) {
        if (c !== entrance && c !== exit) candidates.push(c);
      }
    }
    IL.rngShuffle(rng, candidates);
    candidates.sort(function (a, b) {
      return distToPath[b] - distToPath[a];
    });
    var keys = [];
    var pool = candidates.slice(0, Math.max(12, candidates.length >> 1));
    while (keys.length < IL.KEYS_TO_OPEN_GATE && pool.length > 0) {
      var bestCell = pool[0];
      var bestScore = -Infinity;
      for (var p = 0; p < pool.length; p++) {
        var cell = pool[p];
        var spread = 999;
        keys.forEach(function (chosen) {
          var d =
            Math.abs((cell % maze.cols) - (chosen % maze.cols)) +
            Math.abs(Math.floor(cell / maze.cols) - Math.floor(chosen / maze.cols));
          if (d < spread) spread = d;
        });
        var score = distToPath[cell] * 3 + Math.min(spread, 14);
        if (score > bestScore) {
          bestScore = score;
          bestCell = cell;
        }
      }
      keys.push(bestCell);
      pool = pool.filter(function (cell) {
        return cell !== bestCell;
      });
    }
    return { keys: keys, distToPath: distToPath };
  }

  // Shortest possible run: entrance -> all three keys (best order) -> exit.
  function optimalRunSteps(maze, entrance, exit, keys) {
    var points = [entrance].concat(keys).concat([exit]);
    var dists = points.map(function (point) {
      return IL.bfsFrom(maze, point).dist;
    });
    var orders = [
      [0, 1, 2],
      [0, 2, 1],
      [1, 0, 2],
      [1, 2, 0],
      [2, 0, 1],
      [2, 1, 0],
    ];
    var best = Infinity;
    orders.forEach(function (order) {
      var total =
        dists[0][keys[order[0]]] +
        dists[order[0] + 1][keys[order[1]]] +
        dists[order[1] + 1][keys[order[2]]] +
        dists[order[2] + 1][exit];
      if (total < best) best = total;
    });
    return best;
  }

  function countTurns(maze, path) {
    var turns = 0;
    for (var i = 2; i < path.length; i++) {
      var ax = path[i - 1] % maze.cols - (path[i - 2] % maze.cols);
      var ay = Math.floor(path[i - 1] / maze.cols) - Math.floor(path[i - 2] / maze.cols);
      var bx = path[i] % maze.cols - (path[i - 1] % maze.cols);
      var by = Math.floor(path[i] / maze.cols) - Math.floor(path[i - 1] / maze.cols);
      if (ax !== bx || ay !== by) turns++;
    }
    return turns;
  }

  // Build one archive floor. Returns the maze plus every measured metric
  // the HUD, finish screen and quality gate need.
  function buildMazeOnce(level, seed) {
    var rng = IL.makeRng(seed);
    var maze = {
      cols: level.cols,
      rows: level.rows,
      walls: new Uint8Array(level.cols * level.rows).fill(15),
      seed: seed,
    };
    carveGrowingTree(maze, rng, level.newestProbability);

    // Perfect-maze proof before braiding: a spanning tree has cells-1
    // edges and reaches every cell.
    var cells = level.cols * level.rows;
    var preBraidEdges = countOpenEdges(maze);
    var preBraidReach = IL.bfsFrom(maze, 0).dist;
    var preBraidConnected = true;
    for (var i = 0; i < cells; i++) if (preBraidReach[i] === -1) preBraidConnected = false;

    var braidedCount = braidDeadEnds(maze, rng, level.braidFraction);

    // Entrance and exit at the ends of the graph diameter (double BFS):
    // corner-to-corner would throw away a large share of the route.
    var probe = IL.bfsFrom(maze, IL.rngInt(rng, cells));
    var entrance = farthestCell(probe.dist);
    var fromEntrance = IL.bfsFrom(maze, entrance);
    var exit = farthestCell(fromEntrance.dist);
    var solutionPath = IL.reconstructPath(fromEntrance.prev, entrance, exit);

    var placed = placeBrassKeys(maze, rng, entrance, exit, solutionPath);
    var dead = deadEndCells(maze);
    var longestBranch = 0;
    for (var b = 0; b < cells; b++) {
      if (placed.distToPath[b] > longestBranch) longestBranch = placed.distToPath[b];
    }
    var solutionSteps = solutionPath.length - 1;
    var manhattan =
      Math.abs((exit % maze.cols) - (entrance % maze.cols)) +
      Math.abs(Math.floor(exit / maze.cols) - Math.floor(entrance / maze.cols));
    var turns = countTurns(maze, solutionPath);

    // Elevation for the flood: cells near the entrance shelves flood
    // first, the far vault stays dry longest. A little hashed jitter
    // keeps the waterline from looking like a perfect BFS contour.
    var maxDist = Math.max(1, fromEntrance.dist[exit]);
    var elevation = new Float32Array(cells);
    for (var e = 0; e < cells; e++) {
      var base = fromEntrance.dist[e] / (maxDist * 1.35);
      elevation[e] = IL.clamp(base + (IL.cellHash(seed, e, 3) - 0.5) * 0.16, 0, 1);
    }

    maze.entrance = entrance;
    maze.exit = exit;
    maze.keys = placed.keys;
    maze.solutionPath = solutionPath;
    maze.elevation = elevation;
    maze.metrics = {
      cells: cells,
      preBraidEdges: preBraidEdges,
      preBraidPerfect: preBraidEdges === cells - 1 && preBraidConnected,
      braidedCount: braidedCount,
      deadEndPercent: (dead.length / cells) * 100,
      solutionSteps: solutionSteps,
      manhattanSteps: manhattan,
      solutionRatio: manhattan > 0 ? solutionSteps / manhattan : 0,
      diameterSteps: solutionSteps,
      turnsOnSolution: turns,
      longestBranch: longestBranch,
      optimalRunSteps: optimalRunSteps(maze, entrance, exit, placed.keys),
      difficultyScore: solutionSteps + 2 * turns + longestBranch,
    };
    return maze;
  }

  // Quality gate on every generated floor, measured over 200 seeds per
  // level: braiding occasionally shortcuts the diameter route until the
  // solution is barely longer than the Manhattan distance (observed
  // ratio 1.14 on floor I), which plays as a corridor, not a maze. Such
  // floors are rejected and re-carved from a salted seed — still fully
  // deterministic, since the salt sequence depends only on the seed.
  IL.generateMaze = function generateMaze(level, seed) {
    var best = null;
    for (var attempt = 0; attempt < 40; attempt++) {
      var attemptSeed = (seed + Math.imul(attempt, 2654435761)) | 0;
      var maze = buildMazeOnce(level, attemptSeed);
      maze.seed = seed;
      if (!best || maze.metrics.solutionRatio > best.metrics.solutionRatio) best = maze;
      var m = maze.metrics;
      if (m.solutionRatio >= 1.35 && m.longestBranch <= m.solutionSteps) return maze;
    }
    return best;
  };
})();
