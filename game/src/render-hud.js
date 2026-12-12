// HUD and screens for Ink & Lantern: the cartographer's desk rail with
// timer, step counter, brass keys, flood gauge and the ink map that
// fills as you explore — plus title, pause and finish screens.
//
// Everything the brief demands is legible here at thumbnail size: the run
// is timed (big clock), counted (steps against the optimal route), the
// map visibly fills (parchment minimap + percent), and the gate's price
// (three keys) is always on screen.

(function () {
  'use strict';
  var IL = (window.IL = window.IL || {});

  IL.buttons = [];

  function registerButton(x, y, w, h, action, label) {
    IL.buttons.push({ x: x, y: y, w: w, h: h, action: action, label: label });
    return IL.buttons[IL.buttons.length - 1];
  }

  function drawButton(ctx, state, x, y, w, h, action, label, emphasised) {
    var pal = state.level.palette;
    registerButton(x, y, w, h, action, label);
    ctx.fillStyle = emphasised ? pal.accent : 'rgba(242,227,194,0.1)';
    ctx.strokeStyle = pal.panelEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = emphasised ? '#2a1a05' : pal.parchment;
    ctx.font = '800 17px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
    ctx.textBaseline = 'alphabetic';
  }

  function drawInkMinimap(ctx, state, x, y, w, h) {
    var maze = state.maze;
    var pal = state.level.palette;
    // Parchment card.
    ctx.fillStyle = '#e9d9b4';
    ctx.strokeStyle = pal.panelEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();
    var pad = 10;
    var cell = Math.min((w - pad * 2) / maze.cols, (h - pad * 2) / maze.rows);
    var ox = x + (w - cell * maze.cols) / 2;
    var oy = y + (h - cell * maze.rows) / 2;
    // Ink fills only where the cartographer has actually walked.
    state.visited.forEach(function (index) {
      var cx = ox + (index % maze.cols) * cell;
      var cy = oy + Math.floor(index / maze.cols) * cell;
      ctx.fillStyle = '#2c5f57';
      ctx.fillRect(cx, cy, cell, cell);
    });
    // Walls of inked cells, drawn in sepia.
    ctx.strokeStyle = 'rgba(74,50,20,0.85)';
    ctx.lineWidth = Math.max(1.2, cell * 0.16);
    ctx.beginPath();
    state.visited.forEach(function (index) {
      var cx = ox + (index % maze.cols) * cell;
      var cy = oy + Math.floor(index / maze.cols) * cell;
      var walls = maze.walls[index];
      if (walls & IL.WALL_N) { ctx.moveTo(cx, cy); ctx.lineTo(cx + cell, cy); }
      if (walls & IL.WALL_S) { ctx.moveTo(cx, cy + cell); ctx.lineTo(cx + cell, cy + cell); }
      if (walls & IL.WALL_W) { ctx.moveTo(cx, cy); ctx.lineTo(cx, cy + cell); }
      if (walls & IL.WALL_E) { ctx.moveTo(cx + cell, cy); ctx.lineTo(cx + cell, cy + cell); }
    });
    ctx.stroke();
    // Remaining keys as brass dots, gate as a star, player as a lantern dot.
    IL.remainingKeyCells(state).forEach(function (index) {
      ctx.fillStyle = '#b8860b';
      ctx.beginPath();
      ctx.arc(
        ox + ((index % maze.cols) + 0.5) * cell,
        oy + (Math.floor(index / maze.cols) + 0.5) * cell,
        Math.max(2.4, cell * 0.3),
        0,
        Math.PI * 2
      );
      ctx.fill();
    });
    var gateX = ox + ((maze.exit % maze.cols) + 0.5) * cell;
    var gateY = oy + (Math.floor(maze.exit / maze.cols) + 0.5) * cell;
    ctx.fillStyle = state.gateOpen ? '#e8a00c' : 'rgba(150,100,20,0.65)';
    ctx.font = '900 ' + Math.max(13, cell * 1.15) + 'px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('★', gateX, gateY + cell * 0.42);
    var pos = IL.playerRenderPos(state);
    ctx.fillStyle = '#ff8c1a';
    ctx.strokeStyle = '#5a2d05';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(ox + pos.x * cell, oy + pos.y * cell, Math.max(3.4, cell * 0.42), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  IL.renderDeskRail = function renderDeskRail(ctx, state) {
    var pal = state.level.palette;
    var rail = IL.RAIL;
    ctx.fillStyle = pal.panel;
    ctx.strokeStyle = pal.panelEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(rail.x, rail.y, rail.w, rail.h, 14);
    ctx.fill();
    ctx.stroke();

    var x = rail.x + 20;
    var w = rail.w - 40;
    var y = rail.y + 38;
    ctx.textAlign = 'left';
    ctx.fillStyle = pal.accent;
    ctx.font = '900 25px Georgia, serif';
    ctx.fillText('INK & LANTERN', x, y);
    y += 26;
    ctx.fillStyle = pal.parchment;
    ctx.font = '700 19px Georgia, serif';
    ctx.fillText(state.level.name, x, y);
    y += 22;
    ctx.fillStyle = pal.parchmentDim;
    ctx.font = 'italic 15px Georgia, serif';
    ctx.fillText(state.level.subtitle, x, y);

    // The clock — biggest numbers on the rail.
    y += 48;
    ctx.fillStyle = pal.parchmentDim;
    ctx.font = '800 14px Georgia, serif';
    ctx.fillText('TIME' + (state.penaltySeconds > 0 ? '  (+' + state.penaltySeconds + 's compass)' : ''), x, y - 34);
    ctx.fillStyle = pal.parchment;
    ctx.font = '900 52px Georgia, serif';
    ctx.fillText(IL.formatClock(state.timerSeconds + state.penaltySeconds), x, y + 8);

    // Steps against the optimal charted route.
    y += 44;
    ctx.font = '800 14px Georgia, serif';
    ctx.fillStyle = pal.parchmentDim;
    ctx.fillText('STEPS', x, y);
    ctx.fillText('OPTIMAL', x + w / 2, y);
    y += 32;
    ctx.fillStyle = pal.parchment;
    ctx.font = '900 34px Georgia, serif';
    ctx.fillText(String(state.steps), x, y);
    ctx.fillStyle = pal.accent;
    ctx.fillText(String(state.maze.metrics.optimalRunSteps), x + w / 2, y);

    // Brass keys held, as icons.
    y += 34;
    ctx.fillStyle = pal.parchmentDim;
    ctx.font = '800 14px Georgia, serif';
    ctx.fillText('BRASS CHART-KEYS', x, y);
    y += 30;
    for (var k = 0; k < IL.KEYS_TO_OPEN_GATE; k++) {
      var kx = x + 28 + k * 56;
      if (k < state.keysHeld) {
        IL.drawBrassKeyIcon(ctx, kx, y, 19, pal, 1);
      } else {
        ctx.globalAlpha = 0.28;
        IL.drawBrassKeyIcon(ctx, kx, y, 19, pal, 1);
        ctx.globalAlpha = 1;
      }
    }
    ctx.fillStyle = pal.parchment;
    ctx.font = '900 26px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText(state.keysHeld + ' / ' + IL.KEYS_TO_OPEN_GATE, x + w, y + 9);
    ctx.textAlign = 'left';

    // Flood gauge.
    y += 42;
    ctx.fillStyle = pal.parchmentDim;
    ctx.font = '800 14px Georgia, serif';
    ctx.fillText('FLOOD RISING', x, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = state.waterLevel > 0.66 ? pal.danger : pal.parchment;
    ctx.font = '900 17px Georgia, serif';
    ctx.fillText(Math.round(state.waterLevel * 100) + '%', x + w, y);
    ctx.textAlign = 'left';
    y += 10;
    ctx.fillStyle = 'rgba(242,227,194,0.14)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, 18, 8);
    ctx.fill();
    var floodGrad = ctx.createLinearGradient(x, 0, x + w, 0);
    floodGrad.addColorStop(0, '#2f7fc4');
    floodGrad.addColorStop(1, '#7fd0ff');
    ctx.fillStyle = floodGrad;
    if (state.waterLevel > 0.01) {
      ctx.beginPath();
      ctx.roundRect(x, y, Math.max(14, w * state.waterLevel), 18, 8);
      ctx.fill();
    }
    ctx.strokeStyle = pal.panelEdge;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(x, y, w, 18, 8);
    ctx.stroke();

    // The ink map that fills as you go.
    y += 42;
    ctx.fillStyle = pal.parchmentDim;
    ctx.font = '800 14px Georgia, serif';
    ctx.fillText('INK MAP', x, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = pal.accent;
    ctx.font = '900 19px Georgia, serif';
    ctx.fillText('Map ' + IL.mapPercent(state) + '%', x + w, y);
    ctx.textAlign = 'left';
    y += 10;
    var mapH = 116;
    drawInkMinimap(ctx, state, x, y, w, mapH);
    y += mapH + 16;

    // Desk buttons (mouse) mirroring the keyboard shortcuts.
    var btnW = (w - 10) / 2;
    drawButton(ctx, state, x, y, btnW, 40, 'hint', 'Compass +5s', false);
    drawButton(ctx, state, x + btnW + 10, y, btnW, 40, 'pause', state.screen === 'paused' ? 'Resume' : 'Pause', false);
    y += 50;
    drawButton(ctx, state, x, y, btnW, 40, 'restart', 'Restart', false);
    drawButton(ctx, state, x + btnW + 10, y, btnW, 40, 'mute', IL.soundMuted ? 'Sound off' : 'Sound on', false);
    y += 54;
    ctx.fillStyle = pal.parchmentDim;
    ctx.font = '14px Georgia, serif';
    ctx.textAlign = 'left'; // drawButton leaves alignment centred
    ctx.fillText('WASD / arrows move · Shift runs', x, y);
    y += 19;
    ctx.fillText('Click a corridor to walk there', x, y);
    y += 19;
    var best = IL.bestTimeForLevel(state.levelIndex);
    ctx.fillText(
      'Seed ' + state.baseSeed + (best !== null ? ' · Best ' + IL.formatClock(best) : ''),
      x,
      y
    );
  };

  IL.renderBannerAndMessage = function renderBannerAndMessage(ctx, state) {
    var pal = state.level.palette;
    if (state.banner) {
      var alpha = Math.min(1, state.banner.secondsLeft / 0.5);
      ctx.save();
      ctx.globalAlpha = alpha;
      var bw = 560;
      var bx = IL.BOARD.x + (IL.BOARD.w - bw) / 2;
      var by = 58;
      ctx.fillStyle = 'rgba(20,14,4,0.88)';
      ctx.strokeStyle = pal.gate;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, 92, 14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = pal.gate;
      ctx.font = '900 42px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(state.banner.text, bx + bw / 2, by + 46);
      ctx.fillStyle = pal.parchment;
      ctx.font = 'italic 19px Georgia, serif';
      ctx.fillText(state.banner.sub, bx + bw / 2, by + 76);
      ctx.restore();
    }
    if (state.messageSecondsLeft > 0 && state.message) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, state.messageSecondsLeft / 0.4);
      ctx.font = '700 21px Georgia, serif';
      var tw = ctx.measureText(state.message).width + 44;
      var mx = IL.BOARD.x + (IL.BOARD.w - tw) / 2;
      var my = IL.CANVAS_H - 74;
      ctx.fillStyle = 'rgba(10,20,18,0.88)';
      ctx.strokeStyle = pal.panelEdge;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(mx, my, tw, 44, 11);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = pal.parchment;
      ctx.textAlign = 'center';
      ctx.fillText(state.message, mx + tw / 2, my + 29);
      ctx.restore();
    }
  };

  function drawConfetti(ctx, state) {
    state.confetti.forEach(function (c) {
      ctx.save();
      ctx.translate(c.x * IL.CANVAS_W, c.y * IL.CANVAS_H);
      ctx.rotate(c.rot);
      ctx.fillStyle = c.colour;
      ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      ctx.restore();
    });
  }

  IL.renderTitleScreen = function renderTitleScreen(ctx, state) {
    var pal = state.level.palette;
    ctx.fillStyle = 'rgba(3,8,10,0.62)';
    ctx.fillRect(0, 0, IL.BOARD.x + IL.BOARD.w + 14, IL.CANVAS_H);
    var cx = (IL.BOARD.x + IL.BOARD.w) / 2 + 13;
    ctx.textAlign = 'center';
    ctx.fillStyle = pal.accent;
    ctx.font = '900 74px Georgia, serif';
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 12;
    ctx.fillText('INK & LANTERN', cx, 168);
    ctx.shadowBlur = 0;
    ctx.fillStyle = pal.parchment;
    ctx.font = 'italic 30px Georgia, serif';
    ctx.fillText('The Drowning Atlas', cx, 212);
    ctx.font = '21px Georgia, serif';
    ctx.fillStyle = pal.parchment;
    var lines = [
      'Chart the flooded archive before the water takes the shelves.',
      'Find 3 brass chart-keys in the deep dead ends to unlock the EXIT gate.',
      'Your ink map fills where you walk. Wading is slow. The compass costs +5s.',
    ];
    lines.forEach(function (line, i) {
      ctx.fillText(line, cx, 268 + i * 32);
    });
    // Level choices.
    var btnW = 252;
    var startX = cx - (btnW * 3 + 24) / 2;
    IL.LEVELS.forEach(function (level, i) {
      var bx = startX + i * (btnW + 12);
      var selected = i === state.levelIndex;
      registerButton(bx, 392, btnW, 86, 'level-' + i, level.name);
      ctx.fillStyle = selected ? 'rgba(255,184,77,0.92)' : 'rgba(242,227,194,0.1)';
      ctx.strokeStyle = pal.panelEdge;
      ctx.lineWidth = selected ? 3.4 : 2;
      ctx.beginPath();
      ctx.roundRect(bx, 392, btnW, 86, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = selected ? '#2a1a05' : pal.parchment;
      ctx.font = '900 21px Georgia, serif';
      ctx.fillText(level.name, bx + btnW / 2, 428);
      ctx.font = 'italic 16px Georgia, serif';
      ctx.fillText(
        level.cols + '×' + level.rows + ' · flood ' + Math.round(level.floodSeconds / 60 * 10) / 10 + ' min',
        bx + btnW / 2,
        456
      );
    });
    drawButton(ctx, state, cx - 170, 512, 340, 64, 'start', '▶  START CHARTING', true);
    ctx.fillStyle = pal.parchmentDim;
    ctx.font = '17px Georgia, serif';
    ctx.fillText('WASD / arrows · Shift runs · click to walk · H compass · P pause · R restart', cx, 624);
  };

  IL.renderPauseScreen = function renderPauseScreen(ctx, state) {
    var pal = state.level.palette;
    ctx.fillStyle = 'rgba(3,8,10,0.58)';
    ctx.fillRect(0, 0, IL.BOARD.x + IL.BOARD.w + 14, IL.CANVAS_H);
    var cx = (IL.BOARD.x + IL.BOARD.w) / 2 + 13;
    ctx.textAlign = 'center';
    ctx.fillStyle = pal.parchment;
    ctx.font = '900 56px Georgia, serif';
    ctx.fillText('PAUSED', cx, 318);
    ctx.font = 'italic 21px Georgia, serif';
    ctx.fillStyle = pal.parchmentDim;
    ctx.fillText('The water waits. Briefly.', cx, 356);
    drawButton(ctx, state, cx - 140, 392, 280, 56, 'pause', 'Resume', true);
    drawButton(ctx, state, cx - 140, 462, 280, 56, 'title', 'Back to title', false);
  };

  IL.renderFinishScreen = function renderFinishScreen(ctx, state) {
    var pal = state.level.palette;
    drawConfetti(ctx, state);
    ctx.fillStyle = 'rgba(3,8,10,0.45)';
    ctx.fillRect(0, 0, IL.BOARD.x + IL.BOARD.w + 14, IL.CANVAS_H);
    var cx = (IL.BOARD.x + IL.BOARD.w) / 2 + 13;
    var panelW = 620;
    var panelX = cx - panelW / 2;
    var panelY = 96;
    ctx.fillStyle = pal.panel;
    ctx.strokeStyle = pal.gate;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(panelX, panelY, panelW, 500, 18);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = pal.gate;
    ctx.font = '900 52px Georgia, serif';
    ctx.fillText('ATLAS CHARTED!', cx, panelY + 74);
    ctx.fillStyle = pal.parchment;
    ctx.font = 'italic 22px Georgia, serif';
    ctx.fillText(state.level.name + ' — escaped through the brass gate', cx, panelY + 112);
    // Lantern stars.
    for (var s = 0; s < 3; s++) {
      var sx = cx + (s - 1) * 96;
      var sy = panelY + 178;
      ctx.save();
      if (s >= state.finishStars) ctx.globalAlpha = 0.22;
      var glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, 52);
      glow.addColorStop(0, 'rgba(255,205,110,0.75)');
      glow.addColorStop(1, 'rgba(255,205,110,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(sx, sy, 52, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.gate;
      ctx.font = '900 64px Georgia, serif';
      ctx.fillText('★', sx, sy + 23);
      ctx.restore();
    }
    var optimal = state.maze.metrics.optimalRunSteps;
    ctx.fillStyle = pal.parchment;
    ctx.font = '700 27px Georgia, serif';
    ctx.fillText(
      'Time ' + IL.formatClock(state.finishTime) + '   ·   Steps ' + state.steps + ' / optimal ' + optimal,
      cx,
      panelY + 268
    );
    ctx.font = '21px Georgia, serif';
    ctx.fillStyle = pal.parchmentDim;
    ctx.fillText(
      'Ink map ' + IL.mapPercent(state) + '% charted · Flood reached ' +
        Math.round(state.waterLevel * 100) + '% · Seed ' + state.baseSeed,
      cx,
      panelY + 306
    );
    if (state.isNewBest) {
      ctx.fillStyle = pal.accent;
      ctx.font = '900 24px Georgia, serif';
      ctx.fillText('★ New best time for this floor ★', cx, panelY + 346);
    }
    var isLast = state.levelIndex >= IL.LEVELS.length - 1;
    drawButton(
      ctx, state, cx - 292, panelY + 386, 280, 58, 'next',
      isLast ? 'Chart it again' : 'Next floor ▶', true
    );
    drawButton(ctx, state, cx + 12, panelY + 386, 280, 58, 'restart', 'Replay floor', false);
  };

  IL.renderFrame = function renderFrame(ctx, state) {
    IL.buttons = [];
    IL.renderMazeBoard(ctx, state);
    IL.renderDeskRail(ctx, state);
    if (state.screen === 'playing' || state.screen === 'paused') {
      IL.renderBannerAndMessage(ctx, state);
    }
    if (state.screen === 'title') IL.renderTitleScreen(ctx, state);
    else if (state.screen === 'paused') IL.renderPauseScreen(ctx, state);
    else if (state.screen === 'finished') IL.renderFinishScreen(ctx, state);
  };
})();
