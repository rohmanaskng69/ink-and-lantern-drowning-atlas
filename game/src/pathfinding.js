// Pathfinding for Ink & Lantern: A* for click-to-walk, and the compass
// hint that points at the next junction worth taking.
//
// Clicking a corridor cell walks the cartographer there along the
// shortest open route. The hint reuses the same search toward the nearest
// uncollected brass key (or the gate once it is unlocked) and highlights
// only the stretch up to the next real decision point — a compass, not a
// solution printer. It costs five seconds, so it is a tool with a price.

(function () {
  'use strict';
  var IL = (window.IL = window.IL || {});

  // A* over the maze graph. `blocked` is an optional Set of cell indices
  // treated as impassable (the locked gate, for instance).
  // Returns the path including start and goal, or null.
  IL.findPathAStar = function findPathAStar(maze, start, goal, blocked) {
    if (start === goal) return [start];
    var total = maze.cols * maze.rows;
    var gScore = new Float64Array(total).fill(Infinity);
    var cameFrom = new Int32Array(total).fill(-1);
    var closed = new Uint8Array(total);
    var goalX = goal % maze.cols;
    var goalY = Math.floor(goal / maze.cols);
    function heuristic(index) {
      return (
        Math.abs((index % maze.cols) - goalX) +
        Math.abs(Math.floor(index / maze.cols) - goalY)
      );
    }
    // Small binary heap keyed by f-score; grids here are at most 25x17,
    // but the heap keeps click response instant on any future floor.
    var heap = [start];
    var fScore = new Float64Array(total).fill(Infinity);
    gScore[start] = 0;
    fScore[start] = heuristic(start);
    function heapPush(index) {
      heap.push(index);
      var i = heap.length - 1;
      while (i > 0) {
        var parent = (i - 1) >> 1;
        if (fScore[heap[parent]] <= fScore[heap[i]]) break;
        var tmp = heap[parent];
        heap[parent] = heap[i];
        heap[i] = tmp;
        i = parent;
      }
    }
    function heapPop() {
      var top = heap[0];
      var last = heap.pop();
      if (heap.length > 0) {
        heap[0] = last;
        var i = 0;
        for (;;) {
          var left = i * 2 + 1;
          var right = left + 1;
          var smallest = i;
          if (left < heap.length && fScore[heap[left]] < fScore[heap[smallest]]) smallest = left;
          if (right < heap.length && fScore[heap[right]] < fScore[heap[smallest]]) smallest = right;
          if (smallest === i) break;
          var tmp = heap[smallest];
          heap[smallest] = heap[i];
          heap[i] = tmp;
          i = smallest;
        }
      }
      return top;
    }
    while (heap.length > 0) {
      var cur = heapPop();
      if (cur === goal) {
        return IL.reconstructPath(cameFrom, start, goal);
      }
      if (closed[cur]) continue;
      closed[cur] = 1;
      var neighbours = IL.openNeighbours(maze, cur);
      for (var i = 0; i < neighbours.length; i++) {
        var next = neighbours[i];
        if (blocked && blocked.has(next) && next !== goal) continue;
        var tentative = gScore[cur] + 1;
        if (tentative < gScore[next]) {
          cameFrom[next] = cur;
          gScore[next] = tentative;
          fScore[next] = tentative + heuristic(next);
          heapPush(next);
        }
      }
    }
    return null;
  };

  // The compass hint: shortest route to the nearest remaining key (or the
  // unlocked gate), trimmed at the second junction so it advises rather
  // than solves. Returns { path, target } or null when nothing remains.
  IL.compassHint = function compassHint(maze, fromCell, remainingKeys, gateOpen) {
    var targets = remainingKeys.slice();
    if (gateOpen || targets.length === 0) targets = [maze.exit];
    var blocked = new Set();
    if (!gateOpen) blocked.add(maze.exit);
    var best = null;
    targets.forEach(function (target) {
      var path = IL.findPathAStar(maze, fromCell, target, blocked);
      if (path && (!best || path.length < best.path.length)) {
        best = { path: path, target: target };
      }
    });
    if (!best) return null;
    // Trim: show up to the second junction (degree >= 3) or 14 cells.
    var shown = [best.path[0]];
    var junctionsSeen = 0;
    for (var i = 1; i < best.path.length && shown.length < 15; i++) {
      shown.push(best.path[i]);
      if (IL.openNeighbours(maze, best.path[i]).length >= 3) {
        junctionsSeen++;
        if (junctionsSeen >= 2) break;
      }
    }
    return { path: shown, fullPath: best.path, target: best.target };
  };
})();
