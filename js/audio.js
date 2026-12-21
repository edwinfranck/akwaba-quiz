/* Sons : Web Audio + échantillons Kenney (CC0). Adapté du moteur sonore de HOMIES.
   Le contexte audio démarre au premier geste de l'utilisateur. */

const Sfx = (() => {
  const NAMES = ['confirmation_001', 'confirmation_002', 'confirmation_003', 'confirmation_004', 'error_006', 'error_008',
    'select_002', 'select_005', 'k_coin', 'maximize_006', 'minimize_006', 'open_002', 'glass_001', 'glass_002', 'glass_005',
    'drop_002', 'bong_001', 'k_impact', 'k_break', 'k_land', 'tick_001', 'tick_002', 'pluck_001', 'pluck_002', 'switch_002', 'scratch_002'];
  let ctx = null, bus = null, revIn = null, enabled = true;
  const buf = {};

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 4;
    const master = ctx.createGain(); master.gain.value = 0.85;
    comp.connect(master); master.connect(ctx.destination);
    bus = comp;
    // réverbération synthétique : réponse impulsionnelle de bruit qui décroît
    const len = Math.floor(ctx.sampleRate * 1.8);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    const conv = ctx.createConvolver(); conv.buffer = ir;
    revIn = ctx.createGain(); revIn.gain.value = 0.32;
    revIn.connect(conv); conv.connect(comp);
    NAMES.forEach((n) => {
      fetch('snd/' + n + '.mp3').then((r) => r.arrayBuffer())
        .then((b) => new Promise((ok, ko) => ctx.decodeAudioData(b, ok, ko)))
        .then((d) => { buf[n] = d; }).catch(() => {});
    });
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach((ev) => window.addEventListener(ev, init, { passive: true }));

  function sp(n, { rate = 1, gain = 1, at = 0, rev = 0 } = {}) {
    if (!enabled || !ctx || !buf[n]) return;
    const s = ctx.createBufferSource(); s.buffer = buf[n]; s.playbackRate.value = rate;
    const g = ctx.createGain(); g.gain.value = gain;
    s.connect(g); g.connect(bus);
    if (rev) { const r = ctx.createGain(); r.gain.value = rev; g.connect(r); r.connect(revIn); }
    s.start(ctx.currentTime + at);
  }

  function noise(dur) {
    const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource(); s.buffer = b; return s;
  }
  function whoosh(at = 0, gain = 0.22) {
    if (!enabled || !ctx) return;
    const t = ctx.currentTime + at, s = noise(0.45), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(380, t); f.frequency.exponentialRampToValueAtTime(2600, t + 0.35);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    s.connect(f); f.connect(g); g.connect(bus); s.start(t); s.stop(t + 0.45);
  }
  function thud(freq = 110, at = 0, gain = 0.5) {
    if (!enabled || !ctx) return;
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq / 2.2, t + 0.25);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.32);
  }
  function roar(at = 0, gain = 0.18) {
    if (!enabled || !ctx) return;
    const t = ctx.currentTime + at, s = noise(0.8), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'lowpass'; f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(900, t + 0.25); f.frequency.linearRampToValueAtTime(250, t + 0.75);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.78);
    s.connect(f); f.connect(g); g.connect(bus); s.start(t); s.stop(t + 0.8);
  }
  function sweep(f1, f2, dur, type, gain, at = 0) {
    if (!enabled || !ctx) return;
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.03);
  }
  function arp(rates, step = 0.07, gain = 0.5, name = 'pluck_001') {
    rates.forEach((r, i) => sp(name, { rate: r, gain, at: i * step, rev: 0.3 }));
  }

  return {
    get enabled() { return enabled; },
    set enabled(v) { enabled = !!v; },
    unlock: init,
    tap() { sp('select_002', { gain: 0.55 }); },
    soft() { sp('tick_002', { gain: 0.5 }); },
    correct() { sp('confirmation_002', { gain: 0.9, rev: 0.25 }); sp('glass_002', { rate: 1.25, gain: 0.35, at: 0.05, rev: 0.4 }); },
    wrong() { sp('error_006', { gain: 0.8 }); thud(110); },
    streak(n) {
      sp('confirmation_003', { rate: 1 + Math.min(n, 14) * 0.065, gain: 0.5, at: 0.12 });
      whoosh(0.08);
      if (n >= 3) roar(0.1, 0.12 + Math.min(n, 10) * 0.012);
      if ([3, 5, 7, 10, 15].includes(n)) { arp([1, 1.26, 1.5, 2], 0.07, 0.45); sp('glass_005', { gain: 0.5, at: 0.3, rev: 0.5 }); }
    },
    brk() { sp('k_break', { gain: 0.7 }); sp('minimize_006', { gain: 0.5, at: 0.05 }); },
    fanfare() { arp([1, 1.26, 1.5, 2, 2.52], 0.09, 0.5, 'pluck_002'); sp('confirmation_004', { gain: 0.7, at: 0.35, rev: 0.3 }); sp('glass_005', { gain: 0.6, at: 0.5, rev: 0.6 }); },
    slam() { sp('k_impact', { gain: 0.8 }); thud(80, 0, 0.6); },
    card() { sp('scratch_002', { gain: 0.6 }); sp('open_002', { gain: 0.7, at: 0.05 }); },
    shimmer() { sp('glass_001', { gain: 0.5, rev: 0.5 }); sp('glass_005', { gain: 0.5, at: 0.12, rev: 0.6 }); },
    lose() { sp('error_008', { gain: 0.7 }); sp('minimize_006', { gain: 0.5, at: 0.2 }); },
    pop() { sp('drop_002', { rate: 1.3, gain: 0.6 }); },
    coin() { sp('k_coin', { gain: 0.6 }); },
    tick() { sp('tick_002', { gain: 0.35, rate: 1.4 }); },
    tock() { sp('tick_002', { gain: 0.8, rate: 0.75 }); thud(70, 0, 0.35); },
    note(i) { sp('pluck_002', { gain: 0.6, rate: 1 + i * 0.26 }); },
    stamp() { sp('k_land', { gain: 0.8 }); thud(90, 0, 0.4); },
    chestTap(i) { sp('k_impact', { gain: 0.35, rate: 1 + i * 0.12 }); sp('tick_001', { gain: 0.5, rate: 1 + i * 0.2 }); },
    whoosh() { whoosh(0, 0.18); },
    zap() { sweep(1400, 200, 0.14, 'sawtooth', 0.08); sweep(900, 150, 0.12, 'square', 0.05, 0.04); sp('k_impact', { gain: 0.5 }); },
    levelUp() { arp([1, 1.26, 1.5, 2], 0.08, 0.5); sp('maximize_006', { gain: 0.6, at: 0.3 }); },
  };
})();
