/* Original procedural score and sound effects for 准点开溜.
 * No assets or network access. Call unlock() from a pointer / key gesture. */
(() => {
  'use strict';
  let ctx = null, master = null, music = null, fx = null, compressor = null;
  let noise = null, scheduler = null, enabled = true, scene = 'menu';
  let step = 0, next = 0, lastScene = 'menu';
  let melodyVoice = null;
  const TAU = Math.PI * 2;
  const midi = n => 440 * Math.pow(2, (n - 69) / 12);
  const safe = fn => { try { return fn(); } catch (_) { return undefined; } };
  const playing = () => scene === 'play' || scene === 'menu' || scene === 'danger';
  const tempo = () => scene === 'danger' ? 126 : scene === 'menu' ? 106 : 116;

  function boot() {
    if (ctx) return true;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return false;
    ctx = new Audio({ latencyHint: 'interactive' });
    master = ctx.createGain(); music = ctx.createGain(); fx = ctx.createGain();
    compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -18; compressor.knee.value = 16;
    compressor.ratio.value = 5; compressor.attack.value = .004;
    compressor.release.value = .18;
    music.gain.value = .36; fx.gain.value = .62;
    master.gain.value = enabled ? .58 : 0;
    music.connect(master); fx.connect(master); master.connect(compressor);
    compressor.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 1.2, ctx.sampleRate);
    const channel = noise.getChannelData(0);
    let brown = 0;
    for (let i = 0; i < channel.length; i++) {
      brown = (brown + (Math.random() * 2 - 1) * .025) / 1.025;
      channel[i] = brown * 2.5 + (Math.random() * 2 - 1) * .45;
    }
    scheduler = setInterval(schedule, 35);
    next = ctx.currentTime + .08;
    return true;
  }

  function oscillator(freq, type, at, length, level, bus = fx, endFreq = null) {
    const o = ctx.createOscillator(), v = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(Math.max(20, freq), at);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), at + length);
    v.gain.setValueAtTime(.0001, at);
    v.gain.exponentialRampToValueAtTime(Math.max(.0002, level), at + Math.min(.006, length * .1));
    v.gain.exponentialRampToValueAtTime(.0001, at + length);
    o.connect(v); v.connect(bus); o.start(at); o.stop(at + length + .025);
    o.onended = () => { o.disconnect(); v.disconnect(); };
    return o;
  }

  function noiseBurst(at, duration, volume, frequency, q = .7, bus = fx, endFrequency = 0) {
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    source.buffer = noise;
    filter.type = 'bandpass'; filter.Q.value = q;
    filter.frequency.setValueAtTime(frequency, at);
    if (endFrequency) filter.frequency.exponentialRampToValueAtTime(endFrequency, at + duration);
    gain.gain.setValueAtTime(.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + .004);
    gain.gain.exponentialRampToValueAtTime(.0001, at + duration);
    source.connect(filter); filter.connect(gain); gain.connect(bus);
    source.start(at, Math.random() * .4); source.stop(at + duration + .02);
    source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
  }

  function pluck(note, at, duration = .15, volume = .12, bus = music) {
    const f = midi(note);
    oscillator(f, 'triangle', at, duration, volume, bus);
    oscillator(f * 2, 'sine', at, duration * .48, volume * .24, bus);
    oscillator(f * 3.002, 'sine', at, duration * .23, volume * .07, bus);
  }

  function bass(note, at, duration, accent = 1) {
    const source = ctx.createOscillator(), sub = ctx.createOscillator();
    const filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    source.type = 'sawtooth'; source.frequency.value = midi(note);
    sub.type = 'sine'; sub.frequency.value = midi(note) / 2;
    filter.type = 'lowpass'; filter.Q.value = .65;
    filter.frequency.setValueAtTime(980, at);
    filter.frequency.exponentialRampToValueAtTime(145, at + duration);
    gain.gain.setValueAtTime(.0001, at);
    gain.gain.exponentialRampToValueAtTime(.14 * accent, at + .008);
    gain.gain.exponentialRampToValueAtTime(.0001, at + duration);
    source.connect(filter); sub.connect(filter); filter.connect(gain); gain.connect(music);
    source.start(at); sub.start(at); source.stop(at + duration); sub.stop(at + duration);
    source.onended = () => { source.disconnect(); sub.disconnect(); filter.disconnect(); gain.disconnect(); };
  }

  function kick(at, level = .38) {
    oscillator(134, 'sine', at, .16, level, music, 43);
    noiseBurst(at, .025, .06, 1600, .4, music, 280);
  }

  function snare(at, level = .13) {
    noiseBurst(at, .12, level, 1750, .65, music, 850);
    oscillator(175, 'triangle', at, .075, level * .34, music, 90);
  }

  function hat(at, open = false, level = .035) {
    noiseBurst(at, open ? .105 : .032, level, 6500, .45, music);
  }

  // Four bright minor-seventh bars. The whistled motif leaves room for actions.
  const harmony = [50, 55, 48, 57];
  const bassRhythm = [0, null, 12, null, 0, null, 7, 10, null, 0, null, 12, 7, null, 10, 12];
  const tune = [
    [74, null, 77, 81, null, 77, null, 74, 72, null, 69, null, 72, null, 74, null],
    [79, null, 77, null, 74, 72, null, 74, 77, null, 74, null, 72, null, 69, null],
    [72, null, 76, 79, null, 76, null, 72, 74, null, 72, null, 67, null, 69, null],
    [73, null, 76, null, 79, 81, null, 79, 76, null, 73, null, 69, 72, 73, null]
  ];

  function schedule() {
    if (!ctx || ctx.state !== 'running' || !enabled || !playing() || document.hidden) {
      if (ctx) next = ctx.currentTime + .07;
      return;
    }
    const now = ctx.currentTime;
    // Background tab throttling must never produce a loud queue of old notes.
    if (next < now - .1) next = now + .03;
    while (next < now + .14) {
      const n = step % 16, bar = Math.floor(step / 16) % 4, danger = scene === 'danger';
      const beat = 60 / tempo() / 4;
      const swing = n % 2 ? beat * .10 : 0;
      const at = next + swing;
      const inMenu = scene === 'menu';
      if (n === 0 || n === 6 || n === 10 || (danger && n === 14)) kick(at, inMenu ? .2 : .34);
      if (n === 4 || n === 12) snare(at, inMenu ? .075 : danger ? .16 : .12);
      if (n % 2 === 0 || danger) hat(at, n === 14, inMenu ? .014 : .023);
      const bn = bassRhythm[n];
      if (bn !== null && (!inMenu || n % 4 === 0)) bass(harmony[bar] + bn, at, beat * 1.22, inMenu ? .6 : .85);
      // A clipped electric-piano chord answers the drums.
      if (n === 2 || n === 7 || n === 14) {
        const root = harmony[bar] + 12;
        [0, bar === 3 ? 4 : 3, 7, 10].forEach((interval, i) => pluck(root + interval, at + i * .007, .12, inMenu ? .021 : .032));
      }
      if (!danger && Math.floor(step / 64) % 2 === 0 && tune[bar][n] !== null) {
        pluck(tune[bar][n], at, .15, inMenu ? .026 : .043);
      }
      if (danger && n % 2 === 1) {
        pluck(harmony[bar] + 24 + [0, 3, 7, 10][Math.floor(n / 2) % 4], at, .08, .045);
      }
      step = (step + 1) % 128;
      next += beat;
    }
  }

  function seq(notes, duration = .09, level = .16, type = 'triangle', offset = 0) {
    const now = ctx.currentTime + .006 + offset;
    notes.forEach((note, i) => {
      if (note !== null) oscillator(midi(note), type, now + i * duration, duration * 1.6, level, fx);
    });
  }

  const effects = {
    tap(t) {
      oscillator(880, 'sine', t, .035, .09);
      oscillator(1320, 'sine', t + .025, .045, .035);
    },
    start() { seq([62, 65, 69, 74], .065, .12); },
    pickup(t) {
      seq([86, 89, 93], .052, .105);
      noiseBurst(t, .065, .035, 3200, .8);
    },
    open(t) {
      seq([81, null, 76], .12, .16, 'sine');
      oscillator(midi(69), 'sine', t, .45, .035);
    },
    dash(t) {
      noiseBurst(t, .27, .17, 260, .7, fx, 2900);
      oscillator(150, 'sine', t, .20, .11, fx, 490);
      oscillator(710, 'sine', t + .11, .10, .045, fx, 190);
    },
    hide(t) {
      oscillator(460, 'triangle', t, .12, .11, fx, 160);
      noiseBurst(t, .065, .06, 520, .6);
    },
    phone(t) {
      [0, .09, .30, .39].forEach(d => {
        oscillator(920, 'sine', t + d, .06, .045);
        oscillator(1170, 'sine', t + d, .06, .03);
      });
    },
    alert(t) {
      oscillator(440, 'triangle', t, .13, .11, fx, 700);
      oscillator(700, 'sine', t + .11, .13, .095, fx, 930);
    },
    hit(t) {
      noiseBurst(t, .18, .19, 350, 1.0, fx, 115);
      oscillator(165, 'triangle', t, .28, .20, fx, 58);
      oscillator(330, 'sine', t + .025, .17, .06, fx, 120);
    },
    tick(t) { oscillator(660, 'sine', t, .045, .075); },
    invite() { seq([74, 78, 81], .055, .07, 'sine'); },
    clear() { seq([81, 84, 88, 93], .07, .10); },
    win(t) {
      const notes = [74, null, 77, 81, 86, null, 89, null, 86];
      seq(notes, .11, .16);
      [50, 62, 65, 69].forEach((n, i) => oscillator(midi(n), 'sine', t + .22 + i * .015, .7, .065));
      noiseBurst(t + .46, .16, .09, 1900, .6);
      noiseBurst(t + .68, .2, .065, 3600, .6);
    },
    lose(t) {
      seq([69, 65, 62, 58, 57], .14, .13);
      oscillator(midi(45), 'triangle', t + .54, .38, .065, fx, midi(43));
    }
  };

  window.SFX = {
    unlock() {
      return safe(() => {
        if (!boot()) return false;
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        next = Math.max(next, ctx.currentTime + .035);
        return true;
      });
    },
    setEnabled(value) {
      enabled = !!value;
      safe(() => {
        if (!ctx) return;
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setTargetAtTime(enabled ? .58 : 0, ctx.currentTime, .025);
        next = ctx.currentTime + .05;
      });
    },
    mode(name) {
      if (!['menu', 'play', 'danger', 'pause', 'win', 'lose'].includes(name)) return;
      if (scene === name) return;
      const old = scene;
      scene = name;
      safe(() => {
        if (!ctx) return;
        music.gain.cancelScheduledValues(ctx.currentTime);
        music.gain.setTargetAtTime(playing() ? (scene === 'menu' ? .28 : .36) : 0, ctx.currentTime, .13);
        if ((name === 'play' || name === 'menu') && old !== 'danger' && old !== 'pause') step = 0;
        next = ctx.currentTime + .045;
      });
    },
    play(id) {
      safe(() => {
        if (!enabled || !ctx || ctx.state !== 'running' || !effects[id]) return;
        effects[id](ctx.currentTime + .006);
      });
    },
    // Diagnostics are read-only and useful in an offline smoke test.
    get enabled() { return enabled; },
    get currentMode() { return scene; },
    get state() { return ctx ? ctx.state : 'locked'; }
  };
  document.addEventListener('visibilitychange', () => {
    if (ctx && document.hidden) safe(() => { music.gain.setTargetAtTime(0, ctx.currentTime, .04); });
    else if (ctx) safe(() => {
      next = ctx.currentTime + .05;
      music.gain.setTargetAtTime(playing() ? (scene === 'menu' ? .28 : .36) : 0, ctx.currentTime, .1);
    });
  });
})();
