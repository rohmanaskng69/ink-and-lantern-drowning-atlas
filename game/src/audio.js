// Procedural WebAudio for Ink & Lantern — no audio files, no network.
//
// Short synthesized cues: soft paper footsteps, a wooden bump against the
// shelves, a brass chime for each chart-key, the gate's unlocking clunk
// and arpeggio, and a small finish flourish. The context is created on
// the first user gesture (browser autoplay rules) and can be muted.

(function () {
  'use strict';
  var IL = (window.IL = window.IL || {});

  var audioContext = null;
  var masterGain = null;
  IL.soundMuted = false;

  IL.unlockAudio = function unlockAudio() {
    if (audioContext) {
      if (audioContext.state === 'suspended') audioContext.resume();
      return;
    }
    var Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    audioContext = new Ctor();
    masterGain = audioContext.createGain();
    masterGain.gain.value = 0.5;
    masterGain.connect(audioContext.destination);
  };

  function tone(freq, duration, type, volume, delay, slideTo) {
    if (!audioContext || IL.soundMuted) return;
    var start = audioContext.currentTime + (delay || 0);
    var osc = audioContext.createOscillator();
    var gain = audioContext.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
    gain.gain.setValueAtTime(volume || 0.2, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  function noiseBurst(duration, volume, filterFreq) {
    if (!audioContext || IL.soundMuted) return;
    var start = audioContext.currentTime;
    var length = Math.max(1, Math.floor(audioContext.sampleRate * duration));
    var buffer = audioContext.createBuffer(1, length, audioContext.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    var source = audioContext.createBufferSource();
    source.buffer = buffer;
    var filter = audioContext.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq || 900;
    var gain = audioContext.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    source.start(start);
  }

  IL.soundStep = function soundStep(inWater) {
    if (inWater) noiseBurst(0.12, 0.1, 1400); // a small splash
    else noiseBurst(0.05, 0.045, 700); // paper-soft footstep
  };

  IL.soundBump = function soundBump() {
    tone(92, 0.12, 'triangle', 0.22, 0, 64); // shelf thud
    noiseBurst(0.06, 0.08, 500);
  };

  IL.soundLockedGate = function soundLockedGate() {
    tone(196, 0.16, 'square', 0.08);
    tone(147, 0.22, 'square', 0.08, 0.13); // two dull clanks: still locked
  };

  IL.soundKeyPickup = function soundKeyPickup(keysHeld) {
    var base = 659.25 * Math.pow(1.122, keysHeld); // rises with each key
    tone(base, 0.28, 'sine', 0.24);
    tone(base * 1.5, 0.34, 'sine', 0.16, 0.07);
    tone(base * 2, 0.4, 'triangle', 0.1, 0.14);
  };

  IL.soundGateUnlocked = function soundGateUnlocked() {
    tone(98, 0.3, 'triangle', 0.3, 0, 73); // the bolt slides home
    [523.25, 659.25, 783.99, 1046.5].forEach(function (freq, i) {
      tone(freq, 0.42, 'sine', 0.2, 0.16 + i * 0.11);
    });
  };

  IL.soundHint = function soundHint() {
    tone(880, 0.18, 'sine', 0.14, 0, 1174.66); // compass needle settles
  };

  IL.soundFinish = function soundFinish(stars) {
    var notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.slice(0, 2 + stars).forEach(function (freq, i) {
      tone(freq, 0.55, 'triangle', 0.22, i * 0.13);
      tone(freq / 2, 0.55, 'sine', 0.12, i * 0.13);
    });
  };

  IL.soundUiClick = function soundUiClick() {
    tone(740, 0.07, 'triangle', 0.12);
  };
})();
