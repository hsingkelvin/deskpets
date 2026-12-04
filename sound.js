// DeskPets — 動物叫聲
// 預設用 Web Audio 即時合成（不需要任何音檔）。
// 想換成真實錄音：把音檔放進 sounds/，檔名 <動物>-<情境>.mp3（或 .wav / .ogg），程式會優先使用。
//   情境：call（出場、打招呼）、happy（被摸）、play（玩）、sleep（睡覺時偶爾）
//   例如 sounds/cat-happy.mp3、sounds/shiba-call.wav
(() => {
  'use strict';
  let ac = null, master = null;
  let enabled = true, volume = 0.5;
  const lastPlay = {};          // 節流：同一隻不要一直叫

  function ctx() {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain();
      master.connect(ac.destination);
    }
    if (ac.state === 'suspended') ac.resume();
    master.gain.value = volume;
    return ac;
  }

  // ───────────── 自訂音檔（有就用） ─────────────
  const EVENTS = ['call', 'happy', 'play', 'sleep'];
  const files = {};             // 'cat-happy' → HTMLAudioElement（確定能播的才會放進來）
  function probeFiles(ids, list) {
    const byName = {};
    for (const f of list || []) if (!byName[f.name]) byName[f.name] = f.url;
    for (const id of ids) for (const ev of EVENTS) for (const ext of ['mp3', 'wav', 'ogg', 'm4a']) {
      const url = byName[`${id}-${ev}.${ext}`];
      if (!url) continue;
      const a = new Audio();
      a.preload = 'auto';
      a.addEventListener('canplaythrough', () => { if (!files[`${id}-${ev}`]) files[`${id}-${ev}`] = a; }, { once: true });
      a.src = url;
    }
  }

  // ───────────── 合成小工具 ─────────────
  function env(g, t, a, peak, d, sustain = 0) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, sustain), t + a + d);
  }
  function noiseBuf(c, sec) {
    const b = c.createBuffer(1, Math.ceil(c.sampleRate * sec), c.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  // 聲帶（鋸齒波）→ 兩個共振峰（母音）→ 音量包絡
  function voice(c, out, t, { dur, f0, f1, f2, q = 6, gain = 0.5, vib = 0, type = 'sawtooth', att = 0.04 }) {
    const o = c.createOscillator(); o.type = type;
    f0.forEach(([v, at], i) => (i === 0 ? o.frequency.setValueAtTime(v, t + at * dur) : o.frequency.linearRampToValueAtTime(v, t + at * dur)));
    if (vib) {
      const lfo = c.createOscillator(), lg = c.createGain();
      lfo.frequency.value = 6; lg.gain.value = vib; lfo.connect(lg); lg.connect(o.frequency);
      lfo.start(t); lfo.stop(t + dur + 0.05);
    }
    const g = c.createGain();
    const mix = c.createGain(); mix.gain.value = 1;
    for (const [fs, w] of [[f1, 1], [f2, 0.6]]) {
      if (!fs) continue;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = q;
      fs.forEach(([v, at], i) => (i === 0 ? bp.frequency.setValueAtTime(v, t + at * dur) : bp.frequency.linearRampToValueAtTime(v, t + at * dur)));
      const wg = c.createGain(); wg.gain.value = w;
      o.connect(bp); bp.connect(wg); wg.connect(mix);
    }
    mix.connect(g); g.connect(out);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + att);
    g.gain.setValueAtTime(gain, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function chirp(c, out, t, { from, to, dur, gain = 0.25, type = 'sine' }) {
    const o = c.createOscillator(), g = c.createGain(); o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + dur);
    env(g, t, 0.008, gain, dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(c, out, t, { dur, freq, q = 1, gain = 0.3, type = 'bandpass', att = 0.01 }) {
    const s = c.createBufferSource(); s.buffer = noiseBuf(c, dur + 0.1);
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); env(g, t, att, gain, dur);
    s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + dur + 0.1);
  }
  // 呼嚕：低頻嗡聲，每秒約 25 下的起伏
  function purr(c, out, t, dur, gain = 0.35) {
    const s = c.createBufferSource(); s.buffer = noiseBuf(c, dur + 0.1);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
    const am = c.createGain(); am.gain.value = 0;
    const lfo = c.createOscillator(); lfo.frequency.value = 24;
    const lg = c.createGain(); lg.gain.value = 0.5;
    const off = c.createConstantSource ? c.createConstantSource() : null;
    lfo.connect(lg); lg.connect(am.gain);
    if (off) { off.offset.value = 0.5; off.connect(am.gain); off.start(t); off.stop(t + dur + 0.1); }
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.25);
    g.gain.setValueAtTime(gain, t + dur - 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(lp); lp.connect(am); am.connect(g); g.connect(out);
    s.start(t); lfo.start(t); s.stop(t + dur + 0.1); lfo.stop(t + dur + 0.1);
  }

  // ───────────── 每種動物的聲音 ─────────────
  const r = (a, b) => a + Math.random() * (b - a);
  const VOICES = {
    cat: {
      // 喵：音高上揚再下降，母音 i → a → o
      call: (c, o, t) => { const p = r(0.9, 1.15), d = r(0.55, 0.75);
        voice(c, o, t, { dur: d, f0: [[520 * p, 0], [780 * p, 0.35], [470 * p, 1]], f1: [[900, 0], [1300, 0.4], [700, 1]], f2: [[2600, 0], [1900, 0.5], [1100, 1]], vib: 12, gain: 0.45 }); },
      happy: (c, o, t) => { purr(c, o, t, 1.6, 0.4); voice(c, o, t + 0.1, { dur: 0.32, f0: [[620, 0], [720, 0.5], [600, 1]], f1: [[1000, 0], [1200, 1]], f2: [[2400, 0], [2000, 1]], gain: 0.25 }); },
      play: (c, o, t) => { voice(c, o, t, { dur: 0.16, f0: [[700, 0], [900, 1]], f1: [[1200, 0], [1400, 1]], f2: [[2600, 0], [2400, 1]], gain: 0.3 });
        voice(c, o, t + 0.2, { dur: 0.14, f0: [[750, 0], [950, 1]], f1: [[1200, 0], [1400, 1]], f2: [[2600, 0], [2400, 1]], gain: 0.25 }); },
      sleep: (c, o, t) => purr(c, o, t, 2.2, 0.18),
    },
    shiba: {
      // 汪：短促、有雜音的吠叫
      call: (c, o, t) => { for (const k of [0, 0.28]) { voice(c, o, t + k, { dur: 0.18, f0: [[380, 0], [300, 1]], f1: [[700, 0], [550, 1]], f2: [[1600, 0], [1300, 1]], q: 4, gain: 0.55, att: 0.01 });
        noise(c, o, t + k, { dur: 0.12, freq: 1200, q: 1.2, gain: 0.18 }); } },
      happy: (c, o, t) => { voice(c, o, t, { dur: 0.5, f0: [[700, 0], [1100, 0.5], [800, 1]], f1: [[1100, 0], [1400, 1]], f2: [[2500, 0], [2200, 1]], type: 'triangle', gain: 0.25, vib: 20 }); },
      play: (c, o, t) => { voice(c, o, t, { dur: 0.14, f0: [[480, 0], [360, 1]], f1: [[800, 0], [600, 1]], f2: [[1700, 0], [1400, 1]], q: 4, gain: 0.5, att: 0.01 });
        noise(c, o, t, { dur: 0.1, freq: 1400, gain: 0.15 }); },
      sleep: (c, o, t) => noise(c, o, t, { dur: 1.2, freq: 300, q: 0.7, gain: 0.08, type: 'lowpass', att: 0.4 }),
    },
    fox: {
      // 狐狸：高而尖的短叫
      call: (c, o, t) => { for (const k of [0, 0.22, 0.44]) voice(c, o, t + k, { dur: 0.17, f0: [[900, 0], [1350, 0.4], [800, 1]], f1: [[1500, 0], [1800, 1]], f2: [[3000, 0], [2600, 1]], q: 5, gain: 0.35, att: 0.01 }); },
      happy: (c, o, t) => { voice(c, o, t, { dur: 0.45, f0: [[800, 0], [1100, 0.5], [700, 1]], f1: [[1300, 0], [1500, 1]], f2: [[2800, 0], [2400, 1]], type: 'triangle', gain: 0.25, vib: 25 }); },
      play: (c, o, t) => voice(c, o, t, { dur: 0.2, f0: [[1000, 0], [1500, 0.5], [900, 1]], f1: [[1600, 0], [1900, 1]], f2: [[3100, 0], [2700, 1]], q: 5, gain: 0.3, att: 0.01 }),
      sleep: (c, o, t) => noise(c, o, t, { dur: 1.1, freq: 400, q: 0.7, gain: 0.06, type: 'lowpass', att: 0.4 }),
    },
    rabbit: {
      // 兔子很安靜：跺腳聲 + 嗅嗅
      call: (c, o, t) => { chirp(c, o, t, { from: 140, to: 50, dur: 0.18, gain: 0.6 }); for (let i = 0; i < 4; i++) noise(c, o, t + 0.3 + i * 0.09, { dur: 0.05, freq: 3500, q: 2, gain: 0.08 }); },
      happy: (c, o, t) => { for (let i = 0; i < 5; i++) noise(c, o, t + i * 0.08, { dur: 0.05, freq: 3800, q: 2, gain: 0.08 }); chirp(c, o, t + 0.45, { from: 1600, to: 2200, dur: 0.08, gain: 0.06 }); },
      play: (c, o, t) => { chirp(c, o, t, { from: 150, to: 50, dur: 0.16, gain: 0.55 }); chirp(c, o, t + 0.2, { from: 150, to: 50, dur: 0.16, gain: 0.4 }); },
      sleep: (c, o, t) => { for (let i = 0; i < 3; i++) noise(c, o, t + i * 0.1, { dur: 0.05, freq: 3500, q: 2, gain: 0.04 }); },
    },
    penguin: {
      // 企鵝：一連串「嘎、嘎」的鳴叫
      call: (c, o, t) => { const n = 4 + Math.floor(Math.random() * 3);
        for (let i = 0; i < n; i++) voice(c, o, t + i * 0.17, { dur: 0.15, f0: [[260 + i * 15, 0], [310 + i * 15, 0.5], [250, 1]], f1: [[650, 0], [800, 1]], f2: [[1500, 0], [1300, 1]], type: 'square', q: 4, gain: 0.25, att: 0.01 }); },
      happy: (c, o, t) => { for (let i = 0; i < 2; i++) voice(c, o, t + i * 0.18, { dur: 0.15, f0: [[330, 0], [400, 0.5], [320, 1]], f1: [[700, 0], [850, 1]], f2: [[1600, 0], [1400, 1]], type: 'square', q: 4, gain: 0.22, att: 0.01 }); },
      play: (c, o, t) => voice(c, o, t, { dur: 0.35, f0: [[300, 0], [420, 0.6], [280, 1]], f1: [[700, 0], [900, 1]], f2: [[1600, 0], [1400, 1]], type: 'square', q: 4, gain: 0.22 }),
      sleep: (c, o, t) => noise(c, o, t, { dur: 1, freq: 350, q: 0.7, gain: 0.05, type: 'lowpass', att: 0.4 }),
    },
    parrot: {
      // 鸚鵡：口哨、啾啾聲
      call: (c, o, t) => { chirp(c, o, t, { from: 1800, to: 3200, dur: 0.12, gain: 0.25 }); chirp(c, o, t + 0.16, { from: 3200, to: 2000, dur: 0.18, gain: 0.22 });
        chirp(c, o, t + 0.45, { from: 2200, to: 3600, dur: 0.1, gain: 0.2 }); chirp(c, o, t + 0.58, { from: 2600, to: 3400, dur: 0.08, gain: 0.18 }); },
      happy: (c, o, t) => { for (let i = 0; i < 4; i++) chirp(c, o, t + i * 0.1, { from: r(2400, 3000), to: r(3200, 4000), dur: 0.06, gain: 0.18 }); },
      play: (c, o, t) => { voice(c, o, t, { dur: 0.3, f0: [[900, 0], [1300, 0.4], [800, 1]], f1: [[1800, 0], [2400, 1]], f2: [[3200, 0], [2800, 1]], q: 3, gain: 0.25, att: 0.01 });
        noise(c, o, t, { dur: 0.25, freq: 2500, q: 1.5, gain: 0.1 }); },
      sleep: (c, o, t) => chirp(c, o, t, { from: 2000, to: 1600, dur: 0.15, gain: 0.05 }),
    },
  };

  // 合成音經過共振濾波後音量不一，這裡補回來，讓每種動物聽起來差不多大聲
  const MAKEUP = { cat: 3.2, shiba: 1.9, fox: 2.8, rabbit: 1.3, penguin: 3.2, parrot: 2.4 };

  function play(species, event, opts = {}) {
    if (!enabled || volume <= 0) return false;
    const key = `${species}-${event}`;
    const now = performance.now();
    const gap = opts.force ? 0 : (event === 'sleep' ? 8000 : 2500);
    if (lastPlay[opts.id || key] && now - lastPlay[opts.id || key] < gap) return false;
    lastPlay[opts.id || key] = now;
    const pan = opts.pan || 0;
    const f = files[key];
    if (f) {
      const a = f.cloneNode(); a.volume = Math.min(1, volume * (event === 'sleep' ? 0.4 : 1)); a.play().catch(() => {});
      return true;
    }
    const v = VOICES[species] && VOICES[species][event];
    if (!v) return false;
    const c = ctx();
    let out = c.createGain();
    out.gain.value = (MAKEUP[species] || 1) * (event === 'sleep' ? 0.6 : 1);
    if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); out.connect(p); p.connect(master); }
    else out.connect(master);
    v(c, out, c.currentTime + 0.02);
    return true;
  }

  window.DeskSound = {
    play,
    setEnabled(v) { enabled = !!v; },
    setVolume(v) { volume = Math.max(0, Math.min(1, v)); if (master) master.gain.value = volume; },
    probeFiles,
    VOICES,
    MAKEUP,
  };
})();
