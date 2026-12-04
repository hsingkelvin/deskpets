// DeskPets 控制面板
(async () => {
  'use strict';
  const S = window.SPRITES;
  if (!/Mac/i.test(navigator.platform)) document.body.classList.add('win');
  const api = window.panel;
  const state = await api.get();
  let st = state.settings;
  const species = state.species;

  // ── 動物卡片：用素材即時播放待機動作 ──
  const box = document.getElementById('animals');
  const cards = [];
  for (const [id, name] of species) {
    const card = document.createElement('div');
    card.className = 'animal';
    card.innerHTML = `<span class="tick"></span><button class="call" title="馬上叫一隻出來">叫出來</button><canvas></canvas><div class="name">${name}</div>`;
    card.addEventListener('click', (e) => {
      if (e.target.closest('.call')) { api.action('add', id); return; }
      const set = new Set(st.enabled);
      set.has(id) ? set.delete(id) : set.add(id);
      if (set.size === 0) return;                         // 至少留一種
      api.set({ enabled: species.map(([s]) => s).filter((s) => set.has(s)) });
    });
    box.appendChild(card);
    const sp = S[id], img = new Image(); img.src = sp.file;
    cards.push({ id, card, cv: card.querySelector('canvas'), sp, img, t: Math.random() * 3, color: sp.palette[1] || sp.palette[0] || '#a68d6f' });
  }
  const tmp = document.createElement('canvas'), tc = tmp.getContext('2d');
  let last = performance.now();
  function draw(now) {
    const dt = (now - last) / 1000; last = now;
    for (const c of cards) {
      c.t += dt;
      const cv = c.cv, dpr = devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
      if (cv.width !== w * dpr) { cv.width = w * dpr; cv.height = h * dpr; }
      const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
      if (!c.img.complete || !c.img.naturalWidth) continue;
      const clip = c.sp.clips.idle, idx = clip.frames[Math.floor(c.t * c.sp.fps) % clip.frames.length];
      const { fw, fh, cols } = c.sp;
      tmp.width = fw; tmp.height = fh;
      tc.globalCompositeOperation = 'copy';
      tc.drawImage(c.img, (idx % cols) * fw, Math.floor(idx / cols) * fh, fw, fh, 0, 0, fw, fh);
      if (st.look !== 'original') { tc.globalCompositeOperation = 'source-in'; tc.fillStyle = c.color; tc.fillRect(0, 0, fw, fh); }
      const k = Math.min(w / fw, h / fh) * 1.05;
      g.drawImage(tmp, (w - fw * k) / 2, h - fh * k + 2, fw * k, fh * k);
    }
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);

  // ── 分段按鈕 ──
  const HINTS = { free: '牠們會自己散步、休息、玩；游標在附近晃時，偶爾會好奇過來找你。', follow: '牠們會一直跟著游標，到了就坐下看你。' };
  document.querySelectorAll('.seg').forEach((seg) => {
    const key = seg.dataset.key;
    seg.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const v = key === 'spawnEvery' ? Number(b.dataset.v) : b.dataset.v;
      api.set({ [key]: v });
    });
  });

  const max = document.getElementById('max'), maxOut = document.getElementById('maxOut');
  max.addEventListener('input', () => { maxOut.textContent = `${max.value} 隻`; });
  max.addEventListener('change', () => api.set({ maxPets: Number(max.value) }));
  const sound = document.getElementById('sound'), volume = document.getElementById('volume');
  sound.addEventListener('change', () => api.set({ sound: sound.checked }));
  volume.addEventListener('change', () => api.set({ volume: Number(volume.value) }));
  document.getElementById('soundsFolder').onclick = () => api.action('sounds-folder');
  const login = document.getElementById('login');
  login.checked = state.loginItem;
  login.addEventListener('change', () => api.login(login.checked));
  document.querySelectorAll('[data-action]').forEach((b) => (b.onclick = () => api.action(b.dataset.action)));
  const pause = document.getElementById('pause');
  pause.onclick = () => api.action('pause');
  const setPaused = (p) => { pause.textContent = p ? '讓牠們回來' : '暫時藏起來'; };
  setPaused(state.paused);

  function render() {
    for (const c of cards) {
      const on = st.enabled.includes(c.id);
      c.card.classList.toggle('on', on); c.card.classList.toggle('off', !on);
    }
    document.querySelectorAll('.seg').forEach((seg) => {
      const v = String(st[seg.dataset.key]);
      seg.querySelectorAll('button').forEach((b) => b.classList.toggle('sel', b.dataset.v === v));
    });
    document.getElementById('modeHint').textContent = HINTS[st.mode] || '';
    max.value = st.maxPets; maxOut.textContent = `${st.maxPets} 隻`;
    sound.checked = !!st.sound; volume.value = st.volume; volume.disabled = !st.sound;
  }
  render();
  api.on('settings', (s) => { st = s; render(); });
  api.on('paused', setPaused);
})();
