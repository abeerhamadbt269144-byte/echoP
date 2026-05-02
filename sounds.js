/* sounds.js — Offline audio engine via Web Audio API */
'use strict';

const SoundEngine = (() => {
  let ctx = null;
  let ringingInterval = null;
  let isSounding = false;

  function getCtx() {
    if (!ctx || ctx.state === 'closed') {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  /* ── TONE DEFINITIONS ── */

  function playPulse() {
    const c = getCtx();
    const now = c.currentTime;

    // Main bell tone
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.connect(gain); gain.connect(c.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(440, now + .8);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(.6, now + .05);
    gain.gain.exponentialRampToValueAtTime(.001, now + 1.2);
    osc.start(now); osc.stop(now + 1.2);

    // Sub harmonic
    const osc2 = c.createOscillator();
    const gain2 = c.createGain();
    osc2.connect(gain2); gain2.connect(c.destination);
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(220, now);
    gain2.gain.setValueAtTime(0, now);
    gain2.gain.linearRampToValueAtTime(.3, now + .08);
    gain2.gain.exponentialRampToValueAtTime(.001, now + .9);
    osc2.start(now); osc2.stop(now + 1);
  }

  function playCrystal() {
    const c = getCtx();
    const freqs = [1046, 1318, 1567, 2093];
    freqs.forEach((f, i) => {
      const now = c.currentTime + i * .18;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.connect(gain); gain.connect(c.destination);
      osc.type = 'sine';
      osc.frequency.value = f;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(.35, now + .03);
      gain.gain.exponentialRampToValueAtTime(.001, now + 1.0);
      osc.start(now); osc.stop(now + 1.1);
    });
  }

  function playDeep() {
    const c = getCtx();
    const now = c.currentTime;

    // Deep bass pulse
    const osc = c.createOscillator();
    const gain = c.createGain();
    const filter = c.createBiquadFilter();
    osc.connect(filter); filter.connect(gain); gain.connect(c.destination);
    osc.type = 'sawtooth';
    filter.type = 'lowpass';
    filter.frequency.value = 400;
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + .6);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(.5, now + .04);
    gain.gain.exponentialRampToValueAtTime(.001, now + 1.4);
    osc.start(now); osc.stop(now + 1.5);

    // Mid bell
    const osc2 = c.createOscillator();
    const gain2 = c.createGain();
    osc2.connect(gain2); gain2.connect(c.destination);
    osc2.type = 'triangle';
    osc2.frequency.value = 440;
    gain2.gain.setValueAtTime(0, now + .05);
    gain2.gain.linearRampToValueAtTime(.25, now + .1);
    gain2.gain.exponentialRampToValueAtTime(.001, now + 1.0);
    osc2.start(now + .05); osc2.stop(now + 1.1);
  }

  function playZen() {
    const c = getCtx();
    // Soft ascending chime
    const notes = [523, 659, 784, 1046, 784];
    notes.forEach((f, i) => {
      const t = c.currentTime + i * .22;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.connect(gain); gain.connect(c.destination);
      osc.type = 'sine';
      osc.frequency.value = f;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(.28, t + .04);
      gain.gain.exponentialRampToValueAtTime(.001, t + 1.3);
      osc.start(t); osc.stop(t + 1.4);
    });
  }

  const toneMap = {
    pulse:   playPulse,
    crystal: playCrystal,
    deep:    playDeep,
    zen:     playZen
  };

  function startRinging(tone = 'pulse') {
    if (isSounding) return;
    isSounding = true;
    const play = toneMap[tone] || playPulse;

    // Play immediately
    play();

    // Repeat every 2.5 seconds
    ringingInterval = setInterval(() => {
      if (isSounding) play();
    }, 2500);
  }

  function stopRinging() {
    isSounding = false;
    if (ringingInterval) { clearInterval(ringingInterval); ringingInterval = null; }
  }

  function preview(tone) {
    const c = getCtx();
    const play = toneMap[tone] || playPulse;
    play();
  }

  return { startRinging, stopRinging, preview };
})();
