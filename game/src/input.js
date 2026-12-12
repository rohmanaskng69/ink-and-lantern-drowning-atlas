// Input for Ink & Lantern: keyboard steering plus full mouse play.
//
// WASD/arrows steer (hold to keep walking, Shift to run), H consults the
// compass, P/Esc pauses, R restarts, M mutes. The mouse can do
// everything too: click a corridor cell and the cartographer pathfinds
// there; every desk button and menu choice is clickable.

(function () {
  'use strict';
  var IL = (window.IL = window.IL || {});

  var KEY_DIRECTIONS = {
    ArrowUp: 0, KeyW: 0,
    ArrowRight: 1, KeyD: 1,
    ArrowDown: 2, KeyS: 2,
    ArrowLeft: 3, KeyA: 3,
  };

  // Actions are handled by main.js through this callback so input never
  // owns game flow: onAction('start' | 'pause' | 'restart' | ...).
  IL.attachInput = function attachInput(canvas, getState, onAction) {
    var pressedDirections = [];

    function refreshHeldDirection(state) {
      state.heldDirection = pressedDirections.length
        ? pressedDirections[pressedDirections.length - 1]
        : -1;
    }

    window.addEventListener('keydown', function (event) {
      var state = getState();
      IL.unlockAudio();
      if (event.code in KEY_DIRECTIONS) {
        event.preventDefault();
        var dir = KEY_DIRECTIONS[event.code];
        if (pressedDirections.indexOf(dir) === -1) pressedDirections.push(dir);
        refreshHeldDirection(state);
        if (state.screen === 'playing') state.autoPath = [];
        return;
      }
      if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
        state.sprintHeld = true;
        return;
      }
      if (event.repeat) return;
      switch (event.code) {
        case 'KeyH':
          onAction('hint');
          break;
        case 'KeyP':
        case 'Escape':
          onAction('pause');
          break;
        case 'KeyR':
          onAction('restart');
          break;
        case 'KeyM':
          onAction('mute');
          break;
        case 'Enter':
        case 'Space':
          event.preventDefault();
          if (state.screen === 'title') onAction('start');
          else if (state.screen === 'finished') onAction('next');
          break;
      }
    });

    window.addEventListener('keyup', function (event) {
      var state = getState();
      if (event.code in KEY_DIRECTIONS) {
        var dir = KEY_DIRECTIONS[event.code];
        pressedDirections = pressedDirections.filter(function (d) {
          return d !== dir;
        });
        refreshHeldDirection(state);
      }
      if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
        state.sprintHeld = false;
      }
    });

    function canvasPoint(event) {
      var rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * IL.CANVAS_W,
        y: ((event.clientY - rect.top) / rect.height) * IL.CANVAS_H,
      };
    }

    canvas.addEventListener('pointerdown', function (event) {
      var state = getState();
      IL.unlockAudio();
      var point = canvasPoint(event);
      // Buttons first: menus and the desk rail sit above the board.
      for (var i = IL.buttons.length - 1; i >= 0; i--) {
        var b = IL.buttons[i];
        if (point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h) {
          IL.soundUiClick();
          onAction(b.action);
          return;
        }
      }
      if (state.screen !== 'playing' || !state.view) return;
      var geo = state.view;
      var cellX = Math.floor((point.x - geo.ox) / geo.cell);
      var cellY = Math.floor((point.y - geo.oy) / geo.cell);
      if (cellX < 0 || cellY < 0 || cellX >= state.maze.cols || cellY >= state.maze.rows) return;
      IL.walkToCell(state, cellY * state.maze.cols + cellX);
    });
  };
})();
