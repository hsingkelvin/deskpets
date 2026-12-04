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
    g = Image.open(path)
    out = []
    for i in range(g.n_frames):
        g.seek(i)
        out.append(np.array(g.convert('RGB')))
    return out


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


def expand_clip(src, s, e, loop):
    """把原始影格 [s, e) 補成 120 fps。loop 時最後一張也補幀接回第一張"""
    n = e - s
    span = n if loop else n - 1                      # 原始影格的時間長度（格）
    count = max(1, int(round(span * OUT_FPS / SRC_FPS)))
    out = []
    cache = {}
    for j in range(count):
        pos = j * SRC_FPS / OUT_FPS                  # 原始時間（格）
        i0 = int(np.floor(pos)); t = pos - i0
        a = s + i0
        b = s + ((i0 + 1) % n if loop else min(i0 + 1, n - 1))
        if t < 0.02 or a == b:
            out.append(src[a]); continue
        key = (a, b)
        if key not in cache:
            cache = {key: (interp.flow(src[a], src[b]), interp.flow(src[b], src[a]))}
        fab, fba = cache[key]
        out.append(interp.between(src[a], src[b], t, fab, fba))
    return out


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
        frames = load_frames(os.path.join(src_dir, aid + '.gif'))
        used = sorted({i for c in cfg['clips'].values() for i in range(c['f'][0], c['f'][1])})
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
            seq = expand_clip(crop, c['f'][0], c['f'][1], loop)
            idx = []
            for fr in seq:
                idx.append(len(cells))
                cells.append(Image.fromarray(fr).resize((fw, fh), Image.LANCZOS))
            d = {k: v for k, v in c.items() if k != 'f'}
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
