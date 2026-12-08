// Kickoff Kings — sound effects.
// Every sound is synthesized with the Web Audio API: short oscillator blips
// and filtered noise bursts. No audio files are loaded.
function createSoundFX() {
  var ctx = null;
  var enabled = true;

  function ensureContext() {
    if (ctx) return ctx;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch (e) {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!enabled) return;
    var ac = ensureContext();
    if (!ac) return;
    try {
      if (ac.state === 'suspended') ac.resume();
      var osc = ac.createOscillator();
      var gain = ac.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
      gain.gain.setValueAtTime(vol || 0.12, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + dur + 0.02);
    } catch (e) { /* audio is decorative; never break the game */ }
  }

  function noise(dur, vol, lowFreq) {
    if (!enabled) return;
    var ac = ensureContext();
    if (!ac) return;
    try {
      if (ac.state === 'suspended') ac.resume();
      var len = Math.max(1, Math.floor(ac.sampleRate * dur));
      var buf = ac.createBuffer(1, len, ac.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      var src = ac.createBufferSource();
      src.buffer = buf;
      var filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowFreq || 1200;
      var gain = ac.createGain();
      gain.gain.setValueAtTime(vol || 0.15, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ac.destination);
      src.start();
    } catch (e) { /* audio is decorative; never break the game */ }
  }

  return {
    unlock: function () {
      ensureContext();
    },
    kick: function (hard) {
      tone(hard ? 160 : 200, 0.09, 'triangle', hard ? 0.22 : 0.14, 70);
      noise(0.05, 0.08, 900);
    },
    bounce: function () {
      tone(120, 0.06, 'sine', 0.07, 70);
    },
    whistle: function (blasts) {
      var n = blasts || 1;
      for (var i = 0; i < n; i++) {
        setTimeout(function () { tone(2350, 0.22, 'square', 0.06); }, i * 260);
      }
    },
    goalCheer: function () {
      noise(1.4, 0.22, 2400);
      tone(523, 0.35, 'sine', 0.1, 784);
      setTimeout(function () { tone(659, 0.3, 'sine', 0.1, 988); }, 120);
      setTimeout(function () { tone(784, 0.5, 'sine', 0.1, 1046); }, 260);
    },
    tackle: function () {
      noise(0.08, 0.12, 700);
    },
    toggle: function () {
      enabled = !enabled;
      return enabled;
    },
  };
}
