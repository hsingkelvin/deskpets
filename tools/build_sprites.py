#!/usr/bin/env python3
"""
DeskPets 素材處理工具
把每支動物 GIF（白底）去背 → 切出有用到的影格 → 打包成 sprites/<id>.png（sprite sheet）
並從姿勢參考圖（jpeg）抓出毛色調色盤，最後寫出 sprites/manifest.js 給程式讀。

用法：
  python3 tools/build_sprites.py <素材資料夾>
素材資料夾裡要有：cat.gif cat.jpg fox.gif fox.jpg ...（檔名 = 動物 id）
需要：pip install pillow numpy scipy
"""
import json, sys, os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'sprites')
RES = 0.6          # 影格存成原尺寸的 60%（GIF 是 320×320）
COLS = 16
GROUND = 267       # 原 GIF 裡腳底的 y（六支 GIF 都一樣）

# ───────────── 每支 GIF 切成哪些動作片段 ─────────────
# [起始格, 結束格(不含)]；mode: loop=循環 / pingpong=來回 / once=播一次
# speed: 播這段時寵物在桌面上移動的速度（原尺寸 px/秒），0 = 原地
# next: once 播完自動接哪一段
ANIMALS = {
  'cat': {'name': '貓咪', 'clips': {
    'idle':     {'f': [79, 86],   'mode': 'pingpong', 'fps': 10},
    'walk':     {'f': [188, 209], 'mode': 'loop', 'speed': 105},
    'stalk':    {'f': [16, 37],   'mode': 'loop', 'speed': 60},
    'crouch':   {'f': [38, 49],   'mode': 'pingpong'},
    'pounce':   {'f': [50, 69],   'mode': 'once', 'next': 'land', 'speed': 150},
    'land':     {'f': [69, 78],   'mode': 'once', 'next': 'idle'},
    'sit':      {'f': [88, 103],  'mode': 'pingpong', 'fps': 12},
    'swat':     {'f': [105, 123], 'mode': 'pingpong'},
    'stretch':  {'f': [125, 142], 'mode': 'once', 'next': 'idle'},
    'look':     {'f': [144, 178], 'mode': 'once', 'next': 'idle'},
    'liedown':  {'f': [271, 287], 'mode': 'once', 'next': 'lie'},
    'lie':      {'f': [287, 299], 'mode': 'pingpong', 'fps': 6},
    'getup':    {'f': [300, 309], 'mode': 'once', 'next': 'idle'},
  }, 'jump': 'pounce', 'play': 'swat', 'fun': ['stretch', 'look'], 'run': 'walk', 'runMul': 2.2},
  'shiba': {'name': '柴犬', 'clips': {
    'idle':     {'f': [128, 136], 'mode': 'pingpong', 'fps': 10},
    'walk':     {'f': [10, 16],   'mode': 'loop', 'speed': 120, 'fps': 18},
    'run':      {'f': [10, 16],   'mode': 'loop', 'speed': 260, 'fps': 28},
    'playbow':  {'f': [21, 30],   'mode': 'once', 'next': 'idle'},
    'jump':     {'f': [31, 42],   'mode': 'once', 'next': 'land', 'speed': 140},
    'land':     {'f': [44, 57],   'mode': 'once', 'next': 'idle'},
    'sit':      {'f': [59, 72],   'mode': 'pingpong', 'fps': 10},
    'liedown':  {'f': [73, 95],   'mode': 'once', 'next': 'lie'},
    'lie':      {'f': [95, 110],  'mode': 'pingpong', 'fps': 8},
    'getup':    {'f': [110, 127], 'mode': 'once', 'next': 'idle'},
  }, 'jump': 'jump', 'play': 'playbow', 'fun': ['playbow']},
  'fox': {'name': '狐狸', 'clips': {
    'idle':     {'f': [0, 6],     'mode': 'pingpong', 'fps': 8},
    'walk':     {'f': [10, 16],   'mode': 'loop', 'speed': 90, 'fps': 16},
    'run':      {'f': [10, 16],   'mode': 'loop', 'speed': 230, 'fps': 30},
    'pounce':   {'f': [19, 30],   'mode': 'once', 'next': 'land', 'speed': 170},
    'land':     {'f': [31, 42],   'mode': 'once', 'next': 'idle'},
    'look':     {'f': [44, 56],   'mode': 'pingpong', 'fps': 10},
    'sit':      {'f': [59, 70],   'mode': 'pingpong', 'fps': 10},
    'liedown':  {'f': [72, 95],   'mode': 'once', 'next': 'lie'},
    'lie':      {'f': [95, 110],  'mode': 'pingpong', 'fps': 6},
    'getup':    {'f': [110, 128], 'mode': 'once', 'next': 'idle'},
  }, 'jump': 'pounce', 'play': 'pounce', 'fun': ['look']},
  'rabbit': {'name': '兔子', 'clips': {
    'idle':     {'f': [0, 18],    'mode': 'pingpong', 'fps': 10},
    'walk':     {'f': [19, 43],   'mode': 'loop', 'speed': 110},
    'run':      {'f': [19, 43],   'mode': 'loop', 'speed': 220, 'fps': 40},
    'jump':     {'f': [19, 43],   'mode': 'once', 'next': 'idle', 'speed': 120},
    'tall':     {'f': [44, 56],   'mode': 'once', 'next': 'sit'},
    'sit':      {'f': [58, 70],   'mode': 'pingpong', 'fps': 10},
    'liedown':  {'f': [73, 94],   'mode': 'once', 'next': 'lie'},
    'lie':      {'f': [94, 110],  'mode': 'pingpong', 'fps': 6},
    'getup':    {'f': [110, 128], 'mode': 'once', 'next': 'idle'},
  }, 'jump': 'jump', 'play': 'tall', 'fun': ['tall']},
  'penguin': {'name': '企鵝', 'clips': {
    'idle':     {'f': [0, 6],     'mode': 'pingpong', 'fps': 8},
    'walk':     {'f': [9, 17],    'mode': 'loop', 'speed': 45, 'fps': 14},
    'run':      {'f': [33, 42],   'mode': 'pingpong', 'speed': 200, 'fps': 10},   # 肚子滑行
    'jump':     {'f': [20, 30],   'mode': 'once', 'next': 'idle', 'speed': 60},
    'slideup':  {'f': [43, 57],   'mode': 'once', 'next': 'idle'},
    'sit':      {'f': [59, 70],   'mode': 'pingpong', 'fps': 8},                   # 正面站著看你
    'liedown':  {'f': [73, 95],   'mode': 'once', 'next': 'lie'},
    'lie':      {'f': [95, 110],  'mode': 'pingpong', 'fps': 6},
    'getup':    {'f': [110, 128], 'mode': 'once', 'next': 'idle'},
  }, 'jump': 'jump', 'play': 'jump', 'fun': ['jump']},
  'parrot': {'name': '鸚鵡', 'clips': {
    'idle':     {'f': [0, 19],    'mode': 'pingpong', 'fps': 10},
    'walk':     {'f': [31, 41],   'mode': 'loop', 'speed': 140, 'fps': 22, 'fly': True},
    'run':      {'f': [31, 41],   'mode': 'loop', 'speed': 260, 'fps': 30, 'fly': True},
    'wings':    {'f': [20, 30],   'mode': 'once', 'next': 'idle'},
    'jump':     {'f': [31, 41],   'mode': 'once', 'next': 'idle', 'speed': 80},
    'look':     {'f': [59, 72],   'mode': 'pingpong', 'fps': 8},
    'sit':      {'f': [0, 19],    'mode': 'pingpong', 'fps': 8},
    'liedown':  {'f': [76, 92],   'mode': 'once', 'next': 'lie'},
    'lie':      {'f': [92, 110],  'mode': 'pingpong', 'fps': 6},
    'getup':    {'f': [110, 130], 'mode': 'once', 'next': 'idle'},
  }, 'jump': 'jump', 'play': 'wings', 'fun': ['wings', 'look'], 'flies': True},
}


def load_frames(path):
    g = Image.open(path)
    out = []
    for i in range(g.n_frames):
        g.seek(i)
        out.append(np.array(g.convert('RGB')))
    return out


# 有白色身體部位、而且白色直接碰到背景的動物：用「被身體夾住」的規則把白色補回來
#   v = 上下都被身體夾住的白色才算身體（最大間距 px）；h = 左右夾住也算
WHITE_FILL = {'penguin': {'close': 60, 'rows': 247}}


def _bracket_fill(colored, maxgap):
    """同一直行裡，上下兩段身體顏色之間的白色空隙（長度 < maxgap）補成身體"""
    out = np.zeros_like(colored)
    for c in range(colored.shape[1]):
        idx = np.flatnonzero(colored[:, c])
        if len(idx) < 2:
            continue
        gaps = np.diff(idx)
        for k in np.flatnonzero((gaps > 1) & (gaps < maxgap)):
            out[idx[k] + 1: idx[k + 1], c] = True
    return out


def _disk(r):
    y, x = np.ogrid[-r:r + 1, -r:r + 1]
    return x * x + y * y <= r * r


def cutout(rgb, aid=None):
    """白底去背：只移除「跟邊框相連」的白色，動物身上的白色（企鵝肚子、狐狸尾巴）保留"""
    mn = rgb.min(axis=2).astype(np.int16)
    white = mn >= 250
    rule = WHITE_FILL.get(aid)
    if rule:
        mx = rgb.max(axis=2).astype(np.int16)
        shadow = (mn >= 190) & (mx - mn < 18)            # 地上淡淡的灰色陰影不算身體
        colored = (mn < 235) & ~shadow
        lab, n = ndi.label(colored)
        if n:
            sizes = ndi.sum(colored, lab, range(1, n + 1))
            colored = np.isin(lab, 1 + np.flatnonzero(sizes > 150))   # 去掉雜點
        # 企鵝：白肚子沒有外框線，用大半徑「閉合」把 C 字形身體的開口封起來，肚子就被包進來（腳之間不補）
        r = rule['close']
        pad = np.pad(colored, r + 2)
        closed = ndi.binary_closing(pad, structure=_disk(r))[r + 2:-r - 2, r + 2:-r - 2]
        closed = ndi.binary_fill_holes(closed)
        closed[rule['rows']:] = False
        fill = closed & ~colored
        white = white & ~fill
    lab, _ = ndi.label(white)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(border))
    alpha = (~bg).astype(np.float32)
    # 邊緣：靠近背景的淺色像素給半透明，避免白邊
    edge = ndi.binary_dilation(bg, iterations=2) & ~bg
    soft = np.clip((255 - mn) / 40.0, 0, 1)
    alpha = np.where(edge, np.minimum(alpha, np.maximum(soft, 0.15)), alpha)
    alpha = ndi.gaussian_filter(alpha, 0.5)
    rgba = np.dstack([rgb, (alpha * 255).astype(np.uint8)])
    return rgba


def palette_from_sheet(path, k=8):
    """從姿勢參考圖抓每隻剪影的顏色 → 去掉太接近的"""
    im = np.array(Image.open(path).convert('RGB')).astype(np.int16)
    mask = im.min(axis=2) < 225
    lab, n = ndi.label(mask)
    cols = []
    for i in range(1, n + 1):
        sel = lab == i
        if sel.sum() < 800:
            continue
        c = np.median(im[sel], axis=0)
        cols.append(c)
    cols.sort(key=lambda c: -sum(c))
    out = []
    for c in cols:
        if all(np.abs(c - o).sum() > 40 for o in out):
            out.append(c)
    return ['#%02x%02x%02x' % tuple(int(v) for v in c) for c in out[:k]]


def build(src):
    os.makedirs(OUT, exist_ok=True)
    manifest = {}
    for aid, cfg in ANIMALS.items():
        frames = load_frames(os.path.join(src, aid + '.gif'))
        used = sorted({i for c in cfg['clips'].values() for i in range(c['f'][0], c['f'][1])})
        cut = {i: cutout(frames[i], aid) for i in used}
        # 所有用到影格的聯集範圍
        ys, xs = [], []
        for i in used:
            a = cut[i][:, :, 3] > 20
            yy, xx = np.where(a)
            ys += [yy.min(), yy.max()]; xs += [xx.min(), xx.max()]
        x0, x1 = max(0, min(xs) - 4), min(320, max(xs) + 5)
        y0, y1 = max(0, min(ys) - 4), min(320, max(GROUND + 4, max(ys) + 5))
        fw, fh = int(round((x1 - x0) * RES)), int(round((y1 - y0) * RES))
        rows = (len(used) + COLS - 1) // COLS
        sheet = Image.new('RGBA', (fw * COLS, fh * rows), (0, 0, 0, 0))
        index = {}
        for k, i in enumerate(used):
            fr = Image.fromarray(cut[i]).crop((x0, y0, x1, y1)).resize((fw, fh), Image.LANCZOS)
            sheet.paste(fr, ((k % COLS) * fw, (k // COLS) * fh))
            index[i] = k
        sheet.save(os.path.join(OUT, aid + '.png'), optimize=True)
        clips = {}
        for name, c in cfg['clips'].items():
            d = dict(c)
            d['frames'] = [index[i] for i in range(c['f'][0], c['f'][1])]
            del d['f']
            clips[name] = d
        pal_path = os.path.join(src, aid + '.jpg')
        palette = palette_from_sheet(pal_path) if os.path.exists(pal_path) else []
        manifest[aid] = {
            'name': cfg['name'], 'file': f'sprites/{aid}.png', 'fw': fw, 'fh': fh, 'cols': COLS,
            'ax': (160 - x0) * RES, 'ay': (GROUND - y0) * RES, 'res': RES,
            'clips': clips, 'palette': palette,
            'jump': cfg['jump'], 'play': cfg['play'], 'fun': cfg['fun'],
            'flies': cfg.get('flies', False),
        }
        print(f'{aid}: {len(used)} frames, cell {fw}x{fh}, palette {palette}')
    with open(os.path.join(OUT, 'manifest.js'), 'w', encoding='utf-8') as f:
        f.write('// 由 tools/build_sprites.py 產生，請勿手動修改\n')
        f.write('window.SPRITES = ' + json.dumps(manifest, ensure_ascii=False, indent=1) + ';\n')


if __name__ == '__main__':
    build(sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'source'))
