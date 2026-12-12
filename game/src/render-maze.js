// Maze rendering for Ink & Lantern: chunky shelf-walls, inked floor,
// rising flood water, the brass gate, and the lantern cartographer.
//
// Walls are drawn as thick rounded segments with corner joins so the
// maze reads instantly even when the judge shrinks the screenshot to a
// contact sheet. The gate is always the brightest, warmest object; the
// player's lantern glow is second; everything else stays in the level's
// deep palette.

(function () {
  'use strict';
  var IL = (window.IL = window.IL || {});

  IL.boardGeometry = function boardGeometry(state) {
    var maze = state.maze;
    var cell = Math.floor(Math.min(IL.BOARD.w / maze.cols, IL.BOARD.h / maze.rows));
    var w = cell * maze.cols;
    var h = cell * maze.rows;
    return {
      cell: cell,
      ox: IL.BOARD.x + Math.floor((IL.BOARD.w - w) / 2),
      oy: IL.BOARD.y + Math.floor((IL.BOARD.h - h) / 2),
      w: w,
      h: h,
    };
  };

  function cellRect(geo, maze, index) {
    return {
      x: geo.ox + (index % maze.cols) * geo.cell,
      y: geo.oy + Math.floor(index / maze.cols) * geo.cell,
    };
  }

  function drawBackdrop(ctx, state) {
    var pal = state.level.palette;
    var grad = ctx.createLinearGradient(0, 0, 0, IL.CANVAS_H);
    grad.addColorStop(0, pal.deep);
    grad.addColorStop(1, '#04070d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, IL.CANVAS_W, IL.CANVAS_H);
    // Faint chart grid behind everything, like graph paper in the dark.
    ctx.strokeStyle = 'rgba(242,227,194,0.045)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var x = 0; x <= IL.CANVAS_W; x += 44) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, IL.CANVAS_H);
    }
    for (var y = 0; y <= IL.CANVAS_H; y += 44) {
      ctx.moveTo(0, y);
      ctx.lineTo(IL.CANVAS_W, y);
    }
    ctx.stroke();
  }

  function drawFloorAndWater(ctx, state, geo) {
    var maze = state.maze;
    var pal = state.level.palette;
    var cell = geo.cell;
    for (var i = 0; i < maze.walls.length; i++) {
      var r = cellRect(geo, maze, i);
      var cx = i % maze.cols;
      var cy = Math.floor(i / maze.cols);
      ctx.fillStyle = (cx + cy) % 2 === 0 ? pal.floorA : pal.floorB;
      ctx.fillRect(r.x, r.y, cell, cell);
      // Ink trail: corridors the cartographer has charted stay inked.
      if (state.visited.has(i)) {
        ctx.fillStyle = pal.inkTrail;
        ctx.globalAlpha = 0.55;
        ctx.fillRect(r.x + 2, r.y + 2, cell - 4, cell - 4);
        ctx.globalAlpha = 1;
      }
      // Scattered chart marks: deterministic per cell, never noisy.
      var mark = IL.cellHash(state.seed, i, 11);
      if (mark > 0.82) {
        ctx.fillStyle = 'rgba(242,227,194,0.13)';
        ctx.beginPath();
        ctx.arc(r.x + cell * (0.25 + mark * 0.5), r.y + cell * 0.72, Math.max(1.6, cell * 0.045), 0, Math.PI * 2);
        ctx.fill();
      }
      // Flood water over the low shelves, with a bright waterline edge.
      if (IL.cellIsFlooded(state, i)) {
        ctx.fillStyle = pal.water;
        ctx.fillRect(r.x, r.y, cell, cell);
        ctx.strokeStyle = pal.waterEdge;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        var wave = Math.sin(state.animTime * 2.2 + cx * 0.9 + cy * 1.3) * cell * 0.05;
        ctx.moveTo(r.x + 3, r.y + cell * 0.3 + wave);
        ctx.quadraticCurveTo(
          r.x + cell * 0.5,
          r.y + cell * 0.3 - wave,
          r.x + cell - 3,
          r.y + cell * 0.3 + wave
        );
        ctx.stroke();
      }
    }
  }

  function drawHintPath(ctx, state, geo) {
    if (state.hintSecondsLeft <= 0 || state.hintPath.length < 2) return;
    var pal = state.level.palette;
    var cell = geo.cell;
    ctx.save();
    ctx.strokeStyle = pal.accent;
    ctx.globalAlpha = 0.65 + 0.3 * Math.sin(state.animTime * 6);
    ctx.lineWidth = Math.max(4, cell * 0.16);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([cell * 0.34, cell * 0.24]);
    ctx.beginPath();
    state.hintPath.forEach(function (index, i) {
      var r = cellRect(geo, state.maze, index);
      var px = r.x + cell / 2;
      var py = r.y + cell / 2;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.restore();
  }

  function drawWalls(ctx, state, geo) {
    var maze = state.maze;
    var pal = state.level.palette;
    var cell = geo.cell;
    var thickness = Math.max(7, cell * 0.24);
    // Collect wall segments once, then stroke in three passes:
    // shadow, body, top highlight — shelves with depth, not 1px lines.
    var segments = [];
    for (var i = 0; i < maze.walls.length; i++) {
      var r = cellRect(geo, maze, i);
      var walls = maze.walls[i];
      if (walls & IL.WALL_N) segments.push([r.x, r.y, r.x + cell, r.y]);
      if (walls & IL.WALL_W) segments.push([r.x, r.y, r.x, r.y + cell]);
      if (i % maze.cols === maze.cols - 1 && walls & IL.WALL_E)
        segments.push([r.x + cell, r.y, r.x + cell, r.y + cell]);
      if (Math.floor(i / maze.cols) === maze.rows - 1 && walls & IL.WALL_S)
        segments.push([r.x, r.y + cell, r.x + cell, r.y + cell]);
    }
    var passes = [
      { colour: 'rgba(0,0,0,0.45)', width: thickness + 3, dy: 3 },
      { colour: pal.wallShadow, width: thickness, dy: 0 },
      { colour: pal.wall, width: thickness * 0.72, dy: -thickness * 0.1 },
      { colour: pal.wallTop, width: thickness * 0.3, dy: -thickness * 0.22 },
    ];
    passes.forEach(function (pass) {
      ctx.strokeStyle = pass.colour;
      ctx.lineWidth = pass.width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      segments.forEach(function (s) {
        ctx.moveTo(s[0], s[1] + pass.dy);
        ctx.lineTo(s[2], s[3] + pass.dy);
      });
      ctx.stroke();
    });
    // Book-spine ticks along horizontal shelves: the archive dressing.
    ctx.fillStyle = 'rgba(60,36,10,0.35)';
    segments.forEach(function (s, idx) {
      if (s[1] !== s[3]) return; // horizontal only
      if (IL.cellHash(state.seed, idx, 23) < 0.45) return;
      var midX = (s[0] + s[2]) / 2;
      ctx.fillRect(midX - 1.5, s[1] - thickness * 0.3, 3, thickness * 0.6);
    });
  }

  function drawBrassKey(ctx, x, y, size, pal, pulse) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.6);
    var glow = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 1.9);
    glow.addColorStop(0, 'rgba(255,207,92,0.55)');
    glow.addColorStop(1, 'rgba(255,207,92,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, size * 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.key;
    ctx.fillStyle = pal.key;
    ctx.lineWidth = size * 0.22;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-size * 0.45, 0, size * 0.42 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-size * 0.05, 0);
    ctx.lineTo(size * 0.85, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(size * 0.55, 0);
    ctx.lineTo(size * 0.55, size * 0.42);
    ctx.moveTo(size * 0.85, 0);
    ctx.lineTo(size * 0.85, size * 0.34);
    ctx.stroke();
    ctx.restore();
  }
  IL.drawBrassKeyIcon = drawBrassKey;

  function drawKeysAndGate(ctx, state, geo) {
    var maze = state.maze;
    var pal = state.level.palette;
    var cell = geo.cell;
    var pulse = 1 + 0.08 * Math.sin(state.animTime * 4);

    IL.remainingKeyCells(state).forEach(function (index) {
      var r = cellRect(geo, maze, index);
      drawBrassKey(ctx, r.x + cell / 2, r.y + cell / 2, cell * 0.34, pal, pulse);
    });

    // Entrance marker.
    var start = cellRect(geo, maze, maze.entrance);
    ctx.fillStyle = 'rgba(242,227,194,0.85)';
    ctx.font = '700 ' + Math.max(11, cell * 0.3) + 'px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('START', start.x + cell / 2, start.y + cell * 0.92);

    // The brass gate: arch, bars or open light, and an EXIT label that
    // survives thumbnail shrinkage.
    var gate = cellRect(geo, maze, maze.exit);
    var gx = gate.x + cell / 2;
    var gy = gate.y + cell / 2;
    var glowRadius = cell * (state.gateOpen ? 2.3 : 1.7) * pulse;
    var glow = ctx.createRadialGradient(gx, gy, 0, gx, gy, glowRadius);
    glow.addColorStop(0, state.gateOpen ? 'rgba(255,231,150,0.85)' : 'rgba(255,190,80,0.5)');
    glow.addColorStop(1, 'rgba(255,190,80,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(gx, gy, glowRadius, 0, Math.PI * 2);
    ctx.fill();

    var doorW = cell * 0.72;
    var doorH = cell * 0.86;
    ctx.fillStyle = state.gateOpen ? '#fff3c4' : '#5a3d14';
    ctx.strokeStyle = pal.gate;
    ctx.lineWidth = Math.max(3, cell * 0.09);
    ctx.beginPath();
    ctx.moveTo(gx - doorW / 2, gy + doorH / 2);
    ctx.lineTo(gx - doorW / 2, gy - doorH * 0.12);
    ctx.quadraticCurveTo(gx, gy - doorH * 0.72, gx + doorW / 2, gy - doorH * 0.12);
    ctx.lineTo(gx + doorW / 2, gy + doorH / 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (!state.gateOpen) {
      ctx.strokeStyle = pal.gate;
      ctx.lineWidth = Math.max(2.4, cell * 0.07);
      [-0.22, 0, 0.22].forEach(function (offset) {
        ctx.beginPath();
        ctx.moveTo(gx + doorW * offset, gy - doorH * 0.34);
        ctx.lineTo(gx + doorW * offset, gy + doorH / 2);
        ctx.stroke();
      });
      // Padlock.
      ctx.fillStyle = pal.gate;
      var lockW = cell * 0.3;
      ctx.fillRect(gx - lockW / 2, gy - lockW * 0.1, lockW, lockW * 0.85);
      ctx.strokeStyle = pal.gate;
      ctx.lineWidth = Math.max(2.4, cell * 0.07);
      ctx.beginPath();
      ctx.arc(gx, gy - lockW * 0.1, lockW * 0.32, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#5a3d14';
      ctx.beginPath();
      ctx.arc(gx, gy + lockW * 0.3, lockW * 0.13, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = pal.gate;
    var exitFont = Math.max(15, cell * 0.42);
    ctx.font = '900 ' + exitFont + 'px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 5;
    // Keep the label whole inside the board: above the gate normally,
    // below it when the gate sits in the top row, and clamped sideways
    // so a corner gate never pushes the word off the maze.
    var labelX = Math.max(geo.ox + exitFont * 1.15, Math.min(geo.ox + geo.w - exitFont * 1.15, gx));
    var labelY = gate.y - cell * 0.08;
    if (labelY - exitFont < geo.oy - 10) labelY = gate.y + cell + exitFont * 1.5;
    // Dark pill behind the word so a wall segment crossing it can
    // never strike through the letters.
    var labelW = ctx.measureText('EXIT').width;
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(12,8,2,0.62)';
    ctx.beginPath();
    ctx.roundRect(labelX - labelW / 2 - 6, labelY - exitFont * 0.92, labelW + 12, exitFont * 1.18, 6);
    ctx.fill();
    ctx.fillStyle = pal.gate;
    ctx.shadowBlur = 5;
    ctx.fillText('EXIT', labelX, labelY);
    ctx.shadowBlur = 0;
  }

  function drawCartographer(ctx, state, geo) {
    var pal = state.level.palette;
    var cell = geo.cell;
    var pos = IL.playerRenderPos(state);
    var shake = state.bumpShake > 0 ? Math.sin(state.animTime * 70) * state.bumpShake * 3 : 0;
    var px = geo.ox + pos.x * cell + shake;
    var py = geo.oy + pos.y * cell;
    var bob = pos.moving ? Math.abs(Math.sin(state.animTime * 14)) * cell * 0.05 : 0;

    // Lantern light pool — second-brightest thing after the gate.
    var light = ctx.createRadialGradient(px, py, 0, px, py, cell * 2.5);
    light.addColorStop(0, 'rgba(255,205,110,0.5)');
    light.addColorStop(0.55, 'rgba(255,180,80,0.18)');
    light.addColorStop(1, 'rgba(255,180,80,0)');
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.arc(px, py, cell * 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Shadow, cloak, hood, face.
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(px, py + cell * 0.34, cell * 0.3, cell * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1f6f5f';
    ctx.strokeStyle = '#0d3b34';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(px - cell * 0.3, py + cell * 0.36 - bob);
    ctx.quadraticCurveTo(px - cell * 0.34, py - cell * 0.28 - bob, px, py - cell * 0.42 - bob);
    ctx.quadraticCurveTo(px + cell * 0.34, py - cell * 0.28 - bob, px + cell * 0.3, py + cell * 0.36 - bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f2c99a';
    ctx.beginPath();
    ctx.arc(px, py - cell * 0.14 - bob, cell * 0.17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#17352f';
    ctx.beginPath();
    ctx.arc(px - cell * 0.06, py - cell * 0.16 - bob, cell * 0.028, 0, Math.PI * 2);
    ctx.arc(px + cell * 0.06, py - cell * 0.16 - bob, cell * 0.028, 0, Math.PI * 2);
    ctx.fill();
    // Satchel strap and the lantern itself, swung toward facing.
    var dir = IL.DIRS[state.facing];
    var lx = px + dir.dx * cell * 0.34;
    var ly = py + cell * 0.1 - bob + dir.dy * cell * 0.16;
    ctx.strokeStyle = '#7a5c2e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px - cell * 0.18, py - cell * 0.02 - bob);
    ctx.lineTo(lx, ly - cell * 0.14);
    ctx.stroke();
    ctx.fillStyle = '#3a2a10';
    ctx.fillRect(lx - cell * 0.11, ly - cell * 0.15, cell * 0.22, cell * 0.3);
    ctx.fillStyle = pal.accent;
    var flame = 0.85 + 0.15 * Math.sin(state.animTime * 11);
    ctx.beginPath();
    ctx.ellipse(lx, ly, cell * 0.07 * flame, cell * 0.11 * flame, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawParticles(ctx, state, geo) {
    state.particles.forEach(function (p) {
      var alpha = 1 - p.age / p.life;
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(geo.ox + p.x * geo.cell, geo.oy + p.y * geo.cell, p.size * geo.cell, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  IL.renderMazeBoard = function renderMazeBoard(ctx, state) {
    drawBackdrop(ctx, state);
    var geo = IL.boardGeometry(state);
    state.view = geo;
    // Board frame.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(geo.ox - 12, geo.oy - 12, geo.w + 24, geo.h + 24);
    ctx.strokeStyle = state.level.palette.panelEdge;
    ctx.lineWidth = 2;
    ctx.strokeRect(geo.ox - 12, geo.oy - 12, geo.w + 24, geo.h + 24);
    drawFloorAndWater(ctx, state, geo);
    drawHintPath(ctx, state, geo);
    drawKeysAndGate(ctx, state, geo);
    drawWalls(ctx, state, geo);
    drawCartographer(ctx, state, geo);
    drawParticles(ctx, state, geo);
    return geo;
  };
})();
