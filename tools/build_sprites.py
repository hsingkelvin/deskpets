#!/usr/bin/env python3
"""
DeskPets 素材處理工具（v2：120 fps）

把每支動物 GIF（白底、25 fps）：
  1. 去背
  2. 切成動作片段
  3. 用光流補幀成 120 fps（每兩張原始影格之間算出中間畫面）
  4. 循環片段的「最後一張 → 第一張」也用補幀接起來，不會跳格、不會倒帶
  5. 打包成 sprites/<id>.webp + sprites/manifest.js

用法：python3 tools/build_sprites.py [素材資料夾=source] [--only cat,fox]
需要：pip install pillow numpy scipy opencv-python-headless
"""
import json, sys, os, time
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import interp  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'sprites')
SRC_FPS = 25
OUT_FPS = 120
BASE_RES = 0.62      # 影格存成原尺寸（320px）的比例，再乘上各動物的大小
COLS = 24
GROUND = 267         # 原 GIF 裡腳底的 y

# ───────────── 動物設定 ─────────────
# size：桌面上的相對大小（貓 = 1）
# 片段：f = [起始格, 結束格)，mode = loop（循環）/ once（播一次，接 next）
#       face = 這段動物面向：1 右、-1 左、0 正面
#       speed = 播這段時在桌面移動的速度（原尺寸 px/秒），依步幅估算，讓腳步對得上
ANIMALS = {
  'cat': {'name': '貓咪', 'size': 0.95, 'clips': {
    'idle':     {'f': [79, 86],   'mode': 'loop', 'face': 1},
    'walk':     {'f': [188, 209], 'mode': 'loop', 'face': -1, 'speed': 80},
    'stalk':    {'f': [16, 37],   'mode': 'loop', 'face': 1, 'speed': 55},
    'crouch':   {'f': [38, 49],   'mode': 'loop', 'face': 1},
    'pounce':   {'f': [50, 69],   'mode': 'once', 'face': 1, 'next': 'land', 'speed': 150},
    'land':     {'f': [69, 78],   'mode': 'once', 'face': 1, 'next': 'idle'},
    'sit':      {'f': [88, 103],  'mode': 'loop', 'face': 1},
    'swat':     {'f': [105, 123], 'mode': 'loop', 'face': 1},
    'stretch':  {'f': [125, 142], 'mode': 'once', 'face': 1, 'next': 'idle'},
    'look':     {'f': [144, 178], 'mode': 'once', 'face': 0, 'next': 'idle'},
    'liedown':  {'f': [271, 287], 'mode': 'once', 'face': 1, 'next': 'lie'},
    'lie':      {'f': [287, 299], 'mode': 'loop', 'face': 1},
    'getup':    {'f': [300, 309], 'mode': 'once', 'face': 1, 'next': 'idle'},
  }, 'jump': 'pounce', 'play': 'swat', 'fun': ['stretch', 'look'], 'run': 'stalk'},
  'shiba': {'name': '柴犬', 'size': 1.1, 'clips': {
    'idle':     {'f': [128, 136], 'mode': 'loop', 'face': 1},
    'walk':     {'f': [10, 16],   'mode': 'loop', 'face': 1, 'speed': 210},
    'playbow':  {'f': [21, 30],   'mode': 'once', 'face': 1, 'next': 'idle'},
    'jump':     {'f': [31, 42],   'mode': 'once', 'face': 1, 'next': 'land', 'speed': 160},
    'land':     {'f': [44, 57],   'mode': 'once', 'face': -1, 'next': 'idle'},
    'sit':      {'f': [59, 72],   'mode': 'loop', 'face': 1},
    'liedown':  {'f': [73, 95],   'mode': 'once', 'face': 1, 'next': 'lie'},
    'lie':      {'f': [95, 110],  'mode': 'loop', 'face': 1},
    'getup':    {'f': [110, 127], 'mode': 'once', 'face': 1, 'next': 'idle'},
  }, 'jump': 'jump', 'play': 'playbow', 'fun': ['playbow']},
  'fox': {'name': '狐狸', 'size': 1.0, 'clips': {
    'idle':     {'f': [0, 6],     'mode': 'loop', 'face': 1},
    'walk':     {'f': [10, 16],   'mode': 'loop', 'face': 1, 'speed': 150},
    'pounce':   {'f': [19, 30],   'mode': 'once', 'face': 1, 'next': 'land', 'speed': 190},
    'land':     {'f': [31, 42],   'mode': 'once', 'face': 1, 'next': 'idle'},
    'look':     {'f': [44, 56],   'mode': 'loop', 'face': 0},
    'sit':      {'f': [59, 70],   'mode': 'loop', 'face': 1},
    'liedown':  {'f': [72, 95],   'mode': 'once', 'face': 1, 'next': 'lie'},
    'lie':      {'f': [95, 110],  'mode': 'loop', 'face': 1},
    'getup':    {'f': [110, 128], 'mode': 'once', 'face': 1, 'next': 'idle'},
  }, 'jump': 'pounce', 'play': 'pounce', 'fun': ['look']},
  'rabbit': {'name': '兔子', 'size': 0.7, 'clips': {
    'idle':     {'f': [0, 18],    'mode': 'loop', 'face': 1},
    'walk':     {'f': [19, 43],   'mode': 'loop', 'face': 1, 'speed': 140},
    'jump':     {'f': [19, 43],   'mode': 'once', 'face': 1, 'next': 'idle', 'speed': 140},
    'tall':     {'f': [44, 56],   'mode': 'once', 'face': 1, 'next': 'sit'},
    'sit':      {'f': [58, 70],   'mode': 'loop', 'face': 1},
    'liedown':  {'f': [73, 94],   'mode': 'once', 'face': 1, 'next': 'lie'},
    'lie':      {'f': [94, 110],  'mode': 'loop', 'face': 1},
    'getup':    {'f': [110, 128], 'mode': 'once', 'face': 1, 'next': 'idle'},
  }, 'jump': 'jump', 'play': 'tall', 'fun': ['tall']},
  'penguin': {'name': '企鵝', 'size': 0.42, 'clips': {
    'idle':     {'f': [0, 6],     'mode': 'loop', 'face': 1},
    'walk':     {'f': [9, 17],    'mode': 'loop', 'face': 1, 'speed': 55},
    'slide':    {'f': [33, 42],   'mode': 'loop', 'face': 1, 'speed': 200},    # 肚子滑行
    'jump':     {'f': [20, 30],   'mode': 'once', 'face': 1, 'next': 'idle', 'speed': 60},
    'slideup':  {'f': [43, 57],   'mode': 'once', 'face': 1, 'next': 'idle'},
    'sit':      {'f': [59, 70],   'mode': 'loop', 'face': 0},                   # 正面站著看你
    'liedown':  {'f': [73, 95],   'mode': 'once', 'face': -1, 'next': 'lie'},
    'lie':      {'f': [95, 110],  'mode': 'loop', 'face': -1},
    'getup':    {'f': [110, 128], 'mode': 'once', 'face': -1, 'next': 'idle'},
  }, 'jump': 'jump', 'play': 'jump', 'fun': ['jump'], 'run': 'slide'},
  'parrot': {'name': '鸚鵡', 'size': 0.5, 'clips': {
    'idle':     {'f': [0, 19],    'mode': 'loop', 'face': 1},
    'walk':     {'f': [31, 41],   'mode': 'loop', 'face': 0, 'speed': 200, 'fly': True},
    'wings':    {'f': [20, 30],   'mode': 'once', 'face': 1, 'next': 'idle'},
    'look':     {'f': [59, 72],   'mode': 'loop', 'face': -1},
    'sit':      {'f': [0, 19],    'mode': 'loop', 'face': 1},
    'liedown':  {'f': [76, 92],   'mode': 'once', 'face': 1, 'next': 'lie'},
    'lie':      {'f': [92, 110],  'mode': 'loop', 'face': 1},
    'getup':    {'f': [110, 130], 'mode': 'once', 'face': 1, 'next': 'idle'},
  }, 'jump': 'wings', 'play': 'wings', 'fun': ['wings', 'look'], 'flies': True},
}

# 有白色身體部位、白色直接碰到背景的動物（企鵝肚子）：用大半徑閉合把肚子包回來
WHITE_FILL = {'penguin': {'close': 60, 'rows': 247}}


def load_frames(path):
    """回傳 (影格, 每格毫秒)。GIF 裡同時有 40ms 與 50ms 的格，要照實際時間播"""
    g = Image.open(path)
    out, dur = [], []
    for i in range(g.n_frames):
        g.seek(i)
        out.append(np.array(g.convert('RGB')))
        dur.append(min(int(g.info.get('duration', 40) or 40), 100))
    return out, dur


def ghost_scores(frames):
    """原素材每隔約 10 格有一張「交叉淡化」的殘影格（半透明的腳），抓出來跳過"""
    import cv2
    sc = []
    for rgb in frames:
        x = rgb.astype(np.int16); mn = x.min(2)
        fur = mn < 185
        pale = ((mn >= 185) & (mn < 245)).astype(np.uint8)
        pale = cv2.morphologyEx(pale, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
        sc.append(pale.sum() / max(1, fur.sum()))
    sc = np.array(sc)
    ghost = np.zeros(len(sc), bool)
    for i in range(len(sc)):
        nb = np.r_[sc[max(0, i - 3):i], sc[i + 1:i + 4]]
        base = np.median(nb) if len(nb) else 0
        ghost[i] = sc[i] - base > 0.0008 and sc[i] > 1.6 * base
    return ghost


def _disk(r):
    y, x = np.ogrid[-r:r + 1, -r:r + 1]
    return x * x + y * y <= r * r


def cutout(rgb, aid=None):
    """白底去背：只移除跟邊框相連的白色"""
    mn = rgb.min(axis=2).astype(np.int16)
    white = mn >= 250
    rule = WHITE_FILL.get(aid)
    if rule:
        mx = rgb.max(axis=2).astype(np.int16)
        shadow = (mn >= 190) & (mx - mn < 18)
        colored = (mn < 235) & ~shadow
        lab, n = ndi.label(colored)
        if n:
            sizes = ndi.sum(colored, lab, range(1, n + 1))
            colored = np.isin(lab, 1 + np.flatnonzero(sizes > 150))
        r = rule['close']
        pad = np.pad(colored, r + 2)
        import cv2
        k = _disk(r).astype(np.uint8)
        closed = cv2.morphologyEx(pad.astype(np.uint8), cv2.MORPH_CLOSE, k).astype(bool)[r + 2:-r - 2, r + 2:-r - 2]
        closed = ndi.binary_fill_holes(closed)
        closed[rule['rows']:] = False
        white = white & ~(closed & ~colored)
    lab, _ = ndi.label(white)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(border))
    alpha = (~bg).astype(np.float32)
    edge = ndi.binary_dilation(bg, iterations=2) & ~bg
    soft = np.clip((255 - mn) / 40.0, 0, 1)
    alpha = np.where(edge, np.minimum(alpha, np.maximum(soft, 0.15)), alpha)
    alpha = ndi.gaussian_filter(alpha, 0.5)
    return np.dstack([rgb, (alpha * 255).astype(np.uint8)])


def palette_from_sheet(path, k=8):
    im = np.array(Image.open(path).convert('RGB')).astype(np.int16)
    mask = im.min(axis=2) < 225
    lab, n = ndi.label(mask)
    cols = []
    for i in range(1, n + 1):
        sel = lab == i
        if sel.sum() < 800:
            continue
        cols.append(np.median(im[sel], axis=0))
    cols.sort(key=lambda c: -sum(c))
    out = []
    for c in cols:
        if all(np.abs(c - o).sum() > 40 for o in out):
            out.append(c)
    return ['#%02x%02x%02x' % tuple(int(v) for v in c) for c in out[:k]]


LOCOMOTION = {'walk', 'stalk', 'slide'}


def harden(rgba):
    """不透明度二值化（保留一點邊緣柔化）：補幀時兩種腿位不會疊成半透明殘影，
    而是前半段顯示舊腿位、後半段換成新腿位，跟手繪動畫一樣乾淨"""
    a = rgba[:, :, 3].astype(np.float32) / 255.0
    a = np.clip((a - 0.42) / 0.16, 0, 1)
    a = a * a * (3 - 2 * a)
    out = rgba.copy()
    out[:, :, 3] = (a * 255).astype(np.uint8)
    return out


def _motion(a, b, fab):
    m = (a[:, :, 3] > 40) | (b[:, :, 3] > 40)
    return float(np.hypot(fab[:, :, 0], fab[:, :, 1])[m].mean()) if m.any() else 0.0


def _seam_cost(raw, s, e):
    d = lambda i, j: float(np.abs(raw[i].astype(np.int16) - raw[j].astype(np.int16)).mean())
    steps = [d(i, i + 1) for i in range(s, e - 1)]
    return d(e - 1, s) / max(1e-3, float(np.median(steps)))


def best_loop(raw, ghost, s, e):
    """循環片段：在設定範圍附近 ±3 格找「最後一張最接近第一張」的切點，減少每圈的跳動"""
    best = (_seam_cost(raw, s, e), s, e)
    for s2 in range(max(0, s - 3), s + 4):
        for e2 in range(max(s2 + 5, e - 3), min(len(raw), e + 4)):
            if (e2 - s2) < 0.85 * (e - s):
                continue
            if ghost[s2] or ghost[e2 - 1]:
                continue
            c = _seam_cost(raw, s2, e2) * (1 + 0.03 * abs((e2 - s2) - (e - s)))
            if c < best[0] - 0.05:
                best = (c, s2, e2)
    return best[1], best[2]


def expand_clip(src, dur, ghost, s, e, loop, retime):
    """把原始影格 [s, e) 補成 120 fps。
    - 照 GIF 真實的 40/50ms 時間軸播放
    - 跳過交叉淡化的殘影格，改用光流補出真正的動作
    - loop：最後一張也補幀接回第一張
    - retime（走路類）：依每段實際動作量重新分配時間，消除「停一下、衝一下」的頓挫
    回傳 (影格list, 片段總秒數)"""
    keys = [i for i in range(s, e) if not ghost[i]] or list(range(s, e))
    # 每張保留影格持續到下一張保留影格為止（被拿掉的殘影格時間併進來）
    ms = []
    for k, i in enumerate(keys):
        j = keys[k + 1] if k + 1 < len(keys) else e
        ms.append(sum(dur[i:j]))
    pairs = [(keys[k], keys[k + 1]) for k in range(len(keys) - 1)]
    if loop:
        pairs.append((keys[-1], keys[0]))
    else:
        ms = ms[:-1] or [dur[s]]
    flows = {}
    for a, b in pairs:
        if (a, b) not in flows:
            flows[(a, b)] = (interp.flow(src[a], src[b]), interp.flow(src[b], src[a]))
    if retime and pairs:
        mot = np.array([_motion(src[a], src[b], flows[(a, b)][0]) for a, b in pairs]) + 0.15
        T = float(sum(ms))
        w = 0.3 * np.array(ms) / T + 0.7 * mot / mot.sum()
        ms = list(w / w.sum() * T)
    T = float(sum(ms))
    if not pairs:
        return [src[s]], T / 1000
    edges = np.cumsum([0] + ms)
    count = max(1, int(round(T * OUT_FPS / 1000)))
    if not loop:
        count += 1
    out = []
    for j in range(count):
        t = min(j * 1000 / OUT_FPS, T)
        k = min(int(np.searchsorted(edges, t, side='right') - 1), len(pairs) - 1)
        u = float((t - edges[k]) / max(1e-6, ms[k]))
        a, b = pairs[k]
        if u < 0.02:
            out.append(src[a]); continue
        if u > 0.98:
            out.append(src[b]); continue
        fab, fba = flows[(a, b)]
        out.append(interp.between(src[a], src[b], u, fab, fba))
    return out, T / 1000


def build(src_dir, only=None):
    os.makedirs(OUT, exist_ok=True)
    man_path = os.path.join(OUT, 'manifest.js')
    manifest = {}
    if only and os.path.exists(man_path):
        txt = open(man_path, encoding='utf-8').read()
        manifest = json.loads(txt[txt.index('{'):txt.rindex('}') + 1])
    for aid, cfg in ANIMALS.items():
        if only and aid not in only:
            continue
        t0 = time.time()
        frames, dur = load_frames(os.path.join(src_dir, aid + '.gif'))
        ghost = ghost_scores(frames)
        ranges = {}
        for name, c in cfg['clips'].items():
            s0, e0 = c['f']
            if c['mode'] == 'loop' and name in LOCOMOTION:
                s0, e0 = best_loop(frames, ghost, s0, e0)
            ranges[name] = (s0, e0)
        used = sorted({i for (a, b) in ranges.values() for i in range(a, b)})
        cut = {i: cutout(frames[i], aid) for i in used}
        ys, xs = [], []
        for i in used:
            yy, xx = np.where(cut[i][:, :, 3] > 20)
            ys += [yy.min(), yy.max()]; xs += [xx.min(), xx.max()]
        x0, x1 = max(0, min(xs) - 4), min(320, max(xs) + 5)
        y0, y1 = max(0, min(ys) - 4), min(320, max(GROUND + 4, max(ys) + 5))
        res = BASE_RES * min(1.0, cfg['size'])
        fw, fh = int(round((x1 - x0) * res)), int(round((y1 - y0) * res))
        crop = {i: cut[i][y0:y1, x0:x1] for i in used}
        cells, clips = [], {}
        for name, c in cfg['clips'].items():
            loop = c['mode'] == 'loop'
            s0, e0 = ranges[name]
            seq, secs = expand_clip(crop, dur, ghost, s0, e0, loop, name in LOCOMOTION)
            n_g = int(ghost[s0:e0].sum())
            note = f' [{c["f"][0]},{c["f"][1]})→[{s0},{e0})' if (s0, e0) != tuple(c['f']) else ''
            print(f'   {name}: {secs:.2f}s, 殘影格 {n_g}{note}', flush=True)
            idx = []
            for fr in seq:
                idx.append(len(cells))
                cells.append(Image.fromarray(harden(fr)).resize((fw, fh), Image.LANCZOS))
            d = {k: v for k, v in c.items() if k != 'f'}
            if d.get('speed') and loop:
                # speed 是以「原格數 / 25fps」估的步幅速度；換成真實片段長度後同步修正
                d['speed'] = round(d['speed'] * ((e0 - s0) / SRC_FPS) / secs * ((c['f'][1] - c['f'][0]) / (e0 - s0)), 1)
            d['frames'] = idx
            clips[name] = d
        rows = (len(cells) + COLS - 1) // COLS
        sheet = Image.new('RGBA', (fw * COLS, fh * rows), (0, 0, 0, 0))
        for k, im in enumerate(cells):
            sheet.paste(im, ((k % COLS) * fw, (k // COLS) * fh))
        sheet.save(os.path.join(OUT, aid + '.webp'), 'WEBP', quality=88, alpha_quality=95, method=4)
        old_png = os.path.join(OUT, aid + '.png')
        if os.path.exists(old_png):
            os.remove(old_png)
        pal_path = os.path.join(src_dir, aid + '.jpg')
        manifest[aid] = {
            'name': cfg['name'], 'file': f'sprites/{aid}.webp', 'fw': fw, 'fh': fh, 'cols': COLS,
            'ax': (160 - x0) * res, 'ay': (GROUND - y0) * res, 'res': res, 'size': cfg['size'], 'fps': OUT_FPS,
            'clips': clips, 'palette': palette_from_sheet(pal_path) if os.path.exists(pal_path) else [],
            'jump': cfg['jump'], 'play': cfg['play'], 'fun': cfg['fun'],
            'run': cfg.get('run', 'walk'), 'flies': cfg.get('flies', False),
        }
        print(f'{aid}: {len(cells)} frames @{OUT_FPS}fps, cell {fw}x{fh}, '
              f'{os.path.getsize(os.path.join(OUT, aid + ".webp")) / 1e6:.1f} MB, {time.time() - t0:.0f}s', flush=True)
    with open(man_path, 'w', encoding='utf-8') as f:
        f.write('// 由 tools/build_sprites.py 產生，請勿手動修改\n')
        f.write('window.SPRITES = ' + json.dumps(manifest, ensure_ascii=False) + ';\n')


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    only = None
    if '--only' in sys.argv:
        only = sys.argv[sys.argv.index('--only') + 1].split(',')
        args = [a for a in args if a != sys.argv[sys.argv.index('--only') + 1]]
    build(args[0] if args else os.path.join(ROOT, 'source'), only)
