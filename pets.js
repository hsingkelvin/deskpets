// DeskPets — 畫面端引擎：播放 120 fps 動作片段、行為 AI、自動出場、拖曳互動
(() => {
  'use strict';
  const SPRITES = window.SPRITES;
  const IDS = Object.keys(SPRITES);
  const MAX_PETS = 24;
  const SIZES = { S: 0.42, M: 0.56, L: 0.75 };     // 相對於原始素材（320px）的大小，再乘上各動物的 size
  const GRAV = 1700;
  const FADE = 0.22;                                // 換動作時的淡入淡出秒數

  // ───────────── 畫布 ─────────────
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, DPR = 1;
  function resize() {
    DPR = window.devicePixelRatio || 1;
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  }
  window.addEventListener('resize', resize);
  resize();
  const scratch = document.createElement('canvas');
  const sx = scratch.getContext('2d');

  const ground = () => H - 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ───────────── 圖片：用到才載入，沒有這種動物了就釋放記憶體 ─────────────
  const images = {};
  function img(id) {
    if (!images[id]) { const im = new Image(); im.decoding = 'async'; im.src = SPRITES[id].file; images[id] = im; }
    return images[id];
  }
  const ready = (id) => { const im = images[id]; return im && im.complete && im.naturalWidth > 0; };
  let gcT = 0;
  function gcImages(dt) {
    gcT += dt;
    if (gcT < 30) return;
    gcT = 0;
    const live = new Set(pets.map((p) => p.species));
    for (const id of Object.keys(images)) if (!live.has(id)) { images[id].src = ''; delete images[id]; }
  }

  // ───────────── 與主程序的橋（在一般瀏覽器開也能預覽） ─────────────
  const bridge = window.desk || (() => {
    const h = {};
    window.addEventListener('mousemove', (e) => h.cursor && h.cursor({ x: e.clientX, y: e.clientY }));
    return { on: (c, f) => { h[c] = f; }, setIgnore() {}, petMenu(id) { const p = pets.find((q) => q.id === id); if (p) removePet(p); }, ready() {} };
  })();

  // ───────────── 設定（由主程序／控制面板送來） ─────────────
  let mode = 'free';                  // free = 自由活動（偶爾理你） / follow = 黏人（跟著滑鼠）
  let sizeKey = 'M';
  let look = 'silhouette';
  let enabled = IDS.slice();
  let spawnEvery = 120, maxPets = 6, spawnT = 0;
  const Sound = window.DeskSound;
  const say = (p, ev, force) => Sound && Sound.play(p.species, ev, { id: p.id + ev, pan: (p.x / Math.max(1, W)) * 1.6 - 0.8, force });

  let cursor = { x: -999, y: -999 }, cursorStill = 99, lastCursor = { x: 0, y: 0 };
  const pets = [];
  let uid = 0;

  // ───────────── 播放 ─────────────
  function frameAt(sp, clip, t) {
    const n = clip.frames.length;
    const raw = Math.floor(t * sp.fps);
    if (clip.mode === 'loop') return { idx: clip.frames[raw % n], done: false };
    return { idx: clip.frames[Math.min(raw, n - 1)], done: raw >= n };
  }

  class Pet {
    constructor(species, color) {
      this.id = ++uid;
      this.species = species;
      this.sp = SPRITES[species];
      img(species);
      const pal = this.sp.palette.length ? this.sp.palette : ['#a68d6f'];
      this.color = color && pal.includes(color) ? color : pick(pal);
      this.x = rand(100, Math.max(101, W - 100));
      this.y = ground();
      this.vx = 0; this.z = 0; this.vz = 0; this.avx = 0;
      this.hover = 0;
      this.dir = Math.random() < 0.5 ? 1 : -1;
      this.state = 'idle'; this.timer = rand(1, 3); this.rest = 0; this.cool = rand(2, 5);
      this.curious = 0;
      this.targetX = this.x;
      this.clipName = 'idle'; this.t = Math.random() * 2; this.queue = null;
      this.prev = null;
      this.lastIdx = this.clip.frames[0]; this.lastFlip = this.dir;
      this.swing = 0; this.swingV = 0;
      this.zT = 0; this.fx = [];
    }
    get clip() { return this.sp.clips[this.clipName] || this.sp.clips.idle; }
    get scale() { return SIZES[sizeKey] * this.sp.size; }
    get k() { return this.scale / this.sp.res; }
    get bodyH() { return this.sp.ay * this.k * 0.75; }
    // 畫面要不要左右翻：方向 × 這段影片本身的面向
    get flip() { const f = this.clip.face; return f === 0 ? 1 : this.dir * (f || 1); }
    has(name) { return !!this.sp.clips[name]; }
    play(name, force) {
      if (!this.has(name)) name = 'idle';
      if (name === this.clipName && !force) return;
      this.prev = { idx: this.lastIdx, flip: this.lastFlip, a: 1 };
      this.clipName = name; this.t = 0;
    }
    emote(type) {
      const top = -this.sp.ay * this.k * 0.9;
      if (type === 'heart') {
        for (let i = 0; i < 3; i++) this.fx.push({ type: 'heart', x: rand(-14, 14), y: top, vx: rand(-20, 20), vy: rand(35, 60), t: -i * 0.12, life: 1.3 });
      } else this.fx.push({ type: 'text', ch: type, x: this.dir * 20, y: top - 8, vx: 0, vy: 16, t: 0, life: 0.9 });
    }
  }

  // 狀態 → 片段（趴下 / 起身會自然過渡）
  const LYING = ['liedown', 'lie', 'getup'];
  const runClip = (p) => (p.has(p.sp.run) ? p.sp.run : 'walk');
  function wantClip(p, state) {
    const lying = p.clipName === 'liedown' || p.clipName === 'lie';
    if (state === 'lie' || state === 'sleep') {
      if (!lying && p.clipName !== 'getup') p.play('liedown');
      return;
    }
    if (lying) { p.play('getup'); p.queue = state; return; }
    if (p.clipName === 'getup') { p.queue = state; return; }
    if (p.clip.mode === 'once' && !frameAt(p.sp, p.clip, p.t).done && !['walk', 'run'].includes(state)) return;
    switch (state) {
      case 'walk': p.play('walk'); break;
      case 'run': p.play(runClip(p)); break;
      case 'sit': p.play(p.has('sit') ? 'sit' : 'idle'); break;
      case 'play': p.play(p.sp.play); break;
      default: p.play('idle');
    }
  }
  function doAction(p, name) {
    if (!p.has(name) || LYING.includes(p.clipName)) return;
    p.play(name, true);
  }

  function addPet(id, color) {
    if (id === 'random' || !SPRITES[id]) id = pick(enabled.length ? enabled : IDS);
    if (pets.length >= MAX_PETS) return null;
    const p = new Pet(id, color);
    pets.push(p);
    save();
    return p;
  }
  // 從螢幕左右邊緣走進來（鸚鵡從上方飛進來）
  function enter(id) {
    const p = addPet(id);
    if (!p) return;
    const side = Math.random() < 0.5 ? -1 : 1;
    p.x = side < 0 ? -p.sp.ax * p.k : W + p.sp.ax * p.k;
    p.dir = -side;
    p.entering = { x: clamp(W / 2 + rand(-0.38, 0.38) * W, 100, W - 100) };
    p.state = 'walk'; p.clipName = 'walk'; p.t = 0; p.prev = null;
    if (p.sp.flies) p.hover = -H * 0.4;
    p.calledIn = false;
  }
  function removePet(p) {
    const i = pets.indexOf(p);
    if (i >= 0) pets.splice(i, 1);
    if (dragging === p) { dragging = null; down = null; }
    save(); updateHover();
  }
  function petIt(p) {
    p.emote('heart'); p.rest = 0;
    say(p, 'happy', true);
    if (p.state === 'lie' || p.state === 'sleep') { p.state = 'sit'; return; }
    doAction(p, pick(p.sp.fun.concat([p.sp.play])));
  }
  function sleepIt(p) { p.state = 'sleep'; p.timer = rand(20, 40); p.forceSleep = 15; }

  function save() {
    try { localStorage.setItem('deskpets.v5', JSON.stringify(pets.map((p) => ({ s: p.species, c: p.color })))); } catch (_) {}
  }
  function load() { try { return JSON.parse(localStorage.getItem('deskpets.v5') || 'null'); } catch (_) { return null; } }

  // ───────────── 行為 ─────────────
  function steer(p, want, dt, accel) {
    const d = want - p.vx, m = Math.min(Math.abs(d), accel * dt);
    p.vx += Math.sign(d) * m;
  }
  function faceTo(p, x) {
    const t = Math.max(30, p.bodyH * 0.6);
    if ((x - p.x) * p.dir < -t) p.dir = -p.dir;
  }
  // 片段速度（原尺寸 px/s）× 桌面縮放 → 腳步跟移動速度對得上
  const clipSpeed = (p, name) => ((p.sp.clips[name] && p.sp.clips[name].speed) || 0) * p.scale;

  function update(p, dt, i, n) {
    for (const f of p.fx) { f.t += dt; if (f.t > 0) { f.x += f.vx * dt; f.y -= f.vy * dt; } }
    p.fx = p.fx.filter((f) => f.t < f.life);
    if (p.prev) { p.prev.a -= dt / FADE; if (p.prev.a <= 0) p.prev = null; }
    p.t += dt;

    const fr = frameAt(p.sp, p.clip, p.t);
    if (fr.done) {
      p.play(p.clip.next || 'idle');
      if (p.clipName !== 'lie' && p.queue) { wantClip(p, p.queue); p.queue = null; }
    }

    if (p === dragging) {
      p.swingV += (-40 * p.swing - 3 * p.swingV + (p.dragVx || 0) * 0.02) * dt;
      p.swing += p.swingV * dt;
      p.vx = 0;
    } else if (p.z < 0 || p.vz < 0) {
      p.vz += GRAV * dt; p.z += p.vz * dt; p.x += p.avx * dt;
      if (p.z >= 0) { p.z = 0; p.vz = 0; p.vx = p.avx * 0.3; p.avx = 0; if (p.has('land')) p.play('land', true); }
      p.swing *= 0.9;
    } else {
      p.swing *= 0.85;
      p.cool -= dt;
      if (p.entering) enterAI(p, dt);
      else if (mode === 'follow') followAI(p, dt, i, n);
      else freeAI(p, dt);
      // 一次性的撲／跳片段自帶前進速度
      if (p.clip.mode === 'once' && p.clip.speed) p.vx = p.dir * clipSpeed(p, p.clipName);
      p.x += p.vx * dt;
    }
    if (p !== dragging) { if (!p.entering) p.x = clamp(p.x, 40, W - 40); p.y = ground(); }

    if (p.sp.flies && p !== dragging) {
      const flying = p.clipName === 'walk' || p.entering;
      p.hover += ((flying ? -70 - Math.sin(p.t * 2.4) * 8 : 0) - p.hover) * Math.min(1, dt * 2.5);
    }
    if (p.state === 'sleep') {
      p.zT -= dt;
      if (p.zT <= 0) { if (Math.random() < 0.15) say(p, 'sleep'); p.zT = 1.6; p.fx.push({ type: 'z', x: p.dir * p.bodyH * 0.6, y: -p.bodyH * 0.7, vx: p.dir * 8, vy: 16, t: 0, life: 2.4 }); }
    }
  }

  function walkTo(p, tx, dt, run) {
    const dx = tx - p.x, adx = Math.abs(dx);
    const clip = run ? runClip(p) : 'walk';
    const vmax = clipSpeed(p, clip);
    steer(p, Math.sign(dx) * Math.min(vmax, adx * 1.5 + 6), dt, vmax * 3);
    if (Math.abs(p.vx) > 6) p.dir = p.vx > 0 ? 1 : -1;
    wantClip(p, run ? 'run' : 'walk');
    return adx;
  }

  function enterAI(p, dt) {
    if (!p.calledIn && p.x > 0 && p.x < W) { p.calledIn = true; say(p, 'call', true); }
    if (walkTo(p, p.entering.x, dt, false) < 6) { p.entering = null; p.vx = 0; p.state = 'idle'; p.timer = rand(1.5, 3); }
  }

  // 游標附近有動靜時的反應（兩種模式共用）
  function playWithCursor(p, dt) {
    const h = ground() - cursor.y, cx = Math.abs(cursor.x - p.x), bodyH = p.bodyH;
    const moving = cursorStill < 0.5;
    if (!moving || p.cool > 0 || p.state === 'lie' || p.state === 'sleep') return false;
    if (h > bodyH * 0.3 && h < bodyH * 4 && cx < bodyH * 2.5) {
      steer(p, 0, dt, 800); faceTo(p, cursor.x);
      say(p, 'play');
      if (p.sp.play === 'swat' && h < bodyH * 2.2) { p.state = 'play'; p.playT = rand(1.5, 3); }
      else { doAction(p, h > bodyH * 1.6 ? p.sp.jump : p.sp.play); p.cool = rand(3, 6); }
      return true;
    }
    return false;
  }

  // 自由活動：自己散步、坐、趴、睡、做小動作；游標在附近動時，偶爾好奇過來看看
  function freeAI(p, dt) {
    const near = Math.hypot(cursor.x - p.x, ground() - cursor.y) < Math.max(260, p.bodyH * 6);
    const moving = cursorStill < 0.5;
    if (p.state === 'play') {
      steer(p, 0, dt, 800); faceTo(p, cursor.x);
      p.playT -= dt;
      if (p.playT <= 0 || !moving) { p.state = 'sit'; p.timer = rand(2, 4); p.cool = rand(2, 4); }
      wantClip(p, 'play');
      return;
    }
    if (p.curious > 0) {
      p.curious -= dt;
      if (playWithCursor(p, dt)) return;
      const tx = cursor.x - Math.sign(cursor.x - p.x) * p.bodyH * 1.2;
      if (Math.abs(tx - p.x) > 30 && Math.abs(tx - p.x) < 500) { walkTo(p, tx, dt, false); p.state = 'walk'; }
      else { steer(p, 0, dt, 500); faceTo(p, cursor.x); p.state = 'sit'; wantClip(p, 'sit'); }
      if (p.curious <= 0) { p.state = 'idle'; p.timer = rand(1, 3); }
      return;
    }
    if (p.state === 'sleep') {
      steer(p, 0, dt, 600);
      p.timer -= dt; p.forceSleep = (p.forceSleep || 0) - dt;
      if (p.timer <= 0 || (p.forceSleep <= 0 && near && moving && Math.random() < dt * 0.3)) { p.state = 'sit'; p.timer = rand(2, 4); say(p, 'call'); p.emote('!'); }
      wantClip(p, 'sleep');
      return;
    }
    // 好奇：游標在附近動，有一定機率過來
    if (near && moving && p.cool <= 0 && Math.random() < dt * (p.state === 'lie' ? 0.15 : 0.5)) {
      p.curious = rand(4, 8); p.cool = rand(8, 16); faceTo(p, cursor.x);
      return;
    }
    switch (p.state) {
      case 'walk':
      case 'run':
        if (walkTo(p, p.targetX, dt, p.state === 'run') < 5) { p.vx = 0; p.state = 'idle'; p.timer = rand(1.5, 4); }
        break;
      default:
        steer(p, 0, dt, 500);
        p.timer -= dt;
        if (p.timer <= 0) pickNext(p);
        wantClip(p, p.state);
    }
  }
  function pickNext(p) {
    const r = Math.random();
    if (r < 0.36) {
      p.targetX = clamp(p.x + rand(-500, 500), 80, W - 80);
      p.state = p.has(p.sp.run) && p.sp.run !== 'walk' && Math.random() < 0.2 ? 'run' : 'walk';
    } else if (r < 0.5) { p.state = 'idle'; p.timer = rand(3, 6); }
    else if (r < 0.66) { p.state = 'sit'; p.timer = rand(6, 14); }
    else if (r < 0.8) { p.state = 'lie'; p.timer = rand(10, 20); }
    else if (r < 0.88) { p.state = 'sleep'; p.timer = rand(20, 45); }
    else { p.state = 'idle'; p.timer = rand(2, 3); doAction(p, pick(p.sp.fun)); }
  }

  // 黏人模式：跟著游標，到了坐下看你；游標在頭上動就玩；游標不動就趴下睡覺
  function followAI(p, dt, i, n) {
    const gap = Math.max(70, p.sp.fw * p.k * 0.55);
    const tx = cursor.x + (i - (n - 1) / 2) * gap;
    const dx = tx - p.x, adx = Math.abs(dx);
    const moving = cursorStill < 0.5;
    if (p.state === 'sleep') {
      steer(p, 0, dt, 800);
      p.forceSleep = (p.forceSleep || 0) - dt;
      if (p.forceSleep <= 0 && moving) { p.state = 'sit'; p.rest = 0; p.emote('!'); say(p, 'call'); }
      wantClip(p, 'sleep');
      return;
    }
    if (p.state === 'play') {
      p.playT -= dt; steer(p, 0, dt, 800);
      if (p.playT <= 0 || !moving) { p.state = 'sit'; p.cool = rand(1, 2); }
      wantClip(p, 'play');
      return;
    }
    const resting = ['sit', 'lie', 'idle'].includes(p.state);
    if (adx > (resting ? 90 : 16)) {
      const run = adx > 360 && p.has(p.sp.run) && clipSpeed(p, p.sp.run) > clipSpeed(p, 'walk');
      walkTo(p, tx, dt, run);
      p.state = run ? 'run' : 'walk'; p.rest = 0;
      return;
    }
    steer(p, 0, dt, 500);
    if (Math.abs(p.vx) > 20) return;
    if (p.state === 'walk' || p.state === 'run') { p.state = 'sit'; p.rest = 0; }
    faceTo(p, cursor.x);
    if (playWithCursor(p, dt)) return;
    p.rest += dt;
    if (p.state === 'idle' && p.rest > 1.5) p.state = 'sit';
    if (p.state === 'sit' && p.rest > 10 && !moving) p.state = 'lie';
    if (p.state === 'lie' && p.rest > 25 && cursorStill > 12) p.state = 'sleep';
    wantClip(p, p.state);
  }

  // ───────────── 繪製 ─────────────
  function drawCell(p, idx, flip, alpha) {
    const sp = p.sp, im = images[p.species];
    const col = idx % sp.cols, row = Math.floor(idx / sp.cols);
    const k = p.k;
    ctx.save();
    ctx.translate(p.x, p.y + p.z + p.hover);
    if (p.swing) { ctx.translate(0, -sp.ay * k); ctx.rotate(p.swing); ctx.translate(0, sp.ay * k); }
    ctx.scale(flip * k, k);
    ctx.globalAlpha = alpha * 0.96;
    if (look === 'silhouette') {
      if (scratch.width !== sp.fw || scratch.height !== sp.fh) { scratch.width = sp.fw; scratch.height = sp.fh; }
      sx.globalCompositeOperation = 'copy';
      sx.drawImage(im, col * sp.fw, row * sp.fh, sp.fw, sp.fh, 0, 0, sp.fw, sp.fh);
      sx.globalCompositeOperation = 'source-in';
      sx.fillStyle = p.color; sx.fillRect(0, 0, sp.fw, sp.fh);
      ctx.drawImage(scratch, -sp.ax, -sp.ay);
    } else {
      ctx.drawImage(im, col * sp.fw, row * sp.fh, sp.fw, sp.fh, -sp.ax, -sp.ay, sp.fw, sp.fh);
    }
    ctx.restore();
  }
  function drawPet(p) {
    if (!ready(p.species)) return;
    const idx = frameAt(p.sp, p.clip, p.t).idx;
    const flip = p.flip;
    if (p.lastFlip !== flip && !p.prev) p.prev = { idx: p.lastIdx, flip: p.lastFlip, a: 1 };
    p.lastIdx = idx; p.lastFlip = flip;
    if (p.prev) {
      const a = Math.max(0, p.prev.a);
      drawCell(p, p.prev.idx, p.prev.flip, a);
      drawCell(p, idx, flip, 1 - a * 0.6);
    } else drawCell(p, idx, flip, 1);
    drawFx(p);
  }
  function heartPath(x, y, s) {
    ctx.moveTo(x, y + s * 0.3);
    ctx.bezierCurveTo(x, y, x - s * 0.5, y, x - s * 0.5, y + s * 0.3);
    ctx.bezierCurveTo(x - s * 0.5, y + s * 0.6, x, y + s * 0.8, x, y + s);
    ctx.bezierCurveTo(x, y + s * 0.8, x + s * 0.5, y + s * 0.6, x + s * 0.5, y + s * 0.3);
    ctx.bezierCurveTo(x + s * 0.5, y, x, y, x, y + s * 0.3);
  }
  function drawFx(p) {
    for (const f of p.fx) {
      if (f.t < 0) continue;
      const x = p.x + f.x, y = p.y + p.z + p.hover + f.y;
      ctx.save(); ctx.globalAlpha = clamp(1 - f.t / f.life, 0, 1) * 0.85;
      if (f.type === 'heart') { ctx.beginPath(); heartPath(x, y, 12); ctx.fillStyle = '#d69a92'; ctx.fill(); }
      else {
        const isZ = f.type === 'z';
        ctx.font = `600 ${isZ ? Math.round(12 + f.t * 6) : 20}px -apple-system, "Segoe UI", sans-serif`;
        ctx.textAlign = 'center'; ctx.fillStyle = isZ ? '#9a958d' : '#8e6f57';
        ctx.fillText(isZ ? 'z' : f.ch, x, y);
      }
      ctx.restore();
    }
  }
  function render() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    const order = pets.slice().sort((a, b) => (a === dragging) - (b === dragging) || a.id - b.id);
    for (const p of order) drawPet(p);
  }

  // ───────────── 滑鼠互動 ─────────────
  let dragging = null, down = null, capturing = false;
  function box(p) {
    const k = p.k, sp = p.sp, fy = p.y + p.z + p.hover;
    return { x0: p.x - sp.ax * k * 0.75, x1: p.x + sp.ax * k * 0.75, y0: fy - sp.ay * k * 0.85, y1: fy + 4 };
  }
  function hit(x, y) {
    for (let i = pets.length - 1; i >= 0; i--) {
      const b = box(pets[i]);
      if (x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1) return pets[i];
    }
    return null;
  }
  function setCapture(on) {
    if (on === capturing) return;
    capturing = on;
    bridge.setIgnore(!on);
    document.body.style.cursor = on ? 'grab' : 'default';
  }
  function updateHover() { if (!dragging && !down) setCapture(!!hit(cursor.x, cursor.y)); }
  const track = [];
  function moveDrag(x, y) {
    if (!dragging) return;
    const lx = dragging.x;
    dragging.x = x;
    dragging.y = Math.min(ground(), y + down.offY);
    dragging.dragVx = (x - lx) * 60;
    track.push({ x: dragging.x, y: dragging.y, t: performance.now() });
    while (track.length > 6) track.shift();
  }
  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    const p = hit(e.clientX, e.clientY);
    if (!p) return;
    down = { p, x: e.clientX, y: e.clientY, moved: false, offY: 0 };
    track.length = 0;
  });
  window.addEventListener('mousemove', (e) => {
    if (!down) return;
    if (!down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) {
      down.moved = true; dragging = down.p; dragging.z = 0; dragging.vz = 0; dragging.avx = 0; dragging.entering = null;
      down.offY = dragging.sp.ay * dragging.k * 0.8;
      dragging.play(dragging.sp.jump, true); dragging.t = 0.1;
      document.body.style.cursor = 'grabbing';
    }
    moveDrag(e.clientX, e.clientY);
  });
  window.addEventListener('mouseup', () => {
    if (!down) return;
    const p = down.p;
    if (!down.moved) petIt(p);
    else if (dragging) {
      let vx = 0, vy = 0;
      if (track.length >= 2) {
        const a = track[0], b = track[track.length - 1], dt = Math.max(16, b.t - a.t) / 1000;
        vx = clamp((b.x - a.x) / dt, -900, 900); vy = clamp((b.y - a.y) / dt, -900, 600);
      }
      p.z = Math.min(-0.01, p.y - ground()); p.y = ground();
      p.vz = vy; p.avx = vx; p.state = 'sit'; p.timer = rand(2, 4); p.rest = 0;
    }
    dragging = null; down = null;
    updateHover();
  });
  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const p = hit(e.clientX, e.clientY);
    if (p) bridge.petMenu(p.id);
  });

  // ───────────── 主程序訊息 ─────────────
  let started = false;
  bridge.on('cursor', (c) => { cursor = c; if (dragging && down) moveDrag(c.x, c.y); else updateHover(); });
  bridge.on('add', (id) => enter(id));
  bridge.on('test-sound', (id) => Sound && Sound.play(id, pick(['call', 'happy', 'play']), { force: true }));
  bridge.on('settings', (st) => {
    if (!st) return;
    const newMode = st.mode === 'follow' ? 'follow' : 'free';
    if (newMode !== mode) { mode = newMode; for (const p of pets) if (p.state !== 'sleep') { p.state = 'idle'; p.timer = rand(0.5, 1.5); p.curious = 0; } }
    if (SIZES[st.size]) sizeKey = st.size;
    if (st.look === 'silhouette' || st.look === 'original') look = st.look;
    if (Array.isArray(st.enabled) && st.enabled.length) enabled = st.enabled.filter((id) => SPRITES[id]);
    if (typeof st.spawnEvery === 'number') spawnEvery = st.spawnEvery;
    if (typeof st.maxPets === 'number') maxPets = st.maxPets;
    if (Sound) { Sound.setEnabled(st.sound !== false); if (typeof st.volume === 'number') Sound.setVolume(st.volume); }
    // 不在出場清單裡的動物，請牠走掉
    for (const p of pets.slice()) if (!enabled.includes(p.species)) removePet(p);
    if (!started) { started = true; if (!pets.length) enter(pick(enabled)); }
  });
  bridge.on('sleep-all', () => pets.forEach(sleepIt));
  bridge.on('clear', () => { pets.length = 0; save(); updateHover(); });
  bridge.on('pet-action', ({ id, action }) => {
    const p = pets.find((q) => q.id === id);
    if (!p) return;
    if (action === 'pet') petIt(p);
    else if (action === 'sleep') sleepIt(p);
    else if (action === 'remove') removePet(p);
  });

  // ───────────── 啟動 ─────────────
  const saved = load();
  if (Array.isArray(saved) && saved.length) saved.forEach((o) => SPRITES[o.s] && addPet(o.s, o.c));
  if (Sound && window.desk && window.desk.listSounds) {
    try { Sound.probeFiles(IDS, window.desk.listSounds()); } catch (_) {}
  }
  if (!window.desk) setTimeout(() => { if (!started) { started = true; if (!pets.length) enter('cat'); } }, 50);

  const dbg = { paused: false };
  window.__deskpets = {
    pets, addPet, enter, SPRITES, dbg, render, update,
    setMode: (v) => { mode = v; }, setLook: (v) => { look = v; }, setSize: (s) => { sizeKey = s; },
    setCursor: (c) => { cursor = c; },
    get cursorStill() { return cursorStill; },
  };

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    cursorStill = Math.hypot(cursor.x - lastCursor.x, cursor.y - lastCursor.y) < 2 ? cursorStill + dt : 0;
    lastCursor = { x: cursor.x, y: cursor.y };
    const n = pets.length;
    if (!dbg.paused) {
      pets.forEach((p, i) => update(p, dt, i, n));
      if (spawnEvery > 0 && pets.length < maxPets) {
        spawnT += dt;
        if (spawnT >= spawnEvery) { spawnT = 0; enter(pick(enabled)); }
      } else spawnT = 0;
      gcImages(dt);
    }
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  bridge.ready();
})();
