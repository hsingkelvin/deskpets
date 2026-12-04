"""光流補幀：在兩張影格之間算出中間畫面（用於把 25 fps 的素材補成 120 fps）"""
import cv2
import numpy as np

_dis = None


def _flow_img(rgba):
    a = rgba[:, :, 3:4].astype(np.float32) / 255.0
    g = cv2.cvtColor(rgba[:, :, :3], cv2.COLOR_RGB2GRAY).astype(np.float32)
    # 背景設成白色，形狀邊緣與身體內部的明暗都能提供光流線索
    img = g * a[:, :, 0] + 255 * (1 - a[:, :, 0])
    return np.clip(img, 0, 255).astype(np.uint8)


def flow(a, b):
    global _dis
    if _dis is None:
        _dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
        _dis.setFinestScale(0)
    return _dis.calc(_flow_img(a), _flow_img(b), None)


def _warp(img, fl, k):
    h, w = img.shape[:2]
    gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    return cv2.remap(img, gx + fl[:, :, 0] * k, gy + fl[:, :, 1] * k, cv2.INTER_LINEAR,
                     borderMode=cv2.BORDER_CONSTANT, borderValue=0)


def premul(rgba):
    f = rgba.astype(np.float32)
    f[:, :, :3] *= f[:, :, 3:4] / 255.0
    return f


def unpremul(f):
    a = np.clip(f[:, :, 3:4], 0, 255)
    rgb = np.where(a > 0.5, f[:, :, :3] * 255.0 / np.maximum(a, 1e-3), 0)
    return np.clip(np.dstack([rgb, a]), 0, 255).astype(np.uint8)


def between(a, b, t, f_ab=None, f_ba=None):
    """a、b 是 RGBA uint8；t 在 0~1。用雙向光流把兩張圖各自推到時間 t 再混合"""
    if t <= 1e-6:
        return a
    if t >= 1 - 1e-6:
        return b
    f_ab = flow(a, b) if f_ab is None else f_ab
    f_ba = flow(b, a) if f_ba is None else f_ba
    pa, pb = premul(a), premul(b)
    wa = _warp(pa, f_ba, t)          # a 往 b 的方向移動 t
    wb = _warp(pb, f_ab, 1 - t)      # b 往 a 的方向移動 1-t
    return unpremul(wa * (1 - t) + wb * t)
